<?php

declare(strict_types=1);

namespace App\Services\Backup;

use App\Config\Database;
use App\Config\Env;
use App\Helpers\Security;
use App\Services\ActivityLogService;
use PDO;
use RuntimeException;
use Throwable;

/**
 * Safe Enterprise Recovery & Point-in-Time Recovery Execution Service.
 * Supports isolated staging restores (default) and password-confirmed live restores with automatic pre-restore safety backup.
 */
final class RecoveryService
{
    private BackupService $backups;
    private FileBackupService $files;
    private PitrService $pitr;

    public function __construct()
    {
        $this->backups = new BackupService();
        $this->files = new FileBackupService();
        $this->pitr = new PitrService();
    }

    public function listRecoveryJobs(): array
    {
        $pdo = Database::connection();
        $jobs = $pdo->query(
            'SELECT rj.*, bj.job_uuid AS backup_uuid, bj.backup_scope, u.full_name AS initiated_by_name
             FROM backup_recovery_jobs rj
             LEFT JOIN backup_jobs bj ON bj.id = rj.backup_job_id
             LEFT JOIN users u ON u.id = rj.initiated_by
             ORDER BY rj.id DESC LIMIT 50'
        )->fetchAll();

        $logStmt = $pdo->prepare('SELECT * FROM backup_recovery_logs WHERE recovery_job_id = :id ORDER BY step_order ASC, id ASC');
        foreach ($jobs as &$job) {
            $logStmt->execute([':id' => (int) $job['id']]);
            $job['logs'] = $logStmt->fetchAll();
        }
        return $jobs;
    }

    public function getRecoveryJob(int $id): array
    {
        $pdo = Database::connection();
        $stmt = $pdo->prepare(
            'SELECT rj.*, bj.job_uuid AS backup_uuid, u.full_name AS initiated_by_name
             FROM backup_recovery_jobs rj
             LEFT JOIN backup_jobs bj ON bj.id = rj.backup_job_id
             LEFT JOIN users u ON u.id = rj.initiated_by
             WHERE rj.id = :id LIMIT 1'
        );
        $stmt->execute([':id' => $id]);
        $job = $stmt->fetch();
        if (!$job) {
            throw new RuntimeException('Recovery job not found.', 404);
        }
        $lStmt = $pdo->prepare('SELECT * FROM backup_recovery_logs WHERE recovery_job_id = :id ORDER BY step_order ASC, id ASC');
        $lStmt->execute([':id' => $id]);
        $job['logs'] = $lStmt->fetchAll();
        return $job;
    }

