<?php

declare(strict_types=1);

namespace App\Services;

use App\Config\Database;
use App\Helpers\FileUpload;
use App\Helpers\Security;
use App\Helpers\Validator;
use RuntimeException;

final class StudentService
{
    public function getDashboardData(int $studentId): array
    {
        $pdo = Database::connection();

        $profile = (new AuthService())->findPublicUserById($studentId);
        if (!$profile || ($profile['role'] ?? '') !== 'student') {
            throw new RuntimeException('Student profile not found.', 404);
        }

        $enrStmt = $pdo->prepare(
            "SELECT
                COUNT(*) AS total_enrolled,
                SUM(CASE WHEN enrollment_status = 'Approved' THEN 1 ELSE 0 END) AS active_courses,
                SUM(CASE WHEN enrollment_status = 'Completed' THEN 1 ELSE 0 END) AS completed_courses,
                SUM(CASE WHEN enrollment_status = 'Pending' THEN 1 ELSE 0 END) AS pending_enrollments
             FROM enrollments WHERE student_id = :sid"
        );
        $enrStmt->execute([':sid' => $studentId]);
        $enrStats = $enrStmt->fetch() ?: [];

        $totalLessonsStmt = $pdo->prepare(
            "SELECT COUNT(l.id)
             FROM lessons l
             INNER JOIN enrollments e ON e.course_id = l.course_id
             WHERE e.student_id = :sid AND e.enrollment_status IN ('Approved', 'Completed') AND l.status = 'Published'"
        );
        $totalLessonsStmt->execute([':sid' => $studentId]);
        $totalAuthorizedLessons = (int) $totalLessonsStmt->fetchColumn();

        $compLessonsStmt = $pdo->prepare(
            "SELECT COUNT(lp.id)
             FROM lesson_progress lp
             INNER JOIN enrollments e ON e.course_id = lp.course_id AND e.student_id = lp.student_id
             WHERE lp.student_id = :sid AND lp.is_completed = 1 AND e.enrollment_status IN ('Approved', 'Completed')"
        );
        $compLessonsStmt->execute([':sid' => $studentId]);
        $completedLessons = (int) $compLessonsStmt->fetchColumn();
        $remainingLessons = max(0, $totalAuthorizedLessons - $completedLessons);
        $overallProgress = $totalAuthorizedLessons > 0
            ? (int) round(($completedLessons / $totalAuthorizedLessons) * 100)
            : 0;

        $certCountStmt = $pdo->prepare("SELECT COUNT(*) FROM certificates WHERE student_id = :sid AND status = 'Active'");
        $certCountStmt->execute([':sid' => $studentId]);
        $certCount = (int) $certCountStmt->fetchColumn();

        $coursesStmt = $pdo->prepare(
            "SELECT c.id, c.title, c.slug, c.thumbnail, i.full_name AS instructor_name,
                    e.enrollment_status, e.requested_at AS enrollment_date,
                    (SELECT COUNT(*) FROM lessons l WHERE l.course_id = c.id AND l.status = 'Published') AS total_lessons,
                    (SELECT COUNT(*) FROM lesson_progress lp WHERE lp.course_id = c.id AND lp.student_id = :sid1 AND lp.is_completed = 1) AS completed_lessons
             FROM enrollments e
             INNER JOIN courses c ON c.id = e.course_id
             LEFT JOIN instructors i ON i.id = c.instructor_id
             WHERE e.student_id = :sid2 AND e.enrollment_status IN ('Approved', 'Completed') AND c.deleted_at IS NULL
             ORDER BY e.updated_at DESC
             LIMIT 5"
        );
        $coursesStmt->execute([':sid1' => $studentId, ':sid2' => $studentId]);
        $recentCourses = array_map(function (array $row): array {
            $tot = (int) $row['total_lessons'];
            $comp = (int) $row['completed_lessons'];
            $row['progress'] = $tot > 0 ? (int) round(($comp / $tot) * 100) : 0;
            return $row;
        }, $coursesStmt->fetchAll());

        $completionChart = array_map(fn (array $c) => [
            'course' => mb_strimwidth((string) $c['title'], 0, 20, '...'),
            'progress' => $c['progress'],
        ], $recentCourses);

        $trendStmt = $pdo->prepare(
            "SELECT DATE_FORMAT(completed_at, '%b %Y') AS label, COUNT(*) AS value
             FROM lesson_progress
             WHERE student_id = :sid AND is_completed = 1 AND completed_at IS NOT NULL
             GROUP BY DATE_FORMAT(completed_at, '%Y-%m'), DATE_FORMAT(completed_at, '%b %Y')
             ORDER BY DATE_FORMAT(completed_at, '%Y-%m') ASC
             LIMIT 6"
        );
        $trendStmt->execute([':sid' => $studentId]);
        $progressChart = $trendStmt->fetchAll();

        $actStmt = $pdo->prepare(
            'SELECT id, action AS action_type, description, created_at FROM admin_activity_logs WHERE admin_id = :sid ORDER BY id DESC LIMIT 8'
        );
        $actStmt->execute([':sid' => $studentId]);
        $recentActivity = $actStmt->fetchAll();

        $notifStmt = $pdo->prepare(
            "SELECT id, title, message, notification_type, related_type, related_id, link_url, is_read, created_at FROM notifications
             WHERE user_id = :sid OR target IN ('all_students', 'all_users')
             ORDER BY id DESC LIMIT 5"
        );
        $notifStmt->execute([':sid' => $studentId]);
        $recentNotifications = $notifStmt->fetchAll();

        $recentAnnouncements = (new CommunicationService())->listRecipientAnnouncements($studentId);
        $unreadMsgStmt = $pdo->prepare(
            'SELECT COUNT(*) FROM message_recipients mr INNER JOIN messages m ON m.id = mr.message_id
             WHERE mr.recipient_id = :sid AND mr.is_read = 0 AND mr.deleted_by_recipient = 0 AND m.deleted_at IS NULL'
        );
        $unreadMsgStmt->execute([':sid' => $studentId]);
        $unreadMessagesCount = (int) $unreadMsgStmt->fetchColumn();

        $payStmt = $pdo->prepare(
            'SELECT p.id, p.transaction_reference AS reference, p.amount, p.currency, p.payment_status AS status, p.created_at, c.title AS course_title
             FROM payments p
             LEFT JOIN courses c ON c.id = p.course_id
             WHERE p.student_id = :sid
             ORDER BY p.id DESC LIMIT 5'
        );
        $payStmt->execute([':sid' => $studentId]);
        $recentPayments = $payStmt->fetchAll();

        $recStmt = $pdo->prepare(
            "SELECT c.id, c.title, c.slug, c.thumbnail, c.price, c.duration, c.difficulty,
                    cat.category_name, i.full_name AS instructor_name,
                    (SELECT COUNT(*) FROM lessons l WHERE l.course_id = c.id AND l.status = 'Published') AS lessons_count
             FROM courses c
             LEFT JOIN categories cat ON cat.id = c.category_id
             LEFT JOIN instructors i ON i.id = c.instructor_id
             WHERE c.status = 'Published' AND c.deleted_at IS NULL
               AND c.id NOT IN (SELECT course_id FROM enrollments WHERE student_id = :sid)
             ORDER BY c.is_featured DESC, c.id DESC
             LIMIT 3"
        );
        $recStmt->execute([':sid' => $studentId]);
        $recommended = $recStmt->fetchAll();

        return [
            'student' => $profile,
            'stats' => [
                'total_enrolled_courses' => (int) ($enrStats['total_enrolled'] ?? 0),
                'active_courses' => (int) ($enrStats['active_courses'] ?? 0),
                'completed_courses' => (int) ($enrStats['completed_courses'] ?? 0),
                'pending_enrollments' => (int) ($enrStats['pending_enrollments'] ?? 0),
                'completed_lessons' => $completedLessons,
                'remaining_lessons' => $remainingLessons,
                'overall_progress' => $overallProgress,
                'certificates_earned' => $certCount,
            ],
            'learning_progress_chart' => $progressChart,
            'course_completion_chart' => $completionChart,
            'recent_courses' => $recentCourses,
            'recent_activity' => $recentActivity,
            'upcoming_activities' => [],
            'recent_notifications' => $recentNotifications,
            'recent_announcements' => array_slice($recentAnnouncements, 0, 5),
            'unread_messages_count' => $unreadMessagesCount,
            'recent_payments' => $recentPayments,
            'recommended_courses' => $recommended,
        ];
    }

