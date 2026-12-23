<?php

declare(strict_types=1);

/**
 * AQOONLEARN Full-System HTTP QA & Security Audit Suite
 * Executes real HTTP requests against a live PHP router + MySQL database (aqoonlearn_qa_db).
 */

$baseUrl = $argv[1] ?? 'http://127.0.0.1:8099';
$passed = 0;
$failed = 0;

function req(string $method, string $path, ?array $body = null, ?string $token = null): array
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
        CURLOPT_TIMEOUT => 15,
    ]);
    if ($body !== null) {
        curl_setopt($ch, CURLOPT_POSTFIELDS, json_encode($body));
    }
    $raw = curl_exec($ch);
    $status = (int) curl_getinfo($ch, CURLINFO_HTTP_CODE);
    curl_close($ch);
    $json = is_string($raw) ? json_decode($raw, true) : null;
    return ['status' => $status, 'raw' => $raw, 'json' => $json];
}

function assertCheck(bool $cond, string $name, string $detail = ''): void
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
// 1. FIRST-TIME SUPER ADMIN SETUP + CONCURRENCY RACE TEST
// ----------------------------------------------------------------------------
$st1 = req('GET', '/setup/status');
assertCheck($st1['status'] === 200 && ($st1['json']['data']['needs_setup'] ?? false) === true, 'Setup status reports needs_setup=true on fresh DB');

// Invalid weak password rejected
$badSetup = req('POST', '/setup/create-super-admin', [
    'full_name' => 'Test',
    'username' => 'bad',
    'email' => 'not-an-email',
    'password' => '123',
    'password_confirmation' => '123',
]);
assertCheck($badSetup['status'] === 422, 'Setup rejects invalid email & weak password with 422');

// Concurrent race condition test with 2 simultaneous POST /setup/create-super-admin calls
$mh = curl_multi_init();
$handles = [];
foreach ([1, 2] as $idx) {
    $ch = curl_init($baseUrl . '/setup/create-super-admin');
    curl_setopt_array($ch, [
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_POST => true,
        CURLOPT_HTTPHEADER => ['Content-Type: application/json', 'Accept: application/json'],
        CURLOPT_POSTFIELDS => json_encode([
            'full_name' => "Super Admin {$idx}",
            'username' => "superadmin{$idx}",
            'email' => "super{$idx}@aqoonlearn.edu",
            'password' => 'SuperPass123',
            'password_confirmation' => 'SuperPass123',
        ]),
    ]);
    $handles[$idx] = $ch;
    curl_multi_add_handle($mh, $ch);
}
do {
    $mrc = curl_multi_exec($mh, $active);
    if ($active) {
        curl_multi_select($mh);
    }
} while ($active && $mrc === CURLM_OK);

$statuses = [];
$superEmail = null;
foreach ($handles as $idx => $ch) {
    $code = (int) curl_getinfo($ch, CURLINFO_HTTP_CODE);
    $statuses[] = $code;
    if ($code === 201) {
        $superEmail = "super{$idx}@aqoonlearn.edu";
    }
    curl_multi_remove_handle($mh, $ch);
    curl_close($ch);
}
curl_multi_close($mh);
sort($statuses);
assertCheck($statuses === [201, 403] || $statuses === [201, 409], 'Simultaneous setup requests create strictly ONE Super Admin', json_encode($statuses));

$st2 = req('GET', '/setup/status');
assertCheck(($st2['json']['data']['needs_setup'] ?? true) === false, 'Setup status permanently locked after initialization');

$again = req('POST', '/setup/create-super-admin', [
    'full_name' => 'Rogue Admin',
    'username' => 'rogue',
    'email' => 'rogue@aqoonlearn.edu',
    'password' => 'RoguePass123',
    'password_confirmation' => 'RoguePass123',
]);
assertCheck($again['status'] === 403, 'Subsequent setup request rejected with 403');

// ----------------------------------------------------------------------------
// 2. SUPER ADMIN LOGIN & LAST SUPER ADMIN PROTECTION
// ----------------------------------------------------------------------------
$superLogin = req('POST', '/admin/auth/login', ['identifier' => $superEmail, 'password' => 'SuperPass123']);
$superToken = $superLogin['json']['data']['token'] ?? '';
$superId = (int) ($superLogin['json']['data']['user']['id'] ?? 0);
assertCheck($superLogin['status'] === 200 && $superToken !== '', 'Initial Super Admin login succeeds');

$suspendLast = req('PATCH', "/admin/administrators/{$superId}/status", ['status' => 'Suspended'], $superToken);
assertCheck($suspendLast['status'] === 422, 'Last active Super Admin cannot be suspended');

