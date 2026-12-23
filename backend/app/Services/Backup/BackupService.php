<?php

declare(strict_types=1);

namespace App\Services\Backup;

use App\Config\Database;
use App\Config\Env;
use App\Services\ActivityLogService;
use PDO;
use RuntimeException;
use Throwable;

/**
 * Core Enterprise Backup Orchestration, Integrity Verification, Retention & Dashboard Service.
 */
final class BackupService
{
    private BackupStorageService $storage;
    private FileBackupService $files;
    private PitrService $pitr;

    public function __construct()
    {
        $this->storage = new BackupStorageService();
        $this->files = new FileBackupService();
        $this->pitr = new PitrService();
    }

    public function getDashboard(): array
    {
        $pdo = Database::connection();
        $stats = $pdo->query(
            "SELECT
                COUNT(*) AS total_backups,
                SUM(CASE WHEN status IN ('Completed', 'Verified') THEN 1 ELSE 0 END) AS successful_backups,
                SUM(CASE WHEN status IN ('Failed', 'VerificationFailed') THEN 1 ELSE 0 END) AS failed_backups,
                SUM(CASE WHEN status = 'Verified' THEN 1 ELSE 0 END) AS verified_backups,
                COALESCE(SUM(compressed_size_bytes), 0) AS total_storage_bytes
             FROM backup_jobs
             WHERE status <> 'Pruned'"
        )->fetch() ?: [];

        $lastSuccess = $pdo->query(
            "SELECT id, job_uuid, job_type, backup_scope, status, verification_status, total_size_bytes, compressed_size_bytes, completed_at, created_at
             FROM backup_jobs WHERE status IN ('Completed', 'Verified') ORDER BY id DESC LIMIT 1"
        )->fetch() ?: null;

        $nextSchedule = $pdo->query(
            'SELECT id, schedule_name, backup_scope, frequency, run_at_time, next_run_at, last_run_at
             FROM backup_schedules WHERE is_enabled = 1 ORDER BY next_run_at ASC LIMIT 1'
        )->fetch() ?: null;

        $recentRecovery = $pdo->query(
            'SELECT id, recovery_uuid, recovery_mode, target_database, status, verification_passed, started_at, completed_at, created_at
             FROM backup_recovery_jobs ORDER BY id DESC LIMIT 10'
        )->fetchAll();

        $alerts = $pdo->query(
            'SELECT * FROM backup_alerts WHERE is_resolved = 0 ORDER BY FIELD(severity, "critical", "warning", "info"), id DESC LIMIT 20'
        )->fetchAll();

        $pitrCaps = $this->pitr->getCapabilities();
        $settings = (new BackupScheduleService())->getSettingsMap();

        return [
            'summary' => [
                'total_backups' => (int) ($stats['total_backups'] ?? 0),
                'successful_backups' => (int) ($stats['successful_backups'] ?? 0),
                'failed_backups' => (int) ($stats['failed_backups'] ?? 0),
                'verified_backups' => (int) ($stats['verified_backups'] ?? 0),
                'total_storage_bytes' => (int) ($stats['total_storage_bytes'] ?? 0),
                'binlog_archives_count' => (int) ($pitrCaps['archived_binlogs_count'] ?? 0),
                'unresolved_alerts_count' => count($alerts),
            ],
            'last_successful_backup' => $lastSuccess,
            'next_scheduled_backup' => $nextSchedule,
            'recent_recoveries' => $recentRecovery,
            'alerts' => $alerts,
            'pitr' => $pitrCaps,
            'settings' => $settings,
            'storage_locations' => $this->storage->listLocations(),
            'schedules' => (new BackupScheduleService())->listSchedules(),
            'retention_policies' => (new BackupScheduleService())->listRetentionPolicies(),
        ];
    }

