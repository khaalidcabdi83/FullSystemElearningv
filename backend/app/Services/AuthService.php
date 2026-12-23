<?php

declare(strict_types=1);

namespace App\Services;

use App\Config\Database;
use App\Helpers\Security;
use App\Helpers\Validator;
use App\Middleware\AuthMiddleware;
use RuntimeException;

final class AuthService
{
    public function registerStudent(array $input, string $ip, string $ua): array
    {
        $data = [
            'full_name' => Security::cleanString($input['full_name'] ?? ''),
            'username' => Security::cleanString($input['username'] ?? ''),
            'email' => strtolower(Security::cleanString($input['email'] ?? '')),
            'phone' => Security::cleanString($input['phone'] ?? ''),
            'password' => (string) ($input['password'] ?? ''),
        ];

        Validator::validateOrFail($data, [
            'full_name' => 'required|min:2|max:150',
            'username' => 'required|username',
            'email' => 'required|email|max:160',
            'password' => 'required|strong_password',
        ]);

        $pdo = Database::connection();

        $webSetting = $pdo->query("SELECT setting_value FROM system_settings WHERE setting_key = 'website_config' LIMIT 1")->fetchColumn();
        if ($webSetting) {
            $cfg = json_decode((string) $webSetting, true);
            if (isset($cfg['allow_student_registration']) && $cfg['allow_student_registration'] === false) {
                throw new RuntimeException('Public student registration is currently closed by administration.', 403);
            }
        }

        $dup = $pdo->prepare('SELECT id FROM users WHERE email = :e OR username = :u LIMIT 1');
        $dup->execute([':e' => $data['email'], ':u' => $data['username']]);
        if ($dup->fetch()) {
            throw new RuntimeException('Email or username is already registered.', 409);
        }

        $studentRoleId = (int) ($pdo->query("SELECT id FROM roles WHERE slug = 'student' LIMIT 1")->fetchColumn() ?: 4);
        $studentCode = 'AQ-' . date('Y') . '-' . strtoupper(substr(bin2hex(random_bytes(3)), 0, 6));
        $verifyToken = Security::generateToken(24);

        // Public registration ALWAYS enforces Student role_id
        $ins = $pdo->prepare(
            "INSERT INTO users (student_id, full_name, username, email, phone, password_hash, role_id, account_status, email_verification_token, email_verified_at)
             VALUES (:code, :name, :user, :email, :phone, :hash, :rid, 'Active', :vtok, NOW())"
        );
        $ins->execute([
            ':code' => $studentCode,
            ':name' => $data['full_name'],
            ':user' => $data['username'],
            ':email' => $data['email'],
            ':phone' => $data['phone'] ?: null,
            ':hash' => Security::hashPassword($data['password']),
            ':rid' => $studentRoleId,
            ':vtok' => $verifyToken,
        ]);

        $userId = (int) $pdo->lastInsertId();
        $token = TokenService::issue($userId, 'student', $ip, $ua);

        ActivityLogService::log(
            $userId,
            'student',
            'STUDENT_REGISTERED',
            "New student registered: {$data['full_name']} ({$studentCode}).",
            'user',
            $userId,
            'Completed',
            $ip
        );

        return ['token' => $token, 'user' => $this->findPublicUserById($userId)];
    }

