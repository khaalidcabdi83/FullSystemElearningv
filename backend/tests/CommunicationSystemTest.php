<?php

declare(strict_types=1);

/**
 * AQOONLEARN Communication System End-to-End Test Suite (12 Verified Scenarios)
 * Runs against isolated `aqoonlearn_qa_db` (SQL files imported cleanly, live DB untouched).
 */

$baseUrl = $argv[1] ?? 'http://127.0.0.1:8097';
$passed = 0;
$failed = 0;

function cReq(string $method, string $path, array|null $body = null, ?string $token = null, ?array $multipart = null): array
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

function cAssert(bool $cond, string $name, string $detail = ''): void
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

// Bootstrap Super Admin, Normal Admin, Student 1, and Student 2
$su = cReq('POST', '/setup/create-super-admin', [
    'full_name' => 'Comm Super Admin',
    'username' => 'commsuper',
    'email' => 'commsuper@aqoonlearn.edu',
    'password' => 'SuperPass123',
    'password_confirmation' => 'SuperPass123',
]);
$suLogin = cReq('POST', '/admin/auth/login', ['identifier' => 'commsuper', 'password' => 'SuperPass123']);
$superToken = $suLogin['json']['data']['token'] ?? '';
$superId = (int) ($suLogin['json']['data']['user']['id'] ?? 0);
cAssert($su['status'] === 201 && $superToken !== '', 'Super Admin initialized & authenticated');

$ad = cReq('POST', '/admin/administrators', [
    'full_name' => 'Comm Moderator Admin',
    'username' => 'commadmin',
    'email' => 'commadmin@aqoonlearn.edu',
    'password' => 'AdminPass123',
    'role' => 'admin',
    'permissions' => ['dashboard.view', 'communication.manage'],
], $superToken);
$adLogin = cReq('POST', '/admin/auth/login', ['identifier' => 'commadmin', 'password' => 'AdminPass123']);
$adminToken = $adLogin['json']['data']['token'] ?? '';
$adminId = (int) ($adLogin['json']['data']['user']['id'] ?? 0);
cAssert($ad['status'] === 201 && $adminToken !== '', 'Second Admin created & authenticated');

$st1 = cReq('POST', '/auth/register', [
    'full_name' => 'Student Alpha',
    'username' => 'stualpha',
    'email' => 'alpha@aqoonlearn.edu',
    'password' => 'StudentPass1',
]);
$stu1Token = $st1['json']['data']['token'] ?? '';
$stu1Id = (int) ($st1['json']['data']['user']['id'] ?? 0);

$st2 = cReq('POST', '/auth/register', [
    'full_name' => 'Student Beta',
    'username' => 'stubeta',
    'email' => 'beta@aqoonlearn.edu',
    'password' => 'StudentPass2',
]);
$stu2Token = $st2['json']['data']['token'] ?? '';
$stu2Id = (int) ($st2['json']['data']['user']['id'] ?? 0);
cAssert($stu1Id > 0 && $stu2Id > 0, 'Student Alpha and Student Beta registered');

// Invalid recipient rejected truthfully (never returns fake delivered)
$invalidSend = cReq('POST', '/messages', [
    'recipient_ids' => [99999],
    'subject' => 'Ghost User',
    'body' => 'Should fail',
], $superToken);
cAssert($invalidSend['status'] === 422, 'Sending to invalid user ID fails truthfully with 422');

// Student cannot initiate unsolicited DM to unrelated student
$stuToStu = cReq('POST', '/messages', [
    'recipient_ids' => [$stu2Id],
    'subject' => 'Private',
    'body' => 'Hey Beta',
], $stu1Token);
cAssert($stuToStu['status'] === 403, 'Student blocked from initiating private DM to unrelated student (403)');

// Scenario 1 + 11: Admin sends message with legitimate attachment to Student 1
$tmpTxt = tempnam(sys_get_temp_dir(), 'aq_att_') . '.txt';
file_put_contents($tmpTxt, "AQOONLEARN Official Syllabus Attachment");
$tmpPhp = tempnam(sys_get_temp_dir(), 'aq_bad_') . '.php';
file_put_contents($tmpPhp, "<?php echo 'evil'; ?>");

// Executable attachment rejected
$badAtt = cReq('POST', '/messages', null, $superToken, [
    'recipient_ids' => json_encode([$stu1Id]),
    'subject' => 'Bad Att',
    'body' => 'Testing security',
    'attachments[0]' => new CURLFile($tmpPhp, 'text/plain', 'exploit.php'),
]);
cAssert($badAtt['status'] === 422, 'Executable .php attachment upload strictly rejected (422)');

