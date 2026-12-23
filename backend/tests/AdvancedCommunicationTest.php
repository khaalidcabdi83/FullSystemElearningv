<?php

declare(strict_types=1);

/**
 * AQOONLEARN Advanced Communication, Group CRUD, Message CRUD, Real-Time Delta Sync
 * & Individual Persistent Light/Dark Theme Preference Integration Suite.
 *
 * Runs strictly against isolated `aqoonlearn_qa_db` so live `aqoonlearn_db` is preserved.
 */

$baseUrl = $argv[1] ?? 'http://127.0.0.1:8096';
$passed = 0;
$failed = 0;

function aReq(string $method, string $path, ?array $body = null, ?string $token = null, ?array $multipart = null): array
{
    global $baseUrl;
    $ch = curl_init($baseUrl . $path);
    $headers = ['Accept: application/json'];
    if ($token !== null) {
        $headers[] = 'Authorization: Bearer ' . $token;
    }
    if ($multipart !== null) {
        curl_setopt($ch, CURLOPT_POST, true);
        curl_setopt($ch, CURLOPT_POSTFIELDS, $multipart);
    } else {
        $headers[] = 'Content-Type: application/json';
        if ($body !== null) {
            curl_setopt($ch, CURLOPT_POSTFIELDS, json_encode($body));
        }
    }
    curl_setopt_array($ch, [
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_CUSTOMREQUEST => $method,
        CURLOPT_HTTPHEADER => $headers,
        CURLOPT_TIMEOUT => 20,
    ]);
    $raw = (string) curl_exec($ch);
    $status = (int) curl_getinfo($ch, CURLINFO_HTTP_CODE);
    curl_close($ch);
    return ['status' => $status, 'raw' => $raw, 'json' => json_decode($raw, true)];
}

function aAssert(bool $cond, string $name, string $detail = ''): void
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

// ----------------------------------------------------------------------------
// 0. Bootstrap Super Admin, Admin Khaalid, Student Faarax, and Student Other
// ----------------------------------------------------------------------------
aReq('POST', '/setup/create-super-admin', [
    'full_name' => 'Khaalid Admin',
    'username' => 'khaalidadmin',
    'email' => 'khaalid@aqoonlearn.edu',
    'password' => 'SuperPass123',
    'password_confirmation' => 'SuperPass123',
]);
$adLogin = aReq('POST', '/admin/auth/login', ['identifier' => 'khaalidadmin', 'password' => 'SuperPass123']);
$adminToken = $adLogin['json']['data']['token'] ?? '';
$adminId = (int) ($adLogin['json']['data']['user']['id'] ?? 0);
aAssert($adminToken !== '', 'Admin Khaalid initialized & logged in');

$st1 = aReq('POST', '/auth/register', [
    'full_name' => 'Faarax Student',
    'username' => 'faarax',
    'email' => 'faarax@aqoonlearn.edu',
    'password' => 'StudentPass1',
]);
$faaraxToken = $st1['json']['data']['token'] ?? '';
$faaraxId = (int) ($st1['json']['data']['user']['id'] ?? 0);

$st2 = aReq('POST', '/auth/register', [
    'full_name' => 'Other Student',
    'username' => 'otherstudent',
    'email' => 'other@aqoonlearn.edu',
    'password' => 'StudentPass2',
]);
$otherToken = $st2['json']['data']['token'] ?? '';
$otherId = (int) ($st2['json']['data']['user']['id'] ?? 0);
aAssert($faaraxId > 0 && $otherId > 0, 'Student Faarax and Other Student registered');

// ----------------------------------------------------------------------------
// 1. GROUP MANAGEMENT – FULL CRUD & STRICT STUDENT RESTRICTIONS
// ----------------------------------------------------------------------------
$grpCreate = aReq('POST', '/admin/communication/groups', [
    'name' => 'Software Engineering Cohort',
    'description' => 'Official group for SE students.',
    'status' => 'Active',
    'allow_member_leave' => false,
    'member_ids' => [],
], $adminToken);
$groupId = (int) ($grpCreate['json']['data']['id'] ?? 0);
aAssert($grpCreate['status'] === 201 && $groupId > 0, 'Admin creates communication group', $grpCreate['raw']);

