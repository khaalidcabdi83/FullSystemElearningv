<?php

declare(strict_types=1);

namespace App\Services;

use App\Config\Database;
use App\Helpers\Security;
use App\Helpers\Validator;
use App\Middleware\AuthMiddleware;
use RuntimeException;

final class AdminService
{
    public function getDashboardSummary(): array
    {
        $pdo = Database::connection();

        $uStats = $pdo->query(
            "SELECT
                COUNT(*) AS total_users,
                SUM(CASE WHEN r.slug = 'student' THEN 1 ELSE 0 END) AS total_students,
                SUM(CASE WHEN r.slug = 'student' AND u.account_status = 'Active' THEN 1 ELSE 0 END) AS active_students,
                SUM(CASE WHEN r.slug = 'student' AND u.account_status = 'Suspended' THEN 1 ELSE 0 END) AS suspended_students,
                SUM(CASE WHEN r.slug IN ('admin', 'super_admin') THEN 1 ELSE 0 END) AS total_admins
             FROM users u
             INNER JOIN roles r ON r.id = u.role_id
             WHERE u.deleted_at IS NULL"
        )->fetch() ?: [];

        $cStats = $pdo->query(
            "SELECT
                COUNT(*) AS total_courses,
                SUM(CASE WHEN status = 'Published' THEN 1 ELSE 0 END) AS active_courses,
                SUM(CASE WHEN status = 'Draft' THEN 1 ELSE 0 END) AS draft_courses,
                SUM(CASE WHEN status = 'Pending' THEN 1 ELSE 0 END) AS pending_courses
             FROM courses WHERE deleted_at IS NULL"
        )->fetch() ?: [];

        $totalLessons = (int) $pdo->query('SELECT COUNT(*) FROM lessons')->fetchColumn();

        $eStats = $pdo->query(
            "SELECT
                COUNT(*) AS total_enrollments,
                SUM(CASE WHEN enrollment_status = 'Pending' THEN 1 ELSE 0 END) AS pending_enrollments,
                SUM(CASE WHEN enrollment_status IN ('Approved', 'Completed') THEN 1 ELSE 0 END) AS approved_enrollments,
                SUM(CASE WHEN enrollment_status = 'Rejected' THEN 1 ELSE 0 END) AS rejected_enrollments
             FROM enrollments"
        )->fetch() ?: [];

        $pStats = $pdo->query(
            "SELECT
                COUNT(*) AS total_payments,
                COALESCE(SUM(CASE WHEN payment_status = 'Completed' THEN amount ELSE 0 END), 0) AS total_revenue,
                SUM(CASE WHEN payment_status = 'Pending' THEN 1 ELSE 0 END) AS pending_payments,
                SUM(CASE WHEN payment_status = 'Completed' THEN 1 ELSE 0 END) AS completed_payments
             FROM payments"
        )->fetch() ?: [];

        $totalCertificates = (int) $pdo->query("SELECT COUNT(*) FROM certificates WHERE status = 'Active'")->fetchColumn();

        $commStats = [
            'total_messages' => 0,
            'sent_messages' => 0,
            'received_messages' => 0,
            'unread_messages' => 0,
            'total_announcements' => 0,
            'published_announcements' => 0,
            'draft_announcements' => 0,
        ];
        try {
            $commStats = (new CommunicationService())->getCommunicationStats(0);
        } catch (\Throwable) {
        }

        return [
            'total_users' => (int) ($uStats['total_users'] ?? 0),
            'total_students' => (int) ($uStats['total_students'] ?? 0),
            'active_students' => (int) ($uStats['active_students'] ?? 0),
            'suspended_students' => (int) ($uStats['suspended_students'] ?? 0),
            'total_admins' => (int) ($uStats['total_admins'] ?? 0),
            'total_courses' => (int) ($cStats['total_courses'] ?? 0),
            'active_courses' => (int) ($cStats['active_courses'] ?? 0),
            'published_courses' => (int) ($cStats['active_courses'] ?? 0),
            'draft_courses' => (int) ($cStats['draft_courses'] ?? 0),
            'pending_courses' => (int) ($cStats['pending_courses'] ?? 0),
            'total_lessons' => $totalLessons,
            'total_enrollments' => (int) ($eStats['total_enrollments'] ?? 0),
            'pending_enrollments' => (int) ($eStats['pending_enrollments'] ?? 0),
            'approved_enrollments' => (int) ($eStats['approved_enrollments'] ?? 0),
            'rejected_enrollments' => (int) ($eStats['rejected_enrollments'] ?? 0),
            'total_payments' => (int) ($pStats['total_payments'] ?? 0),
            'total_revenue' => (float) ($pStats['total_revenue'] ?? 0),
            'pending_payments' => (int) ($pStats['pending_payments'] ?? 0),
            'completed_payments' => (int) ($pStats['completed_payments'] ?? 0),
            'total_certificates' => $totalCertificates,
            'communication' => $commStats,
        ];
    }