    /**
     * Executes verified recovery in staging (isolated DB) or live DB with strict authorization and safety snapshot.
     */
    public function executeRecovery(array $input, int $actorId, string $actorRole, string $ip): array
    {
        $pdo = Database::connection();
        $backupJobId = (int) ($input['backup_job_id'] ?? 0);
        $mode = (string) ($input['recovery_mode'] ?? 'full_staging');
        $allowedModes = ['full_staging', 'pitr_staging', 'full_live', 'pitr_live', 'files_only'];

        if ($backupJobId <= 0 || !in_array($mode, $allowedModes, true)) {
            throw new RuntimeException('Valid backup_job_id and recovery_mode are required.', 422);
        }

        $isLiveDb = in_array($mode, ['full_live', 'pitr_live'], true);
        $isPitr = in_array($mode, ['pitr_staging', 'pitr_live'], true);
        $restoreFiles = array_key_exists('restore_files', $input) ? (bool) $input['restore_files'] : ($mode === 'files_only' || !$isPitr);

        $phrase = strtoupper(trim((string) ($input['confirmation_phrase'] ?? '')));
        $expectedPhrase = $isLiveDb ? 'RESTORE LIVE DATABASE' : ($mode === 'files_only' ? 'RESTORE FILES' : 'RESTORE STAGING');
        if ($phrase !== $expectedPhrase) {
            throw new RuntimeException("Explicit confirmation phrase required: '{$expectedPhrase}'.", 422);
        }

        // Extra safeguard for live overwrite: verify the authenticated administrator's password
        if ($isLiveDb || $mode === 'files_only') {
            $adminPw = (string) ($input['admin_password'] ?? '');
            $uStmt = $pdo->prepare('SELECT password_hash FROM users WHERE id = :id LIMIT 1');
            $uStmt->execute([':id' => $actorId]);
            $hash = (string) ($uStmt->fetchColumn() ?: '');
            if ($adminPw === '' || !Security::verifyPassword($adminPw, $hash)) {
                throw new RuntimeException('Administrator password confirmation failed. Destructive recovery aborted.', 403);
            }
        }

        $pitrDatetime = null;
        if ($isPitr) {
            $pitrDatetime = trim((string) ($input['pitr_target_datetime'] ?? ''));
            $pitrDatetime = str_replace('T', ' ', $pitrDatetime);
            if (strlen($pitrDatetime) === 16) {
                $pitrDatetime .= ':00';
            }
            $caps = $this->pitr->getCapabilities();
            if (!$caps['pitr_supported']) {
                throw new RuntimeException('Point-in-Time Recovery cannot run: ' . implode(' ', $caps['missing_requirements']), 422);
            }
            if (preg_match('/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/', $pitrDatetime) !== 1) {
                throw new RuntimeException('Valid PITR target datetime (YYYY-MM-DD HH:MM:SS) is required.', 422);
            }
        }

        // 1. Verify backup exists and passes full integrity checks BEFORE touching any database!
        $backupJob = $this->backups->getBackupById($backupJobId);
        $verifyRes = $this->backups->verifyBackup($backupJobId, $actorId, $actorRole, $ip);
        if (($verifyRes['verification_status'] ?? 'Failed') !== 'Passed') {
            throw new RuntimeException('Selected backup failed integrity verification. Recovery aborted to prevent corruption.', 422);
        }

        $settings = (new BackupScheduleService())->getSettingsMap();
        $liveDb = (string) Env::get('DB_DATABASE', 'aqoonlearn_db');
        $stagingPrefix = preg_replace('/[^a-zA-Z0-9_]/', '', (string) ($settings['staging_db_prefix'] ?? 'aqoonlearn_recovery_staging_')) ?: 'aqoonlearn_recovery_staging_';
        $targetDb = $isLiveDb ? $liveDb : ($mode === 'files_only' ? $liveDb : ($stagingPrefix . date('Ymd_His')));

        // Check custom valid staging DB name if explicitly supplied
        if (!$isLiveDb && $mode !== 'files_only' && !empty($input['target_database'])) {
            $cand = preg_replace('/[^a-zA-Z0-9_]/', '', (string) $input['target_database']);
            if ($cand !== '' && $cand !== $liveDb) {
                $targetDb = $cand;
            }
        }

        // 2. Create automatic pre-restore safety snapshot before live overwrite
        $safetyBackupId = null;
        if (($isLiveDb || $mode === 'files_only') && (($settings['auto_pre_restore_snapshot'] ?? '1') === '1')) {
            $safety = $this->backups->createBackup([
                'backup_scope' => $mode === 'files_only' ? 'files' : 'full',
                'job_type' => 'pre_restore_safety',
                'compress' => true,
                'encrypt' => true,
                'verify' => true,
            ], $actorId, $actorRole, $ip);
            $safetyBackupId = (int) ($safety['id'] ?? 0);
        }

        $recoveryUuid = BackupService::generateUuidV4();
        $pdo->prepare(
            "INSERT INTO backup_recovery_jobs
             (recovery_uuid, backup_job_id, recovery_point_id, recovery_mode, target_database, pitr_target_datetime,
              restore_files, pre_restore_backup_id, confirmation_phrase, status, initiated_by, started_at)
             VALUES (:ruuid, :bjid, :rpid, :rm, :tdb, :pdt, :rf, :prb, :cp, 'Running', :ib, NOW())"
        )->execute([
            ':ruuid' => $recoveryUuid,
            ':bjid' => $backupJobId,
            ':rpid' => !empty($input['recovery_point_id']) ? (int) $input['recovery_point_id'] : null,
            ':rm' => $mode,
            ':tdb' => $targetDb,
            ':pdt' => $pitrDatetime,
            ':rf' => $restoreFiles ? 1 : 0,
            ':prb' => $safetyBackupId,
            ':cp' => $phrase,
            ':ib' => $actorId,
        ]);
        $recoveryId = (int) $pdo->lastInsertId();

        $stepCounter = 0;
        $bufferedLogs = [];
        $logStep = function (string $level, string $phase, string $msg, array $ctx = []) use ($pdo, $recoveryId, &$stepCounter, &$bufferedLogs): void {
            $stepCounter++;
            $entry = ['step' => $stepCounter, 'level' => $level, 'phase' => $phase, 'message' => $msg, 'context' => !empty($ctx) ? json_encode($ctx) : null];
            $bufferedLogs[] = $entry;
            try {
                $pdo->prepare(
                    'INSERT INTO backup_recovery_logs (recovery_job_id, step_order, log_level, phase, message, context_json)
                     VALUES (:rid, :so, :ll, :ph, :msg, :ctx)'
                )->execute([
                    ':rid' => $recoveryId, ':so' => $stepCounter, ':ll' => $level, ':ph' => $phase, ':msg' => $msg, ':ctx' => $entry['context'],
                ]);
            } catch (Throwable) {
                // Buffered for post-live-restore persistence
            }
        };

        $tmpCleanup = [];
        $tablesRestored = 0;
        $filesRestored = 0;

        try {
            $logStep('INFO', 'precheck', "Backup #{$backupJobId} verified cleanly (SHA-256 & AES-256-GCM OK). Mode={$mode}, Target={$targetDb}.");
            if ($safetyBackupId !== null) {
                $logStep('INFO', 'safety_snapshot', "Automatic pre-restore safety backup #{$safetyBackupId} created before live modifications.");
            }

            // Snapshot all 12 backup_* metadata tables before live DB overwrite so backup history, files, schedules, and current recovery logs survive intact
            $vaultMetaBackupSql = null;
            if ($isLiveDb) {
                $vaultMetaBackupSql = sys_get_temp_dir() . DIRECTORY_SEPARATOR . 'rec_vault_meta_' . bin2hex(random_bytes(5)) . '.sql';
                $tmpCleanup[] = $vaultMetaBackupSql;
                $this->dumpVaultMetadataTables($liveDb, $vaultMetaBackupSql);
            }

            $dbArtifact = null;
            $mediaArtifact = null;
            foreach ($backupJob['files'] as $f) {
                if ($f['artifact_type'] === 'database_dump') $dbArtifact = $f;
                if ($f['artifact_type'] === 'media_archive') $mediaArtifact = $f;
            }

            // 3. DATABASE RESTORE
            if ($mode !== 'files_only') {
                if (!$dbArtifact) {
                    throw new RuntimeException('Selected backup does not contain a database SQL dump artifact.', 422);
                }

                $vaultDbPath = dirname(__DIR__, 3) . DIRECTORY_SEPARATOR . str_replace('/', DIRECTORY_SEPARATOR, (string) $dbArtifact['relative_path']);
                $sqlGzOrPlain = $vaultDbPath;
                if ((int) $dbArtifact['is_encrypted'] === 1) {
                    $decOut = sys_get_temp_dir() . DIRECTORY_SEPARATOR . 'rec_dec_' . bin2hex(random_bytes(5)) . ((int) $dbArtifact['is_compressed'] === 1 ? '.sql.gz' : '.sql');
                    $tmpCleanup[] = $decOut;
                    $logStep('INFO', 'decrypt', "Decrypting SQL backup artifact {$dbArtifact['file_name']}.");
                    BackupCryptoService::decryptFile($vaultDbPath, $decOut);
                    $sqlGzOrPlain = $decOut;
                }

                $sqlFile = $sqlGzOrPlain;
                if ((int) $dbArtifact['is_compressed'] === 1) {
                    $plainSql = sys_get_temp_dir() . DIRECTORY_SEPARATOR . 'rec_sql_' . bin2hex(random_bytes(5)) . '.sql';
                    $tmpCleanup[] = $plainSql;
                    $logStep('INFO', 'decompress', 'Decompressing gzip SQL stream.');
                    $this->gunzipToFile($sqlGzOrPlain, $plainSql);
                    $sqlFile = $plainSql;
                }

                // Rewrite CREATE DATABASE / USE statements if restoring into an isolated staging DB
                if (!$isLiveDb) {
                    $logStep('INFO', 'staging_prepare', "Creating isolated staging database '{$targetDb}'.");
                    $pdo->exec("CREATE DATABASE IF NOT EXISTS `{$targetDb}` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci");
                    $this->stripDatabaseStatementsForStaging($sqlFile, (string) $backupJob['database_name'], $targetDb);
                }

                $logStep('INFO', 'sql_import', "Importing SQL snapshot into '{$targetDb}'.");
                $this->importSqlFile($targetDb, $sqlFile);

                // Re-preserve operational backup/recovery metadata tables + buffered recovery logs on live DB restore
                if ($isLiveDb && $vaultMetaBackupSql !== null && is_file($vaultMetaBackupSql)) {
                    $this->importSqlFile($targetDb, $vaultMetaBackupSql);
                    $this->persistBufferedLogs($recoveryId, $bufferedLogs);
                }

                // 4. GENUINE PITR BINLOG REPLAY IF REQUESTED
                if ($isPitr && $pitrDatetime !== null) {
                    $pitrRes = $this->pitr->replayBinlogs(
                        $targetDb,
                        $backupJob['binlog_file'] ? (string) $backupJob['binlog_file'] : null,
                        $backupJob['binlog_position'] !== null ? (int) $backupJob['binlog_position'] : null,
                        $pitrDatetime,
                        $logStep
                    );
                    $logStep('INFO', 'pitr_complete', 'Replayed binary log(s): ' . implode(', ', $pitrRes['replayed_binlogs']));
                }

                $tablesRestored = (int) $pdo->query("SELECT COUNT(*) FROM information_schema.tables WHERE table_schema = " . $pdo->quote($targetDb))->fetchColumn();
                if ($tablesRestored <= 0) {
                    throw new RuntimeException("Verification failed: target database '{$targetDb}' contains zero tables after restore.", 500);
                }
                $logStep('INFO', 'db_verify', "Database restore verified: {$tablesRestored} table(s) active in '{$targetDb}'.");
            }

            // 5. COORDINATED MEDIA / FILE RESTORE
            if ($restoreFiles && $mediaArtifact) {
                $vaultMediaPath = dirname(__DIR__, 3) . DIRECTORY_SEPARATOR . str_replace('/', DIRECTORY_SEPARATOR, (string) $mediaArtifact['relative_path']);
                $tarGz = $vaultMediaPath;
                if ((int) $mediaArtifact['is_encrypted'] === 1) {
                    $decMedia = sys_get_temp_dir() . DIRECTORY_SEPARATOR . 'rec_media_' . bin2hex(random_bytes(5)) . '.tar.gz';
                    $tmpCleanup[] = $decMedia;
                    $logStep('INFO', 'media_decrypt', "Decrypting media archive {$mediaArtifact['file_name']}.");
                    BackupCryptoService::decryptFile($vaultMediaPath, $decMedia);
                    $tarGz = $decMedia;
                }

                $logStep('INFO', 'media_restore', $isLiveDb || $mode === 'files_only' ? 'Restoring media files to backend/public/uploads/.' : 'Validating media archive extraction in staging mode (production uploads untouched).');
                $mediaRestore = $this->files->restoreMediaArchive($tarGz, !$isLiveDb && $mode !== 'files_only');
                $filesRestored = (int) ($mediaRestore['files_restored'] ?? 0);
                $logStep('INFO', 'media_verify', "Media restore verification completed ({$filesRestored} file(s) validated/restored).");
            }

            $summary = "Verified {$tablesRestored} table(s) in {$targetDb} and {$filesRestored} file(s).";
            $pdo->prepare(
                "UPDATE backup_recovery_jobs
                 SET status = 'Completed', tables_restored = :tr, files_restored = :fr,
                     verification_passed = 1, verification_summary = :vs, completed_at = NOW()
                 WHERE id = :id"
            )->execute([
                ':tr' => $tablesRestored, ':fr' => $filesRestored, ':vs' => $summary, ':id' => $recoveryId,
            ]);

            $pdo->prepare(
                "INSERT INTO backup_alerts (alert_type, severity, title, message, related_job_id, is_resolved, resolved_by, resolved_at)
                 VALUES ('recovery_event', 'info', :t, :m, :jid, 1, :rb, NOW())"
            )->execute([
                ':t' => "Recovery Completed ({$mode} -> {$targetDb})",
                ':m' => $summary,
                ':jid' => $backupJobId,
                ':rb' => $actorId,
            ]);

            ActivityLogService::log($actorId, $actorRole, 'RECOVERY_COMPLETED', "Executed {$mode} recovery from backup #{$backupJobId} into {$targetDb}.", 'backup_recovery', $recoveryId, 'Completed', $ip);
            return $this->getRecoveryJob($recoveryId);
        } catch (Throwable $e) {
            $logStep('ERROR', 'failed', $e->getMessage());
            try {
                $pdo->prepare("UPDATE backup_recovery_jobs SET status = 'Failed', error_message = :err, completed_at = NOW() WHERE id = :id")
                    ->execute([':err' => substr($e->getMessage(), 0, 1000), ':id' => $recoveryId]);
            } catch (Throwable) {
            }
            ActivityLogService::log($actorId, $actorRole, 'RECOVERY_FAILED', "Recovery #{$recoveryId} failed: {$e->getMessage()}", 'backup_recovery', $recoveryId, 'Failed', $ip);
            throw $e;
        } finally {
            foreach ($tmpCleanup as $f) {
                if (is_file($f)) {
                    @unlink($f);
                }
            }
        }
    }

