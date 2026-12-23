<?php

declare(strict_types=1);

namespace App\Services\Backup;

use App\Config\Database;
use App\Helpers\Security;
use App\Services\ActivityLogService;
use RuntimeException;

/**
 * Backup Automation Schedules, Retention Policies & Operational Settings Service.
 * Executed both from the Admin UI configuration endpoints and background server cron/Task Scheduler.
 */
final class BackupScheduleService
{
    public function listSchedules(): array
    {
        return Database::connection()->query(
            'SELECT s.*, l.name AS storage_name, l.storage_type, rp.policy_name
             FROM backup_schedules s
             LEFT JOIN backup_storage_locations l ON l.id = s.storage_location_id
             LEFT JOIN backup_retention_policies rp ON rp.id = s.retention_policy_id
             ORDER BY s.id ASC'
        )->fetchAll();
    }

    public function saveSchedule(?int $id, array $input, int $actorId, string $actorRole, string $ip): array
    {
        $pdo = Database::connection();
        $name = Security::cleanString((string) ($input['schedule_name'] ?? ''));
        $scope = (string) ($input['backup_scope'] ?? 'full');
        $freq = (string) ($input['frequency'] ?? 'daily');
        $time = (string) ($input['run_at_time'] ?? '02:00:00');
        if (strlen($time) === 5) {
            $time .= ':00';
        }
        $dayOfWeek = isset($input['day_of_week']) && $input['day_of_week'] !== '' ? (int) $input['day_of_week'] : null;

        if ($name === '' || !in_array($scope, ['full', 'database', 'files', 'binlog_archive'], true) || !in_array($freq, ['hourly', 'daily', 'weekly', 'custom_cron'], true)) {
            throw new RuntimeException('Valid schedule_name, backup_scope, and frequency are required.', 422);
        }

        if (preg_match('/^\d{2}:\d{2}:\d{2}$/', $time) !== 1) {
            $time = '02:00:00';
        }

        $cron = Security::cleanString((string) ($input['cron_expression'] ?? ''));
        if ($cron === '') {
            [$hh, $mm] = explode(':', $time);
            $cron = match ($freq) {
                'hourly' => ((int) $mm) . ' * * * *',
                'weekly' => ((int) $mm) . ' ' . ((int) $hh) . ' * * ' . ($dayOfWeek ?? 0),
                default => ((int) $mm) . ' ' . ((int) $hh) . ' * * *',
            };
        }

        $storageId = !empty($input['storage_location_id']) ? (int) $input['storage_location_id'] : null;
        $retentionId = !empty($input['retention_policy_id']) ? (int) $input['retention_policy_id'] : null;
        $compress = !array_key_exists('compress_archive', $input) || !empty($input['compress_archive']) ? 1 : 0;
        $encrypt = !array_key_exists('encrypt_archive', $input) || !empty($input['encrypt_archive']) ? 1 : 0;
        $verify = !array_key_exists('verify_after_backup', $input) || !empty($input['verify_after_backup']) ? 1 : 0;
        $enabled = !array_key_exists('is_enabled', $input) || !empty($input['is_enabled']) ? 1 : 0;

        $nextRun = $enabled ? self::computeNextRun($freq, $time, $dayOfWeek) : null;

        if ($id !== null && $id > 0) {
            $pdo->prepare(
                'UPDATE backup_schedules
                 SET schedule_name = :nm, backup_scope = :sc, frequency = :fr, run_at_time = :rt, day_of_week = :dow,
                     cron_expression = :ce, storage_location_id = :sid, retention_policy_id = :rid,
                     compress_archive = :cmp, encrypt_archive = :enc, verify_after_backup = :ver,
                     is_enabled = :en, next_run_at = :nr
                 WHERE id = :id'
            )->execute([
                ':nm' => $name,
                ':sc' => $scope,
                ':fr' => $freq,
                ':rt' => $time,
                ':dow' => $dayOfWeek,
                ':ce' => $cron,
                ':sid' => $storageId,
                ':rid' => $retentionId,
                ':cmp' => $compress,
                ':enc' => $encrypt,
                ':ver' => $verify,
                ':en' => $enabled,
                ':nr' => $nextRun,
                ':id' => $id,
            ]);
            ActivityLogService::log($actorId, $actorRole, 'BACKUP_SCHEDULE_UPDATED', "Updated backup schedule '{$name}'.", 'backup_schedule', $id, 'Completed', $ip);
        } else {
            $pdo->prepare(
                'INSERT INTO backup_schedules
                 (schedule_name, backup_scope, frequency, run_at_time, day_of_week, cron_expression, storage_location_id, retention_policy_id, compress_archive, encrypt_archive, verify_after_backup, is_enabled, next_run_at, created_by)
                 VALUES (:nm, :sc, :fr, :rt, :dow, :ce, :sid, :rid, :cmp, :enc, :ver, :en, :nr, :cb)'
            )->execute([
                ':nm' => $name,
                ':sc' => $scope,
                ':fr' => $freq,
                ':rt' => $time,
                ':dow' => $dayOfWeek,
                ':ce' => $cron,
                ':sid' => $storageId,
                ':rid' => $retentionId,
                ':cmp' => $compress,
                ':enc' => $encrypt,
                ':ver' => $verify,
                ':en' => $enabled,
                ':nr' => $nextRun,
                ':cb' => $actorId,
            ]);
            $id = (int) $pdo->lastInsertId();
            ActivityLogService::log($actorId, $actorRole, 'BACKUP_SCHEDULE_CREATED', "Created backup schedule '{$name}'.", 'backup_schedule', $id, 'Completed', $ip);
        }

        $stmt = $pdo->prepare('SELECT * FROM backup_schedules WHERE id = :id LIMIT 1');
        $stmt->execute([':id' => $id]);
        return $stmt->fetch() ?: [];
    }

