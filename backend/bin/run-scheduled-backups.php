#!/usr/bin/env php
<?php

declare(strict_types=1);

/**
 * AQOONLEARN Background Automated Backup Runner
 * Executes due scheduled database + media backups & binlog archives outside HTTP/browser sessions.
 *
 * Usage:
 *   php backend/bin/run-scheduled-backups.php           # Run enabled schedules whose next_run_at <= NOW()
 *   php backend/bin/run-scheduled-backups.php --force   # Force-run all enabled schedules immediately
 */

if (PHP_SAPI !== 'cli') {
    http_response_code(403);
    exit('CLI execution only.');
}

use App\Config\Env;
use App\Helpers\Autoloader;
use App\Services\Backup\BackupScheduleService;
use App\Services\Backup\BackupService;
use App\Services\Backup\PitrService;

$backendRoot = dirname(__DIR__);
require_once $backendRoot . '/app/Helpers/Autoloader.php';
Autoloader::register($backendRoot . '/app');
Env::load($backendRoot . '/.env');

$forceAll = in_array('--force', $argv, true);
$schedules = new BackupScheduleService();
$backups = new BackupService();
$pitr = new PitrService();

$result = $schedules->runDueSchedules($backups, $pitr, $forceAll);
echo json_encode($result, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES) . PHP_EOL;

// Also automatically archive binary logs if PITR is active & pitr_archive_binlogs=1
$settings = $schedules->getSettingsMap();
$caps = $pitr->getCapabilities();
if (($settings['pitr_archive_binlogs'] ?? '1') === '1' && !empty($caps['pitr_supported'])) {
    try {
        $binRes = $pitr->archiveBinaryLogs(0, 'scheduler', '127.0.0.1', ($settings['encryption_enabled'] ?? '1') === '1');
        echo 'Binlog Archive: ' . json_encode($binRes, JSON_UNESCAPED_SLASHES) . PHP_EOL;
    } catch (Throwable $e) {
        fwrite(STDERR, 'Binlog archive error: ' . $e->getMessage() . PHP_EOL);
    }
}