    public function listBackups(array $query = []): array
    {
        $pdo = Database::connection();
        $where = ['1=1'];
        $params = [];

        if (!empty($query['status'])) {
            $where[] = 'bj.status = :st';
            $params[':st'] = (string) $query['status'];
        }
        if (!empty($query['scope'])) {
            $where[] = 'bj.backup_scope = :sc';
            $params[':sc'] = (string) $query['scope'];
        }
        if (!empty($query['search'])) {
            $where[] = '(bj.job_uuid LIKE :q OR bj.database_name LIKE :q2 OR u.full_name LIKE :q3)';
            $q = '%' . trim((string) $query['search']) . '%';
            $params[':q'] = $q;
            $params[':q2'] = $q;
            $params[':q3'] = $q;
        }

        $stmt = $pdo->prepare(
            'SELECT bj.*, sl.name AS storage_name, sl.storage_type, u.full_name AS triggered_by_name
             FROM backup_jobs bj
             LEFT JOIN backup_storage_locations sl ON sl.id = bj.storage_location_id
             LEFT JOIN users u ON u.id = bj.triggered_by
             WHERE ' . implode(' AND ', $where) . '
             ORDER BY bj.id DESC
             LIMIT 100'
        );
        $stmt->execute($params);
        $jobs = $stmt->fetchAll();

        $fileStmt = $pdo->prepare('SELECT * FROM backup_files WHERE backup_job_id = :jid ORDER BY id ASC');
        foreach ($jobs as &$job) {
            $fileStmt->execute([':jid' => (int) $job['id']]);
            $job['files'] = $fileStmt->fetchAll();
            $job['manifest'] = $job['manifest_json'] ? (json_decode((string) $job['manifest_json'], true) ?: null) : null;
        }
        return $jobs;
    }

    public function getBackupById(int $id): array
    {
        $pdo = Database::connection();
        $stmt = $pdo->prepare(
            'SELECT bj.*, sl.name AS storage_name, sl.storage_type, u.full_name AS triggered_by_name
             FROM backup_jobs bj
             LEFT JOIN backup_storage_locations sl ON sl.id = bj.storage_location_id
             LEFT JOIN users u ON u.id = bj.triggered_by
             WHERE bj.id = :id LIMIT 1'
        );
        $stmt->execute([':id' => $id]);
        $job = $stmt->fetch();
        if (!$job) {
            throw new RuntimeException('Backup job not found.', 404);
        }

        $fStmt = $pdo->prepare('SELECT * FROM backup_files WHERE backup_job_id = :jid ORDER BY id ASC');
        $fStmt->execute([':jid' => $id]);
        $job['files'] = $fStmt->fetchAll();

        $vStmt = $pdo->prepare('SELECT * FROM backup_verification_logs WHERE backup_job_id = :jid ORDER BY id DESC');
        $vStmt->execute([':jid' => $id]);
        $job['verification_logs'] = $vStmt->fetchAll();
        $job['manifest'] = $job['manifest_json'] ? (json_decode((string) $job['manifest_json'], true) ?: null) : null;

        return $job;
    }