    public function deleteSchedule(int $id, int $actorId, string $actorRole, string $ip): void
    {
        Database::connection()->prepare('DELETE FROM backup_schedules WHERE id = :id')->execute([':id' => $id]);
        ActivityLogService::log($actorId, $actorRole, 'BACKUP_SCHEDULE_DELETED', "Deleted backup schedule #{$id}.", 'backup_schedule', $id, 'Completed', $ip);
    }

    public function listRetentionPolicies(): array
    {
        return Database::connection()->query('SELECT * FROM backup_retention_policies ORDER BY is_default DESC, id ASC')->fetchAll();
    }

    public function saveRetentionPolicy(?int $id, array $input, int $actorId, string $actorRole, string $ip): array
    {
        $pdo = Database::connection();
        $name = Security::cleanString((string) ($input['policy_name'] ?? 'Custom Policy'));
        $daily = max(1, (int) ($input['keep_daily'] ?? 7));
        $weekly = max(0, (int) ($input['keep_weekly'] ?? 4));
        $monthly = max(0, (int) ($input['keep_monthly'] ?? 3));
        $maxArch = max(1, (int) ($input['max_total_archives'] ?? 30));
        $maxMb = max(50, (int) ($input['max_storage_mb'] ?? 10240));
        $autoPrune = !array_key_exists('auto_prune', $input) || !empty($input['auto_prune']) ? 1 : 0;
        $isDefault = !empty($input['is_default']) ? 1 : 0;

        if ($isDefault === 1) {
            $pdo->exec('UPDATE backup_retention_policies SET is_default = 0');
        }

        if ($id !== null && $id > 0) {
            $pdo->prepare(
                'UPDATE backup_retention_policies
                 SET policy_name = :nm, keep_daily = :kd, keep_weekly = :kw, keep_monthly = :km,
                     max_total_archives = :ma, max_storage_mb = :mm, auto_prune = :ap, is_default = :df
                 WHERE id = :id'
            )->execute([
                ':nm' => $name, ':kd' => $daily, ':kw' => $weekly, ':km' => $monthly,
                ':ma' => $maxArch, ':mm' => $maxMb, ':ap' => $autoPrune, ':df' => $isDefault, ':id' => $id,
            ]);
        } else {
            $pdo->prepare(
                'INSERT INTO backup_retention_policies (policy_name, keep_daily, keep_weekly, keep_monthly, max_total_archives, max_storage_mb, auto_prune, is_default)
                 VALUES (:nm, :kd, :kw, :km, :ma, :mm, :ap, :df)'
            )->execute([
                ':nm' => $name, ':kd' => $daily, ':kw' => $weekly, ':km' => $monthly,
                ':ma' => $maxArch, ':mm' => $maxMb, ':ap' => $autoPrune, ':df' => $isDefault,
            ]);
            $id = (int) $pdo->lastInsertId();
        }

        ActivityLogService::log($actorId, $actorRole, 'RETENTION_POLICY_SAVED', "Saved backup retention policy '{$name}'.", 'backup_retention', $id, 'Completed', $ip);
        $stmt = $pdo->prepare('SELECT * FROM backup_retention_policies WHERE id = :id LIMIT 1');
        $stmt->execute([':id' => $id]);
        return $stmt->fetch() ?: [];
    }

    public function getSettingsMap(): array
    {
        $rows = Database::connection()->query('SELECT setting_key, setting_value FROM backup_settings WHERE is_sensitive = 0')->fetchAll();
        $map = [];
        foreach ($rows as $r) {
            $map[(string) $r['setting_key']] = (string) ($r['setting_value'] ?? '');
        }
        return $map;
    }