    public function getAnalytics(string $range = '12m'): array
    {
        $pdo = Database::connection();

        $days = match ($range) {
            '30d' => 30,
            '90d' => 90,
            '6m' => 180,
            default => 365,
        };
        $cutoff = date('Y-m-d H:i:s', strtotime("-{$days} days"));

        $sgStmt = $pdo->prepare(
            "SELECT DATE_FORMAT(u.created_at, '%b %Y') AS month, COUNT(*) AS count
             FROM users u INNER JOIN roles r ON r.id = u.role_id
             WHERE r.slug = 'student' AND u.deleted_at IS NULL AND u.created_at >= :cutoff
             GROUP BY DATE_FORMAT(u.created_at, '%Y-%m'), DATE_FORMAT(u.created_at, '%b %Y')
             ORDER BY DATE_FORMAT(u.created_at, '%Y-%m') ASC LIMIT 12"
        );
        $sgStmt->execute([':cutoff' => $cutoff]);
        $studentGrowth = $sgStmt->fetchAll();

        $meStmt = $pdo->prepare(
            "SELECT DATE_FORMAT(created_at, '%b %Y') AS month,
                    SUM(CASE WHEN enrollment_status IN ('Approved', 'Completed') THEN 1 ELSE 0 END) AS approved,
                    SUM(CASE WHEN enrollment_status = 'Pending' THEN 1 ELSE 0 END) AS pending,
                    SUM(CASE WHEN enrollment_status = 'Rejected' THEN 1 ELSE 0 END) AS rejected
             FROM enrollments
             WHERE created_at >= :cutoff
             GROUP BY DATE_FORMAT(created_at, '%Y-%m'), DATE_FORMAT(created_at, '%b %Y')
             ORDER BY DATE_FORMAT(created_at, '%Y-%m') ASC LIMIT 12"
        );
        $meStmt->execute([':cutoff' => $cutoff]);
        $monthlyEnrollments = $meStmt->fetchAll();

        $rtStmt = $pdo->prepare(
            "SELECT DATE_FORMAT(created_at, '%b %Y') AS month, COALESCE(SUM(amount), 0) AS revenue
             FROM payments WHERE payment_status = 'Completed' AND created_at >= :cutoff
             GROUP BY DATE_FORMAT(created_at, '%Y-%m'), DATE_FORMAT(created_at, '%b %Y')
             ORDER BY DATE_FORMAT(created_at, '%Y-%m') ASC LIMIT 12"
        );
        $rtStmt->execute([':cutoff' => $cutoff]);
        $revenueTrend = $rtStmt->fetchAll();

        $coursePopularity = $pdo->query(
            "SELECT c.title AS course, COUNT(e.id) AS enrollments
             FROM courses c
             LEFT JOIN enrollments e ON e.course_id = c.id AND e.enrollment_status IN ('Approved', 'Completed')
             WHERE c.deleted_at IS NULL
             GROUP BY c.id, c.title
             ORDER BY enrollments DESC LIMIT 6"
        )->fetchAll();

        $courseCompletion = $pdo->query(
            "SELECT c.title AS course,
                    ROUND(
                      CASE WHEN COUNT(e.id) = 0 THEN 0
                           ELSE (SUM(CASE WHEN e.enrollment_status = 'Completed' THEN 1 ELSE 0 END) / COUNT(e.id)) * 100
                      END, 0
                    ) AS completion_rate
             FROM courses c
             LEFT JOIN enrollments e ON e.course_id = c.id AND e.enrollment_status IN ('Approved', 'Completed')
             WHERE c.deleted_at IS NULL
             GROUP BY c.id, c.title
             ORDER BY completion_rate DESC LIMIT 6"
        )->fetchAll();

        $saStmt = $pdo->prepare(
            "SELECT DATE_FORMAT(created_at, '%b %d') AS label,
                    SUM(CASE WHEN action = 'LOGIN_SUCCESS' THEN 1 ELSE 0 END) AS logins,
                    SUM(CASE WHEN action = 'LESSON_COMPLETED' THEN 1 ELSE 0 END) AS lessons_completed
             FROM admin_activity_logs
             WHERE created_at >= :cutoff
             GROUP BY DATE(created_at), DATE_FORMAT(created_at, '%b %d')
             ORDER BY DATE(created_at) DESC LIMIT 14"
        );
        $saStmt->execute([':cutoff' => $cutoff]);
        $studentActivity = array_reverse($saStmt->fetchAll());

        $recentAdmin = $pdo->query(
            "SELECT a.*, a.action AS action_type, u.full_name AS user_name
             FROM admin_activity_logs a
             LEFT JOIN users u ON u.id = a.admin_id
             WHERE a.actor_role IN ('admin', 'super_admin')
             ORDER BY a.id DESC LIMIT 8"
        )->fetchAll();

        return [
            'range' => $range,
            'student_growth' => $studentGrowth,
            'monthly_enrollments' => $monthlyEnrollments,
            'revenue_trend' => $revenueTrend,
            'course_popularity' => $coursePopularity,
            'course_completion' => $courseCompletion,
            'student_activity' => $studentActivity,
            'recent_admin_activities' => $recentAdmin,
        ];
    }