    /**
     * Executes a real full, database-only, or files-only backup with compression, encryption, and verification.
     */
    public function createBackup(array $input, ?int $actorId, string $actorRole, string $ip): array
    {
        $pdo = Database::connection();
        $settings = (new BackupScheduleService())->getSettingsMap();

        $scope = (string) ($input['backup_scope'] ?? 'full');
        if (!in_array($scope, ['full', 'database', 'files'], true)) {
            throw new RuntimeException('Invalid backup_scope. Expected full, database, or files.', 422);
        }
        $jobType = (string) ($input['job_type'] ?? 'manual');
        if (!in_array($jobType, ['manual', 'scheduled', 'pre_restore_safety', 'pitr_base'], true)) {
            $jobType = 'manual';
        }

        $compress = array_key_exists('compress', $input) ? (bool) $input['compress'] : (($settings['compression_enabled'] ?? '1') === '1');
        $encrypt = array_key_exists('encrypt', $input) ? (bool) $input['encrypt'] : (($settings['encryption_enabled'] ?? '1') === '1');
        $verify = array_key_exists('verify', $input) ? (bool) $input['verify'] : (($settings['verify_after_backup'] ?? '1') === '1');
        $includeLogs = ($settings['include_storage_logs'] ?? '0') === '1';

        $storageLoc = !empty($input['storage_location_id'])
            ? $this->storage->getLocationRaw((int) $input['storage_location_id'])
            : $this->storage->getDefaultLocation();

        $vaultRoot = ($storageLoc['storage_type'] === 'local')
            ? BackupStorageService::resolveLocalPath((string) $storageLoc['bucket_or_path'])
            : BackupStorageService::resolveLocalPath('storage/backups');

        $uuid = self::generateUuidV4();
        $stamp = date('Ymd_His');
        $jobDir = $vaultRoot . DIRECTORY_SEPARATOR . $stamp . '_' . substr($uuid, 0, 8);
        if (!is_dir($jobDir) && !mkdir($jobDir, 0750, true) && !is_dir($jobDir)) {
            throw new RuntimeException('Unable to create protected backup vault directory.', 500);
        }

        $dbName = (string) Env::get('DB_DATABASE', 'aqoonlearn_db');
        $mysqlVersion = (string) $pdo->query('SELECT VERSION()')->fetchColumn();
        $logBinVar = $pdo->query("SHOW VARIABLES LIKE 'log_bin'")->fetch();
        $binlogOn = strtoupper((string) ($logBinVar['Value'] ?? 'OFF')) === 'ON';

        $binlogFile = null;
        $binlogPos = null;
        if ($binlogOn) {
            try {
                $ms = $pdo->query('SHOW MASTER STATUS')->fetch();
                if ($ms) {
                    $binlogFile = (string) ($ms['File'] ?? '');
                    $binlogPos = (int) ($ms['Position'] ?? 0);
                }
            } catch (Throwable) {
                // Ignore if privilege unavailable
            }
        }

        $pdo->prepare(
            "INSERT INTO backup_jobs
             (job_uuid, job_type, backup_scope, status, schedule_id, storage_location_id, triggered_by,
              mysql_version, binlog_enabled_at_backup, binlog_file, binlog_position, database_name,
              is_compressed, is_encrypted, encryption_algorithm, started_at)
             VALUES (:uuid, :jt, :sc, 'Running', :sid, :slid, :tb, :mv, :blen, :blf, :blp, :dbn, :cmp, :enc, :alg, NOW())"
        )->execute([
            ':uuid' => $uuid,
            ':jt' => $jobType,
            ':sc' => $scope,
            ':sid' => !empty($input['schedule_id']) ? (int) $input['schedule_id'] : null,
            ':slid' => (int) $storageLoc['id'],
            ':tb' => $actorId,
            ':mv' => $mysqlVersion,
            ':blen' => $binlogOn ? 1 : 0,
            ':blf' => $binlogFile,
            ':blp' => $binlogPos,
            ':dbn' => $dbName,
            ':cmp' => $compress ? 1 : 0,
            ':enc' => $encrypt ? 1 : 0,
            ':alg' => $encrypt ? 'aes-256-gcm' : null,
        ]);
        $jobId = (int) $pdo->lastInsertId();

        $totalRawBytes = 0;
        $totalStoredBytes = 0;
        $tablesCount = 0;
        $filesCount = 0;
        $manifest = [
            'job_uuid' => $uuid,
            'created_at' => gmdate('c'),
            'scope' => $scope,
            'database' => $dbName,
            'mysql_version' => $mysqlVersion,
            'binlog_enabled' => $binlogOn,
            'binlog_file' => $binlogFile,
            'binlog_position' => $binlogPos,
            'artifacts' => [],
        ];

        $tmpCleanup = [];

        try {
            // 1. REAL DATABASE DUMP (via mysqldump / mariadb-dump)
            if (in_array($scope, ['full', 'database'], true)) {
                $tablesCount = (int) $pdo->query("SELECT COUNT(*) FROM information_schema.tables WHERE table_schema = " . $pdo->quote($dbName))->fetchColumn();
                $sqlDump = $this->runDatabaseDump($dbName, $binlogOn, $tmpCleanup);
                $rawSqlSize = (int) filesize($sqlDump);
                $totalRawBytes += $rawSqlSize;

                $artifactNameBase = "aqoonlearn_db_{$stamp}.sql";
                $workFile = $sqlDump;
                if ($compress) {
                    $gzPath = $sqlDump . '.gz';
                    $tmpCleanup[] = $gzPath;
                    $this->gzipStreamFile($sqlDump, $gzPath);
                    $workFile = $gzPath;
                    $artifactNameBase .= '.gz';
                }

                $finalFileName = $encrypt ? ($artifactNameBase . '.enc') : $artifactNameBase;
                $destPath = $jobDir . DIRECTORY_SEPARATOR . $finalFileName;
                $relPath = self::toRelativePath($destPath);

                $ivHex = null;
                $tagHex = null;
                if ($encrypt) {
                    $enc = BackupCryptoService::encryptFile($workFile, $destPath);
                    $ivHex = $enc['iv_hex'];
                    $tagHex = $enc['tag_hex'];
                    $sha256 = $enc['sha256'];
                    $storedSize = $enc['size_bytes'];
                } else {
                    copy($workFile, $destPath);
                    $sha256 = hash_file('sha256', $destPath) ?: '';
                    $storedSize = (int) filesize($destPath);
                }

                $remoteKey = trim((string) ($storageLoc['path_prefix'] ?? ''), '/') . '/' . $stamp . '_' . substr($uuid, 0, 8) . '/' . $finalFileName;
                $pushed = $this->storage->pushArtifact($storageLoc, $destPath, $remoteKey);

                $this->recordArtifact($jobId, 'database_dump', $finalFileName, $relPath, (int) $storageLoc['id'], $pushed ? $remoteKey : null, $storedSize, $rawSqlSize, $compress, $encrypt, $ivHex, $tagHex, $sha256, $tablesCount, $pushed);
                $totalStoredBytes += $storedSize;
                $manifest['artifacts'][] = ['type' => 'database_dump', 'file' => $finalFileName, 'sha256' => $sha256, 'tables' => $tablesCount, 'bytes' => $storedSize];
            }

            // 2. REAL COORDINATED MEDIA & UPLOADS ARCHIVE
            if (in_array($scope, ['full', 'files'], true)) {
                $tarGzTmp = sys_get_temp_dir() . DIRECTORY_SEPARATOR . "aqoonlearn_media_{$stamp}_" . bin2hex(random_bytes(3)) . '.tar.gz';
                $tmpCleanup[] = $tarGzTmp;
                $mediaRes = $this->files->createMediaArchive($tarGzTmp, $includeLogs);

                $rawMediaBytes = (int) $mediaRes['uncompressed_bytes'];
                $filesCount = (int) $mediaRes['files_count'];
                $totalRawBytes += $rawMediaBytes;

                $baseName = "aqoonlearn_media_{$stamp}.tar.gz";
                $finalName = $encrypt ? ($baseName . '.enc') : $baseName;
                $destPath = $jobDir . DIRECTORY_SEPARATOR . $finalName;
                $relPath = self::toRelativePath($destPath);

                $ivHex = null;
                $tagHex = null;
                if ($encrypt) {
                    $enc = BackupCryptoService::encryptFile($tarGzTmp, $destPath);
                    $ivHex = $enc['iv_hex'];
                    $tagHex = $enc['tag_hex'];
                    $sha256 = $enc['sha256'];
                    $storedSize = $enc['size_bytes'];
                } else {
                    copy($tarGzTmp, $destPath);
                    $sha256 = hash_file('sha256', $destPath) ?: '';
                    $storedSize = (int) filesize($destPath);
                }

                $remoteKey = trim((string) ($storageLoc['path_prefix'] ?? ''), '/') . '/' . $stamp . '_' . substr($uuid, 0, 8) . '/' . $finalName;
                $pushed = $this->storage->pushArtifact($storageLoc, $destPath, $remoteKey);

                $this->recordArtifact($jobId, 'media_archive', $finalName, $relPath, (int) $storageLoc['id'], $pushed ? $remoteKey : null, $storedSize, $rawMediaBytes, true, $encrypt, $ivHex, $tagHex, $sha256, $filesCount, $pushed);
                $totalStoredBytes += $storedSize;
                $manifest['media_categories'] = $mediaRes['categories'];
                $manifest['artifacts'][] = ['type' => 'media_archive', 'file' => $finalName, 'sha256' => $sha256, 'files' => $filesCount, 'bytes' => $storedSize];
            }

            // Combined aggregate SHA-256 fingerprint
            $aggregateHash = hash('sha256', json_encode($manifest['artifacts']) ?: $uuid);

            $pdo->prepare(
                "UPDATE backup_jobs
                 SET status = 'Completed', tables_count = :tc, files_count = :fc,
                     total_size_bytes = :rb, compressed_size_bytes = :sb,
                     checksum_sha256 = :sha, manifest_json = :mj, completed_at = NOW()
                 WHERE id = :id"
            )->execute([
                ':tc' => $tablesCount,
                ':fc' => $filesCount,
                ':rb' => $totalRawBytes,
                ':sb' => $totalStoredBytes,
                ':sha' => $aggregateHash,
                ':mj' => json_encode($manifest, JSON_UNESCAPED_SLASHES),
                ':id' => $jobId,
            ]);

            // Create Recovery Point record
            $rpType = ($binlogOn && in_array($scope, ['full', 'database'], true)) ? 'pitr_window' : 'full_snapshot';
            $pdo->prepare(
                'INSERT INTO backup_recovery_points (backup_job_id, recovery_type, label, point_timestamp, binlog_start_file, binlog_start_pos, is_consistent, notes)
                 VALUES (:jid, :rt, :lb, NOW(), :bf, :bp, 1, :nt)'
            )->execute([
                ':jid' => $jobId,
                ':rt' => $rpType,
                ':lb' => strtoupper($scope) . ' Snapshot (' . date('Y-m-d H:i:s') . ')',
                ':bf' => $binlogFile,
                ':bp' => $binlogPos,
                ':nt' => $binlogOn ? "Consistent InnoDB base with binary log {$binlogFile}:{$binlogPos}" : 'Consistent full snapshot (log_bin OFF)',
            ]);

            // Mirror cleanly to legacy system_backups table for full backward compatibility
            $pdo->prepare("INSERT INTO system_backups (backup_name, backup_path, backup_size, backup_status, created_by) VALUES (:bn, :bp, :bs, 'Completed', :cb)")
                ->execute([
                    ':bn' => "aqoonlearn_{$scope}_{$stamp}" . ($encrypt ? '.enc' : ''),
                    ':bp' => self::toRelativePath($jobDir),
                    ':bs' => round($totalStoredBytes / 1024, 2) . ' KB',
                    ':cb' => $actorId,
                ]);

            // Verify immediately after backup if enabled
            if ($verify) {
                $this->verifyBackup($jobId, $actorId, $actorRole, $ip);
            }

            // Enforce retention policy for scheduled/manual runs (never prune safety snapshots here)
            if ($jobType !== 'pre_restore_safety') {
                $this->enforceRetentionPolicy();
            }

            ActivityLogService::log($actorId, $actorRole, 'BACKUP_CREATED', "Created {$scope} backup #{$jobId} ({$filesCount} files, {$tablesCount} tables).", 'backup_job', $jobId, 'Completed', $ip);
            return $this->getBackupById($jobId);
        } catch (Throwable $e) {
            $pdo->prepare("UPDATE backup_jobs SET status = 'Failed', verification_status = 'Failed', error_message = :err, completed_at = NOW() WHERE id = :id")
                ->execute([':err' => substr($e->getMessage(), 0, 1000), ':id' => $jobId]);
            $pdo->prepare("INSERT INTO backup_alerts (alert_type, severity, title, message, related_job_id) VALUES ('backup_failed', 'critical', :t, :m, :jid)")
                ->execute([':t' => "Backup Job #{$jobId} Failed", ':m' => $e->getMessage(), ':jid' => $jobId]);
            ActivityLogService::log($actorId, $actorRole, 'BACKUP_FAILED', "Backup job #{$jobId} failed: {$e->getMessage()}", 'backup_job', $jobId, 'Failed', $ip);
            throw $e;
        } finally {
            foreach ($tmpCleanup as $f) {
                if (is_file($f)) {
                    @unlink($f);
                }
            }
        }
    }