$deleteLast = req('DELETE', "/admin/administrators/{$superId}", null, $superToken);
assertCheck($deleteLast['status'] === 422, 'Last active Super Admin cannot be deleted');

// ----------------------------------------------------------------------------
// 3. STUDENT AUTHENTICATION, ISOLATION & IDOR TESTS
// ----------------------------------------------------------------------------
$reg1 = req('POST', '/auth/register', [
    'full_name' => 'Student One',
    'username' => 'studentone',
    'email' => 'student1@aqoonlearn.edu',
    'password' => 'StudentPass1',
    'role' => 'super_admin', // Attempted privilege escalation
]);
$stu1Token = $reg1['json']['data']['token'] ?? '';
$stu1Id = (int) ($reg1['json']['data']['user']['id'] ?? 0);
assertCheck($reg1['status'] === 201 && ($reg1['json']['data']['user']['role'] ?? '') === 'student', 'Student 1 registration enforces student role');

$reg2 = req('POST', '/auth/register', [
    'full_name' => 'Student Two',
    'username' => 'studenttwo',
    'email' => 'student2@aqoonlearn.edu',
    'password' => 'StudentPass2',
]);
$stu2Token = $reg2['json']['data']['token'] ?? '';
$stu2Id = (int) ($reg2['json']['data']['user']['id'] ?? 0);
assertCheck($reg2['status'] === 201 && $stu2Id !== $stu1Id, 'Student 2 registered separately');

$badLogin = req('POST', '/auth/login', ['identifier' => 'student1@aqoonlearn.edu', 'password' => 'WrongPass123']);
assertCheck($badLogin['status'] === 401, 'Incorrect password rejected with 401');

$stuAdminLogin = req('POST', '/admin/auth/login', ['identifier' => 'student1@aqoonlearn.edu', 'password' => 'StudentPass1']);
assertCheck($stuAdminLogin['status'] === 403, 'Student blocked from Admin login endpoint (403)');

$unauth = req('GET', '/student/dashboard');
assertCheck($unauth['status'] === 401, 'Unauthenticated request to protected student dashboard rejected (401)');

// IDOR tests: Student 1 trying to access Student 2 resources
$idorDash = req('GET', "/students/{$stu2Id}/dashboard", null, $stu1Token);
assertCheck($idorDash['status'] === 403, 'IDOR: Student 1 blocked from Student 2 dashboard (403)');

$idorProf = req('GET', "/students/{$stu2Id}/profile", null, $stu1Token);
assertCheck($idorProf['status'] === 403, 'IDOR: Student 1 blocked from Student 2 profile (403)');

$ownDash = req('GET', "/students/{$stu1Id}/dashboard", null, $stu1Token);
assertCheck($ownDash['status'] === 200 && (int) ($ownDash['json']['data']['student']['id'] ?? 0) === $stu1Id, 'Student 1 retrieves own dashboard');

// Student blocked from Setup and Admin APIs
$stuSetup = req('POST', '/setup/create-super-admin', [
    'full_name' => 'X', 'username' => 'xxx', 'email' => 'x@x.com', 'password' => 'StudentPass1', 'password_confirmation' => 'StudentPass1',
], $stu1Token);
assertCheck($stuSetup['status'] === 403, 'Setup endpoint rejects requests once initialized');

$stuAdminApi = req('GET', '/admin/dashboard', null, $stu1Token);
assertCheck($stuAdminApi['status'] === 403, 'Student blocked from Admin dashboard API (403)');

// ----------------------------------------------------------------------------
// 4. ADMIN RBAC, PERMISSIONS & SESSION REVOCATION ON SUSPENSION
// ----------------------------------------------------------------------------
$createAdmin = req('POST', '/admin/administrators', [
    'full_name' => 'Content Admin',
    'username' => 'contentadmin',
    'email' => 'content@aqoonlearn.edu',
    'password' => 'AdminPass123',
    'role' => 'admin',
    'permissions' => ['dashboard.view', 'courses.manage'],
], $superToken);
$subAdminId = (int) ($createAdmin['json']['data']['id'] ?? 0);
assertCheck($createAdmin['status'] === 201, 'Super Admin creates limited Normal Admin', "status={$createAdmin['status']} body={$createAdmin['raw']}");

$subLogin = req('POST', '/admin/auth/login', ['identifier' => 'contentadmin', 'password' => 'AdminPass123']);
$subToken = $subLogin['json']['data']['token'] ?? '';
assertCheck($subLogin['status'] === 200 && $subToken !== '', 'Normal Admin login succeeds');

