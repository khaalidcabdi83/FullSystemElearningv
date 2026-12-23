<?php

declare(strict_types=1);

/**
 * AQOONLEARN Enterprise Backup, Encryption, Verification, Staging Recovery, Live Safety Snapshot,
 * Automation & RBAC HTTP Integration Test Suite.
 *
 * Executes strictly against isolated `aqoonlearn_qa_db` so existing live `aqoonlearn_db` data is preserved.
 */

$baseUrl = $argv[1] ?? 'http://127.0.0.1:8098';
$passed = 0;
$failed = 0;

function bReq(string $method, string $path, ?array $body = null, ?string $token = null): array
{
    global $baseUrl;
    $ch = curl_init($baseUrl . $path);
    $headers = ['Accept: application/json', 'Content-Type: application/json'];
    if ($token !== null) {
        $headers[] = 'Authorization: Bearer ' . $token;
    }
    curl_setopt_array($ch, [
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_CUSTOMREQUEST => $method,
        CURLOPT_HTTPHEADER => $headers,
        CURLOPT_TIMEOUT => 60,
    ]);
    if ($body !== null) {
        curl_setopt($ch, CURLOPT_POSTFIELDS, json_encode($body));
    }
    $raw = curl_exec($ch);
    $status = (int) curl_getinfo($ch, CURLINFO_HTTP_CODE);
    curl_close($ch);
    $json = is_string($raw) ? json_decode($raw, true) : null;
    return ['status' => $status, 'raw' => (string) $raw, 'json' => $json];
}

function bAssert(bool $cond, string $name, string $detail = ''): void
{
    global $passed, $failed;
    if ($cond) {
        $passed++;
        echo "PASS: {$name}\n";
    } else {
        $failed++;
        fwrite(STDERR, "FAIL: {$name}" . ($detail !== '' ? " -> {$detail}" : '') . "\n");
    }
}

// 1. Setup initial Super Admin + Student + Limited Admin on isolated QA DB
$setup = bReq('POST', '/setup/create-super-admin', [
    'full_name' => 'Backup Super Admin',
    'username' => 'backupsuper',
    'email' => 'super@aqoonlearn.edu',
    'password' => 'SuperPass123',
    'password_confirmation' => 'SuperPass123',
]);
bAssert($setup['status'] === 201, 'Initial Super Admin created on isolated QA DB');

$login = bReq('POST', '/admin/auth/login', ['identifier' => 'backupsuper', 'password' => 'SuperPass123']);
$superToken = $login['json']['data']['token'] ?? '';
bAssert($login['status'] === 200 && $superToken !== '', 'Super Admin logged in');

// Student registration & RBAC denial on backup APIs
$stuReg = bReq('POST', '/auth/register', [
    'full_name' => 'QA Student',
    'username' => 'qastudent',
    'email' => 'qastudent@aqoonlearn.edu',
    'password' => 'StudentPass123',
]);
$stuToken = $stuReg['json']['data']['token'] ?? '';
$stuBlock = bReq('GET', '/admin/backup-system/dashboard', null, $stuToken);
bAssert($stuBlock['status'] === 403, 'Student blocked from Backup & Recovery dashboard API (403)');

// Unauthenticated request blocked
$unauthBlock = bReq('POST', '/admin/backup-system/backups', ['backup_scope' => 'full']);
bAssert($unauthBlock['status'] === 401, 'Unauthenticated backup creation rejected (401)');

// Create a Normal Admin with backups.manage ONLY (no backups.restore)
$admCreate = bReq('POST', '/admin/administrators', [
    'full_name' => 'Backup Operator Admin',
    'username' => 'backupop',
    'email' => 'backupop@aqoonlearn.edu',
    'password' => 'AdminPass123',
    'role' => 'admin',
    'permissions' => ['dashboard.view', 'backups.manage'],
], $superToken);
$opLogin = bReq('POST', '/admin/auth/login', ['identifier' => 'backupop', 'password' => 'AdminPass123']);
$opToken = $opLogin['json']['data']['token'] ?? '';
bAssert($admCreate['status'] === 201 && $opToken !== '', 'Limited Admin with backups.manage created & logged in');