    /**
     * Genuine multi-stage backup integrity verification:
     * 1) Local file existence, 2) SHA-256 verification, 3) AES-256-GCM chunk tag verification, 4) gzip/tar.gz readability.
     */
    public function verifyBackup(int $jobId, ?int $actorId = null, string $actorRole = 'system', string $ip = '127.0.0.1'): array
    {
        $pdo = Database::connection();
        $job = $this->getBackupById($jobId);
        $files = $job['files'] ?? [];
        if (empty($files)) {
            throw new RuntimeException('Backup job has no archived artifacts to verify.', 422);
        }

        $allPassed = true;
        $logs = [];

        foreach ($files as $f) {
            $fullPath = dirname(__DIR__, 3) . DIRECTORY_SEPARATOR . str_replace('/', DIRECTORY_SEPARATOR, (string) $f['relative_path']);
            $expectedSha = (string) $f['sha256_checksum'];
            $actualSha = is_file($fullPath) ? (hash_file('sha256', $fullPath) ?: '') : '';

            // Check 1: SHA-256 Checksum match
            $shaOk = is_file($fullPath) && hash_equals($expectedSha, $actualSha);
            $this->logVerification($jobId, 'checksum', $shaOk ? 'Passed' : 'Failed', $expectedSha, $actualSha, $shaOk ? "SHA-256 verified for {$f['file_name']}" : "Checksum mismatch or missing file {$f['file_name']}", $actorId);
            $logs[] = ['type' => 'checksum', 'file' => $f['file_name'], 'passed' => $shaOk];
            if (!$shaOk) {
                $allPassed = false;
                continue;
            }

            // Check 2: AES-256-GCM authentication tag verification & Archive readability
            $tmpWork = null;
            try {
                if ((int) $f['is_encrypted'] === 1) {
                    $decRes = BackupCryptoService::verifyEncryptedFile($fullPath);
                    $this->logVerification($jobId, 'decrypt_test', 'Passed', null, null, "AES-256-GCM authenticated {$decRes['chunks_verified']} chunk(s) ({$decRes['plaintext_bytes']} plaintext bytes) for {$f['file_name']}", $actorId);
                    $logs[] = ['type' => 'decrypt_test', 'file' => $f['file_name'], 'passed' => true];

                    $tmpWork = sys_get_temp_dir() . DIRECTORY_SEPARATOR . 'verify_' . bin2hex(random_bytes(4)) . '_' . preg_replace('/\.enc$/i', '', (string) $f['file_name']);
                    BackupCryptoService::decryptFile($fullPath, $tmpWork);
                } else {
                    $tmpWork = $fullPath;
                }

                if ($f['artifact_type'] === 'media_archive') {
                    $readRes = $this->files->verifyArchiveReadability($tmpWork);
                    $this->logVerification($jobId, 'archive_integrity', 'Passed', null, null, "Verified media archive readability ({$readRes['entries']} entries).", $actorId);
                    $logs[] = ['type' => 'archive_integrity', 'file' => $f['file_name'], 'passed' => true];
                } elseif ($f['artifact_type'] === 'database_dump') {
                    $sqlHeader = $this->readSqlHeaderSample($tmpWork, (int) $f['is_compressed'] === 1);
                    $validSql = str_contains($sqlHeader, 'CREATE TABLE') || str_contains($sqlHeader, 'MySQL dump') || str_contains($sqlHeader, 'MariaDB dump');
                    $this->logVerification($jobId, 'sql_parse', $validSql ? 'Passed' : 'Failed', null, null, $validSql ? 'SQL dump header & DDL structure verified.' : 'SQL dump header invalid.', $actorId);
                    $logs[] = ['type' => 'sql_parse', 'file' => $f['file_name'], 'passed' => $validSql];
                    if (!$validSql) {
                        $allPassed = false;
                    }
                }
            } catch (Throwable $e) {
                $allPassed = false;
                $this->logVerification($jobId, 'archive_integrity', 'Failed', null, null, $e->getMessage(), $actorId);
                $logs[] = ['type' => 'archive_integrity', 'file' => $f['file_name'], 'passed' => false, 'error' => $e->getMessage()];
            } finally {
                if ($tmpWork !== null && $tmpWork !== $fullPath && is_file($tmpWork)) {
                    @unlink($tmpWork);
                }
            }
        }

        $nextStatus = $allPassed ? 'Verified' : 'VerificationFailed';
        $nextVer = $allPassed ? 'Passed' : 'Failed';
        $pdo->prepare('UPDATE backup_jobs SET status = :st, verification_status = :vs, verified_at = NOW() WHERE id = :id')
            ->execute([':st' => $nextStatus, ':vs' => $nextVer, ':id' => $jobId]);

        if (!$allPassed) {
            $pdo->prepare("INSERT INTO backup_alerts (alert_type, severity, title, message, related_job_id) VALUES ('verification_failed', 'critical', :t, :m, :jid)")
                ->execute([':t' => "Verification Failed for Backup #{$jobId}", ':m' => 'One or more backup integrity checks failed. Do not rely on this backup for production restore.', ':jid' => $jobId]);
        }

        ActivityLogService::log($actorId, $actorRole, 'BACKUP_VERIFIED', "Verification {$nextVer} for backup job #{$jobId}.", 'backup_job', $jobId, $nextVer, $ip);
        return ['backup_job_id' => $jobId, 'verification_status' => $nextVer, 'checks' => $logs];
    }

