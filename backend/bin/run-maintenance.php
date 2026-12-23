<?php

declare(strict_types=1);

/**
 * AQOONLEARN Scheduled Maintenance CLI Runner.
 * Safe to run repeatedly via Windows Task Scheduler or Linux cron.
 *
 * Performs:
 *   1. 7-day expired Recycle Bin cleanup (groups, courses, lessons).
 *   2. Scheduled database & uploaded files backup + integrity verification.
 *   3. Logs structured status to backend/storage/logs/maintenance.log.
 *
 * Usage:
 *   php backend/bin/run-maintenance.php
 *   php backend/bin/run-maintenance.php --force-backup
 */

if (PHP_SAPI !== 'cli') {
    http_response_code(403);
    echo 'Forbidden: CLI only.';
    exit(1);
}

$backendRoot = dirname(__DIR__);
spl_autoload_register(static function (string $class) use ($backendRoot): void {
    $prefix = 'App\\';
    if (strncmp($prefix, $class, strlen($prefix)) !== 0) {
        return;
    }
    $file = $backendRoot . '/app/' . str_replace('\\', '/', substr($class, strlen($prefix))) . '.php';
    if (is_file($file)) {
        require $file;
    }
});

\App\Config\Env::load($backendRoot . '/.env');

$logFile = $backendRoot . '/storage/logs/maintenance.log';
$logDir = dirname($logFile);
if (!is_dir($logDir)) {
    @mkdir($logDir, 0750, true);
}

$writeLog = static function (string $msg) use ($logFile): void {
    $line = '[' . date('c') . '] ' . $msg . PHP_EOL;
    file_put_contents($logFile, $line, FILE_APPEND);
    echo $line;
};

$forceBackup = in_array('--force-backup', $argv ?? [], true);

try {
    $writeLog('Starting AQOONLEARN scheduled maintenance...');

    // 1. Purge Recycle Bin items older than 7 days
    $bin = new \App\Services\RecycleBinService();
    $purged = $bin->purgeExpired(0, 'system', '127.0.0.1');
    $writeLog(sprintf(
        'Recycle Bin cleanup complete: total=%d (groups=%d, courses=%d, lessons=%d, retention=%dd)',
        $purged['total'],
        $purged['groups'],
        $purged['courses'],
        $purged['lessons'],
        $purged['retention_days']
    ));

    // 2. Run due scheduled backups (or forced backup) using existing BackupScheduleService
    $backupSvc = new \App\Services\Backup\BackupService();
    $pitrSvc = new \App\Services\Backup\PitrService();
    $scheduleSvc = new \App\Services\Backup\BackupScheduleService();
    $backupResult = $scheduleSvc->runDueSchedules($backupSvc, $pitrSvc, $forceBackup);
    $writeLog('Backup scheduler complete: ' . json_encode($backupResult));

    $writeLog('Maintenance completed successfully.');
    exit(0);
} catch (\Throwable $e) {
    $writeLog('ERROR: ' . $e->getMessage());
    exit(1);
}
