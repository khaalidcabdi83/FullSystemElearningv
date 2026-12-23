<?php

declare(strict_types=1);

namespace App\Services;

use App\Config\Database;
use App\Helpers\Security;
use RuntimeException;

final class EnrollmentService
{
    public function requestEnrollment(int $studentId, int $courseId, string $ip): array
    {
        $pdo = Database::connection();

        $cStmt = $pdo->prepare("SELECT id, title, price, status FROM courses WHERE id = :id AND status = 'Published' AND deleted_at IS NULL LIMIT 1");
        $cStmt->execute([':id' => $courseId]);
        $course = $cStmt->fetch();
        if (!$course) {
            throw new RuntimeException('Course is unavailable for enrollment.', 404);
        }

        $dupStmt = $pdo->prepare('SELECT id, enrollment_status FROM enrollments WHERE student_id = :sid AND course_id = :cid LIMIT 1');
        $dupStmt->execute([':sid' => $studentId, ':cid' => $courseId]);
        $existing = $dupStmt->fetch();
        if ($existing) {
            if (in_array($existing['enrollment_status'], ['Rejected', 'Revoked'], true)) {
                $pdo->prepare("UPDATE enrollments SET enrollment_status = 'Pending', rejection_reason = NULL, requested_at = NOW(), updated_at = NOW() WHERE id = :id")
                    ->execute([':id' => $existing['id']]);
                return $this->getById((int) $existing['id']);
            }
            throw new RuntimeException("You already have an enrollment ({$existing['enrollment_status']}) for this course.", 409);
        }

        $ins = $pdo->prepare(
            "INSERT INTO enrollments (student_id, course_id, enrollment_status, requested_at) VALUES (:sid, :cid, 'Pending', NOW())"
        );
        $ins->execute([':sid' => $studentId, ':cid' => $courseId]);
        $enrId = (int) $pdo->lastInsertId();

        $pdo->prepare(
            "INSERT INTO notifications (user_id, target, title, message, notification_type, related_type, related_id)
             VALUES (:uid, 'user', 'Enrollment Requested', :msg, 'enrollment', 'enrollment', :rid)"
        )->execute([
            ':uid' => $studentId,
            ':msg' => "Your enrollment request for '{$course['title']}' is pending administrator approval.",
            ':rid' => $enrId,
        ]);

        $pdo->prepare(
            "INSERT INTO notifications (user_id, target, title, message, notification_type, related_type, related_id)
             VALUES (NULL, 'all_admins', 'New Enrollment Request', :msg, 'enrollment', 'enrollment', :rid)"
        )->execute([
            ':msg' => "A student requested enrollment in '{$course['title']}'.",
            ':rid' => $enrId,
        ]);

        ActivityLogService::log(
            $studentId,
            'student',
            'ENROLLMENT_REQUESTED',
            "Student requested enrollment in '{$course['title']}'.",
            'enrollment',
            $enrId,
            'Pending',
            $ip
        );

        return $this->getById($enrId);
    }

    public function listAdminEnrollments(?string $status = null): array
    {
        $pdo = Database::connection();
        $where = $status ? 'WHERE e.enrollment_status = :st' : '';
        $sql = "SELECT e.*, e.enrollment_status AS status, e.rejection_reason AS note,
                       u.full_name AS student_name, u.email AS student_email, u.student_id AS student_code,
                       c.title AS course_title, c.price AS course_price
                FROM enrollments e
                INNER JOIN users u ON u.id = e.student_id
                INNER JOIN courses c ON c.id = e.course_id
                {$where}
                ORDER BY e.id DESC";
        $stmt = $pdo->prepare($sql);
        $stmt->execute($status ? [':st' => $status] : []);
        return $stmt->fetchAll();
    }

    public function listStudentEnrollments(int $studentId): array
    {
        $pdo = Database::connection();
        $stmt = $pdo->prepare(
            'SELECT e.*, e.enrollment_status AS status, e.rejection_reason AS note,
                    c.title AS course_title, c.slug AS course_slug, i.full_name AS instructor_name
             FROM enrollments e
             INNER JOIN courses c ON c.id = e.course_id
             LEFT JOIN instructors i ON i.id = c.instructor_id
             WHERE e.student_id = :sid
             ORDER BY e.id DESC'
        );
        $stmt->execute([':sid' => $studentId]);
        return $stmt->fetchAll();
    }