    /**
     * Streams a decrypted (or raw encrypted) backup artifact securely to an authorized administrator.
     */
    public function streamDownload(int $jobId, ?int $fileId, bool $rawEncrypted, int $actorId, string $actorRole, string $ip): never
    {
        $job = $this->getBackupById($jobId);
        $files = $job['files'] ?? [];
        if (empty($files)) {
            throw new RuntimeException('No downloadable files attached to this backup.', 404);
        }
        $target = $files[0];
        if ($fileId !== null && $fileId > 0) {
            foreach ($files as $f) {
                if ((int) $f['id'] === $fileId) {
                    $target = $f;
                    break;
                }
            }
        }

        $fullPath = dirname(__DIR__, 3) . DIRECTORY_SEPARATOR . str_replace('/', DIRECTORY_SEPARATOR, (string) $target['relative_path']);
        if (!is_file($fullPath)) {
            throw new RuntimeException('Backup file not found on server vault.', 404);
        }

        $tmpDec = null;
        $servePath = $fullPath;
        $downloadName = (string) $target['file_name'];

        if ((int) $target['is_encrypted'] === 1 && !$rawEncrypted) {
            $tmpDec = sys_get_temp_dir() . DIRECTORY_SEPARATOR . 'dl_' . bin2hex(random_bytes(6));
            BackupCryptoService::decryptFile($fullPath, $tmpDec);
            $servePath = $tmpDec;
            $downloadName = preg_replace('/\.enc$/i', '', $downloadName) ?: $downloadName;
        }

        ActivityLogService::log($actorId, $actorRole, 'BACKUP_DOWNLOADED', "Downloaded backup artifact '{$downloadName}' from job #{$jobId}.", 'backup_job', $jobId, 'Completed', $ip);

        header('Content-Type: application/octet-stream');
        header('Content-Disposition: attachment; filename="' . preg_replace('/[^a-zA-Z0-9._-]/', '_', $downloadName) . '"');
        header('Content-Length: ' . (string) filesize($servePath));
        readfile($servePath);

        if ($tmpDec !== null && is_file($tmpDec)) {
            @unlink($tmpDec);
        }
        exit;
    }