$send1 = cReq('POST', '/messages', null, $superToken, [
    'recipient_ids' => json_encode([$stu1Id]),
    'subject' => 'Welcome to Semester 1',
    'body' => 'Hello Student Alpha, please review the attached syllabus.',
    'attachments[0]' => new CURLFile($tmpTxt, 'text/plain', 'syllabus.txt'),
]);
@unlink($tmpTxt);
@unlink($tmpPhp);

$conv1Id = (int) ($send1['json']['data']['conversation_id'] ?? 0);
$msg1Id = (int) ($send1['json']['data']['id'] ?? 0);
$att1Id = (int) ($send1['json']['data']['attachments'][0]['id'] ?? 0);
cAssert(
    $send1['status'] === 201 && $conv1Id > 0 && $att1Id > 0 && ($send1['json']['data']['delivered_count'] ?? 0) === 1,
    'Scenario 1 & 11: Admin sends message + attachment to Student Alpha with truthful delivery count'
);

// Scenario 10 (Before read): Student 1 unread count is 1 and notification exists
$stu1InboxBefore = cReq('GET', '/messages?box=inbox', null, $stu1Token);
$stu1NotifsBefore = cReq('GET', '/notifications', null, $stu1Token);
cAssert(
    ($stu1InboxBefore['json']['data']['unread_count'] ?? 0) === 1
        && ($stu1NotifsBefore['json']['data']['unread_count'] ?? 0) >= 1,
    'Scenario 10: Student Alpha shows 1 unread message and unread notification before opening'
);

// Scenario 3 & 11: Unrelated Student Beta CANNOT open conversation, message, OR download attachment
$idorConv = cReq('GET', "/conversations/{$conv1Id}", null, $stu2Token);
$idorMsg = cReq('GET', "/messages/{$msg1Id}", null, $stu2Token);
$idorAtt = cReq('GET', "/communication/attachments/{$att1Id}/download", null, $stu2Token);
cAssert(
    $idorConv['status'] === 403 && $idorMsg['status'] === 403 && $idorAtt['status'] === 403,
    'Scenario 3 & 11: Unrelated Student Beta blocked from Student Alpha conversation, message, and attachment (403)'
);

// Scenario 2 & 11: Student Alpha opens conversation -> marks message + notification read, downloads attachment
$openConv = cReq('GET', "/conversations/{$conv1Id}", null, $stu1Token);
$stu1InboxAfter = cReq('GET', '/messages?box=inbox', null, $stu1Token);

$chAtt = curl_init($baseUrl . "/communication/attachments/{$att1Id}/download");
curl_setopt_array($chAtt, [CURLOPT_RETURNTRANSFER => true, CURLOPT_HTTPHEADER => ['Authorization: Bearer ' . $stu1Token]]);
$attBody = (string) curl_exec($chAtt);
$attCode = (int) curl_getinfo($chAtt, CURLINFO_HTTP_CODE);
curl_close($chAtt);

cAssert(
    $openConv['status'] === 200
        && count($openConv['json']['data']['messages'] ?? []) === 1
        && ($stu1InboxAfter['json']['data']['unread_count'] ?? -1) === 0
        && $attCode === 200
        && str_contains($attBody, 'AQOONLEARN Official Syllabus Attachment'),
    'Scenario 2, 10 & 11: Student Alpha receives, opens (clearing unread), and downloads attachment'
);

// Scenario 4: Student Alpha replies to Admin inside conversation -> Admin unread increments
$reply1 = cReq('POST', '/messages', [
    'conversation_id' => $conv1Id,
    'body' => 'Thank you! I received the syllabus.',
], $stu1Token);
$superInbox = cReq('GET', '/messages?box=inbox', null, $superToken);
cAssert(
    $reply1['status'] === 201 && ($superInbox['json']['data']['unread_count'] ?? 0) >= 1,
    'Scenario 4: Student Alpha reply delivered to Super Admin inbox'
);

// Scenario 5: Admin-to-Admin / Super-Admin-to-Admin messaging
$a2a = cReq('POST', '/messages', [
    'recipient_ids' => [$adminId],
    'subject' => 'Internal Audit Coordination',
    'body' => 'Please review student enrollment queue.',
], $superToken);
$a2aConv = (int) ($a2a['json']['data']['conversation_id'] ?? 0);
$adminThread = cReq('GET', "/conversations/{$a2aConv}", null, $adminToken);
cAssert(
    $a2a['status'] === 201 && $adminThread['status'] === 200 && count($adminThread['json']['data']['messages'] ?? []) === 1,
    'Scenario 5: Super Admin to Admin direct messaging works cleanly'
);

