<?php

declare(strict_types=1);

namespace App\Services\Backup;

use App\Config\Database;
use App\Config\Env;
use App\Services\ActivityLogService;
use RuntimeException;

/**
 * Genuine MySQL / MariaDB Binary Log & Point-in-Time Recovery (PITR) Service.
 * Inspects real server variables, never simulates PITR when log_bin is OFF,
 * archives completed binary logs safely, and replays binlog windows via mysqlbinlog.
 */
final class PitrService
{
    public function getCapabilities(): array
    {
        $pdo = Database::connection();
        $version = (string) $pdo->query('SELECT VERSION()')->fetchColumn();

        $vars = [];
        $rows = $pdo->query(
            "SHOW GLOBAL VARIABLES WHERE Variable_name IN ('log_bin','binlog_format','server_id','log_bin_basename','datadir','expire_logs_days','binlog_expire_logs_seconds')"
        )->fetchAll();
        foreach ($rows as $r) {
            $vars[(string) ($r['Variable_name'] ?? '')] = $r['Value'] ?? null;
        }

        $logBinOn = strtoupper((string) ($vars['log_bin'] ?? 'OFF')) === 'ON';
        $binlogCli = BackupBinaryLocator::mysqlbinlog();
        $mysqldumpCli = null;
        try {
            $mysqldumpCli = BackupBinaryLocator::mysqldump();
        } catch (RuntimeException) {
            $mysqldumpCli = null;
        }

        $missing = [];
        if (!$logBinOn) {
            $missing[] = 'MySQL/MariaDB binary logging is disabled (log_bin = OFF). Enable log-bin=mysql-bin in my.ini / my.cnf and restart MariaDB/MySQL.';
        }
        if ($binlogCli === null) {
            $missing[] = 'mysqlbinlog / mariadb-binlog CLI tool was not found on the server.';
        }
        if (strtoupper((string) ($vars['binlog_format'] ?? '')) === 'STATEMENT') {
            $missing[] = 'binlog_format=ROW (or MIXED) is strongly recommended for deterministic PITR replay.';
        }

        $activeLogs = [];
        $masterStatus = null;
        if ($logBinOn) {
            try {
                $activeLogs = $pdo->query('SHOW BINARY LOGS')->fetchAll();
                $masterStatus = $pdo->query('SHOW MASTER STATUS')->fetch() ?: null;
            } catch (\Throwable) {
                $activeLogs = [];
            }
        }

        $archivedCount = (int) $pdo->query('SELECT COUNT(*) FROM backup_binlog_archives')->fetchColumn();
        $recoveryPoints = $pdo->query(
            'SELECT rp.*, bj.job_uuid, bj.status AS backup_status, bj.binlog_file AS job_binlog_file, bj.binlog_position AS job_binlog_pos
             FROM backup_recovery_points rp
             INNER JOIN backup_jobs bj ON bj.id = rp.backup_job_id
             WHERE bj.status IN ("Completed", "Verified")
             ORDER BY rp.point_timestamp DESC LIMIT 30'
        )->fetchAll();

        $archivedLogs = $pdo->query(
            'SELECT id, binlog_filename, server_id, file_size_bytes, first_event_at, last_event_at, start_position, end_position, is_compressed, is_encrypted, sha256_checksum, archived_at
             FROM backup_binlog_archives ORDER BY id DESC LIMIT 50'
        )->fetchAll();

        $pitrSupported = $logBinOn && $binlogCli !== null;

        return [
            'pitr_supported' => $pitrSupported,
            'mysql_version' => $version,
            'log_bin' => $logBinOn ? 'ON' : 'OFF',
            'binlog_format' => (string) ($vars['binlog_format'] ?? 'UNKNOWN'),
            'server_id' => (string) ($vars['server_id'] ?? ''),
            'log_bin_basename' => (string) ($vars['log_bin_basename'] ?? ''),
            'datadir' => (string) ($vars['datadir'] ?? ''),
            'mysqlbinlog_path' => $binlogCli,
            'mysqldump_path' => $mysqldumpCli,
            'active_binary_logs' => $activeLogs,
            'master_status' => $masterStatus,
            'archived_binlogs_count' => $archivedCount,
            'archived_binlogs' => $archivedLogs,
            'recovery_points' => $recoveryPoints,
            'missing_requirements' => $missing,
            'setup_instructions' => [
                'xampp_config_file' => 'A:\\xampp\\mysql\\bin\\my.ini (or /etc/my.cnf on Linux)',
                'required_directives' => [
                    '[mysqld]',
                    'log-bin=mysql-bin',
                    'binlog_format=ROW',
                    'server-id=1',
                    'expire_logs_days=14',
                    'sync_binlog=1',
                ],
                'steps' => [
                    'Open A:\\xampp\\mysql\\bin\\my.ini under the [mysqld] section.',
                    'Uncomment log-bin=mysql-bin and add binlog_format=ROW, expire_logs_days=14, sync_binlog=1.',
                    'Restart the MySQL / MariaDB service from the XAMPP Control Panel.',
                    'Verify SHOW VARIABLES LIKE "log_bin" returns ON, then take a new full base backup.',
                ],
            ],
        ];
    }