    public function resolveAlert(int $alertId, int $actorId, string $actorRole, string $ip): void
    {
        Database::connection()->prepare('UPDATE backup_alerts SET is_resolved = 1, resolved_by = :rb, resolved_at = NOW() WHERE id = :id')
            ->execute([':rb' => $actorId, ':id' => $alertId]);
        ActivityLogService::log($actorId, $actorRole, 'BACKUP_ALERT_RESOLVED', "Resolved backup alert #{$alertId}.", 'backup_alert', $alertId, 'Completed', $ip);
    }

    public function deleteBackup(int $jobId, int $actorId, string $actorRole, string $ip): void
    {
        $job = $this->getBackupById($jobId);
        foreach ($job['files'] as $f) {
            $full = dirname(__DIR__, 3) . DIRECTORY_SEPARATOR . str_replace('/', DIRECTORY_SEPARATOR, (string) $f['relative_path']);
            if (is_file($full)) {
                @unlink($full);
                @rmdir(dirname($full));
            }
        }
        Database::connection()->prepare("UPDATE backup_jobs SET status = 'Pruned' WHERE id = :id")->execute([':id' => $jobId]);
        ActivityLogService::log($actorId, $actorRole, 'BACKUP_DELETED', "Removed backup archive #{$jobId} ({$job['job_uuid']}).", 'backup_job', $jobId, 'Completed', $ip);
    }