    public function updateOwnProfile(int $studentId, array $input, string $ip): array
    {
        $pdo = Database::connection();
        $current = (new AuthService())->findPublicUserById($studentId);
        if (!$current) {
            throw new RuntimeException('Student not found.', 404);
        }

        $fullName = Security::cleanString($input['full_name'] ?? $current['full_name']);
        $username = Security::cleanString($input['username'] ?? $current['username']);
        $email = strtolower(Security::cleanString($input['email'] ?? $current['email']));
        $phone = Security::cleanString($input['phone'] ?? ($current['phone'] ?? ''));

        Validator::validateOrFail([
            'full_name' => $fullName,
            'username' => $username,
            'email' => $email,
        ], [
            'full_name' => 'required|min:2|max:150',
            'username' => 'required|username',
            'email' => 'required|email|max:160',
        ]);

        $dup = $pdo->prepare('SELECT id FROM users WHERE (email = :e OR username = :u) AND id <> :id LIMIT 1');
        $dup->execute([':e' => $email, ':u' => $username, ':id' => $studentId]);
        if ($dup->fetch()) {
            throw new RuntimeException('Email or username is already taken by another user.', 409);
        }

        $emailChanged = $email !== strtolower((string) $current['email']);

        $upd = $pdo->prepare(
            'UPDATE users
             SET full_name = :fn, username = :un, email = :em, phone = :ph,
                 date_of_birth = :dob, gender = :gen, address = :addr, city = :city, country = :country, bio = :bio
             WHERE id = :id'
        );
        $upd->execute([
            ':fn' => $fullName,
            ':un' => $username,
            ':em' => $email,
            ':ph' => $phone ?: null,
            ':dob' => !empty($input['date_of_birth']) ? $input['date_of_birth'] : $current['date_of_birth'],
            ':gen' => isset($input['gender']) ? Security::cleanString((string) $input['gender']) : $current['gender'],
            ':addr' => isset($input['address']) ? Security::cleanString((string) $input['address']) : $current['address'],
            ':city' => isset($input['city']) ? Security::cleanString((string) $input['city']) : $current['city'],
            ':country' => isset($input['country']) ? Security::cleanString((string) $input['country']) : $current['country'],
            ':bio' => isset($input['bio']) ? Security::cleanString((string) $input['bio']) : $current['bio'],
            ':id' => $studentId,
        ]);

        ActivityLogService::log($studentId, 'student', 'PROFILE_UPDATED', 'Student updated personal profile.', 'user', $studentId, 'Completed', $ip);

        $updated = (new AuthService())->findPublicUserById($studentId);
        $updated['email_verification_sent'] = $emailChanged;
        return $updated;
    }