    public function approve(int $id, int $adminId, string $adminRole, string $ip, string $note = ''): array
    {
        $enr = $this->getById($id);
        $pdo = Database::connection();

        $pdo->prepare(
            "UPDATE enrollments SET enrollment_status = 'Approved', reviewed_by = :aid, reviewed_at = NOW(), rejection_reason = NULL WHERE id = :id"
        )->execute([
            ':aid' => $adminId,
            ':id' => $id,
        ]);

        $pdo->prepare(
            "INSERT INTO notifications (user_id, target, title, message, notification_type, related_type, related_id)
             VALUES (:uid, 'user', 'Enrollment Approved', :msg, 'enrollment', 'enrollment', :rid)"
        )->execute([
            ':uid' => $enr['student_id'],
            ':msg' => "Your enrollment in '{$enr['course_title']}' has been approved. You can now access lessons.",
            ':rid' => $id,
        ]);

        ActivityLogService::log(
            $adminId,
            $adminRole,
            'ENROLLMENT_APPROVED',
            "Approved enrollment #{$id} for {$enr['student_name']} in '{$enr['course_title']}'.",
            'enrollment',
            $id,
            'Completed',
            $ip
        );

        return $this->getById($id);
    }

    public function reject(int $id, int $adminId, string $adminRole, string $ip, string $reason = ''): array
    {
        $enr = $this->getById($id);
        $pdo = Database::connection();

        $pdo->prepare(
            "UPDATE enrollments SET enrollment_status = 'Rejected', reviewed_by = :aid, reviewed_at = NOW(), rejection_reason = :note WHERE id = :id"
        )->execute([
            ':aid' => $adminId,
            ':note' => Security::cleanString($reason) ?: 'Declined by administrator.',
            ':id' => $id,
        ]);

        $pdo->prepare(
            "INSERT INTO notifications (user_id, target, title, message, notification_type, related_type, related_id)
             VALUES (:uid, 'user', 'Enrollment Declined', :msg, 'enrollment', 'enrollment', :rid)"
        )->execute([
            ':uid' => $enr['student_id'],
            ':msg' => "Your enrollment request for '{$enr['course_title']}' was declined." . ($reason ? " Note: {$reason}" : ''),
            ':rid' => $id,
        ]);

        ActivityLogService::log(
            $adminId,
            $adminRole,
            'ENROLLMENT_REJECTED',
            "Rejected enrollment #{$id} for {$enr['student_name']}.",
            'enrollment',
            $id,
            'Completed',
            $ip
        );

        return $this->getById($id);
    }

    public function revoke(int $id, int $adminId, string $adminRole, string $ip, string $reason = ''): array
    {
        $enr = $this->getById($id);
        $pdo = Database::connection();

        $pdo->prepare(
            "UPDATE enrollments SET enrollment_status = 'Revoked', reviewed_by = :aid, reviewed_at = NOW(), rejection_reason = :note WHERE id = :id"
        )->execute([
            ':aid' => $adminId,
            ':note' => Security::cleanString($reason) ?: 'Access revoked by administrator.',
            ':id' => $id,
        ]);

        ActivityLogService::log(
            $adminId,
            $adminRole,
            'ENROLLMENT_REVOKED',
            "Revoked enrollment #{$id} for {$enr['student_name']} in '{$enr['course_title']}'.",
            'enrollment',
            $id,
            'Completed',
            $ip
        );

        return $this->getById($id);
    }

    public function cancelByStudent(int $id, int $studentId, string $ip): array
    {
        $enr = $this->getById($id);
        if ((int) $enr['student_id'] !== $studentId) {
            throw new RuntimeException('Forbidden: you cannot cancel another student\'s enrollment.', 403);
        }
        if ($enr['enrollment_status'] !== 'Pending') {
            throw new RuntimeException('Only pending enrollment requests can be cancelled.', 422);
        }
        $pdo = Database::connection();
        $pdo->prepare("UPDATE enrollments SET enrollment_status = 'Rejected', rejection_reason = 'Cancelled by student' WHERE id = :id")
            ->execute([':id' => $id]);

        ActivityLogService::log($studentId, 'student', 'ENROLLMENT_CANCELLED', "Student cancelled pending enrollment #{$id}.", 'enrollment', $id, 'Completed', $ip);
        return $this->getById($id);
    }

    public function getById(int $id): array
    {
        $pdo = Database::connection();
        $stmt = $pdo->prepare(
            'SELECT e.*, e.enrollment_status AS status, e.rejection_reason AS note,
                    u.full_name AS student_name, u.email AS student_email, c.title AS course_title
             FROM enrollments e
             INNER JOIN users u ON u.id = e.student_id
             INNER JOIN courses c ON c.id = e.course_id
             WHERE e.id = :id LIMIT 1'
        );
        $stmt->execute([':id' => $id]);
        $row = $stmt->fetch();
        if (!$row) {
            throw new RuntimeException('Enrollment record not found.', 404);
        }
        return $row;
    }
}