    private function runDatabaseDump(string $dbName, bool $includeMasterData, array &$tmpCleanup): string
    {
        $mysqldump = BackupBinaryLocator::mysqldump();
        $dbHost = (string) Env::get('DB_HOST', '127.0.0.1');
        $dbPort = (string) Env::get('DB_PORT', '3306');
        $dbUser = (string) Env::get('DB_USERNAME', 'root');
        $dbPass = (string) Env::get('DB_PASSWORD', '');

        $outSql = sys_get_temp_dir() . DIRECTORY_SEPARATOR . 'aqoon_dump_' . bin2hex(random_bytes(6)) . '.sql';
        $tmpCleanup[] = $outSql;

        $cmd = [
            $mysqldump,
            '-h', $dbHost,
            '-P', $dbPort,
            '-u', $dbUser,
            '--single-transaction',
            '--routines',
            '--triggers',
            '--events',
            '--hex-blob',
            '--default-character-set=utf8mb4',
        ];
        if ($includeMasterData) {
            $cmd[] = '--master-data=2';
        }
        $cmd[] = $dbName;

        $res = BackupBinaryLocator::runProcess(
            $cmd,
            $dbPass !== '' ? ['MYSQL_PWD' => $dbPass] : [],
            null,
            $outSql
        );
        if ($res['exit_code'] !== 0 || !is_file($outSql) || filesize($outSql) < 100) {
            throw new RuntimeException('mysqldump failed: ' . ($res['stderr'] ?: 'Empty or incomplete SQL dump produced.'), 500);
        }
        return $outSql;
    }

    private function gzipStreamFile(string $srcPath, string $dstGzPath): void
    {
        $in = fopen($srcPath, 'rb');
        $gz = gzopen($dstGzPath, 'wb6');
        if (!$in || !$gz) {
            if ($in) fclose($in);
            if ($gz) gzclose($gz);
            throw new RuntimeException('Failed opening gzip streams for database backup.', 500);
        }
        while (!feof($in)) {
            $buf = fread($in, 524288);
            if ($buf !== false && $buf !== '') {
                gzwrite($gz, $buf);
            }
        }
        fclose($in);
        gzclose($gz);
    }