$subDash = req('GET', '/admin/dashboard/summary', null, $subToken);
assertCheck($subDash['status'] === 200, 'Normal Admin accesses permitted dashboard summary');

$subSuperOnly = req('GET', '/admin/administrators', null, $subToken);
assertCheck($subSuperOnly['status'] === 403, 'Normal Admin blocked from Super Admin management (403)');

$subNoPerm = req('GET', '/admin/students', null, $subToken);
assertCheck($subNoPerm['status'] === 403, 'Normal Admin blocked from ungranted students.manage module (403)');

$subSelfEdit = req('PUT', "/admin/administrators/{$subAdminId}", ['full_name' => 'Updated Content Admin'], $subToken);
assertCheck($subSelfEdit['status'] === 200 && ($subSelfEdit['json']['data']['full_name'] ?? '') === 'Updated Content Admin', 'Normal Admin edits own non-privilege profile fields');

$subSelfEscalate = req('PUT', "/admin/administrators/{$subAdminId}", ['role' => 'super_admin'], $subToken);
assertCheck($subSelfEscalate['status'] === 403, 'Normal Admin blocked from escalating own role (403)');

// Suspend Normal Admin -> existing token must immediately fail
$suspendSub = req('PATCH', "/admin/administrators/{$subAdminId}/status", ['status' => 'Suspended'], $superToken);
assertCheck($suspendSub['status'] === 200, 'Super Admin suspends Normal Admin');

$subAfterSuspend = req('GET', '/admin/dashboard/summary', null, $subToken);
assertCheck(in_array($subAfterSuspend['status'], [401, 403], true), 'Suspended admin session immediately rejected');

// ----------------------------------------------------------------------------
// 5. COURSES, LESSONS, ENROLLMENTS, CERTIFICATES, PAYMENTS & CMS CRUD
// ----------------------------------------------------------------------------
$cat = req('POST', '/admin/categories', ['name' => 'QA Engineering', 'description' => 'Testing & Security'], $superToken);
$catId = (int) ($cat['json']['data']['id'] ?? 0);
assertCheck($cat['status'] === 201, 'Category created');

$crs = req('POST', '/admin/courses', [
    'title' => 'Security Auditing 101',
    'description' => 'Comprehensive application security auditing and testing.',
    'category_id' => $catId,
    'instructor_id' => 1,
    'price' => 120.00,
    'difficulty' => 'Advanced',
    'status' => 'Published',
], $superToken);
$crsId = (int) ($crs['json']['data']['id'] ?? 0);
assertCheck($crs['status'] === 201, 'Course created and published');

// Archive & Restore course
$arch = req('PATCH', "/admin/courses/{$crsId}/status", ['status' => 'Archived'], $superToken);
$rest = req('PATCH', "/admin/courses/{$crsId}/status", ['status' => 'Published'], $superToken);
assertCheck($arch['status'] === 200 && $rest['status'] === 200, 'Course archive and restore succeed');

$les1 = req('POST', '/admin/lessons', ['course_id' => $crsId, 'title' => 'Lesson One', 'content' => 'Part 1', 'lesson_order' => 1, 'status' => 'Published'], $superToken);
$les2 = req('POST', '/admin/lessons', ['course_id' => $crsId, 'title' => 'Lesson Two', 'content' => 'Part 2', 'lesson_order' => 2, 'status' => 'Published'], $superToken);
$les1Id = (int) ($les1['json']['data']['id'] ?? 0);
$les2Id = (int) ($les2['json']['data']['id'] ?? 0);
assertCheck($les1['status'] === 201 && $les2['status'] === 201, 'Lessons created');

$reord = req('POST', "/admin/courses/{$crsId}/lessons/reorder", ['orderedIds' => [$les2Id, $les1Id]], $superToken);
assertCheck($reord['status'] === 200, 'Lessons reordered');

// Student 1 enrolls -> Pending -> cannot view lessons -> Admin approves -> completes all lessons -> gets Certificate
$enr1 = req('POST', '/student/enrollments', ['course_id' => $crsId], $stu1Token);
$enr1Id = (int) ($enr1['json']['data']['id'] ?? 0);
assertCheck($enr1['status'] === 201 && ($enr1['json']['data']['status'] ?? '') === 'Pending', 'Student enrollment starts Pending');

$blockedLessons = req('GET', "/student/courses/{$crsId}/lessons", null, $stu1Token);
assertCheck($blockedLessons['status'] === 403, 'Pending student denied protected course lessons');

