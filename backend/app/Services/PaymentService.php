<?php

declare(strict_types=1);

namespace App\Services;

use App\Config\Database;
use App\Helpers\Security;
use App\Helpers\Validator;
use RuntimeException;

final class PaymentService
{
    public function listAdminPayments(?string $status = null): array
    {
        $pdo = Database::connection();
        $where = $status ? 'WHERE p.payment_status = :st' : '';
        $stmt = $pdo->prepare(
            "SELECT p.*, p.transaction_reference AS reference, p.payment_status AS status,
                    u.full_name AS student_name, u.email AS student_email, c.title AS course_title
             FROM payments p
             INNER JOIN users u ON u.id = p.student_id
             INNER JOIN courses c ON c.id = p.course_id
             {$where}
             ORDER BY p.id DESC"
        );
        $stmt->execute($status ? [':st' => $status] : []);
        return $stmt->fetchAll();
    }

    public function listStudentPayments(int $studentId): array
    {
        $pdo = Database::connection();
        $stmt = $pdo->prepare(
            'SELECT p.*, p.transaction_reference AS reference, p.payment_status AS status, c.title AS course_title
             FROM payments p
             INNER JOIN courses c ON c.id = p.course_id
             WHERE p.student_id = :sid
             ORDER BY p.id DESC'
        );
        $stmt->execute([':sid' => $studentId]);
        return $stmt->fetchAll();
    }

    public function recordManualPayment(array $input, int $adminId, string $adminRole, string $ip): array
    {
        Validator::validateOrFail($input, [
            'student_id' => 'required|numeric',
            'course_id' => 'required|numeric',
            'amount' => 'required|numeric',
            'reference' => 'required|min:3|max:120',
            'status' => 'in:Pending,Completed,Failed,Refunded',
        ]);

        $pdo = Database::connection();
        $studentId = (int) $input['student_id'];
        $courseId = (int) $input['course_id'];

        $sCheck = $pdo->prepare("SELECT u.id FROM users u INNER JOIN roles r ON r.id = u.role_id WHERE u.id = :id AND r.slug = 'student' LIMIT 1");
        $sCheck->execute([':id' => $studentId]);
        if (!$sCheck->fetch()) {
            throw new RuntimeException('Referenced student does not exist.', 422);
        }
        $cCheck = $pdo->prepare('SELECT id, title FROM courses WHERE id = :id LIMIT 1');
        $cCheck->execute([':id' => $courseId]);
        $course = $cCheck->fetch();
        if (!$course) {
            throw new RuntimeException('Referenced course does not exist.', 422);
        }

        $ref = Security::cleanString($input['reference']);
        $dup = $pdo->prepare('SELECT id FROM payments WHERE transaction_reference = :r LIMIT 1');
        $dup->execute([':r' => $ref]);
        if ($dup->fetch()) {
            throw new RuntimeException('A payment with this transaction reference already exists.', 409);
        }

        $status = $input['status'] ?? 'Pending';
        $stmt = $pdo->prepare(
            "INSERT INTO payments (student_id, course_id, amount, currency, payment_method, transaction_reference, payment_status, note, verified_by, payment_date)
             VALUES (:sid, :cid, :amt, :cur, :pm, :ref, :st, :note, :vb, IF(:st2 = 'Completed', NOW(), NULL))"
        );
        $stmt->execute([
            ':sid' => $studentId,
            ':cid' => $courseId,
            ':amt' => max(0, (float) $input['amount']),
            ':cur' => Security::cleanString($input['currency'] ?? 'USD'),
            ':pm' => Security::cleanString($input['payment_method'] ?? 'Bank Transfer'),
            ':ref' => $ref,
            ':st' => $status,
            ':note' => Security::cleanString($input['note'] ?? ''),
            ':vb' => $status === 'Completed' ? $adminId : null,
            ':st2' => $status,
        ]);

        $payId = (int) $pdo->lastInsertId();

        $pdo->prepare(
            "INSERT INTO notifications (user_id, target, title, message, notification_type, related_type, related_id)
             VALUES (:uid, 'user', 'Payment Recorded', :msg, 'payment', 'payment', :rid)"
        )->execute([
            ':uid' => $studentId,
            ':msg' => "Payment #{$ref} for '{$course['title']}' recorded with status: {$status}.",
            ':rid' => $payId,
        ]);

        ActivityLogService::log($adminId, $adminRole, 'PAYMENT_RECORDED', "Recorded payment #{$ref} ({$status}).", 'payment', $payId, 'Completed', $ip);
        return $this->getById($payId);
    }