// Create a valid 1x1 PNG for group profile picture upload test
$tmpPng = tempnam(sys_get_temp_dir(), 'aq_grp_') . '.png';
file_put_contents($tmpPng, base64_decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+ip1sAAAAASUVORK5CYII='));

$grpEdit = aReq('PUT', "/admin/communication/groups/{$groupId}", [
    'name' => 'SE Final Year Cohort',
    'description' => 'Updated cohort description.',
], $adminToken);
aAssert($grpEdit['status'] === 200 && ($grpEdit['json']['data']['title'] ?? '') === 'SE Final Year Cohort', 'Admin edits group name & description');

$grpAvatar = aReq('POST', "/admin/communication/groups/{$groupId}/avatar", null, $adminToken, [
    'avatar' => new CURLFile($tmpPng, 'image/png', 'cohort.png'),
]);
@unlink($tmpPng);
aAssert($grpAvatar['status'] === 200 && str_starts_with((string) ($grpAvatar['json']['data']['avatar_path'] ?? ''), '/uploads/groups/'), 'Admin uploads group profile picture', $grpAvatar['raw']);

// Faarax is NOT a member yet -> cannot open group
$faaraxBlockedBefore = aReq('GET', "/conversations/{$groupId}", null, $faaraxToken);
aAssert($faaraxBlockedBefore['status'] === 403, 'Non-member Faarax blocked from opening group (403)');

// Admin adds Faarax to group
$addFaarax = aReq('POST', "/admin/communication/groups/{$groupId}/members", ['member_ids' => [$faaraxId]], $adminToken);
aAssert($addFaarax['status'] === 200 && (int) ($addFaarax['json']['data']['members_count'] ?? 0) === 2, 'Admin adds Faarax to group');

// Faarax can now open and communicate in the group
$faaraxOpenGrp = aReq('GET', "/conversations/{$groupId}", null, $faaraxToken);
$faaraxSendGrp = aReq('POST', '/messages', ['conversation_id' => $groupId, 'body' => 'Hello cohort from Faarax!'], $faaraxToken);
$faaraxGrpMsgId = (int) ($faaraxSendGrp['json']['data']['id'] ?? 0);
aAssert($faaraxOpenGrp['status'] === 200 && $faaraxSendGrp['status'] === 201 && $faaraxGrpMsgId > 0, 'Faarax opens and sends message in authorized group');

// Faarax CANNOT create, edit, delete, or change group picture/members
$fCreateGrp = aReq('POST', '/admin/communication/groups', ['name' => 'Rogue Group'], $faaraxToken);
$fCreateViaMsg = aReq('POST', '/messages', ['recipient_ids' => [$adminId, $otherId], 'subject' => 'Bypass Group', 'body' => 'Try group'], $faaraxToken);
$fEditGrp = aReq('PUT', "/admin/communication/groups/{$groupId}", ['name' => 'Hacked'], $faaraxToken);
$fDelGrp = aReq('DELETE', "/admin/communication/groups/{$groupId}", null, $faaraxToken);
$fLeaveDisallowed = aReq('POST', "/conversations/{$groupId}/leave", [], $faaraxToken);
aAssert(
    $fCreateGrp['status'] === 403 && $fCreateViaMsg['status'] === 403 && $fEditGrp['status'] === 403 && $fDelGrp['status'] === 403 && $fLeaveDisallowed['status'] === 403,
    'Faarax blocked from creating/editing/deleting groups, multi-user bypass, and disallowed leave (all 403)',
    json_encode([$fCreateGrp['status'], $fCreateViaMsg['status'], $fEditGrp['status'], $fDelGrp['status'], $fLeaveDisallowed['status']])
);

// Other student still blocked from Faarax's group
$otherBlockedGrp = aReq('GET', "/conversations/{$groupId}", null, $otherToken);
aAssert($otherBlockedGrp['status'] === 403, 'Unrelated student blocked from group (403)');

// ----------------------------------------------------------------------------
// 2. MESSAGE CRUD (OWN-ONLY FOR STUDENTS, MODERATION + AUDIT FOR ADMINS)
// ----------------------------------------------------------------------------
$dmAdmin = aReq('POST', '/messages', [
    'recipient_ids' => [$faaraxId],
    'subject' => 'Advisor Check-In',
    'body' => 'Hi Faarax, how is your project?',
], $adminToken);
$dmConvId = (int) ($dmAdmin['json']['data']['conversation_id'] ?? 0);
$adminMsgId = (int) ($dmAdmin['json']['data']['id'] ?? 0);
aAssert($dmAdmin['status'] === 201 && $dmConvId > 0, 'Admin sends DM to Faarax');

// Real-time delta sync BEFORE Faarax opens -> shows unread message & new message delta
$syncBefore = aReq('GET', "/conversations/sync?active_conversation_id={$dmConvId}&after_message_id=0", null, $faaraxToken);
aAssert(
    $syncBefore['status'] === 200
        && count($syncBefore['json']['data']['active_delta']['delta_messages'] ?? []) === 1
        && ($syncBefore['json']['data']['active_delta']['delta_messages'][0]['body'] ?? '') === 'Hi Faarax, how is your project?',
    'Real-time delta sync delivers Admin message to Faarax automatically without page reload',
    $syncBefore['raw']
);

// Faarax replies
$dmReply = aReq('POST', '/messages', ['conversation_id' => $dmConvId, 'body' => 'Going great! Draft ready.'], $faaraxToken);
$faaraxDmMsgId = (int) ($dmReply['json']['data']['id'] ?? 0);
aAssert($dmReply['status'] === 201 && $faaraxDmMsgId > 0, 'Faarax replies to Admin');

// Real-time delta sync for Admin sees Faarax's reply using after_message_id cursor
$adminSync = aReq('GET', "/conversations/sync?active_conversation_id={$dmConvId}&after_message_id={$adminMsgId}", null, $adminToken);
aAssert(
    $adminSync['status'] === 200
        && count($adminSync['json']['data']['active_delta']['delta_messages'] ?? []) === 1
        && (int) ($adminSync['json']['data']['active_delta']['delta_messages'][0]['id'] ?? 0) === $faaraxDmMsgId,
    'Real-time delta sync delivers only new reply to Admin without duplicating prior messages'
);

// Faarax edits OWN message -> succeeds
$fEditOwn = aReq('PUT', "/messages/{$faaraxDmMsgId}", ['body' => 'Going great! Final draft ready.'], $faaraxToken);
aAssert($fEditOwn['status'] === 200 && ($fEditOwn['json']['data']['body'] ?? '') === 'Going great! Final draft ready.', 'Faarax edits own message');

// Faarax CANNOT edit or delete Admin's message
$fEditOther = aReq('PUT', "/messages/{$adminMsgId}", ['body' => 'Tampered'], $faaraxToken);
$fDelOther = aReq('DELETE', "/messages/{$adminMsgId}", null, $faaraxToken);
aAssert($fEditOther['status'] === 403 && $fDelOther['status'] === 403, 'Faarax blocked from editing or deleting another user message (403)');

// Admin moderates (edits + soft deletes) message & checks moderation history
$admModEdit = aReq('PUT', "/admin/messages/{$faaraxGrpMsgId}", ['body' => 'Moderated group message.'], $adminToken);
$admModDel = aReq('DELETE', "/admin/messages/{$faaraxGrpMsgId}", ['reason' => 'Policy cleanup'], $adminToken);
$modList = aReq('GET', '/admin/communication/messages?filter=deleted', null, $adminToken);
aAssert(
    $admModEdit['status'] === 200 && $admModDel['status'] === 200 && count($modList['json']['data']['messages'] ?? []) >= 1,
    'Admin moderates (edits & soft-deletes) message with history preserved'
);

// Admin removes Faarax from group & removes group avatar & archives group
$remAvatar = aReq('DELETE', "/admin/communication/groups/{$groupId}/avatar", null, $adminToken);
$remFaarax = aReq('DELETE', "/admin/communication/groups/{$groupId}/members/{$faaraxId}", null, $adminToken);
$faaraxAfterRem = aReq('GET', "/conversations/{$groupId}", null, $faaraxToken);
$archGrp = aReq('DELETE', "/admin/communication/groups/{$groupId}", null, $adminToken);
aAssert(
    $remAvatar['status'] === 200 && $remFaarax['status'] === 200 && $faaraxAfterRem['status'] === 403 && $archGrp['status'] === 200,
    'Admin removes avatar, removes member (blocking future access 403), and archives group'
);

// Audit log check
$logs = aReq('GET', '/admin/system-activities', null, $adminToken);
$actions = array_column($logs['json']['data']['activities'] ?? [], 'action_type');
aAssert(
    in_array('GROUP_CREATED', $actions, true) && in_array('MESSAGE_EDITED', $actions, true) && in_array('MESSAGE_SOFT_DELETED', $actions, true),
    'Audit logs accurately record group creation, message edits, and moderation deletions'
);

// ----------------------------------------------------------------------------
// 3. INDIVIDUAL PERSISTENT LIGHT / DARK THEME PREFERENCES
// ----------------------------------------------------------------------------
$badTheme = aReq('PUT', '/auth/theme', ['theme_preference' => 'purple'], $faaraxToken);
aAssert($badTheme['status'] === 422, 'Invalid theme preference rejected (422)');

$fDark = aReq('PUT', '/auth/theme', ['theme_preference' => 'dark'], $faaraxToken);
$kLight = aReq('PUT', '/auth/theme', ['theme_preference' => 'light'], $adminToken);
aAssert($fDark['status'] === 200 && $kLight['status'] === 200, 'Faarax sets dark mode & Admin Khaalid sets light mode');

// Verify cross-user isolation & persistence across fresh logins
$fRelogin = aReq('POST', '/auth/login', ['identifier' => 'faarax', 'password' => 'StudentPass1']);
$kRelogin = aReq('POST', '/admin/auth/login', ['identifier' => 'khaalidadmin', 'password' => 'SuperPass123']);
$fPref = $fRelogin['json']['data']['user']['theme_preference'] ?? '';
$kPref = $kRelogin['json']['data']['user']['theme_preference'] ?? '';
aAssert($fPref === 'dark' && $kPref === 'light', "Individual user theme preferences persist independently across relogin (Faarax={$fPref}, Khaalid={$kPref})");

echo "\nSUMMARY: {$passed} passed, {$failed} failed\n";
exit($failed > 0 ? 1 : 0);