$app1 = req('PATCH', "/admin/enrollments/{$enr1Id}/approve", ['note' => 'Verified'], $superToken);
assertCheck($app1['status'] === 200, 'Admin approves Student 1 enrollment');

$allowedLessons = req('GET', "/student/courses/{$crsId}/lessons", null, $stu1Token);
assertCheck($allowedLessons['status'] === 200 && count($allowedLessons['json']['data']['lessons'] ?? []) === 2, 'Approved student accesses course lessons');

req('POST', "/student/lessons/{$les1Id}/progress", ['completed' => true], $stu1Token);
req('POST', "/student/lessons/{$les2Id}/progress", ['completed' => true], $stu1Token);

$certs1 = req('GET', "/students/{$stu1Id}/certificates", null, $stu1Token);
$certId = (int) ($certs1['json']['data']['certificates'][0]['id'] ?? 0);
assertCheck($certs1['status'] === 200 && $certId > 0, 'Student 1 receives certificate upon 100% completion');

// IDOR on Student 1 certificate by Student 2
$idorCert = req('GET', "/certificates/{$certId}/download", null, $stu2Token);
assertCheck($idorCert['status'] === 403, 'IDOR: Student 2 blocked from downloading Student 1 certificate');

// Student 2 enrolls & cancels pending request
$enr2 = req('POST', '/student/enrollments', ['course_id' => $crsId], $stu2Token);
$enr2Id = (int) ($enr2['json']['data']['id'] ?? 0);
$cancel2 = req('PATCH', "/student/enrollments/{$enr2Id}/cancel", null, $stu2Token);
assertCheck($cancel2['status'] === 200, 'Student 2 cancels own pending enrollment');

// Admin revokes Student 1 enrollment -> lesson access denied immediately
$rev1 = req('PATCH', "/admin/enrollments/{$enr1Id}/revoke", ['reason' => 'Audit revocation'], $superToken);
$afterRev = req('GET', "/student/courses/{$crsId}/lessons", null, $stu1Token);
assertCheck($rev1['status'] === 200 && $afterRev['status'] === 403, 'Revoking enrollment immediately blocks lesson access');

// Payments: Pending excluded from revenue, Completed included
$payPending = req('POST', '/admin/payments', [
    'student_id' => $stu1Id, 'course_id' => $crsId, 'amount' => 120.00, 'reference' => 'QA-PEND-1', 'status' => 'Pending',
], $superToken);
$sumBefore = req('GET', '/admin/dashboard/summary', null, $superToken);
assertCheck((float) ($sumBefore['json']['data']['total_revenue'] ?? -1) === 0.0, 'Pending payment excluded from total_revenue');

$payComp = req('POST', '/admin/payments', [
    'student_id' => $stu1Id, 'course_id' => $crsId, 'amount' => 120.00, 'reference' => 'QA-COMP-1', 'status' => 'Completed',
], $superToken);
$sumAfter = req('GET', '/admin/dashboard/summary', null, $superToken);
assertCheck((float) ($sumAfter['json']['data']['total_revenue'] ?? 0) === 120.0, 'Completed payment accurately included in total_revenue');

// CMS CRUD + Public reflection
$cmsSave = req('PUT', '/admin/cms/pages/footer', [
    'description' => 'Updated QA Footer Summary',
    'contact_email' => 'qa@aqoonlearn.edu',
    'contact_phone' => '+252610000001',
    'facebook_url' => 'https://facebook.com/aqoonlearn',
    'status' => 'Published',
], $superToken);
$boot = req('GET', '/cms/bootstrap');
assertCheck($cmsSave['status'] === 200 && ($boot['json']['data']['footer']['contact_email'] ?? '') === 'qa@aqoonlearn.edu', 'CMS footer changes immediately reflected on public bootstrap');

// CMS Page Revision History + Restore
req('PUT', '/admin/cms/pages/about', ['heading' => 'About V1', 'status' => 'Published'], $superToken);
req('PUT', '/admin/cms/pages/about', ['heading' => 'About V2', 'status' => 'Published'], $superToken);
$revs = req('GET', '/admin/cms/pages/about/revisions', null, $superToken);
$revId = (int) ($revs['json']['data']['revisions'][0]['id'] ?? 0);
$restRev = $revId > 0 ? req('POST', "/admin/cms/pages/about/restore/{$revId}", null, $superToken) : ['status' => 0];
assertCheck($revs['status'] === 200 && $restRev['status'] === 200, 'CMS page revision history & restore succeed');

