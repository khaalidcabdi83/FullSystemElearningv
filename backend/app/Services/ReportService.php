<?php

declare(strict_types=1);

namespace App\Services;

use App\Config\Database;

final class ReportService
{
    private function dateFilter(string $column, array $query, array &$params): string
    {
        $clauses = [];
        if (!empty($query['from'])) {
            $clauses[] = "DATE({$column}) >= :from_date";
            $params[':from_date'] = $query['from'];
        }
        if (!empty($query['to'])) {
            $clauses[] = "DATE({$column}) <= :to_date";
            $params[':to_date'] = $query['to'];
        }
        return !empty($clauses) ? (' AND ' . implode(' AND ', $clauses)) : '';
    }

    public function getStudentReport(array $query): array
    {
        $pdo = Database::connection();

        if (($query['type'] ?? '') === 'certificates') {
            $rows = $pdo->query(
                "SELECT cert.id, cert.certificate_number AS certificate_code, cert.issue_date AS issued_at,
                        u.full_name AS student_name, u.email AS student_email,
                        c.title AS course_title
                 FROM certificates cert
                 INNER JOIN users u ON u.id = cert.student_id
                 INNER JOIN courses c ON c.id = cert.course_id
                 WHERE cert.status = 'Active'
                 ORDER BY cert.issue_date DESC, cert.id DESC"
            )->fetchAll();
            return ['rows' => $rows, 'certificates' => $rows];
        }

        $params = [];
        $dateSql = $this->dateFilter('u.created_at', $query, $params);
        $stmt = $pdo->prepare(
            "SELECT u.id, u.student_id AS student_code, u.full_name, u.email, u.account_status AS status, u.created_at,
                    (SELECT COUNT(*) FROM enrollments e WHERE e.student_id = u.id) AS enrolled_courses
             FROM users u
             INNER JOIN roles r ON r.id = u.role_id
             WHERE r.slug = 'student' AND u.deleted_at IS NULL {$dateSql}
             ORDER BY u.id DESC"
        );
        $stmt->execute($params);
        $rows = $stmt->fetchAll();

        $active = count(array_filter($rows, fn ($r) => $r['status'] === 'Active'));
        $suspended = count(array_filter($rows, fn ($r) => $r['status'] === 'Suspended'));

        return [
            'summary' => [
                ['label' => 'Total Students', 'value' => count($rows)],
                ['label' => 'Active Students', 'value' => $active],
                ['label' => 'Suspended Students', 'value' => $suspended],
            ],
            'rows' => $rows,
        ];
    }

    public function getCourseReport(array $query): array
    {
        $pdo = Database::connection();
        $params = [];
        $dateSql = $this->dateFilter('c.created_at', $query, $params);

        $stmt = $pdo->prepare(
            "SELECT c.id, c.title, cat.category_name AS category_name, i.full_name AS instructor_name, c.status,
                    (SELECT COUNT(*) FROM enrollments e WHERE e.course_id = c.id AND e.enrollment_status IN ('Approved', 'Completed')) AS enrollments_count,
                    (SELECT COALESCE(SUM(p.amount), 0) FROM payments p WHERE p.course_id = c.id AND p.payment_status = 'Completed') AS revenue,
                    ROUND(
                      COALESCE(
                        (SELECT SUM(CASE WHEN e2.enrollment_status = 'Completed' THEN 1 ELSE 0 END) * 100.0 / NULLIF(COUNT(e2.id), 0)
                         FROM enrollments e2 WHERE e2.course_id = c.id AND e2.enrollment_status IN ('Approved', 'Completed')),
                        0
                      ), 0
                    ) AS completion_rate
             FROM courses c
             LEFT JOIN categories cat ON cat.id = c.category_id
             LEFT JOIN instructors i ON i.id = c.instructor_id
             WHERE c.deleted_at IS NULL {$dateSql}
             ORDER BY enrollments_count DESC"
        );
        $stmt->execute($params);
        $rows = $stmt->fetchAll();

        $chart = array_map(fn ($r) => ['label' => mb_strimwidth((string) $r['title'], 0, 18, '...'), 'value' => (int) $r['enrollments_count']], array_slice($rows, 0, 8));

        return [
            'summary' => [
                ['label' => 'Total Courses', 'value' => count($rows)],
                ['label' => 'Published', 'value' => count(array_filter($rows, fn ($r) => $r['status'] === 'Published'))],
            ],
            'chart' => $chart,
            'rows' => $rows,
        ];
    }