    public function listAdmins(): array
    {
        $pdo = Database::connection();
        $rows = $pdo->query(
            "SELECT u.id, u.full_name, u.username, u.email, r.slug AS role, u.role_id,
                    u.account_status AS status, u.last_login_at, u.created_at
             FROM users u
             INNER JOIN roles r ON r.id = u.role_id
             WHERE r.slug IN ('admin', 'super_admin') AND u.deleted_at IS NULL
             ORDER BY u.id ASC"
        )->fetchAll();

        foreach ($rows as &$r) {
            $r['permissions'] = AuthMiddleware::loadPermissions((int) $r['id'], (string) $r['role'], (int) $r['role_id']);
        }
        return $rows;
    }

    public function getAdminById(int $id): array
    {
        $pdo = Database::connection();
        $stmt = $pdo->prepare(
            "SELECT u.id, u.full_name, u.username, u.email, r.slug AS role, u.role_id,
                    u.account_status AS status, u.created_at
             FROM users u
             INNER JOIN roles r ON r.id = u.role_id
             WHERE u.id = :id AND r.slug IN ('admin', 'super_admin') AND u.deleted_at IS NULL LIMIT 1"
        );
        $stmt->execute([':id' => $id]);
        $row = $stmt->fetch();
        if (!$row) {
            throw new RuntimeException('Administrator not found.', 404);
        }
        $row['permissions'] = AuthMiddleware::loadPermissions((int) $row['id'], (string) $row['role'], (int) $row['role_id']);
        return $row;
    }