// Scenario 6: Group conversation (Super Admin + Normal Admin + Student Alpha)
$grp = cReq('POST', '/messages', [
    'recipient_ids' => [$adminId, $stu1Id],
    'subject' => 'Capstone Committee Group',
    'body' => 'Welcome to the capstone review committee.',
], $superToken);
$grpId = (int) ($grp['json']['data']['conversation_id'] ?? 0);
$grpReadByStu1 = cReq('GET', "/conversations/{$grpId}", null, $stu1Token);
$grpReplyByAdmin = cReq('POST', '/messages', ['conversation_id' => $grpId, 'body' => 'Agenda attached soon.'], $adminToken);
$grpBlockedBeta = cReq('GET', "/conversations/{$grpId}", null, $stu2Token);
cAssert(
    $grp['status'] === 201
        && ($grp['json']['data']['conversation_type'] ?? '') === 'group'
        && $grpReadByStu1['status'] === 200
        && $grpReplyByAdmin['status'] === 201
        && $grpBlockedBeta['status'] === 403,
    'Scenario 6: Group conversation allows all members to view/reply & blocks non-members'
);

// Scenario 7: Announcement to ALL students
$annAll = cReq('POST', '/admin/announcements', [
    'title' => 'Campus Exam Schedule Released',
    'body' => 'Final exams begin next Monday at 09:00 AM.',
    'targeting_mode' => 'all_students',
    'status' => 'Published',
    'priority' => 'high',
], $adminToken);
$annAllId = (int) ($annAll['json']['data']['id'] ?? 0);
$stu1Anns = cReq('GET', '/announcements/received', null, $stu1Token);
$stu2Anns = cReq('GET', '/announcements/received', null, $stu2Token);
cAssert(
    $annAll['status'] === 201
        && ($annAll['json']['data']['total_recipients'] ?? 0) === 2
        && count($stu1Anns['json']['data']['announcements'] ?? []) >= 1
        && count($stu2Anns['json']['data']['announcements'] ?? []) >= 1,
    'Scenario 7: Broadcast announcement to all students delivers to both Student Alpha and Student Beta'
);

// Scenario 8 & 9: Selected-Student announcement isolation + Read Tracking + Notification Deduplication
$annSel = cReq('POST', '/admin/announcements', [
    'title' => 'Honors Scholarship Interview — Private',
    'body' => 'Confidential invitation for Student Alpha only.',
    'targeting_mode' => 'selected_students',
    'recipient_ids' => [$stu1Id],
    'status' => 'Published',
], $adminToken);
$annSelId = (int) ($annSel['json']['data']['id'] ?? 0);

// Student Beta must NOT receive it in list and gets 403 on direct fetch
$betaViewSel = cReq('GET', "/announcements/{$annSelId}", null, $stu2Token);
$alphaViewSel = cReq('GET', "/announcements/{$annSelId}", null, $stu1Token);
$adminTrackSel = cReq('GET', "/admin/announcements/{$annSelId}", null, $adminToken);
cAssert(
    $annSel['status'] === 201
        && $betaViewSel['status'] === 403
        && $alphaViewSel['status'] === 200
        && ($adminTrackSel['json']['data']['total_recipients'] ?? 0) === 1
        && ($adminTrackSel['json']['data']['read_count'] ?? 0) === 1,
    'Scenario 8 & 9: Selected-student announcement isolated from Student Beta (403) & read status tracked accurately for Admin',
    "annSel={$annSel['raw']} beta={$betaViewSel['status']} alpha={$alphaViewSel['status']} track={$adminTrackSel['raw']}"
);

// Scenario 12: Admin Dashboard Integration & Persistence Verification
$dashSum = cReq('GET', '/admin/dashboard/summary', null, $superToken);
$commStats = $dashSum['json']['data']['communication'] ?? [];
cAssert(
    $dashSum['status'] === 200
        && (int) ($commStats['total_messages'] ?? 0) >= 4
        && (int) ($commStats['published_announcements'] ?? 0) >= 2
        && (int) ($commStats['announcement_deliveries_read'] ?? 0) >= 1,
    'Scenario 12: Admin Dashboard integrates live persisted Communication metrics',
    $dashSum['raw']
);

echo "\nSUMMARY: {$passed} passed, {$failed} failed\n";
exit($failed > 0 ? 1 : 0);
