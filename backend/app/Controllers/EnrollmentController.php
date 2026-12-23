<?php

declare(strict_types=1);

namespace App\Controllers;

use App\Config\Database;
use App\Helpers\Request;
use App\Helpers\Response;
use App\Services\ActivityLogService;
use App\Services\EnrollmentService;

final class EnrollmentController
{
    private EnrollmentService $enrollments;

    public function __construct()
    {
        $this->enrollments = new EnrollmentService();
    }

    public function studentRequest(Request $request): never
    {
        $courseId = (int) $request->input('course_id', 0);
        if ($courseId <= 0) {
            Response::error('Valid course_id is required.', 422);
        }
        $enr = $this->enrollments->requestEnrollment((int) $request->userId(), $courseId, $request->ip());
        Response::success('Enrollment request submitted.', $enr, 201);
    }

    public function studentHistory(Request $request): never
    {
        $rows = $this->enrollments->listStudentEnrollments((int) $request->userId());
        Response::success('Enrollment history retrieved.', ['enrollments' => $rows]);
    }

    public function studentCompletedCourses(Request $request): never
    {
        $sid = (int) $request->userId();
        $pdo = Database::connection();
        $stmt = $pdo->prepare(
            "SELECT c.id, c.title, c.slug, i.full_name AS instructor_name, e.completed_at
             FROM enrollments e
             INNER JOIN courses c ON c.id = e.course_id
             LEFT JOIN instructors i ON i.id = c.instructor_id
             WHERE e.student_id = :sid AND e.enrollment_status = 'Completed'
             ORDER BY e.completed_at DESC"
        );
        $stmt->execute([':sid' => $sid]);
        Response::success('Completed courses retrieved.', ['courses' => $stmt->fetchAll()]);
    }

    public function adminIndex(Request $request): never
    {
        $status = $request->query('status');
        $rows = $this->enrollments->listAdminEnrollments($status ? (string) $status : null);
        Response::success('Enrollments retrieved.', ['enrollments' => $rows]);
    }

    public function adminShow(Request $request): never
    {
        Response::success('Enrollment retrieved.', $this->enrollments->getById((int) $request->param('id')));
    }

    public function approve(Request $request): never
    {
        $actor = $request->user();
        $res = $this->enrollments->approve(
            (int) $request->param('id'),
            (int) $actor['id'],
            (string) $actor['role'],
            $request->ip(),
            (string) $request->input('note', '')
        );
        Response::success('Enrollment approved.', $res);
    }

    public function reject(Request $request): never
    {
        $actor = $request->user();
        $res = $this->enrollments->reject(
            (int) $request->param('id'),
            (int) $actor['id'],
            (string) $actor['role'],
            $request->ip(),
            (string) $request->input('reason', '')
        );
        Response::success('Enrollment rejected.', $res);
    }

    public function revoke(Request $request): never
    {
        $actor = $request->user();
        $res = $this->enrollments->revoke(
            (int) $request->param('id'),
            (int) $actor['id'],
            (string) $actor['role'],
            $request->ip(),
            (string) $request->input('reason', '')
        );
        Response::success('Enrollment access revoked.', $res);
    }

    public function studentCancel(Request $request): never
    {
        $res = $this->enrollments->cancelByStudent(
            (int) $request->param('id'),
            (int) $request->userId(),
            $request->ip()
        );
        Response::success('Pending enrollment cancelled.', $res);
    }

    public function destroy(Request $request): never
    {
        $id = (int) $request->param('id');
        $this->enrollments->getById($id);
        $pdo = Database::connection();
        $pdo->prepare('DELETE FROM enrollments WHERE id = :id')->execute([':id' => $id]);
        $actor = $request->user();
        ActivityLogService::log((int) $actor['id'], (string) $actor['role'], 'ENROLLMENT_DELETED', "Deleted enrollment #{$id}.", 'enrollment', $id, 'Completed', $request->ip());
        Response::success('Enrollment record deleted.');
    }
}
