<?php

declare(strict_types=1);

namespace App\Controllers;

use App\Config\Database;
use App\Helpers\Request;
use App\Helpers\Response;
use App\Helpers\Security;
use App\Helpers\Validator;
use App\Services\ActivityLogService;
use App\Services\PaymentService;

final class PaymentController
{
    private PaymentService $payments;

    public function __construct()
    {
        $this->payments = new PaymentService();
    }

    public function studentIndex(Request $request): never
    {
        $rows = $this->payments->listStudentPayments((int) $request->userId());
        Response::success('Student payments retrieved.', ['payments' => $rows]);
    }

    public function studentInitiate(Request $request): never
    {
        $input = $request->all();
        Validator::validateOrFail($input, ['course_id' => 'required|numeric', 'payment_method' => 'required']);
        $sid = (int) $request->userId();
        $cid = (int) $input['course_id'];

        $pdo = Database::connection();
        $cStmt = $pdo->prepare("SELECT id, title, price FROM courses WHERE id = :id AND status = 'Published' AND deleted_at IS NULL LIMIT 1");
        $cStmt->execute([':id' => $cid]);
        $course = $cStmt->fetch();
        if (!$course) {
            Response::error('Course not found.', 404);
        }

        $ref = 'PAY-' . strtoupper(substr(bin2hex(random_bytes(5)), 0, 10));
        $pdo->prepare(
            "INSERT INTO payments (student_id, course_id, amount, currency, payment_method, transaction_reference, payment_status)
             VALUES (:sid, :cid, :amt, 'USD', :pm, :ref, 'Pending')"
        )->execute([
            ':sid' => $sid,
            ':cid' => $cid,
            ':amt' => (float) $course['price'],
            ':pm' => Security::cleanString((string) $input['payment_method']),
            ':ref' => $ref,
        ]);

        $id = (int) $pdo->lastInsertId();
        ActivityLogService::log($sid, 'student', 'PAYMENT_INITIATED', "Submitted payment #{$ref} for '{$course['title']}'.", 'payment', $id, 'Pending', $request->ip());
        Response::success('Payment submitted for verification.', $this->payments->getById($id), 201);
    }

    public function studentReceipt(Request $request): never
    {
        $payment = $this->payments->getById((int) $request->param('id'));
        if ((int) $payment['student_id'] !== (int) $request->userId()) {
            Response::error('Unauthorized receipt access.', 403);
        }
        Response::success('Receipt retrieved.', $payment);
    }

    public function adminIndex(Request $request): never
    {
        $status = $request->query('status');
        $rows = $this->payments->listAdminPayments($status ? (string) $status : null);
        Response::success('Payments retrieved.', ['payments' => $rows]);
    }

    public function adminShow(Request $request): never
    {
        Response::success('Payment retrieved.', $this->payments->getById((int) $request->param('id')));
    }

    public function adminStore(Request $request): never
    {
        $actor = $request->user();
        $created = $this->payments->recordManualPayment($request->all(), (int) $actor['id'], (string) $actor['role'], $request->ip());
        Response::success('Payment recorded.', $created, 201);
    }

    public function updateStatus(Request $request): never
    {
        $actor = $request->user();
        $updated = $this->payments->updateStatus(
            (int) $request->param('id'),
            (string) $request->input('status', ''),
            (string) $request->input('note', ''),
            (int) $actor['id'],
            (string) $actor['role'],
            $request->ip()
        );
        Response::success('Payment status updated.', $updated);
    }

    public function refundsIndex(Request $request): never
    {
        $pdo = Database::connection();
        $rows = $pdo->query(
            'SELECT r.*, r.refund_status AS status, p.transaction_reference AS payment_reference, u.full_name AS student_name
             FROM refunds r
             INNER JOIN payments p ON p.id = r.payment_id
             INNER JOIN users u ON u.id = p.student_id
             ORDER BY r.id DESC'
        )->fetchAll();
        Response::success('Refunds retrieved.', ['refunds' => $rows]);
    }

    public function createRefund(Request $request): never
    {
        $input = $request->all();
        Validator::validateOrFail($input, ['payment_id' => 'required', 'amount' => 'required|numeric', 'reason' => 'required|min:3']);
        $pdo = Database::connection();

        $pidOrRef = $input['payment_id'];
        $pStmt = $pdo->prepare('SELECT * FROM payments WHERE id = :id OR transaction_reference = :ref LIMIT 1');
        $pStmt->execute([':id' => is_numeric($pidOrRef) ? (int) $pidOrRef : 0, ':ref' => (string) $pidOrRef]);
        $payment = $pStmt->fetch();
        if (!$payment) {
            Response::error('Referenced payment not found.', 404);
        }

        $actor = $request->user();
        $pdo->prepare("INSERT INTO refunds (payment_id, amount, reason, refund_status, processed_by) VALUES (:pid, :amt, :rsn, 'Pending', :pb)")
            ->execute([':pid' => $payment['id'], ':amt' => (float) $input['amount'], ':rsn' => Security::cleanString((string) $input['reason']), ':pb' => $actor['id']]);
        Response::success('Refund created.', ['id' => (int) $pdo->lastInsertId()], 201);
    }

    public function updateRefundStatus(Request $request): never
    {
        $id = (int) $request->param('id');
        $status = (string) $request->input('status', 'Completed');
        if (!in_array($status, ['Pending', 'Completed', 'Rejected'], true)) {
            Response::error('Invalid refund status.', 422);
        }
        $pdo = Database::connection();
        $rStmt = $pdo->prepare('SELECT * FROM refunds WHERE id = :id LIMIT 1');
        $rStmt->execute([':id' => $id]);
        $refund = $rStmt->fetch();
        if (!$refund) {
            Response::error('Refund not found.', 404);
        }
        $pdo->prepare('UPDATE refunds SET refund_status = :st WHERE id = :id')->execute([':st' => $status, ':id' => $id]);
        if ($status === 'Completed') {
            $pdo->prepare("UPDATE payments SET payment_status = 'Refunded' WHERE id = :pid")->execute([':pid' => $refund['payment_id']]);
        }
        Response::success('Refund status updated.');
    }

    public function revenueReport(Request $request): never
    {
        Response::success('Revenue report retrieved.', $this->payments->getRevenueReport());
    }
}