    public function createAdmin(array $input, int $actorId, string $actorRole, string $ip): array
    {
        if ($actorRole !== 'super_admin') {
            throw new RuntimeException('Only a Super Administrator can create administrator accounts.', 403);
        }

        Validator::validateOrFail($input, [
            'full_name' => 'required|min:2|max:150',
            'username' => 'required|username',
            'email' => 'required|email|max:160',
            'password' => 'required|strong_password',
            'role' => 'in:admin,super_admin',
        ]);

        $pdo = Database::connection();
        $email = strtolower(Security::cleanString($input['email']));
        $username = Security::cleanString($input['username']);
        $role = $input['role'] ?? 'admin';
        $rawStatus = (string) ($input['status'] ?? 'Active');
        $status = in_array($rawStatus, ['Active', 'Inactive', 'Suspended'], true) ? $rawStatus : 'Active';

        $dup = $pdo->prepare('SELECT id FROM users WHERE email = :e OR username = :u LIMIT 1');
        $dup->execute([':e' => $email, ':u' => $username]);
        if ($dup->fetch()) {
            throw new RuntimeException('Email or username is already registered.', 409);
        }

        $rStmt = $pdo->prepare('SELECT id FROM roles WHERE slug = :s LIMIT 1');
        $rStmt->execute([':s' => $role]);
        $roleId = (int) ($rStmt->fetchColumn() ?: ($role === 'super_admin' ? 1 : 2));

        $stmt = $pdo->prepare(
            'INSERT INTO users (full_name, username, email, password_hash, role_id, account_status, email_verified_at)
             VALUES (:fn, :un, :em, :hash, :rid, :st, NOW())'
        );
        $stmt->execute([
            ':fn' => Security::cleanString($input['full_name']),
            ':un' => $username,
            ':em' => $email,
            ':hash' => Security::hashPassword((string) $input['password']),
            ':rid' => $roleId,
            ':st' => $status,
        ]);

        $newId = (int) $pdo->lastInsertId();
        $perms = is_array($input['permissions'] ?? null) ? $input['permissions'] : [];
        if ($role === 'admin' && !empty($perms)) {
            $this->syncUserPermissions($newId, $perms, $actorId);
        }

        ActivityLogService::log($actorId, $actorRole, 'ADMIN_CREATED', "Created administrator '{$username}' ({$role}).", 'user', $newId, 'Completed', $ip);
        return $this->getAdminById($newId);
    }

    private function syncUserPermissions(int $userId, array $permissionNames, int $grantedBy): void
    {
        $pdo = Database::connection();
        $pdo->prepare('DELETE FROM user_permissions WHERE user_id = :uid')->execute([':uid' => $userId]);
        $find = $pdo->prepare('SELECT id FROM permissions WHERE permission_name = :p LIMIT 1');
        $ins = $pdo->prepare('INSERT IGNORE INTO user_permissions (user_id, permission_id, granted_by) VALUES (:uid, :pid, :gb)');
        foreach ($permissionNames as $name) {
            $find->execute([':p' => Security::cleanString((string) $name)]);
            $pid = $find->fetchColumn();
            if ($pid) {
                $ins->execute([':uid' => $userId, ':pid' => (int) $pid, ':gb' => $grantedBy]);
            }
        }
    }