    public function uploadAvatar(int $studentId, array $file): array
    {
        $relative = FileUpload::storeImage($file, 'avatars');
        $url = '/uploads/' . $relative;
        $pdo = Database::connection();
        $pdo->prepare('UPDATE users SET profile_image = :a WHERE id = :id')->execute([':a' => $url, ':id' => $studentId]);
        return ['avatar' => $url, 'profile_picture' => $url, 'profile_image' => $url, 'url' => $url];
    }

    public function getCertificates(int $studentId): array
    {
        $pdo = Database::connection();
        $stmt = $pdo->prepare(
            "SELECT cert.id, cert.certificate_number, cert.certificate_number AS certificate_code,
                    cert.issue_date, cert.issue_date AS issued_at, cert.certificate_file, cert.status,
                    c.id AS course_id, c.title AS course_title,
                    u.full_name AS student_name, u.student_id AS student_code
             FROM certificates cert
             INNER JOIN courses c ON c.id = cert.course_id
             INNER JOIN users u ON u.id = cert.student_id
             WHERE cert.student_id = :sid AND cert.status = 'Active'
             ORDER BY cert.issue_date DESC, cert.id DESC"
        );
        $stmt->execute([':sid' => $studentId]);
        return $stmt->fetchAll();
    }

    public function listStudents(array $filters = []): array
    {
        $pdo = Database::connection();
        $where = ["r.slug = 'student'", 'u.deleted_at IS NULL'];
        $params = [];

        if (!empty($filters['status'])) {
            $where[] = 'u.account_status = :status';
            $params[':status'] = $filters['status'];
        }
        if (!empty($filters['q'])) {
            $where[] = '(u.full_name LIKE :q OR u.email LIKE :q2 OR u.username LIKE :q3 OR u.student_id LIKE :q4)';
            $q = '%' . $filters['q'] . '%';
            $params[':q'] = $q;
            $params[':q2'] = $q;
            $params[':q3'] = $q;
            $params[':q4'] = $q;
        }

        $sql = 'SELECT u.id, u.student_id, u.student_id AS student_code, u.full_name, u.username, u.email, u.phone,
                       u.account_status AS status, u.profile_image AS avatar, u.last_login_at, u.created_at, u.updated_at
                FROM users u
                INNER JOIN roles r ON r.id = u.role_id
                WHERE ' . implode(' AND ', $where) . ' ORDER BY u.id DESC';
        $stmt = $pdo->prepare($sql);
        $stmt->execute($params);
        return $stmt->fetchAll();
    }