// 2. Backup Dashboard & PITR Capability Detection
$dash = bReq('GET', '/admin/backup-system/dashboard', null, $opToken);
bAssert(
    $dash['status'] === 200 && isset($dash['json']['data']['pitr']['log_bin']),
    'Backup dashboard retrieves real server PITR inspection status',
    $dash['raw']
);

$pitrSupported = (bool) ($dash['json']['data']['pitr']['pitr_supported'] ?? false);
if (!$pitrSupported) {
    $binAttempt = bReq('POST', '/admin/backup-system/pitr/archive', ['encrypt' => true], $superToken);
    bAssert($binAttempt['status'] === 422, 'PITR binlog archive cleanly refuses simulation when log_bin=OFF (422)');
} else {
    $binAttempt = bReq('POST', '/admin/backup-system/pitr/archive', ['encrypt' => true], $superToken);
    bAssert($binAttempt['status'] === 201, 'PITR binlog archive succeeds when log_bin=ON');
}

// 3. Real Full Backup Creation (mysqldump + uploads tar.gz + AES-256-GCM + SHA-256 verification)
$backupCreate = bReq('POST', '/admin/backup-system/backups', [
    'backup_scope' => 'full',
    'compress' => true,
    'encrypt' => true,
    'verify' => true,
], $opToken);
$jobId = (int) ($backupCreate['json']['data']['id'] ?? 0);
$jobStatus = (string) ($backupCreate['json']['data']['status'] ?? '');
$filesCount = count($backupCreate['json']['data']['files'] ?? []);
$tablesCount = (int) ($backupCreate['json']['data']['tables_count'] ?? 0);
bAssert(
    $backupCreate['status'] === 201 && $jobId > 0 && $jobStatus === 'Verified' && $filesCount === 2 && $tablesCount >= 55,
    "Full encrypted DB + coordinated Media backup created & verified (#{$jobId}, {$tablesCount} tables, {$filesCount} artifacts)",
    $backupCreate['raw']
);

// 4. Explicit Verification Endpoint & Decrypted Download Endpoint
$verifyRes = bReq('POST', "/admin/backup-system/backups/{$jobId}/verify", [], $opToken);
bAssert(
    $verifyRes['status'] === 200 && ($verifyRes['json']['data']['verification_status'] ?? '') === 'Passed',
    'Explicit SHA-256, AES-256-GCM chunk tag, SQL header, and tar.gz readability verification passes'
);

$chDl = curl_init($baseUrl . "/admin/backup-system/backups/{$jobId}/download");
curl_setopt_array($chDl, [
    CURLOPT_RETURNTRANSFER => true,
    CURLOPT_HTTPHEADER => ['Authorization: Bearer ' . $opToken],
]);
$dlBytes = (string) curl_exec($chDl);
$dlCode = (int) curl_getinfo($chDl, CURLINFO_HTTP_CODE);
curl_close($chDl);
// Gzip magic bytes are 0x1f 0x8b after server-side decryption
bAssert(
    $dlCode === 200 && strlen($dlBytes) > 500 && substr($dlBytes, 0, 2) === "\x1f\x8b",
    'Authorized backup download streams valid decrypted gzip SQL archive'
);

// 5. Independent Storage CRUD + Local Protection + Live Connectivity Test
$badStorage = bReq('POST', '/admin/backup-system/storage', [
    'name' => 'Insecure Public Path',
    'storage_type' => 'local',
    'bucket_or_path' => 'public/uploads/bad_backups',
], $opToken);
bAssert($badStorage['status'] === 422, 'Local storage inside public web directory rejected (422)');