    public function updateAdmin(int $targetId, array $input, int $actorId, string $actorRole, string $ip): array
    {
        $existing = $this->getAdminById($targetId);

        if ($actorRole !== 'super_admin' && $targetId !== $actorId) {
            throw new RuntimeException('Only Super Administrators can edit other administrators.', 403);
        }
        if ($actorRole !== 'super_admin' && (isset($input['role']) || isset($input['permissions']) || isset($input['status']))) {
            throw new RuntimeException('You cannot modify your own role, permissions, or account status.', 403);
        }

        $pdo = Database::connection();
        $nextRole = $input['role'] ?? $existing['role'];
        $nextStatus = $input['status'] ?? $existing['status'];

        if ($existing['role'] === 'super_admin' && ($nextRole !== 'super_admin' || $nextStatus !== 'Active')) {
            $activeSupers = (int) $pdo->query(
                "SELECT COUNT(*) FROM users u INNER JOIN roles r ON r.id = u.role_id WHERE r.slug = 'super_admin' AND u.account_status = 'Active' AND u.deleted_at IS NULL"
            )->fetchColumn();
            if ($activeSupers <= 1) {
                throw new RuntimeException('Cannot demote, deactivate, or suspend the last active Super Administrator.', 422);
            }
        }

        $fullName = Security::cleanString($input['full_name'] ?? $existing['full_name']);
        $username = Security::cleanString($input['username'] ?? $existing['username']);
        $email = strtolower(Security::cleanString($input['email'] ?? $existing['email']));

        $dup = $pdo->prepare('SELECT id FROM users WHERE (email = :e OR username = :u) AND id <> :id LIMIT 1');
        $dup->execute([':e' => $email, ':u' => $username, ':id' => $targetId]);
        if ($dup->fetch()) {
            throw new RuntimeException('Email or username already used by another account.', 409);
        }

        $roleSlug = in_array($nextRole, ['admin', 'super_admin'], true) ? $nextRole : $existing['role'];
        $rStmt = $pdo->prepare('SELECT id FROM roles WHERE slug = :s LIMIT 1');
        $rStmt->execute([':s' => $roleSlug]);
        $nextRoleId = (int) ($rStmt->fetchColumn() ?: $existing['role_id']);

        $pdo->prepare(
            'UPDATE users SET full_name = :fn, username = :un, email = :em, role_id = :rid, account_status = :st WHERE id = :id'
        )->execute([
            ':fn' => $fullName,
            ':un' => $username,
            ':em' => $email,
            ':rid' => $nextRoleId,
            ':st' => in_array($nextStatus, ['Active', 'Inactive', 'Suspended'], true) ? $nextStatus : $existing['status'],
            ':id' => $targetId,
        ]);

        if ($actorRole === 'super_admin' && is_array($input['permissions'] ?? null)) {
            $this->syncUserPermissions($targetId, $input['permissions'], $actorId);
            ActivityLogService::log($actorId, $actorRole, 'ADMIN_PERMISSIONS_UPDATED', "Updated permissions for administrator '{$username}'.", 'user', $targetId, 'Completed', $ip);
        }

        if ($nextStatus !== 'Active' || $email !== $existing['email'] || $roleSlug !== $existing['role']) {
            TokenService::revokeAllForUser($targetId);
        }

        ActivityLogService::log($actorId, $actorRole, 'ADMIN_UPDATED', "Updated administrator '{$username}'.", 'user', $targetId, 'Completed', $ip);
        return $this->getAdminById($targetId);
    }

    public function updateAdminStatus(int $targetId, string $status, int $actorId, string $actorRole, string $ip): array
    {
        if ($actorRole !== 'super_admin') {
            throw new RuntimeException('Only a Super Administrator can change administrator account statuses.', 403);
        }
        $target = $this->getAdminById($targetId);
        if (!in_array($status, ['Active', 'Inactive', 'Suspended'], true)) {
            throw new RuntimeException('Invalid status.', 422);
        }

        $pdo = Database::connection();
        if ($target['role'] === 'super_admin' && $status !== 'Active') {
            $activeSupers = (int) $pdo->query(
                "SELECT COUNT(*) FROM users u INNER JOIN roles r ON r.id = u.role_id WHERE r.slug = 'super_admin' AND u.account_status = 'Active' AND u.deleted_at IS NULL"
            )->fetchColumn();
            if ($activeSupers <= 1) {
                throw new RuntimeException('Cannot suspend or deactivate the last active Super Administrator.', 422);
            }
        }

        $pdo->prepare('UPDATE users SET account_status = :st WHERE id = :id')->execute([':st' => $status, ':id' => $targetId]);
        if ($status !== 'Active') {
            TokenService::revokeAllForUser($targetId);
        }

        ActivityLogService::log($actorId, $actorRole, 'ADMIN_STATUS_CHANGED', "Administrator '{$target['username']}' status changed to {$status}.", 'user', $targetId, 'Completed', $ip);
        return $this->getAdminById($targetId);
    }