    public function login(array $input, string $portal, string $ip, string $ua): array
    {
        $identifier = strtolower(Security::cleanString($input['email'] ?? $input['username'] ?? $input['identifier'] ?? ''));
        $password = (string) ($input['password'] ?? '');

        if ($identifier === '' || $password === '') {
            throw new RuntimeException('Email/username and password are required.', 422);
        }

        $pdo = Database::connection();
        $stmt = $pdo->prepare(
            'SELECT u.*, r.slug AS role_slug
             FROM users u
             INNER JOIN roles r ON r.id = u.role_id
             WHERE (LOWER(u.email) = :e OR LOWER(u.username) = :u) AND u.deleted_at IS NULL
             LIMIT 1'
        );
        $stmt->execute([':e' => $identifier, ':u' => $identifier]);
        $user = $stmt->fetch();

        if (!$user) {
            $this->recordLoginAttempt($identifier, $ip, 'Failed');
            ActivityLogService::log(null, 'guest', 'LOGIN_FAILED', "Failed login attempt for unknown identifier: {$identifier}", 'auth', null, 'Failed', $ip);
            throw new RuntimeException('Invalid login credentials.', 401);
        }

        if (!empty($user['locked_until']) && strtotime((string) $user['locked_until']) > time()) {
            $this->recordLoginAttempt((string) $user['email'], $ip, 'Blocked');
            throw new RuntimeException('Account temporarily locked due to repeated failed login attempts. Try again later.', 429);
        }

        if (!Security::verifyPassword($password, (string) $user['password_hash'])) {
            $attempts = (int) $user['failed_login_attempts'] + 1;
            $lockSql = $attempts >= 5 ? ', locked_until = DATE_ADD(NOW(), INTERVAL 15 MINUTE)' : '';
            $upd = $pdo->prepare("UPDATE users SET failed_login_attempts = :a {$lockSql} WHERE id = :id");
            $upd->execute([':a' => $attempts, ':id' => $user['id']]);

            $this->recordLoginAttempt((string) $user['email'], $ip, 'Failed');
            ActivityLogService::log((int) $user['id'], (string) $user['role_slug'], 'LOGIN_FAILED', "Failed login attempt for {$user['username']}.", 'auth', $user['id'], 'Failed', $ip);
            throw new RuntimeException('Invalid login credentials.', 401);
        }

        $role = strtolower((string) $user['role_slug']);
        if ($portal === 'admin' && !in_array($role, ['admin', 'super_admin'], true)) {
            $this->recordLoginAttempt((string) $user['email'], $ip, 'Blocked');
            throw new RuntimeException('Administrator credentials required for this portal.', 403);
        }

        $status = strtolower((string) $user['account_status']);
        if ($status === 'suspended') {
            $this->recordLoginAttempt((string) $user['email'], $ip, 'Blocked');
            throw new RuntimeException('This account has been suspended by an administrator.', 403);
        }
        if ($status !== 'active') {
            $this->recordLoginAttempt((string) $user['email'], $ip, 'Blocked');
            throw new RuntimeException('This account is inactive.', 403);
        }

        $pdo->prepare('UPDATE users SET failed_login_attempts = 0, locked_until = NULL, last_login_at = NOW() WHERE id = :id')
            ->execute([':id' => $user['id']]);

        $this->recordLoginAttempt((string) $user['email'], $ip, 'Success');

        $ttl = (int) ($user['session_timeout_minutes'] ?: 120);
        $token = TokenService::issue((int) $user['id'], $portal, $ip, $ua, $ttl);

        ActivityLogService::log(
            (int) $user['id'],
            $role,
            'LOGIN_SUCCESS',
            "{$user['full_name']} signed in via {$portal} portal.",
            'auth',
            $user['id'],
            'Completed',
            $ip
        );

        return [
            'token' => $token,
            'user' => $this->findPublicUserById((int) $user['id']),
        ];
    }

    private function recordLoginAttempt(string $email, string $ip, string $status): void
    {
        try {
            $pdo = Database::connection();
            $pdo->prepare('INSERT INTO login_attempts (email, ip_address, attempt_status) VALUES (:e, :ip, :st)')
                ->execute([':e' => substr($email, 0, 160), ':ip' => substr($ip, 0, 45), ':st' => $status]);
        } catch (\Throwable) {
        }
    }