// Analytics date range filtering
$an30 = req('GET', '/admin/dashboard/analytics?range=30d', null, $superToken);
$an12 = req('GET', '/admin/dashboard/analytics?range=12m', null, $superToken);
assertCheck($an30['status'] === 200 && ($an30['json']['data']['range'] ?? '') === '30d' && ($an12['json']['data']['range'] ?? '') === '12m', 'Analytics endpoints respond to date range filters');

// Financial CSV export
$chCsv = curl_init($baseUrl . '/admin/reports/financial?format=csv');
curl_setopt_array($chCsv, [
    CURLOPT_RETURNTRANSFER => true,
    CURLOPT_HTTPHEADER => ['Authorization: Bearer ' . $superToken],
]);
$csvBody = (string) curl_exec($chCsv);
$csvCode = (int) curl_getinfo($chCsv, CURLINFO_HTTP_CODE);
curl_close($chCsv);
assertCheck($csvCode === 200 && str_contains($csvBody, 'reference') && str_contains($csvBody, 'QA-COMP-1'), 'Financial report exports valid CSV');

// Upload security: reject disguised PHP file upload
$tmpPhp = tempnam(sys_get_temp_dir(), 'aq_bad_') . '.php';
file_put_contents($tmpPhp, "<?php echo 'pwn'; ?>");
$chUp = curl_init($baseUrl . '/admin/courses/thumbnail');
curl_setopt_array($chUp, [
    CURLOPT_RETURNTRANSFER => true,
    CURLOPT_POST => true,
    CURLOPT_HTTPHEADER => ['Authorization: Bearer ' . $superToken],
    CURLOPT_POSTFIELDS => ['thumbnail' => new CURLFile($tmpPhp, 'image/png', 'shell.php')],
]);
$upRaw = curl_exec($chUp);
$upCode = (int) curl_getinfo($chUp, CURLINFO_HTTP_CODE);
curl_close($chUp);
@unlink($tmpPhp);
assertCheck(in_array($upCode, [400, 415, 422], true), 'Executable PHP file upload rejected', "status={$upCode} body={$upRaw}");

// Support Tickets + Reply IDOR test
$tkt = req('POST', '/support-tickets', ['subject' => 'QA Help', 'description' => 'Need assistance', 'priority' => 'High'], $stu1Token);
$tktId = (int) ($tkt['json']['data']['id'] ?? 0);
$ownReply = $tktId > 0 ? req('POST', "/support-tickets/{$tktId}/reply", ['message' => 'Follow up'], $stu1Token) : ['status' => 0];
$idorReply = $tktId > 0 ? req('POST', "/support-tickets/{$tktId}/reply", ['message' => 'Hijack'], $stu2Token) : ['status' => 0];
assertCheck($tkt['status'] === 201 && in_array($ownReply['status'], [200, 201], true) && $idorReply['status'] === 403, 'Support ticket reply enforces ownership (403 on IDOR)');

// Forgot & Reset password endpoints
$fp = req('POST', '/auth/forgot-password', ['email' => 'student1@aqoonlearn.edu']);
$rpBad = req('POST', '/auth/reset-password', ['token' => 'invalid-token', 'password' => 'ResetPass123', 'password_confirmation' => 'ResetPass123']);
assertCheck($fp['status'] === 200 && in_array($rpBad['status'], [400, 404, 422], true), 'Forgot password succeeds and invalid reset token is rejected');

// Activity logs check
$logs = req('GET', '/admin/system-activities', null, $superToken);
assertCheck($logs['status'] === 200 && count($logs['json']['data']['activities'] ?? []) >= 5, 'System Activity Center records audited events');

// Password change revokes existing token
$pwChange = req('POST', '/auth/change-password', ['current_password' => 'StudentPass1', 'new_password' => 'NewStudentPass1'], $stu1Token);
$afterPwToken = req('GET', "/students/{$stu1Id}/profile", null, $stu1Token);
assertCheck($pwChange['status'] === 200 && $afterPwToken['status'] === 401, 'Password change revokes prior session token');

// Suspend Student 2 -> login rejected
req('PATCH', "/admin/students/{$stu2Id}/status", ['status' => 'Suspended'], $superToken);
$stu2SuspendedLogin = req('POST', '/auth/login', ['identifier' => 'student2@aqoonlearn.edu', 'password' => 'StudentPass2']);
assertCheck($stu2SuspendedLogin['status'] === 403, 'Suspended student blocked from logging in');

echo "\nSUMMARY: {$passed} passed, {$failed} failed\n";
exit($failed > 0 ? 1 : 0);
