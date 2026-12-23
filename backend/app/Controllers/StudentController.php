<?php

declare(strict_types=1);

namespace App\Controllers;

use App\Config\Database;
use App\Helpers\Request;
use App\Helpers\Response;
use App\Helpers\Security;
use App\Services\ActivityLogService;
use App\Services\AuthService;
use App\Services\StudentService;
use App\Services\TokenService;

final class StudentController
{
    private StudentService $students;

    public function __construct()
    {
        $this->students = new StudentService();
    }

    /**
     * Strict IDOR prevention: if route includes {id}, reject mismatches against the authenticated user ID.
     */
    private function assertOwnStudentId(Request $request): int
    {
        $authId = (int) $request->userId();
        $paramId = $request->param('id');
        if ($paramId !== null && (int) $paramId !== $authId) {
            Response::error('Forbidden: you cannot access or modify another student\'s records.', 403);
        }
        return $authId;
    }

    public function dashboard(Request $request): never
    {
        $studentId = $this->assertOwnStudentId($request);
        $data = $this->students->getDashboardData($studentId);
        Response::success('Student dashboard retrieved.', $data);
    }

    public function ownProfile(Request $request): never
    {
        $studentId = $this->assertOwnStudentId($request);
        $user = (new AuthService())->findPublicUserById($studentId);
        $user['can_edit_username'] = true;
        Response::success('Student profile retrieved.', $user);
    }

    public function updateOwnProfile(Request $request): never
    {
        $studentId = $this->assertOwnStudentId($request);
        $updated = $this->students->updateOwnProfile($studentId, $request->all(), $request->ip());
        Response::success('Profile updated successfully.', $updated);
    }

    public function uploadAvatar(Request $request): never
    {
        $studentId = $this->assertOwnStudentId($request);
        $file = $_FILES['avatar'] ?? $_FILES['file'] ?? [];
        $res = $this->students->uploadAvatar($studentId, $file);
        Response::success('Profile picture uploaded.', $res);
    }

    public function getSecurity(Request $request): never
    {
        $studentId = $this->assertOwnStudentId($request);
        $user = (new AuthService())->findPublicUserById($studentId);
        Response::success('Security settings retrieved.', [
            'two_factor_enabled' => (bool) ($user['two_factor_enabled'] ?? false),
            'login_alerts' => (bool) ($user['login_alerts'] ?? true),
            'session_timeout_minutes' => (int) ($user['session_timeout_minutes'] ?? 60),
        ]);
    }

    public function updateSecurity(Request $request): never
    {
        $studentId = $this->assertOwnStudentId($request);
        $pdo = Database::connection();
        $pdo->prepare('UPDATE users SET two_factor_enabled = :tfa, login_alerts = :la WHERE id = :id')
            ->execute([
                ':tfa' => !empty($request->input('two_factor_enabled')) ? 1 : 0,
                ':la' => !empty($request->input('login_alerts', true)) ? 1 : 0,
                ':id' => $studentId,
            ]);
        Response::success('Security settings updated.');
    }

    public function certificates(Request $request): never
    {
        $studentId = $this->assertOwnStudentId($request);
        $certs = $this->students->getCertificates($studentId);
        Response::success('Certificates retrieved.', ['certificates' => $certs]);
    }

    public function downloadCertificate(Request $request): never
    {
        $certId = (int) $request->param('id');
        $pdo = Database::connection();
        $stmt = $pdo->prepare(
            'SELECT cert.*, u.full_name, u.student_id AS student_code, c.title AS course_title
             FROM certificates cert
             INNER JOIN users u ON u.id = cert.student_id
             INNER JOIN courses c ON c.id = cert.course_id
             WHERE cert.id = :id LIMIT 1'
        );
        $stmt->execute([':id' => $certId]);
        $cert = $stmt->fetch();
        if (!$cert) {
            Response::error('Certificate not found.', 404);
        }

        $authUser = $request->user();
        if (($authUser['role'] ?? '') === 'student' && (int) $cert['student_id'] !== (int) $authUser['id']) {
            Response::error('Unauthorized certificate access.', 403);
        }

        $text = sprintf(
            "AQOONLEARN VERIFIED CERTIFICATE\nSerial: %s\nStudent: %s (%s)\nCourse: %s\nIssued: %s\n",
            $cert['certificate_number'],
            $cert['full_name'],
            $cert['student_code'] ?? $cert['student_id'],
            $cert['course_title'],
            $cert['issue_date']
        );
        header('Content-Type: text/plain; charset=utf-8');
        header('Content-Disposition: attachment; filename="certificate-' . $cert['certificate_number'] . '.txt"');
        echo $text;
        exit;
    }

    public function adminIndex(Request $request): never
    {
        $list = $this->students->listStudents($request->queryAll());
        Response::success('Students retrieved.', ['students' => $list]);
    }

    public function adminShow(Request $request): never
    {
        $id = (int) $request->param('id');
        $user = (new AuthService())->findPublicUserById($id);
        if (!$user || ($user['role'] ?? '') !== 'student') {
            Response::error('Student not found.', 404);
        }
        Response::success('Student retrieved.', $user);
    }