$goodStorage = bReq('POST', '/admin/backup-system/storage', [
    'name' => 'Secondary Encrypted Vault',
    'storage_type' => 'local',
    'bucket_or_path' => 'storage/backups_secondary',
], $opToken);
$stId = (int) ($goodStorage['json']['data']['id'] ?? 0);
$testSt = $stId > 0 ? bReq('POST', "/admin/backup-system/storage/{$stId}/test", [], $opToken) : ['status' => 0];
bAssert(
    $goodStorage['status'] === 201 && $testSt['status'] === 200 && ($testSt['json']['data']['status'] ?? '') === 'reachable',
    'Independent secondary storage target created & live connectivity test passed'
);

// Verify credentials are never leaked when creating S3 target
$s3Storage = bReq('POST', '/admin/backup-system/storage', [
    'name' => 'Offsite S3 Mock Endpoint',
    'storage_type' => 's3_compatible',
    'endpoint_url' => 'https://minio.local:9000',
    'bucket_or_path' => 'aqoon-offsite',
    'access_key' => 'SECRET_ACCESS_123',
    'secret_key' => 'SUPER_SECRET_KEY_456',
], $opToken);
bAssert(
    $s3Storage['status'] === 201
        && !str_contains($s3Storage['raw'], 'SUPER_SECRET_KEY_456')
        && !str_contains($s3Storage['raw'], 'SECRET_ACCESS_123')
        && ($s3Storage['json']['data']['has_credentials'] ?? false) === true,
    'Offsite S3 credentials encrypted at rest & never returned in API JSON'
);

// 6. Schedule CRUD & Settings Update
$schCreate = bReq('POST', '/admin/backup-system/schedules', [
    'schedule_name' => 'QA Automated Hourly DB Check',
    'backup_scope' => 'database',
    'frequency' => 'hourly',
    'run_at_time' => '03:30:00',
    'is_enabled' => true,
], $opToken);
$schId = (int) ($schCreate['json']['data']['id'] ?? 0);
bAssert($schCreate['status'] === 201 && $schId > 0, 'Backup schedule created');

// 7. RBAC on Restore: Operator Admin WITHOUT backups.restore must be blocked (403)
$opRestoreBlock = bReq('POST', '/admin/backup-system/recoveries', [
    'backup_job_id' => $jobId,
    'recovery_mode' => 'full_staging',
    'confirmation_phrase' => 'RESTORE STAGING',
], $opToken);
bAssert($opRestoreBlock['status'] === 403, 'Admin without backups.restore permission blocked from recovery (403)');

// 8. Staging Recovery Workflow (Safe Isolated Staging DB + Verification + Cleanup)
$badPhrase = bReq('POST', '/admin/backup-system/recoveries', [
    'backup_job_id' => $jobId,
    'recovery_mode' => 'full_staging',
    'confirmation_phrase' => 'WRONG PHRASE',
], $superToken);
bAssert($badPhrase['status'] === 422, 'Recovery requires exact confirmation phrase (422)');

$stagingRec = bReq('POST', '/admin/backup-system/recoveries', [
    'backup_job_id' => $jobId,
    'recovery_mode' => 'full_staging',
    'restore_files' => true,
    'confirmation_phrase' => 'RESTORE STAGING',
], $superToken);
$stagingDbName = (string) ($stagingRec['json']['data']['target_database'] ?? '');
$stagingTables = (int) ($stagingRec['json']['data']['tables_restored'] ?? 0);
bAssert(
    $stagingRec['status'] === 201
        && ($stagingRec['json']['data']['status'] ?? '') === 'Completed'
        && ($stagingRec['json']['data']['verification_passed'] ?? 0) == 1
        && $stagingTables >= 55
        && str_contains($stagingDbName, 'staging'),
    "Isolated staging recovery succeeded & verified ({$stagingTables} tables in {$stagingDbName})",
    $stagingRec['raw']
);