    public function changePassword(int $userId, string $role, array $input, string $ip): void
    {
        Validator::validateOrFail($input, [
            'current_password' => 'required',
            'new_password' => 'required|strong_password',
        ]);

        $pdo = Database::connection();
        $stmt = $pdo->prepare('SELECT password_hash FROM users WHERE id = :id LIMIT 1');
        $stmt->execute([':id' => $userId]);
        $hash = $stmt->fetchColumn();

        if (!$hash || !Security::verifyPassword((string) $input['current_password'], (string) $hash)) {
            throw new RuntimeException('Current password is incorrect.', 422);
        }

        $pdo->prepare('UPDATE users SET password_hash = :h WHERE id = :id')
            ->execute([':h' => Security::hashPassword((string) $input['new_password']), ':id' => $userId]);

        TokenService::revokeAllForUser($userId);

        ActivityLogService::log($userId, $role, 'PASSWORD_CHANGED', 'Account password changed.', 'user', $userId, 'Completed', $ip);
    }

    public function forgotPassword(string $email, string $ip): array
    {
        $cleanEmail = strtolower(Security::cleanString($email));
        Validator::validateOrFail(['email' => $cleanEmail], ['email' => 'required|email']);

        $pdo = Database::connection();
        $stmt = $pdo->prepare(
            'SELECT u.id, r.slug AS role_slug FROM users u INNER JOIN roles r ON r.id = u.role_id WHERE LOWER(u.email) = :e AND u.deleted_at IS NULL LIMIT 1'
        );
        $stmt->execute([':e' => $cleanEmail]);
        $user = $stmt->fetch();

        if ($user) {
            $plainToken = Security::generateToken(24);
            $pdo->prepare(
                'INSERT INTO password_resets (user_id, token_hash, expires_at) VALUES (:uid, :th, DATE_ADD(NOW(), INTERVAL 30 MINUTE))'
            )->execute([':uid' => (int) $user['id'], ':th' => Security::hashToken($plainToken)]);

            ActivityLogService::log((int) $user['id'], (string) $user['role_slug'], 'PASSWORD_RESET_REQUESTED', 'Password reset requested.', 'auth', $user['id'], 'Completed', $ip);
        }

        return ['reset_requested' => true];
    }

    public function resetPassword(array $input, string $ip): void
    {
        Validator::validateOrFail($input, [
            'token' => 'required',
            'password' => 'required|strong_password',
        ]);

        $pdo = Database::connection();
        $tokenHash = Security::hashToken((string) $input['token']);
        $stmt = $pdo->prepare(
            'SELECT * FROM password_resets WHERE token_hash = :th AND used_at IS NULL AND expires_at > NOW() ORDER BY id DESC LIMIT 1'
        );
        $stmt->execute([':th' => $tokenHash]);
        $reset = $stmt->fetch();

        if (!$reset) {
            throw new RuntimeException('Invalid or expired password reset token.', 422);
        }

        $userStmt = $pdo->prepare('SELECT u.id, r.slug AS role_slug FROM users u INNER JOIN roles r ON r.id = u.role_id WHERE u.id = :uid LIMIT 1');
        $userStmt->execute([':uid' => $reset['user_id']]);
        $user = $userStmt->fetch();
        if (!$user) {
            throw new RuntimeException('Account not found.', 404);
        }

        $pdo->prepare('UPDATE users SET password_hash = :h WHERE id = :id')
            ->execute([':h' => Security::hashPassword((string) $input['password']), ':id' => $user['id']]);
        $pdo->prepare('UPDATE password_resets SET used_at = NOW() WHERE id = :id')
            ->execute([':id' => $reset['id']]);

        TokenService::revokeAllForUser((int) $user['id']);
        ActivityLogService::log((int) $user['id'], (string) $user['role_slug'], 'PASSWORD_RESET_COMPLETED', 'Password reset completed.', 'auth', $user['id'], 'Completed', $ip);
    }

    public function verifyEmail(string $token): void
    {
        $pdo = Database::connection();
        $stmt = $pdo->prepare('SELECT id FROM users WHERE email_verification_token = :t LIMIT 1');
        $stmt->execute([':t' => $token]);
        $user = $stmt->fetch();
        if (!$user) {
            throw new RuntimeException('Invalid verification token.', 422);
        }
        $pdo->prepare('UPDATE users SET email_verified_at = NOW(), email_verification_token = NULL WHERE id = :id')
            ->execute([':id' => $user['id']]);
    }