    public function getEnrollmentReport(array $query): array
    {
        $pdo = Database::connection();
        $params = [];
        $dateSql = $this->dateFilter('e.created_at', $query, $params);

        $stmt = $pdo->prepare(
            "SELECT e.id, u.full_name AS student_name, c.title AS course_title, e.enrollment_status AS status, e.created_at
             FROM enrollments e
             INNER JOIN users u ON u.id = e.student_id
             INNER JOIN courses c ON c.id = e.course_id
             WHERE 1=1 {$dateSql}
             ORDER BY e.id DESC"
        );
        $stmt->execute($params);
        $rows = $stmt->fetchAll();

        return [
            'summary' => [
                ['label' => 'Total Enrollments', 'value' => count($rows)],
                ['label' => 'Approved / Completed', 'value' => count(array_filter($rows, fn ($r) => in_array($r['status'], ['Approved', 'Completed'], true)))],
                ['label' => 'Pending', 'value' => count(array_filter($rows, fn ($r) => $r['status'] === 'Pending'))],
                ['label' => 'Rejected', 'value' => count(array_filter($rows, fn ($r) => $r['status'] === 'Rejected'))],
            ],
            'rows' => $rows,
        ];
    }

    public function getFinancialReport(array $query): array
    {
        $pdo = Database::connection();
        $params = [];
        $dateSql = $this->dateFilter('p.created_at', $query, $params);

        $stmt = $pdo->prepare(
            "SELECT p.id, p.transaction_reference AS reference, u.full_name AS student_name, c.title AS course_title,
                    p.amount, p.payment_method, p.payment_status AS status, p.created_at
             FROM payments p
             INNER JOIN users u ON u.id = p.student_id
             INNER JOIN courses c ON c.id = p.course_id
             WHERE 1=1 {$dateSql}
             ORDER BY p.id DESC"
        );
        $stmt->execute($params);
        $rows = $stmt->fetchAll();

        $completedAmt = array_reduce(
            $rows,
            fn ($carry, $r) => $carry + ($r['status'] === 'Completed' ? (float) $r['amount'] : 0),
            0.0
        );

        return [
            'summary' => [
                ['label' => 'Total Transactions', 'value' => count($rows)],
                ['label' => 'Completed Revenue', 'value' => '$' . number_format($completedAmt, 2)],
            ],
            'rows' => $rows,
        ];
    }

    public function getProgressReport(array $query): array
    {
        $pdo = Database::connection();
        $params = [];
        $dateSql = $this->dateFilter('e.created_at', $query, $params);

        $stmt = $pdo->prepare(
            "SELECT e.id, u.full_name AS student_name, c.title AS course_title,
                    (SELECT COUNT(*) FROM lessons l WHERE l.course_id = c.id AND l.status = 'Published') AS total_lessons,
                    (SELECT COUNT(*) FROM lesson_progress lp WHERE lp.course_id = c.id AND lp.student_id = u.id AND lp.is_completed = 1) AS completed_lessons,
                    (SELECT MAX(lp2.completed_at) FROM lesson_progress lp2 WHERE lp2.course_id = c.id AND lp2.student_id = u.id) AS last_activity_at
             FROM enrollments e
             INNER JOIN users u ON u.id = e.student_id
             INNER JOIN courses c ON c.id = e.course_id
             WHERE e.enrollment_status IN ('Approved', 'Completed') {$dateSql}
             ORDER BY e.id DESC"
        );
        $stmt->execute($params);
        $rows = array_map(function (array $r): array {
            $tot = (int) $r['total_lessons'];
            $comp = (int) $r['completed_lessons'];
            $r['progress_percentage'] = $tot > 0 ? (int) round(($comp / $tot) * 100) : 0;
            return $r;
        }, $stmt->fetchAll());

        return ['rows' => $rows, 'progress' => $rows];
    }
}
