<?php

declare(strict_types=1);

/**
 * AQOONLEARN End-to-End Integration Test Suite
 * Imports database/aqoonlearn_db.sql into an isolated aqoonlearn_test_db
 * and tests all PHP backend services, triggers, constraints, and RBAC rules.
 */

use App\Config\Database;
use App\Config\Env;
use App\Helpers\Autoloader;
use App\Services\AdminService;
use App\Services\AuthService;
use App\Services\CMSService;
use App\Services\CourseService;
use App\Services\EnrollmentService;
use App\Services\PaymentService;
use App\Services\ReportService;
use App\Services\SetupService;
use App\Services\StudentService;

require_once dirname(__DIR__) . '/app/Helpers/Autoloader.php';
Autoloader::register(dirname(__DIR__) . '/app');

Env::load(dirname(__DIR__) . '/.env');
putenv('DB_DATABASE=aqoonlearn_test_db');
$_ENV['DB_DATABASE'] = 'aqoonlearn_test_db';

$host = (string) Env::get('DB_HOST', '127.0.0.1');
$port = (string) Env::get('DB_PORT', '3306');
$user = (string) Env::get('DB_USERNAME', 'root');
$pass = (string) Env::get('DB_PASSWORD', '');

// Prepare isolated test DB by importing standalone database/aqoonlearn_db.sql via mysql CLI
$sqlSource = file_get_contents(dirname(__DIR__, 2) . '/database/aqoonlearn_db.sql');
if ($sqlSource === false) {
    fwrite(STDERR, "FAIL: Could not read database/aqoonlearn_db.sql\n");
    exit(1);
}
$testSql = str_replace('`aqoonlearn_db`', '`aqoonlearn_test_db`', $sqlSource);
$tmpFile = sys_get_temp_dir() . '/aqoonlearn_test_import.sql';
file_put_contents($tmpFile, $testSql);

$mysqlBin = is_file('A:\\xampp\\mysql\\bin\\mysql.exe') ? 'A:\\xampp\\mysql\\bin\\mysql.exe' : 'mysql';
$rootPdo = new PDO("mysql:host={$host};port={$port};charset=utf8mb4", $user, $pass, [
    PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
]);
$rootPdo->exec('DROP DATABASE IF EXISTS aqoonlearn_test_db');

$passArg = $pass !== '' ? (' -p' . escapeshellarg($pass)) : '';
$cmd = escapeshellarg($mysqlBin) . ' -h ' . escapeshellarg($host) . ' -P ' . escapeshellarg($port) . ' -u ' . escapeshellarg($user) . $passArg . ' --default-character-set=utf8mb4 < ' . escapeshellarg($tmpFile);
exec($cmd, $out, $exitCode);
@unlink($tmpFile);
if ($exitCode !== 0) {
    fwrite(STDERR, "FAIL: Failed to import aqoonlearn_db.sql into aqoonlearn_test_db\n");
    exit(1);
}

function assertTrue(bool $cond, string $label): void
{
    if (!$cond) {
        fwrite(STDERR, "FAIL: {$label}\n");
        exit(1);
    }
    echo "PASS: {$label}\n";
}

function assertThrows(callable $fn, int $expectedCode, string $label): void
{
    try {
        $fn();
        fwrite(STDERR, "FAIL (expected exception {$expectedCode}): {$label}\n");
        exit(1);
    } catch (RuntimeException $e) {
        if ($e->getCode() !== $expectedCode) {
            fwrite(STDERR, "FAIL (got {$e->getCode()}, expected {$expectedCode}): {$label} -> {$e->getMessage()}\n");
            exit(1);
        }
        echo "PASS: {$label}\n";
    }
}

$setup = new SetupService();
$auth = new AuthService();
$students = new StudentService();
$courses = new CourseService();
$enrollments = new EnrollmentService();
$cms = new CMSService();
$admins = new AdminService();
$payments = new PaymentService();
$reports = new ReportService();

// 1. Fresh DB has no Super Admin
$status = $setup->getStatus();
assertTrue($status['needs_setup'] === true && $status['super_admin_exists'] === false, 'Fresh install requires Super Admin setup');

// 2. First-time Super Admin creation succeeds
$super = $setup->createInitialSuperAdmin([
    'full_name' => 'Initial Super Admin',
    'username' => 'superadmin',
    'email' => 'super@aqoonlearn.edu',
    'password' => 'StrongPass123',
    'password_confirmation' => 'StrongPass123',
], '127.0.0.1');
assertTrue($super['role'] === 'super_admin', 'Initial Super Admin created');