    public function updateSettings(array $input, int $actorId, string $actorRole, string $ip): array
    {
        $allowedKeys = [
            'encryption_enabled',
            'compression_enabled',
            'verify_after_backup',
            'auto_pre_restore_snapshot',
            'staging_db_prefix',
            'include_uploads',
            'include_storage_logs',
            'pitr_archive_binlogs',
        ];
        $pdo = Database::connection();
        $stmt = $pdo->prepare(
            'INSERT INTO backup_settings (setting_key, setting_value, is_sensitive, updated_by)
             VALUES (:k, :v, 0, :ub)
             ON DUPLICATE KEY UPDATE setting_value = VALUES(setting_value), updated_by = VALUES(updated_by)'
        );
        foreach ($allowedKeys as $key) {
            if (array_key_exists($key, $input)) {
                $val = is_bool($input[$key]) ? ($input[$key] ? '1' : '0') : Security::cleanString((string) $input[$key]);
                $stmt->execute([':k' => $key, ':v' => $val, ':ub' => $actorId]);
            }
        }
        ActivityLogService::log($actorId, $actorRole, 'BACKUP_SETTINGS_UPDATED', 'Updated backup & recovery operational settings.', 'backup_settings', null, 'Completed', $ip);
        return $this->getSettingsMap();
    }

    /**
     * Executes all due backup schedules safely under a server-wide MySQL advisory lock.
     * Invoked by CLI cron / Windows Task Scheduler (runs even with browser closed).
     */
    public function runDueSchedules(BackupService $backups, PitrService $pitr, bool $forceAll = false): array
    {
        $pdo = Database::connection();
        $locked = (int) $pdo->query("SELECT GET_LOCK('aqoonlearn_backup_scheduler_lock', 2)")->fetchColumn();
        if ($locked !== 1) {
            return ['status' => 'skipped', 'reason' => 'Another backup scheduler run is currently active.'];
        }

        $executed = [];
        try {
            $sql = $forceAll
                ? 'SELECT * FROM backup_schedules WHERE is_enabled = 1 ORDER BY id ASC'
                : 'SELECT * FROM backup_schedules WHERE is_enabled = 1 AND (next_run_at IS NULL OR next_run_at <= NOW()) ORDER BY id ASC';
            $due = $pdo->query($sql)->fetchAll();

            foreach ($due as $sch) {
                $scope = (string) $sch['backup_scope'];
                $schId = (int) $sch['id'];
                try {
                    if ($scope === 'binlog_archive') {
                        $res = $pitr->archiveBinaryLogs(0, 'scheduler', '127.0.0.1', (bool) $sch['encrypt_archive']);
                    } else {
                        $res = $backups->createBackup([
                            'backup_scope' => $scope,
                            'job_type' => 'scheduled',
                            'schedule_id' => $schId,
                            'storage_location_id' => $sch['storage_location_id'] ? (int) $sch['storage_location_id'] : null,
                            'compress' => (bool) $sch['compress_archive'],
                            'encrypt' => (bool) $sch['encrypt_archive'],
                            'verify' => (bool) $sch['verify_after_backup'],
                        ], null, 'scheduler', '127.0.0.1');
                    }

                    $next = self::computeNextRun(
                        (string) $sch['frequency'],
                        (string) $sch['run_at_time'],
                        $sch['day_of_week'] !== null ? (int) $sch['day_of_week'] : null
                    );
                    $pdo->prepare('UPDATE backup_schedules SET last_run_at = NOW(), next_run_at = :nr WHERE id = :id')
                        ->execute([':nr' => $next, ':id' => $schId]);

                    $executed[] = ['schedule_id' => $schId, 'name' => $sch['schedule_name'], 'status' => 'Completed', 'result' => $res];
                } catch (\Throwable $e) {
                    $pdo->prepare(
                        "INSERT INTO backup_alerts (alert_type, severity, title, message)
                         VALUES ('backup_failed', 'critical', :t, :m)"
                    )->execute([
                        ':t' => "Scheduled Backup Failed: {$sch['schedule_name']}",
                        ':m' => $e->getMessage(),
                    ]);
                    $executed[] = ['schedule_id' => $schId, 'name' => $sch['schedule_name'], 'status' => 'Failed', 'error' => $e->getMessage()];
                }
            }
        } finally {
            $pdo->query("SELECT RELEASE_LOCK('aqoonlearn_backup_scheduler_lock')");
        }

        return ['status' => 'done', 'executed_count' => count($executed), 'executions' => $executed];
    }

    public static function computeNextRun(string $frequency, string $runAtTime, ?int $dayOfWeek = null): string
    {
        $now = time();
        if ($frequency === 'hourly') {
            $next = strtotime('+1 hour', $now);
            return date('Y-m-d H:00:00', $next);
        }
        $todayAt = strtotime(date('Y-m-d') . ' ' . $runAtTime);
        if ($frequency === 'weekly' && $dayOfWeek !== null) {
            $days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
            $targetDay = $days[$dayOfWeek % 7] ?? 'Sunday';
            $candidate = strtotime("next {$targetDay} {$runAtTime}", $now);
            return date('Y-m-d H:i:s', $candidate);
        }
        if ($todayAt !== false && $todayAt > $now) {
            return date('Y-m-d H:i:s', $todayAt);
        }
        return date('Y-m-d H:i:s', strtotime('+1 day', $todayAt ?: $now));
    }
}