    public function dropStagingDatabase(string $dbName, int $actorId, string $actorRole, string $ip): void
    {
        $liveDb = (string) Env::get('DB_DATABASE', 'aqoonlearn_db');
        $clean = preg_replace('/[^a-zA-Z0-9_]/', '', $dbName);
        if ($clean === '' || $clean === $liveDb || !str_contains($clean, 'staging')) {
            throw new RuntimeException('Only isolated staging recovery databases can be dropped from this tool.', 422);
        }
        Database::connection()->exec("DROP DATABASE IF EXISTS `{$clean}`");
        ActivityLogService::log($actorId, $actorRole, 'STAGING_DB_DROPPED', "Cleaned up isolated staging database '{$clean}'.", 'database', $clean, 'Completed', $ip);
    }

    private function gunzipToFile(string $gzPath, string $destPath): void
    {
        $gz = gzopen($gzPath, 'rb');
        $out = fopen($destPath, 'wb');
        if (!$gz || !$out) {
            if ($gz) gzclose($gz);
            if ($out) fclose($out);
            throw new RuntimeException('Failed opening gzip streams during recovery.', 500);
        }
        while (!gzeof($gz)) {
            $chunk = gzread($gz, 524288);
            if ($chunk !== false && $chunk !== '') {
                fwrite($out, $chunk);
            }
        }
        gzclose($gz);
        fclose($out);
    }

