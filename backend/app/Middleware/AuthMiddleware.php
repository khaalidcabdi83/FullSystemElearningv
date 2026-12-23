<?php

declare(strict_types=1);

namespace App\Middleware;

use App\Config\Database;
use App\Helpers\Request;
use App\Helpers\Response;
use App\Helpers\Security;

final class AuthMiddleware
{
    public static function handle(Request $request): void
    {
        $plainToken = $request->bearerToken();
        if (!$plainToken) {
            Response::error('Authentication required.', 401);
        }

        $tokenHash = Security::hashToken($plainToken);
        $pdo = Database::connection();

        $stmt = $pdo->prepare(
            'SELECT s.id AS token_id, s.expires_at, s.revoked_at,
                    u.id, u.student_id, u.student_id AS student_code, u.full_name, u.username, u.email, u.phone,
                    u.role_id, r.slug AS role, r.role_name, u.account_status AS status, u.profile_image AS avatar,
                    u.created_at, u.two_factor_enabled, u.login_alerts, u.session_timeout_minutes
             FROM user_sessions s
             INNER JOIN users u ON u.id = s.user_id
             INNER JOIN roles r ON r.id = u.role_id
             WHERE s.session_token_hash = :th AND u.deleted_at IS NULL
             LIMIT 1'
        );
        $stmt->execute([':th' => $tokenHash]);
        $row = $stmt->fetch();

        if (!$row || !empty($row['revoked_at']) || strtotime((string) $row['expires_at']) <= time()) {
            Response::error('Your session has expired or is invalid. Please sign in again.', 401);
        }

        $status = strtolower((string) $row['status']);
        if ($status === 'suspended') {
            $rev = $pdo->prepare('UPDATE user_sessions SET revoked_at = NOW() WHERE user_id = :uid AND revoked_at IS NULL');
            $rev->execute([':uid' => $row['id']]);
            Response::error('Your account has been suspended by an administrator.', 403, null, ['code' => 'ACCOUNT_SUSPENDED']);
        }

        if ($status !== 'active') {
            Response::error('Your account is currently inactive.', 403);
        }

        $row['permissions'] = self::loadPermissions((int) $row['id'], (string) $row['role'], (int) $row['role_id']);
        $row['token_id'] = (int) $row['token_id'];

        $request->setUser($row);
    }

    public static function optional(Request $request): void
    {
        $plainToken = $request->bearerToken();
        if (!$plainToken) {
            return;
        }
        $tokenHash = Security::hashToken($plainToken);
        $pdo = Database::connection();
        $stmt = $pdo->prepare(
            'SELECT u.id, u.student_id, u.student_id AS student_code, u.full_name, u.username, u.email,
                    u.role_id, r.slug AS role, u.account_status AS status, s.expires_at, s.revoked_at
             FROM user_sessions s
             INNER JOIN users u ON u.id = s.user_id
             INNER JOIN roles r ON r.id = u.role_id
             WHERE s.session_token_hash = :th AND u.deleted_at IS NULL LIMIT 1'
        );
        $stmt->execute([':th' => $tokenHash]);
        $row = $stmt->fetch();
        if ($row && empty($row['revoked_at']) && strtotime((string) $row['expires_at']) > time() && strtolower((string) $row['status']) === 'active') {
            $row['permissions'] = self::loadPermissions((int) $row['id'], (string) $row['role'], (int) $row['role_id']);
            $request->setUser($row);
        }
    }

    public static function loadPermissions(int $userId, string $role, ?int $roleId): array
    {
        if ($role === 'super_admin') {
            return ['*'];
        }
        if ($role === 'student') {
            return [];
        }

        $pdo = Database::connection();
        $perms = [];

        $uStmt = $pdo->prepare(
            'SELECT p.permission_name FROM user_permissions up
             INNER JOIN permissions p ON p.id = up.permission_id
             WHERE up.user_id = :uid'
        );
        $uStmt->execute([':uid' => $userId]);
        foreach ($uStmt->fetchAll() as $r) {
            $perms[] = $r['permission_name'];
        }

        if (empty($perms) && $roleId !== null) {
            $rStmt = $pdo->prepare(
                'SELECT p.permission_name FROM role_permissions rp
                 INNER JOIN permissions p ON p.id = rp.permission_id
                 WHERE rp.role_id = :rid'
            );
            $rStmt->execute([':rid' => $roleId]);
            foreach ($rStmt->fetchAll() as $r) {
                $perms[] = $r['permission_name'];
            }
        }

        return array_values(array_unique($perms));
    }
}