    /**
     * Genuine MySQL binary log rotation & archival. Never simulates if log_bin is OFF.
     */
    public function archiveBinaryLogs(int $actorId, string $actorRole, string $ip, bool $encrypt = true): array
    {
        $caps = $this->getCapabilities();
        if (!$caps['pitr_supported']) {
            throw new RuntimeException(
                'Cannot archive binary logs: ' . implode(' ', $caps['missing_requirements']),
                422
            );
        }

        $pdo = Database::connection();
        $pdo->exec('FLUSH BINARY LOGS');

        $logs = $pdo->query('SHOW BINARY LOGS')->fetchAll();
        $master = $pdo->query('SHOW MASTER STATUS')->fetch();
        $currentActiveLog = (string) ($master['File'] ?? '');

        $basename = (string) ($caps['log_bin_basename'] ?? '');
        $binlogDir = $basename !== '' ? dirname($basename) : rtrim((string) $caps['datadir'], '/\\');

        $archiveRoot = dirname(__DIR__, 3) . DIRECTORY_SEPARATOR . 'storage' . DIRECTORY_SEPARATOR . 'binlogs';
        if (!is_dir($archiveRoot)) {
            mkdir($archiveRoot, 0750, true);
        }

        $archivedNow = [];
        $skipped = [];
        $existingStmt = $pdo->prepare('SELECT id FROM backup_binlog_archives WHERE binlog_filename = :fn LIMIT 1');

        foreach ($logs as $row) {
            $logName = (string) ($row['Log_name'] ?? '');
            $fileSize = (int) ($row['File_size'] ?? 0);
            if ($logName === '' || $logName === $currentActiveLog) {
                continue; // Do not archive the currently written active binlog; FLUSH BINARY LOGS rotated previous ones
            }

            $existingStmt->execute([':fn' => $logName]);
            if ($existingStmt->fetchColumn()) {
                $skipped[] = $logName;
                continue;
            }

            $srcPath = rtrim($binlogDir, '/\\') . DIRECTORY_SEPARATOR . $logName;
            if (!is_file($srcPath)) {
                throw new RuntimeException("Binary log file '{$srcPath}' could not be accessed by PHP process.", 500);
            }

            $tmpGz = sys_get_temp_dir() . DIRECTORY_SEPARATOR . $logName . '.' . bin2hex(random_bytes(4)) . '.gz';
            $rawContent = file_get_contents($srcPath);
            if ($rawContent === false) {
                throw new RuntimeException("Failed reading binary log '{$logName}'.", 500);
            }
            file_put_contents($tmpGz, gzencode($rawContent, 6));

            $destRel = 'storage/binlogs/' . $logName . ($encrypt ? '.gz.enc' : '.gz');
            $destFull = dirname(__DIR__, 3) . DIRECTORY_SEPARATOR . str_replace('/', DIRECTORY_SEPARATOR, $destRel);

            $ivHex = null;
            $tagHex = null;
            if ($encrypt) {
                $enc = BackupCryptoService::encryptFile($tmpGz, $destFull);
                @unlink($tmpGz);
                $ivHex = $enc['iv_hex'];
                $tagHex = $enc['tag_hex'];
                $sha256 = $enc['sha256'];
            } else {
                rename($tmpGz, $destFull);
                $sha256 = hash_file('sha256', $destFull) ?: '';
            }

            [$firstTs, $lastTs] = $this->extractBinlogTimestamps((string) $caps['mysqlbinlog_path'], $srcPath);

            $pdo->prepare(
                'INSERT INTO backup_binlog_archives
                 (binlog_filename, server_id, file_size_bytes, first_event_at, last_event_at, start_position, end_position, archive_path, is_compressed, is_encrypted, encryption_iv, encryption_tag, sha256_checksum, archived_by)
                 VALUES (:fn, :sid, :sz, :ft, :lt, 4, :ep, :ap, 1, :enc, :iv, :tag, :sha, :ab)'
            )->execute([
                ':fn' => $logName,
                ':sid' => (int) ($caps['server_id'] ?: 1),
                ':sz' => $fileSize,
                ':ft' => $firstTs,
                ':lt' => $lastTs,
                ':ep' => $fileSize,
                ':ap' => $destRel,
                ':enc' => $encrypt ? 1 : 0,
                ':iv' => $ivHex,
                ':tag' => $tagHex,
                ':sha' => $sha256,
                ':ab' => $actorId > 0 ? $actorId : null,
            ]);

            $archivedNow[] = [
                'binlog_filename' => $logName,
                'size_bytes' => $fileSize,
                'first_event_at' => $firstTs,
                'last_event_at' => $lastTs,
                'sha256' => $sha256,
            ];
        }

        ActivityLogService::log(
            $actorId > 0 ? $actorId : null,
            $actorRole,
            'BINLOG_ARCHIVED',
            'Archived ' . count($archivedNow) . ' MySQL binary log file(s) for Point-in-Time Recovery.',
            'backup_binlog',
            null,
            'Completed',
            $ip
        );

        return [
            'archived_count' => count($archivedNow),
            'archived' => $archivedNow,
            'skipped_already_archived' => $skipped,
            'active_binlog' => $currentActiveLog,
        ];
    }