    private function stripDatabaseStatementsForStaging(string $sqlPath, string $sourceDb, string $stagingDb): void
    {
        $content = (string) file_get_contents($sqlPath);
        $content = str_replace(
            ["CREATE DATABASE /*!32312 IF NOT EXISTS*/ `{$sourceDb}`", "USE `{$sourceDb}`", "`{$sourceDb}`."],
            ["CREATE DATABASE /*!32312 IF NOT EXISTS*/ `{$stagingDb}`", "USE `{$stagingDb}`", "`{$stagingDb}`."],
            $content
        );
        // Strip DEFINER clauses in triggers/views/procs so staging import runs cleanly under standard accounts
        $content = preg_replace('/\/\*\!50013 DEFINER=`[^`]+`@`[^`]+` SQL SECURITY DEFINER \*\//', '', $content) ?? $content;
        $content = preg_replace('/DEFINER=`[^`]+`@`[^`]+`\s+/', '', $content) ?? $content;
        file_put_contents($sqlPath, $content);
    }

    private function importSqlFile(string $targetDb, string $sqlPath): void
    {
        $mysqlCli = BackupBinaryLocator::mysql();
        $dbHost = (string) Env::get('DB_HOST', '127.0.0.1');
        $dbPort = (string) Env::get('DB_PORT', '3306');
        $dbUser = (string) Env::get('DB_USERNAME', 'root');
        $dbPass = (string) Env::get('DB_PASSWORD', '');

        $res = BackupBinaryLocator::runProcess(
            [$mysqlCli, '-h', $dbHost, '-P', $dbPort, '-u', $dbUser, '--default-character-set=utf8mb4', $targetDb],
            $dbPass !== '' ? ['MYSQL_PWD' => $dbPass] : [],
            $sqlPath
        );
        if ($res['exit_code'] !== 0) {
            throw new RuntimeException("SQL restore into '{$targetDb}' failed: " . ($res['stderr'] ?: 'unknown MySQL error'), 500);
        }
    }