    public function createStudentByAdmin(array $input, int $adminId, string $adminRole, string $ip): array
    {
        Validator::validateOrFail($input, [
            'full_name' => 'required|min:2|max:150',
            'username' => 'required|username',
            'email' => 'required|email|max:160',
            'password' => 'required|strong_password',
        ]);

        $pdo = Database::connection();
        $email = strtolower(Security::cleanString($input['email']));
        $username = Security::cleanString($input['username']);

        $dup = $pdo->prepare('SELECT id FROM users WHERE email = :e OR username = :u LIMIT 1');
        $dup->execute([':e' => $email, ':u' => $username]);
        if ($dup->fetch()) {
            throw new RuntimeException('Email or username already exists.', 409);
        }

        $studentRoleId = (int) ($pdo->query("SELECT id FROM roles WHERE slug = 'student' LIMIT 1")->fetchColumn() ?: 4);
        $studentCode = 'AQ-' . date('Y') . '-' . strtoupper(substr(bin2hex(random_bytes(3)), 0, 6));
        $rawStatus = (string) ($input['status'] ?? 'Active');
        $status = in_array($rawStatus, ['Active', 'Suspended', 'Inactive', 'Pending'], true)
            ? $rawStatus
            : 'Active';

        $stmt = $pdo->prepare(
            'INSERT INTO users (student_id, full_name, username, email, phone, password_hash, role_id, account_status, email_verified_at)
             VALUES (:code, :fn, :un, :em, :ph, :hash, :rid, :st, NOW())'
        );
        $stmt->execute([
            ':code' => $studentCode,
            ':fn' => Security::cleanString($input['full_name']),
            ':un' => $username,
            ':em' => $email,
            ':ph' => Security::cleanString($input['phone'] ?? '') ?: null,
            ':hash' => Security::hashPassword((string) $input['password']),
            ':rid' => $studentRoleId,
            ':st' => $status,
        ]);

        $id = (int) $pdo->lastInsertId();
        ActivityLogService::log($adminId, $adminRole, 'STUDENT_CREATED', "Admin created student {$username}.", 'user', $id, 'Completed', $ip);
        return (new AuthService())->findPublicUserById($id);
    }

    public function updateStudentStatus(int $studentId, string $status, int $adminId, string $adminRole, string $ip, string $reason = ''): array
    {
        if (!in_array($status, ['Active', 'Suspended', 'Inactive', 'Pending'], true)) {
            throw new RuntimeException('Invalid account status.', 422);
        }

        $pdo = Database::connection();
        $stmt = $pdo->prepare(
            "SELECT u.id, u.full_name FROM users u INNER JOIN roles r ON r.id = u.role_id WHERE u.id = :id AND r.slug = 'student' AND u.deleted_at IS NULL LIMIT 1"
        );
        $stmt->execute([':id' => $studentId]);
        $student = $stmt->fetch();
        if (!$student) {
            throw new RuntimeException('Student account not found.', 404);
        }

        $pdo->prepare('UPDATE users SET account_status = :st WHERE id = :id')->execute([':st' => $status, ':id' => $studentId]);

        if ($status !== 'Active') {
            TokenService::revokeAllForUser($studentId);
        }

        ActivityLogService::log(
            $adminId,
            $adminRole,
            $status === 'Suspended' ? 'STUDENT_SUSPENDED' : 'STUDENT_STATUS_UPDATED',
            "Student {$student['full_name']} status set to {$status}." . ($reason ? " Reason: {$reason}" : ''),
            'user',
            $studentId,
            'Completed',
            $ip
        );

        return (new AuthService())->findPublicUserById($studentId);
    }
}
