<?php

declare(strict_types=1);

namespace App\Controllers;

use App\Helpers\Request;
use App\Helpers\Response;
use App\Services\Backup\BackupScheduleService;
use App\Services\Backup\BackupService;
use App\Services\Backup\BackupStorageService;
use App\Services\Backup\PitrService;
use App\Services\Backup\RecoveryService;

final class BackupController
{
    private BackupService $backups;
    private PitrService $pitr;
    private BackupStorageService $storage;
    private BackupScheduleService $schedules;
    private RecoveryService $recovery;

    public function __construct()
    {
        $this->backups = new BackupService();
        $this->pitr = new PitrService();
        $this->storage = new BackupStorageService();
        $this->schedules = new BackupScheduleService();
        $this->recovery = new RecoveryService();
    }

    public function dashboard(Request $request): never
    {
        Response::success('Backup & Recovery dashboard retrieved.', $this->backups->getDashboard());
    }

    public function index(Request $request): never
    {
        Response::success('Backups retrieved.', ['backups' => $this->backups->listBackups($request->queryAll())]);
    }

    public function show(Request $request): never
    {
        Response::success('Backup job retrieved.', $this->backups->getBackupById((int) $request->param('id')));
    }

    public function create(Request $request): never
    {
        $actor = $request->user();
        $job = $this->backups->createBackup($request->all(), (int) $actor['id'], (string) $actor['role'], $request->ip());
        Response::success('Backup created and verified successfully.', $job, 201);
    }

    public function verify(Request $request): never
    {
        $actor = $request->user();
        $res = $this->backups->verifyBackup((int) $request->param('id'), (int) $actor['id'], (string) $actor['role'], $request->ip());
        Response::success('Backup verification completed.', $res);
    }

    public function download(Request $request): never
    {
        $actor = $request->user();
        $fileId = $request->query('file_id') ? (int) $request->query('file_id') : null;
        $raw = filter_var($request->query('raw', false), FILTER_VALIDATE_BOOLEAN);
        $this->backups->streamDownload((int) $request->param('id'), $fileId, $raw, (int) $actor['id'], (string) $actor['role'], $request->ip());
    }

    public function destroy(Request $request): never
    {
        $actor = $request->user();
        $this->backups->deleteBackup((int) $request->param('id'), (int) $actor['id'], (string) $actor['role'], $request->ip());
        Response::success('Backup archive deleted.');
    }

    public function pitrStatus(Request $request): never
    {
        Response::success('PITR capability status retrieved.', $this->pitr->getCapabilities());
    }

    public function archiveBinlogs(Request $request): never
    {
        $actor = $request->user();
        $encrypt = !array_key_exists('encrypt', $request->all()) || (bool) $request->input('encrypt', true);
        $res = $this->pitr->archiveBinaryLogs((int) $actor['id'], (string) $actor['role'], $request->ip(), $encrypt);
        Response::success('Binary logs archived.', $res, 201);
    }

    public function listStorage(Request $request): never
    {
        Response::success('Storage locations retrieved.', ['locations' => $this->storage->listLocations()]);
    }

    public function storeStorage(Request $request): never
    {
        $actor = $request->user();
        $row = $this->storage->saveLocation(null, $request->all(), (int) $actor['id'], (string) $actor['role'], $request->ip());
        Response::success('Storage location saved.', $row, 201);
    }

    public function updateStorage(Request $request): never
    {
        $actor = $request->user();
        $row = $this->storage->saveLocation((int) $request->param('id'), $request->all(), (int) $actor['id'], (string) $actor['role'], $request->ip());
        Response::success('Storage location updated.', $row);
    }

    public function deleteStorage(Request $request): never
    {
        $actor = $request->user();
        $this->storage->deleteLocation((int) $request->param('id'), (int) $actor['id'], (string) $actor['role'], $request->ip());
        Response::success('Storage location deleted.');
    }

    public function testStorage(Request $request): never
    {
        Response::success('Storage connectivity tested.', $this->storage->testLocation((int) $request->param('id')));
    }

    public function listSchedules(Request $request): never
    {
        Response::success('Backup schedules retrieved.', ['schedules' => $this->schedules->listSchedules()]);
    }

    public function storeSchedule(Request $request): never
    {
        $actor = $request->user();
        $row = $this->schedules->saveSchedule(null, $request->all(), (int) $actor['id'], (string) $actor['role'], $request->ip());
        Response::success('Backup schedule created.', $row, 201);
    }

    public function updateSchedule(Request $request): never
    {
        $actor = $request->user();
        $row = $this->schedules->saveSchedule((int) $request->param('id'), $request->all(), (int) $actor['id'], (string) $actor['role'], $request->ip());
        Response::success('Backup schedule updated.', $row);
    }

    public function deleteSchedule(Request $request): never
    {
        $actor = $request->user();
        $this->schedules->deleteSchedule((int) $request->param('id'), (int) $actor['id'], (string) $actor['role'], $request->ip());
        Response::success('Backup schedule deleted.');
    }

    public function listRetention(Request $request): never
    {
        Response::success('Retention policies retrieved.', ['policies' => $this->schedules->listRetentionPolicies()]);
    }

    public function storeRetention(Request $request): never
    {
        $actor = $request->user();
        $row = $this->schedules->saveRetentionPolicy(null, $request->all(), (int) $actor['id'], (string) $actor['role'], $request->ip());
        Response::success('Retention policy created.', $row, 201);
    }

    public function updateRetention(Request $request): never
    {
        $actor = $request->user();
        $row = $this->schedules->saveRetentionPolicy((int) $request->param('id'), $request->all(), (int) $actor['id'], (string) $actor['role'], $request->ip());
        Response::success('Retention policy updated.', $row);
    }

    public function getSettings(Request $request): never
    {
        Response::success('Backup settings retrieved.', $this->schedules->getSettingsMap());
    }

    public function updateSettings(Request $request): never
    {
        $actor = $request->user();
        $updated = $this->schedules->updateSettings($request->all(), (int) $actor['id'], (string) $actor['role'], $request->ip());
        Response::success('Backup settings updated.', $updated);
    }

    public function listRecoveries(Request $request): never
    {
        Response::success('Recovery history retrieved.', ['recoveries' => $this->recovery->listRecoveryJobs()]);
    }

    public function showRecovery(Request $request): never
    {
        Response::success('Recovery job retrieved.', $this->recovery->getRecoveryJob((int) $request->param('id')));
    }

    public function executeRecovery(Request $request): never
    {
        $actor = $request->user();
        $job = $this->recovery->executeRecovery($request->all(), (int) $actor['id'], (string) $actor['role'], $request->ip());
        Response::success('Recovery operation completed and verified.', $job, 201);
    }

    public function dropStaging(Request $request): never
    {
        $actor = $request->user();
        $this->recovery->dropStagingDatabase((string) $request->param('dbName'), (int) $actor['id'], (string) $actor['role'], $request->ip());
        Response::success('Isolated staging database cleaned up.');
    }

    public function resolveAlert(Request $request): never
    {
        $actor = $request->user();
        $this->backups->resolveAlert((int) $request->param('id'), (int) $actor['id'], (string) $actor['role'], $request->ip());
        Response::success('Alert marked as resolved.');
    }
}