    private function dumpVaultMetadataTables(string $dbName, string $outSqlPath): void
    {
        $mysqldump = BackupBinaryLocator::mysqldump();
        $dbHost = (string) Env::get('DB_HOST', '127.0.0.1');
        $dbPort = (string) Env::get('DB_PORT', '3306');
        $dbUser = (string) Env::get('DB_USERNAME', 'root');
        $dbPass = (string) Env::get('DB_PASSWORD', '');

        $metaTables = [
            'backup_storage_locations',
            'backup_retention_policies',
            'backup_schedules',
            'backup_jobs',
            'backup_files',
            'backup_verification_logs',
            'backup_binlog_archives',
            'backup_recovery_points',
            'backup_recovery_jobs',
            'backup_recovery_logs',
            'backup_alerts',
            'backup_settings',
        ];

        $cmd = array_merge(
            [$mysqldump, '-h', $dbHost, '-P', $dbPort, '-u', $dbUser, '--single-transaction', '--default-character-set=utf8mb4', $dbName],
            $metaTables
        );

        $res = BackupBinaryLocator::runProcess(
            $cmd,
            $dbPass !== '' ? ['MYSQL_PWD' => $dbPass] : [],
            null,
            $outSqlPath
        );
        if ($res['exit_code'] !== 0 || !is_file($outSqlPath)) {
            throw new RuntimeException('Failed preserving backup vault metadata before live restore: ' . ($res['stderr'] ?: 'unknown error'), 500);
        }
    }

    private function persistBufferedLogs(int $recoveryId, array $bufferedLogs): void
    {
        $pdo = Database::connection();
        $check = $pdo->prepare('SELECT COUNT(*) FROM backup_recovery_logs WHERE recovery_job_id = :rid AND step_order = :so');
        $ins = $pdo->prepare('INSERT INTO backup_recovery_logs (recovery_job_id, step_order, log_level, phase, message, context_json) VALUES (:rid, :so, :ll, :ph, :msg, :ctx)');
        foreach ($bufferedLogs as $bl) {
            $check->execute([':rid' => $recoveryId, ':so' => $bl['step']]);
            if ((int) $check->fetchColumn() === 0) {
                $ins->execute([
                    ':rid' => $recoveryId, ':so' => $bl['step'], ':ll' => $bl['level'], ':ph' => $bl['phase'], ':msg' => $bl['message'], ':ctx' => $bl['context'],
                ]);
            }
        }
    }
}