if ($stagingDbName !== '') {
    $dropStaging = bReq('DELETE', '/admin/backup-system/recoveries/staging/' . rawurlencode($stagingDbName), null, $superToken);
    bAssert($dropStaging['status'] === 200, 'Isolated staging database cleaned up cleanly');
}

// 9. Live Recovery Safeguards (Wrong Password Blocked + Valid Password Creates Safety Snapshot & Restores)
$badPwLive = bReq('POST', '/admin/backup-system/recoveries', [
    'backup_job_id' => $jobId,
    'recovery_mode' => 'full_live',
    'confirmation_phrase' => 'RESTORE LIVE DATABASE',
    'admin_password' => 'WrongPassword!',
], $superToken);
bAssert($badPwLive['status'] === 403, 'Live production recovery blocked without valid admin password confirmation (403)');

$liveRec = bReq('POST', '/admin/backup-system/recoveries', [
    'backup_job_id' => $jobId,
    'recovery_mode' => 'full_live',
    'restore_files' => true,
    'confirmation_phrase' => 'RESTORE LIVE DATABASE',
    'admin_password' => 'SuperPass123',
], $superToken);
bAssert(
    $liveRec['status'] === 201
        && ($liveRec['json']['data']['status'] ?? '') === 'Completed'
        && (int) ($liveRec['json']['data']['pre_restore_backup_id'] ?? 0) > 0
        && (int) ($liveRec['json']['data']['verification_passed'] ?? 0) === 1,
    'Live recovery created automatic pre-restore safety snapshot, restored DB & files, and preserved recovery logs',
    $liveRec['raw']
);

// 10. Tampered Encrypted Archive Detection Test
$detail = bReq('GET', "/admin/backup-system/backups/{$jobId}", null, $superToken);
$firstRel = (string) ($detail['json']['data']['files'][0]['relative_path'] ?? '');
$absArchive = $firstRel !== '' ? dirname(__DIR__) . DIRECTORY_SEPARATOR . str_replace('/', DIRECTORY_SEPARATOR, $firstRel) : '';
bAssert($absArchive !== '' && is_file($absArchive), 'Backup archive file metadata preserved after live DB restore');
if ($absArchive !== '' && is_file($absArchive)) {
    $origBytes = (string) file_get_contents($absArchive);
    // Flip a byte inside ciphertext
    $corrupt = $origBytes;
    $pos = min(strlen($corrupt) - 5, 40);
    $corrupt[$pos] = chr(ord($corrupt[$pos]) ^ 0xFF);
    file_put_contents($absArchive, $corrupt);

    $tamperVerify = bReq('POST', "/admin/backup-system/backups/{$jobId}/verify", [], $superToken);
    bAssert(
        $tamperVerify['status'] === 200 && ($tamperVerify['json']['data']['verification_status'] ?? '') === 'Failed',
        'Tampered archive detected by SHA-256 / AES-256-GCM verification & flagged VerificationFailed',
        $tamperVerify['raw']
    );
}

// 11. Audit Logs & Dashboard Metrics Reflection
$dashAfter = bReq('GET', '/admin/backup-system/dashboard', null, $superToken);
bAssert(
    ($dashAfter['json']['data']['summary']['total_backups'] ?? 0) >= 2
        && ($dashAfter['json']['data']['summary']['unresolved_alerts_count'] ?? 0) >= 1,
    'Backup dashboard reports real DB backup counts and tamper verification alert',
    $dashAfter['raw']
);

// Cleanup test vault artifacts created during QA test
$allJobs = bReq('GET', '/admin/backup-system/backups', null, $superToken);
foreach ($allJobs['json']['data']['backups'] ?? [] as $j) {
    bReq('DELETE', '/admin/backup-system/backups/' . (int) $j['id'], null, $superToken);
}

echo "\nSUMMARY: {$passed} passed, {$failed} failed\n";
exit($failed > 0 ? 1 : 0);