    public function findPublicUserById(int $userId): array
    {
        $pdo = Database::connection();
        $stmt = $pdo->prepare(
            'SELECT u.id, u.student_id, u.student_id AS student_code, u.full_name, u.username, u.email, u.phone,
                    u.role_id, r.slug AS role, r.role_name, u.account_status AS status, u.profile_image AS avatar,
                    u.date_of_birth, u.gender, u.address, u.city, u.country, u.bio, u.email_verified_at,
                    u.two_factor_enabled, u.login_alerts, u.session_timeout_minutes, u.last_login_at, u.created_at
             FROM users u
             INNER JOIN roles r ON r.id = u.role_id
             WHERE u.id = :id AND u.deleted_at IS NULL LIMIT 1'
        );
        $stmt->execute([':id' => $userId]);
        $user = $stmt->fetch() ?: [];
        if (!empty($user)) {
            $user['permissions'] = AuthMiddleware::loadPermissions(
                (int) $user['id'],
                (string) $user['role'],
                (int) $user['role_id']
            );
            $user['theme_preference'] = $this->getUserThemePreference((int) $user['id']);
            $user['language_preference'] = $this->getUserLanguagePreference((int) $user['id']);
        }
        return $user;
    }

    public function getUserLanguagePreference(int $userId): string
    {
        try {
            $stmt = Database::connection()->prepare('SELECT language_preference FROM user_preferences WHERE user_id = :uid LIMIT 1');
            $stmt->execute([':uid' => $userId]);
            $pref = strtolower((string) ($stmt->fetchColumn() ?: 'en'));
            return in_array($pref, ['so', 'en', 'ar'], true) ? $pref : 'en';
        } catch (\Throwable) {
            return 'en';
        }
    }

    public function setUserLanguagePreference(int $userId, string $role, string $lang, string $ip): string
    {
        $normalized = strtolower(trim($lang));
        if (!in_array($normalized, ['so', 'en', 'ar'], true)) {
            throw new RuntimeException('Language preference must be so, en, or ar.', 422);
        }
        $pdo = Database::connection();
        $pdo->prepare(
            'INSERT INTO user_preferences (user_id, language_preference) VALUES (:uid, :lp)
             ON DUPLICATE KEY UPDATE language_preference = VALUES(language_preference)'
        )->execute([':uid' => $userId, ':lp' => $normalized]);

        ActivityLogService::log($userId, $role, 'LANGUAGE_PREFERENCE_UPDATED', "Updated language preference to '{$normalized}'.", 'user_preference', $userId, 'Completed', $ip);
        return $normalized;
    }

    public function getUserThemePreference(int $userId): string
    {
        try {
            $stmt = Database::connection()->prepare('SELECT theme_preference FROM user_preferences WHERE user_id = :uid LIMIT 1');
            $stmt->execute([':uid' => $userId]);
            $pref = (string) ($stmt->fetchColumn() ?: 'light');
            return in_array($pref, ['light', 'dark'], true) ? $pref : 'light';
        } catch (\Throwable) {
            return 'light';
        }
    }

    public function setUserThemePreference(int $userId, string $role, string $theme, string $ip): string
    {
        $normalized = strtolower(trim($theme));
        if (!in_array($normalized, ['light', 'dark'], true)) {
            throw new RuntimeException('Theme preference must be light or dark.', 422);
        }
        $pdo = Database::connection();
        $pdo->prepare(
            'INSERT INTO user_preferences (user_id, theme_preference) VALUES (:uid, :tp)
             ON DUPLICATE KEY UPDATE theme_preference = VALUES(theme_preference)'
        )->execute([':uid' => $userId, ':tp' => $normalized]);

        ActivityLogService::log($userId, $role, 'THEME_PREFERENCE_UPDATED', "Updated theme preference to '{$normalized}'.", 'user_preference', $userId, 'Completed', $ip);
        return $normalized;
    }
}
