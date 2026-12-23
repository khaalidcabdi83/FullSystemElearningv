<?php

declare(strict_types=1);

namespace App\Controllers;

use App\Config\Database;
use App\Helpers\Request;
use App\Helpers\Response;
use App\Services\ActivityLogService;

final class SettingsController
{
    public function getGroup(Request $request): never
    {
        $group = (string) $request->query('group', 'general');
        $pdo = Database::connection();
        $stmt = $pdo->prepare('SELECT setting_value FROM system_settings WHERE setting_group = :g LIMIT 1');
        $stmt->execute([':g' => $group]);
        $json = $stmt->fetchColumn();
        $data = $json ? (json_decode((string) $json, true) ?: []) : [];
        Response::success('Settings retrieved.', $data);
    }

    public function updateGroup(Request $request): never
    {
        $group = (string) $request->param('group');
        if (!in_array($group, ['general', 'website', 'security'], true)) {
            Response::error('Invalid settings group.', 422);
        }
        $pdo = Database::connection();
        $actor = $request->user();
        $key = $group . '_config';
        $json = json_encode($request->all(), JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);

        $pdo->prepare(
            'INSERT INTO system_settings (setting_key, setting_value, setting_group, updated_by) VALUES (:sk, :sv, :g, :ub)
             ON DUPLICATE KEY UPDATE setting_value = VALUES(setting_value), updated_by = VALUES(updated_by)'
        )->execute([':sk' => $key, ':sv' => $json, ':g' => $group, ':ub' => (int) $actor['id']]);

        ActivityLogService::log((int) $actor['id'], (string) $actor['role'], 'SETTINGS_UPDATED', "Updated '{$group}' system settings.", 'settings', $group, 'Completed', $request->ip());
        Response::success('Settings updated.', $request->all());
    }

    public function listBackups(Request $request): never
    {
        $rows = Database::connection()->query(
            'SELECT id, backup_name AS filename, backup_size AS size, backup_status AS status, created_at FROM system_backups ORDER BY id DESC'
        )->fetchAll();
        Response::success('Backups retrieved.', ['backups' => $rows]);
    }

    public function createBackup(Request $request): never
    {
        $actor = $request->user();
        $service = new \App\Services\Backup\BackupService();
        $job = $service->createBackup($request->all(), (int) $actor['id'], (string) $actor['role'], $request->ip());
        Response::success('Backup created and verified.', $job, 201);
    }

    public function downloadBackup(Request $request): never
    {
        $id = (int) $request->param('id');
        $pdo = Database::connection();
        // Prefer real archive from backup_jobs when matching id exists
        $jobStmt = $pdo->prepare('SELECT id FROM backup_jobs WHERE id = :id LIMIT 1');
        $jobStmt->execute([':id' => $id]);
        if ($jobStmt->fetchColumn()) {
            $actor = $request->user();
            (new \App\Services\Backup\BackupService())->streamDownload($id, null, false, (int) $actor['id'], (string) $actor['role'], $request->ip());
        }

        $stmt = $pdo->prepare('SELECT * FROM system_backups WHERE id = :id LIMIT 1');
        $stmt->execute([':id' => $id]);
        $row = $stmt->fetch();
        if (!$row) {
            Response::error('Backup not found.', 404);
        }
        $path = dirname(__DIR__, 2) . '/storage/logs/' . basename((string) $row['backup_name']);
        if (!is_file($path)) {
            Response::error('Backup archive file no longer exists on disk.', 404);
        }
        header('Content-Type: application/octet-stream');
        header('Content-Disposition: attachment; filename="' . basename((string) $row['backup_name']) . '"');
        readfile($path);
        exit;
    }

    public function systemLogs(Request $request): never
    {
        $rows = Database::connection()->query('SELECT * FROM system_logs ORDER BY id DESC LIMIT 200')->fetchAll();
        Response::success('System logs retrieved.', ['logs' => $rows]);
    }
}