    private function readSqlHeaderSample(string $path, bool $isGzip): string
    {
        if ($isGzip) {
            $gz = @gzopen($path, 'rb');
            if (!$gz) return '';
            $sample = gzread($gz, 8192) ?: '';
            gzclose($gz);
            return $sample;
        }
        $fh = @fopen($path, 'rb');
        if (!$fh) return '';
        $sample = fread($fh, 8192) ?: '';
        fclose($fh);
        return $sample;
    }

    private function recordArtifact(
        int $jobId,
        string $type,
        string $fileName,
        string $relPath,
        int $storageId,
        ?string $remoteKey,
        int $storedSize,
        int $rawSize,
        bool $compressed,
        bool $encrypted,
        ?string $ivHex,
        ?string $tagHex,
        string $sha256,
        int $itemCount,
        bool $existsRemotely
    ): void {
        Database::connection()->prepare(
            'INSERT INTO backup_files
             (backup_job_id, artifact_type, file_name, relative_path, storage_location_id, remote_object_key, size_bytes, uncompressed_bytes, is_compressed, is_encrypted, encryption_iv, encryption_tag, sha256_checksum, file_count, exists_locally, exists_remotely)
             VALUES (:jid, :at, :fn, :rp, :sl, :rk, :sb, :ub, :cmp, :enc, :iv, :tag, :sha, :fc, 1, :er)'
        )->execute([
            ':jid' => $jobId,
            ':at' => $type,
            ':fn' => $fileName,
            ':rp' => $relPath,
            ':sl' => $storageId,
            ':rk' => $remoteKey,
            ':sb' => $storedSize,
            ':ub' => $rawSize,
            ':cmp' => $compressed ? 1 : 0,
            ':enc' => $encrypted ? 1 : 0,
            ':iv' => $ivHex,
            ':tag' => $tagHex,
            ':sha' => $sha256,
            ':fc' => $itemCount,
            ':er' => $existsRemotely ? 1 : 0,
        ]);
    }

    private function logVerification(int $jobId, string $type, string $status, ?string $exp, ?string $act, string $details, ?int $userId): void
    {
        Database::connection()->prepare(
            'INSERT INTO backup_verification_logs (backup_job_id, verification_type, status, expected_checksum, actual_checksum, details, verified_by)
             VALUES (:jid, :vt, :st, :exp, :act, :det, :vb)'
        )->execute([
            ':jid' => $jobId,
            ':vt' => $type,
            ':st' => $status,
            ':exp' => $exp,
            ':act' => $act,
            ':det' => $details,
            ':vb' => $userId,
        ]);
    }

    private function enforceRetentionPolicy(): void
    {
        $pdo = Database::connection();
        $pol = $pdo->query('SELECT * FROM backup_retention_policies WHERE is_default = 1 LIMIT 1')->fetch();
        if (!$pol || (int) $pol['auto_prune'] !== 1) {
            return;
        }
        $maxKeep = max(3, (int) ($pol['max_total_archives'] ?? 30));
        $jobs = $pdo->query(
            "SELECT id FROM backup_jobs WHERE status IN ('Completed', 'Verified') AND job_type <> 'pre_restore_safety' ORDER BY id DESC"
        )->fetchAll(PDO::FETCH_COLUMN);

        if (count($jobs) > $maxKeep) {
            $toPrune = array_slice($jobs, $maxKeep);
            foreach ($toPrune as $oldId) {
                $this->deleteBackup((int) $oldId, 0, 'retention_policy', '127.0.0.1');
            }
        }
    }

    private static function toRelativePath(string $absPath): string
    {
        $backendRoot = str_replace('\\', '/', dirname(__DIR__, 3)) . '/';
        $norm = str_replace('\\', '/', $absPath);
        return str_starts_with($norm, $backendRoot) ? substr($norm, strlen($backendRoot)) : $norm;
    }

    public static function generateUuidV4(): string
    {
        $data = random_bytes(16);
        $data[6] = chr((ord($data[6]) & 0x0f) | 0x40);
        $data[8] = chr((ord($data[8]) & 0x3f) | 0x80);
        return vsprintf('%s%s-%s-%s-%s-%s%s%s', str_split(bin2hex($data), 4));
    }
}