    public function updateStatus(int $id, string $status, string $note, int $adminId, string $adminRole, string $ip): array
    {
        if (!in_array($status, ['Pending', 'Completed', 'Failed', 'Refunded'], true)) {
            throw new RuntimeException('Invalid payment status.', 422);
        }
        $payment = $this->getById($id);
        $pdo = Database::connection();

        $pdo->prepare(
            "UPDATE payments SET payment_status = :st, note = COALESCE(NULLIF(:note, ''), note),
             verified_by = IF(:st2 = 'Completed', :aid, verified_by),
             payment_date = IF(:st3 = 'Completed', COALESCE(payment_date, NOW()), payment_date)
             WHERE id = :id"
        )->execute([
            ':st' => $status,
            ':note' => Security::cleanString($note),
            ':st2' => $status,
            ':aid' => $adminId,
            ':st3' => $status,
            ':id' => $id,
        ]);

        $pdo->prepare(
            "INSERT INTO notifications (user_id, target, title, message, notification_type, related_type, related_id)
             VALUES (:uid, 'user', 'Payment Status Updated', :msg, 'payment', 'payment', :rid)"
        )->execute([
            ':uid' => $payment['student_id'],
            ':msg' => "Your payment #{$payment['reference']} status is now {$status}.",
            ':rid' => $id,
        ]);

        ActivityLogService::log($adminId, $adminRole, 'PAYMENT_STATUS_UPDATED', "Payment #{$payment['reference']} changed to {$status}.", 'payment', $id, 'Completed', $ip);
        return $this->getById($id);
    }

    public function getRevenueReport(): array
    {
        $pdo = Database::connection();

        $gross = (float) $pdo->query("SELECT COALESCE(SUM(amount), 0) FROM payments WHERE payment_status = 'Completed'")->fetchColumn();
        $count = (int) $pdo->query("SELECT COUNT(*) FROM payments WHERE payment_status = 'Completed'")->fetchColumn();
        $refunded = (float) $pdo->query("SELECT COALESCE(SUM(amount), 0) FROM refunds WHERE refund_status = 'Completed'")->fetchColumn();

        $monthly = $pdo->query(
            "SELECT DATE_FORMAT(created_at, '%b %Y') AS month, COALESCE(SUM(amount), 0) AS revenue
             FROM payments WHERE payment_status = 'Completed'
             GROUP BY DATE_FORMAT(created_at, '%Y-%m'), DATE_FORMAT(created_at, '%b %Y')
             ORDER BY DATE_FORMAT(created_at, '%Y-%m') ASC"
        )->fetchAll();

        $byCourse = $pdo->query(
            "SELECT c.title AS course, COUNT(p.id) AS transactions, COALESCE(SUM(p.amount), 0) AS revenue
             FROM payments p
             INNER JOIN courses c ON c.id = p.course_id
             WHERE p.payment_status = 'Completed'
             GROUP BY c.id, c.title
             ORDER BY revenue DESC"
        )->fetchAll();

        return [
            'gross_revenue' => $gross,
            'completed_count' => $count,
            'total_refunded' => $refunded,
            'monthly_revenue' => $monthly,
            'by_course' => $byCourse,
        ];
    }

    public function getById(int $id): array
    {
        $pdo = Database::connection();
        $stmt = $pdo->prepare(
            'SELECT p.*, p.transaction_reference AS reference, p.payment_status AS status,
                    u.full_name AS student_name, c.title AS course_title
             FROM payments p
             INNER JOIN users u ON u.id = p.student_id
             INNER JOIN courses c ON c.id = p.course_id
             WHERE p.id = :id LIMIT 1'
        );
        $stmt->execute([':id' => $id]);
        $row = $stmt->fetch();
        if (!$row) {
            throw new RuntimeException('Payment not found.', 404);
        }
        return $row;
    }
}