    /**
     * Replays genuine MySQL binary logs into target database up to $stopDatetime (Y-m-d H:i:s).
     */
    public function replayBinlogs(
        string $targetDb,
        ?string $startBinlogFile,
        ?int $startPos,
        string $stopDatetime,
        callable $logStep
    ): array {
        if (preg_match('/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/', $stopDatetime) !== 1) {
            throw new RuntimeException('Invalid PITR target datetime format (expected YYYY-MM-DD HH:MM:SS).', 422);
        }

        $caps = $this->getCapabilities();
        if (!$caps['pitr_supported']) {
            throw new RuntimeException(
                'PITR replay is unavailable on this server because binary logging (log_bin) is OFF.',
                422
            );
        }

        $mysqlbinlog = (string) $caps['mysqlbinlog_path'];
        $mysqlCli = BackupBinaryLocator::mysql();
        $pdo = Database::connection();

        $archivedRows = $pdo->query('SELECT * FROM backup_binlog_archives ORDER BY id ASC')->fetchAll();
        $basename = (string) ($caps['log_bin_basename'] ?? '');
        $binlogDir = $basename !== '' ? dirname($basename) : rtrim((string) $caps['datadir'], '/\\');

        // Build ordered unique list of binlog sources (archived decrypted temp files + live server binlogs)
        $sources = [];
        foreach ($archivedRows as $ar) {
            $sources[(string) $ar['binlog_filename']] = ['type' => 'archive', 'row' => $ar];
        }
        foreach ($caps['active_binary_logs'] as $live) {
            $fn = (string) ($live['Log_name'] ?? '');
            if ($fn !== '' && !isset($sources[$fn])) {
                $sources[$fn] = ['type' => 'live', 'path' => rtrim($binlogDir, '/\\') . DIRECTORY_SEPARATOR . $fn];
            }
        }

        ksort($sources, SORT_NATURAL);

        // Filter from startBinlogFile onward
        $orderedSources = [];
        $started = ($startBinlogFile === null || $startBinlogFile === '');
        foreach ($sources as $fn => $meta) {
            if (!$started && $fn === $startBinlogFile) {
                $started = true;
            }
            if ($started) {
                $orderedSources[$fn] = $meta;
            }
        }

        if (empty($orderedSources)) {
            throw new RuntimeException('No binary log files cover the selected base backup and recovery timestamp.', 422);
        }

        $dbHost = (string) Env::get('DB_HOST', '127.0.0.1');
        $dbPort = (string) Env::get('DB_PORT', '3306');
        $dbUser = (string) Env::get('DB_USERNAME', 'root');
        $dbPass = (string) Env::get('DB_PASSWORD', '');
        $sourceDb = (string) Env::get('DB_DATABASE', 'aqoonlearn_db');

        $tmpFiles = [];
        $replayedLogs = [];
        $isFirst = true;

        try {
            $rawBinlogsToReplay = [];
            foreach ($orderedSources as $fn => $meta) {
                if ($meta['type'] === 'archive') {
                    $row = $meta['row'];
                    $vaultFile = dirname(__DIR__, 3) . DIRECTORY_SEPARATOR . str_replace('/', DIRECTORY_SEPARATOR, (string) $row['archive_path']);
                    if (!is_file($vaultFile)) {
                        throw new RuntimeException("Archived binary log '{$fn}' is missing on disk.", 500);
                    }
                    $gzPath = $vaultFile;
                    if ((int) $row['is_encrypted'] === 1) {
                        $gzPath = sys_get_temp_dir() . DIRECTORY_SEPARATOR . 'pitr_dec_' . bin2hex(random_bytes(5)) . '.gz';
                        BackupCryptoService::decryptFile($vaultFile, $gzPath);
                        $tmpFiles[] = $gzPath;
                    }
                    $rawPath = sys_get_temp_dir() . DIRECTORY_SEPARATOR . 'pitr_raw_' . bin2hex(random_bytes(5)) . '_' . $fn;
                    $gzBytes = file_get_contents($gzPath);
                    $decoded = $gzBytes !== false ? @gzdecode($gzBytes) : false;
                    if ($decoded === false) {
                        throw new RuntimeException("Failed decompressing archived binary log '{$fn}'.", 500);
                    }
                    file_put_contents($rawPath, $decoded);
                    $tmpFiles[] = $rawPath;
                    $rawBinlogsToReplay[$fn] = $rawPath;
                } else {
                    if (!is_file($meta['path'])) {
                        throw new RuntimeException("Live binary log '{$fn}' is unreadable at {$meta['path']}.", 500);
                    }
                    $rawBinlogsToReplay[$fn] = $meta['path'];
                }
            }

            $replaySql = sys_get_temp_dir() . DIRECTORY_SEPARATOR . 'pitr_replay_' . bin2hex(random_bytes(6)) . '.sql';
            $tmpFiles[] = $replaySql;

            $cmd = [$mysqlbinlog];
            if ($isFirst && $startPos !== null && $startPos > 4) {
                $cmd[] = '--start-position=' . $startPos;
            }
            $cmd[] = '--stop-datetime=' . $stopDatetime;
            if ($sourceDb !== $targetDb) {
                $cmd[] = '--database=' . $sourceDb;
            }
            foreach ($rawBinlogsToReplay as $fn => $p) {
                $cmd[] = $p;
                $replayedLogs[] = $fn;
            }

            $logStep('INFO', 'pitr_extract', 'Extracting binary log events up to ' . $stopDatetime . ' from ' . implode(', ', $replayedLogs));
            $res = BackupBinaryLocator::runProcess($cmd, [], null, $replaySql);
            if ($res['exit_code'] !== 0) {
                throw new RuntimeException('mysqlbinlog extraction failed: ' . ($res['stderr'] ?: 'unknown error'), 500);
            }

            // Rewrite USE `sourceDb` -> `targetDb` cleanly when restoring into an isolated staging DB
            if ($sourceDb !== $targetDb && is_file($replaySql)) {
                $sqlText = (string) file_get_contents($replaySql);
                $sqlText = str_replace(
                    ["USE `{$sourceDb}`", "`{$sourceDb}`."],
                    ["USE `{$targetDb}`", "`{$targetDb}`."],
                    $sqlText
                );
                file_put_contents($replaySql, $sqlText);
            }

            $logStep('INFO', 'pitr_apply', "Applying extracted binary log SQL stream to target database '{$targetDb}'");
            $applyRes = BackupBinaryLocator::runProcess(
                [$mysqlCli, '-h', $dbHost, '-P', $dbPort, '-u', $dbUser, $targetDb],
                $dbPass !== '' ? ['MYSQL_PWD' => $dbPass] : [],
                $replaySql
            );
            if ($applyRes['exit_code'] !== 0) {
                throw new RuntimeException('PITR SQL replay failed: ' . ($applyRes['stderr'] ?: 'unknown error'), 500);
            }

            return [
                'replayed_binlogs' => $replayedLogs,
                'stop_datetime' => $stopDatetime,
            ];
        } finally {
            foreach ($tmpFiles as $f) {
                if (is_file($f)) {
                    @unlink($f);
                }
            }
        }
    }

    private function extractBinlogTimestamps(?string $mysqlbinlog, string $binlogPath): array
    {
        if ($mysqlbinlog === null || !is_file($binlogPath)) {
            return [null, null];
        }
        $res = BackupBinaryLocator::runProcess([$mysqlbinlog, '--base64-output=NEVER', '-s', $binlogPath]);
        if ($res['exit_code'] !== 0 || $res['stdout'] === '') {
            return [null, null];
        }
        preg_match_all('/^#(\d{6}\s+\d{1,2}:\d{2}:\d{2})/m', $res['stdout'], $matches);
        if (empty($matches[1])) {
            return [null, null];
        }
        $first = date('Y-m-d H:i:s', strtotime($matches[1][0]) ?: time());
        $last = date('Y-m-d H:i:s', strtotime(end($matches[1])) ?: time());
        return [$first, $last];
    }
}