// 3. Second setup attempt is permanently blocked (403)
assertThrows(fn () => $setup->createInitialSuperAdmin([
    'full_name' => 'Attacker Admin',
    'username' => 'attacker',
    'email' => 'attacker@aqoonlearn.edu',
    'password' => 'StrongPass123',
    'password_confirmation' => 'StrongPass123',
], '127.0.0.1'), 403, 'Second Super Admin setup permanently blocked');

// 4. DB trigger blocks resetting system_initialization
$pdo = Database::connection();
$triggerBlocked = false;
try {
    $pdo->exec('UPDATE system_initialization SET is_completed = 0 WHERE id = 1');
} catch (PDOException) {
    $triggerBlocked = true;
}
assertTrue($triggerBlocked, 'Database trigger prevents resetting system_initialization');

// 5. Cannot suspend or delete last active Super Admin
assertThrows(fn () => $admins->updateAdminStatus((int) $super['id'], 'Suspended', (int) $super['id'], 'super_admin', '127.0.0.1'), 422, 'Last active Super Admin cannot be suspended');

// 6. Public student registration always enforces student role
$stuReg = $auth->registerStudent([
    'full_name' => 'Amina Hassan',
    'username' => 'amina',
    'email' => 'amina@aqoonlearn.edu',
    'password' => 'StudentPass1',
    'role' => 'super_admin',
], '127.0.0.1', 'TestSuite');
$studentId = (int) $stuReg['user']['id'];
assertTrue($stuReg['user']['role'] === 'student', 'Public registration strictly enforces student role');

// 7. Course, Lesson, Enrollment Authorization, Certificate, Revocation
$course = $courses->createCourse([
    'title' => 'Enterprise PHP Architecture',
    'description' => 'Deep dive into secure REST API engineering with PHP 8 and MySQL.',
    'category_id' => 1,
    'instructor_id' => 1,
    'price' => 49.00,
    'difficulty' => 'Intermediate',
    'status' => 'Published',
], (int) $super['id'], 'super_admin', '127.0.0.1');
$courseId = (int) $course['id'];

$pdo->prepare("INSERT INTO lessons (course_id, title, content, duration, lesson_order, status) VALUES (:cid, 'Lesson 1: PDO Security', 'Prepared statements...', '20', 1, 'Published')")
    ->execute([':cid' => $courseId]);
$lessonId = (int) $pdo->lastInsertId();

$enr = $enrollments->requestEnrollment($studentId, $courseId, '127.0.0.1');
assertTrue($enr['status'] === 'Pending', 'Enrollment request starts as Pending');

assertThrows(fn () => $enrollments->requestEnrollment($studentId, $courseId, '127.0.0.1'), 409, 'Duplicate enrollment request rejected');
assertThrows(fn () => $courses->getStudentCourseLessons($studentId, $courseId), 403, 'Pending student blocked from protected course lessons');

$enrollments->approve((int) $enr['id'], (int) $super['id'], 'super_admin', '127.0.0.1', 'Approved');
$lessons = $courses->getStudentCourseLessons($studentId, $courseId);
assertTrue(count($lessons) === 1, 'Approved student accesses course lessons');

$courses->markLessonCompletion($studentId, $lessonId, true, '127.0.0.1');
$certs = $students->getCertificates($studentId);
assertTrue(count($certs) === 1, 'Certificate automatically issued upon 100% lesson completion');

$enrollments->reject((int) $enr['id'], (int) $super['id'], 'super_admin', '127.0.0.1', 'Revoked');
assertThrows(fn () => $courses->getStudentCourseLessons($studentId, $courseId), 403, 'Revoked enrollment immediately denies lesson access');

// 8. CMS Page versioning & normalized collections
$cms->saveAdminPage('about', ['heading' => 'Updated About v2', 'status' => 'Published'], (int) $super['id'], 'super_admin', '127.0.0.1');
$revs = $cms->getPageRevisions('about');
assertTrue(count($revs) >= 1, 'CMS page revision snapshot created');

// 9. Payments, Admin Dashboard metrics, Reports
$payments->recordManualPayment([
    'student_id' => $studentId,
    'course_id' => $courseId,
    'amount' => 49.00,
    'reference' => 'TEST-REF-1001',
    'status' => 'Completed',
], (int) $super['id'], 'super_admin', '127.0.0.1');
$summary = $admins->getDashboardSummary();
assertTrue((float) $summary['total_revenue'] === 49.0 && $summary['total_certificates'] === 1, 'Admin dashboard calculates real DB revenue & certificates');

$finReport = $reports->getFinancialReport([]);
assertTrue(count($finReport['rows']) === 1, 'Financial report returns verified transactions');

// Clean up isolated test DB
$rootPdo->exec('DROP DATABASE IF EXISTS aqoonlearn_test_db');
echo "\nALL DATABASE & BACKEND INTEGRATION TESTS PASSED.\n";