    public function adminStore(Request $request): never
    {
        $actor = $request->user();
        $student = $this->students->createStudentByAdmin($request->all(), (int) $actor['id'], (string) $actor['role'], $request->ip());
        Response::success('Student created.', $student, 201);
    }

    public function adminUpdate(Request $request): never
    {
        $id = (int) $request->param('id');
        $actor = $request->user();
        $pdo = Database::connection();
        $existing = (new AuthService())->findPublicUserById($id);
        if (!$existing || ($existing['role'] ?? '') !== 'student') {
            Response::error('Student not found.', 404);
        }
        $input = $request->all();
        $status = in_array($input['status'] ?? $existing['status'], ['Active', 'Suspended', 'Inactive', 'Pending'], true)
            ? ($input['status'] ?? $existing['status'])
            : $existing['status'];

        $pdo->prepare('UPDATE users SET full_name = :fn, username = :un, email = :em, phone = :ph, account_status = :st WHERE id = :id')
            ->execute([
                ':fn' => Security::cleanString($input['full_name'] ?? $existing['full_name']),
                ':un' => Security::cleanString($input['username'] ?? $existing['username']),
                ':em' => strtolower(Security::cleanString($input['email'] ?? $existing['email'])),
                ':ph' => Security::cleanString($input['phone'] ?? ($existing['phone'] ?? '')) ?: null,
                ':st' => $status,
                ':id' => $id,
            ]);

        if ($status !== 'Active') {
            TokenService::revokeAllForUser($id);
        }
        ActivityLogService::log((int) $actor['id'], (string) $actor['role'], 'STUDENT_UPDATED', "Updated student #{$id}.", 'user', $id, 'Completed', $request->ip());
        Response::success('Student updated.', (new AuthService())->findPublicUserById($id));
    }

    public function adminUpdateStatus(Request $request): never
    {
        $id = (int) $request->param('id');
        $actor = $request->user();
        $updated = $this->students->updateStudentStatus(
            $id,
            (string) $request->input('status', ''),
            (int) $actor['id'],
            (string) $actor['role'],
            $request->ip(),
            (string) $request->input('reason', '')
        );
        Response::success('Student status updated.', $updated);
    }

    public function adminDestroy(Request $request): never
    {
        $id = (int) $request->param('id');
        $actor = $request->user();
        $pdo = Database::connection();
        $pdo->prepare(
            "UPDATE users u INNER JOIN roles r ON r.id = u.role_id SET u.deleted_at = NOW(), u.account_status = 'Inactive' WHERE u.id = :id AND r.slug = 'student'"
        )->execute([':id' => $id]);
        TokenService::revokeAllForUser($id);
        ActivityLogService::log((int) $actor['id'], (string) $actor['role'], 'STUDENT_DELETED', "Deactivated/archived student #{$id}.", 'user', $id, 'Completed', $request->ip());
        Response::success('Student archived.');
    }

    public function adminStudentEnrollments(Request $request): never
    {
        $id = (int) $request->param('id');
        $pdo = Database::connection();
        $stmt = $pdo->prepare(
            'SELECT e.*, e.enrollment_status AS status, c.title AS course_title
             FROM enrollments e INNER JOIN courses c ON c.id = e.course_id
             WHERE e.student_id = :id ORDER BY e.id DESC'
        );
        $stmt->execute([':id' => $id]);
        Response::success('Student enrollments fetched.', $stmt->fetchAll());
    }

    public function adminStudentProgress(Request $request): never
    {
        $id = (int) $request->param('id');
        $pdo = Database::connection();
        $stmt = $pdo->prepare(
            "SELECT c.id, c.title AS course_title,
                    (SELECT COUNT(*) FROM lessons l WHERE l.course_id = c.id AND l.status = 'Published') AS total_lessons,
                    (SELECT COUNT(*) FROM lesson_progress lp WHERE lp.course_id = c.id AND lp.student_id = :id1 AND lp.is_completed = 1) AS completed_lessons
             FROM enrollments e INNER JOIN courses c ON c.id = e.course_id
             WHERE e.student_id = :id2 AND e.enrollment_status IN ('Approved', 'Completed')"
        );
        $stmt->execute([':id1' => $id, ':id2' => $id]);
        $rows = array_map(function (array $r): array {
            $t = (int) $r['total_lessons'];
            $c = (int) $r['completed_lessons'];
            $r['progress_percentage'] = $t > 0 ? (int) round(($c / $t) * 100) : 0;
            return $r;
        }, $stmt->fetchAll());
        Response::success('Student progress fetched.', $rows);
    }

    public function adminStudentPayments(Request $request): never
    {
        $id = (int) $request->param('id');
        $pdo = Database::connection();
        $stmt = $pdo->prepare(
            'SELECT p.*, p.transaction_reference AS reference, p.payment_status AS status, c.title AS course_title
             FROM payments p INNER JOIN courses c ON c.id = p.course_id
             WHERE p.student_id = :id ORDER BY p.id DESC'
        );
        $stmt->execute([':id' => $id]);
        Response::success('Student payments fetched.', $stmt->fetchAll());
    }

    public function adminStudentCertificates(Request $request): never
    {
        $id = (int) $request->param('id');
        Response::success('Student certificates fetched.', $this->students->getCertificates($id));
    }
}