    public function resetAdminPassword(int $targetId, string $password, int $actorId, string $actorRole, string $ip): void
    {
        if ($actorRole !== 'super_admin') {
            throw new RuntimeException('Only a Super Administrator can reset administrator passwords.', 403);
        }
        $target = $this->getAdminById($targetId);
        Validator::validateOrFail(['password' => $password], ['password' => 'required|strong_password']);

        $pdo = Database::connection();
        $pdo->prepare('UPDATE users SET password_hash = :h WHERE id = :id')
            ->execute([':h' => Security::hashPassword($password), ':id' => $targetId]);
        TokenService::revokeAllForUser($targetId);

        ActivityLogService::log($actorId, $actorRole, 'ADMIN_PASSWORD_RESET', "Super Admin reset password for '{$target['username']}'.", 'user', $targetId, 'Completed', $ip);
    }

    public function deleteAdmin(int $targetId, int $actorId, string $actorRole, string $ip): void
    {
        if ($actorRole !== 'super_admin') {
            throw new RuntimeException('Only a Super Administrator can delete administrators.', 403);
        }
        if ($targetId === $actorId) {
            throw new RuntimeException('You cannot delete your own active administrator account.', 422);
        }
        $target = $this->getAdminById($targetId);
        $pdo = Database::connection();
        if ($target['role'] === 'super_admin') {
            $activeSupers = (int) $pdo->query(
                "SELECT COUNT(*) FROM users u INNER JOIN roles r ON r.id = u.role_id WHERE r.slug = 'super_admin' AND u.account_status = 'Active' AND u.deleted_at IS NULL"
            )->fetchColumn();
            if ($activeSupers <= 1) {
                throw new RuntimeException('Cannot delete the last active Super Administrator.', 422);
            }
        }
        TokenService::revokeAllForUser($targetId);
        $pdo->prepare("UPDATE users SET deleted_at = NOW(), account_status = 'Inactive' WHERE id = :id")->execute([':id' => $targetId]);
        ActivityLogService::log($actorId, $actorRole, 'ADMIN_DELETED', "Removed administrator '{$target['username']}'.", 'user', $targetId, 'Completed', $ip);
    }

    public function globalSearch(string $q): array
    {
        $term = '%' . trim($q) . '%';
        if (trim($q) === '') {
            return [];
        }
        $pdo = Database::connection();
        $results = [];

        $sStmt = $pdo->prepare(
            "SELECT u.id, u.full_name, u.email FROM users u
             INNER JOIN roles r ON r.id = u.role_id
             WHERE r.slug = 'student' AND u.deleted_at IS NULL AND (u.full_name LIKE :q1 OR u.email LIKE :q2 OR u.student_id LIKE :q3)
             LIMIT 5"
        );
        $sStmt->execute([':q1' => $term, ':q2' => $term, ':q3' => $term]);
        foreach ($sStmt->fetchAll() as $s) {
            $results[] = ['id' => 'stu-' . $s['id'], 'title' => $s['full_name'], 'type' => 'Student (' . $s['email'] . ')', 'url' => '/professional/students/' . $s['id']];
        }

        $cStmt = $pdo->prepare('SELECT id, title, status FROM courses WHERE deleted_at IS NULL AND (title LIKE :q1 OR slug LIKE :q2) LIMIT 5');
        $cStmt->execute([':q1' => $term, ':q2' => $term]);
        foreach ($cStmt->fetchAll() as $c) {
            $results[] = ['id' => 'crs-' . $c['id'], 'title' => $c['title'], 'type' => 'Course (' . $c['status'] . ')', 'url' => '/professional/courses/' . $c['id'] . '/edit'];
        }

        return $results;
    }
}
