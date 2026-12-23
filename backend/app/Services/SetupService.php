<?php

declare(strict_types=1);

namespace App\Services;

use App\Config\Database;
use App\Helpers\Security;
use App\Helpers\Validator;
use RuntimeException;
use Throwable;

/**
 * Enforces one-time Super Admin initialization using database transaction + row locking.
 */
final class SetupService
{
    public function getStatus(): array
    {
        $pdo = Database::connection();

        $initRow = $pdo->query('SELECT is_completed, super_admin_user_id FROM system_initialization WHERE id = 1')->fetch();
        $count = (int) $pdo->query(
            "SELECT COUNT(*) FROM users u INNER JOIN roles r ON r.id = u.role_id WHERE r.slug = 'super_admin' AND u.deleted_at IS NULL"
        )->fetchColumn();

        $exists = ($count > 0) || ($initRow && (int) $initRow['is_completed'] === 1);

        return [
            'super_admin_exists' => $exists,
            'has_super_admin' => $exists,
            'initialized' => $exists,
            'needs_setup' => !$exists,
        ];
    }

    public function createInitialSuperAdmin(array $input, string $ip): array
    {
        $pdo = Database::connection();

        // Fail fast before validation if system is already initialized
        $earlyCheck = $this->getStatus();
        if (!$earlyCheck['needs_setup']) {
            throw new RuntimeException('Initial Super Admin already exists. Setup is permanently disabled.', 403);
        }

        $confirmation = $input['password_confirmation'] ?? $input['confirm_password'] ?? null;
        $data = [
            'full_name' => Security::cleanString($input['full_name'] ?? ''),
            'username' => Security::cleanString($input['username'] ?? ''),
            'email' => strtolower(Security::cleanString($input['email'] ?? '')),
            'password' => (string) ($input['password'] ?? ''),
            'password_confirmation' => (string) ($confirmation ?? ''),
        ];

        Validator::validateOrFail($data, [
            'full_name' => 'required|min:3|max:150',
            'username' => 'required|username',
            'email' => 'required|email|max:160',
            'password' => 'required|strong_password',
            'password_confirmation' => 'required|same:password',
        ]);

        $pdo = Database::connection();
        $pdo->beginTransaction();

        try {
            $pdo->exec("INSERT IGNORE INTO system_initialization (id, setup_key, is_completed) VALUES (1, 'initial_super_admin', 0)");
            $lockStmt = $pdo->query('SELECT is_completed, super_admin_user_id FROM system_initialization WHERE id = 1 FOR UPDATE');
            $initState = $lockStmt->fetch();

            $superCount = (int) $pdo->query(
                "SELECT COUNT(*) FROM users u INNER JOIN roles r ON r.id = u.role_id WHERE r.slug = 'super_admin' AND u.deleted_at IS NULL FOR UPDATE"
            )->fetchColumn();

            if (($initState && (int) $initState['is_completed'] === 1) || $superCount > 0) {
                $pdo->rollBack();
                throw new RuntimeException('Initial Super Admin already exists. Setup is permanently disabled.', 403);
            }

            $dupStmt = $pdo->prepare('SELECT id FROM users WHERE email = :email OR username = :username LIMIT 1');
            $dupStmt->execute([':email' => $data['email'], ':username' => $data['username']]);
            if ($dupStmt->fetch()) {
                $pdo->rollBack();
                throw new RuntimeException('An account with this email or username already exists.', 409);
            }

            $roleId = (int) ($pdo->query("SELECT id FROM roles WHERE slug = 'super_admin' LIMIT 1")->fetchColumn() ?: 1);
            $passwordHash = Security::hashPassword($data['password']);

            $insUser = $pdo->prepare(
                "INSERT INTO users (full_name, username, email, password_hash, role_id, account_status, email_verified_at)
                 VALUES (:full_name, :username, :email, :hash, :role_id, 'Active', NOW())"
            );
            $insUser->execute([
                ':full_name' => $data['full_name'],
                ':username' => $data['username'],
                ':email' => $data['email'],
                ':hash' => $passwordHash,
                ':role_id' => $roleId,
            ]);

            $newAdminId = (int) $pdo->lastInsertId();

            $updInit = $pdo->prepare(
                'UPDATE system_initialization
                 SET is_completed = 1, super_admin_user_id = :uid, completed_at = NOW(), initialized_ip = :ip
                 WHERE id = 1'
            );
            $updInit->execute([':uid' => $newAdminId, ':ip' => $ip]);

            $pdo->commit();

            ActivityLogService::log(
                $newAdminId,
                'super_admin',
                'SUPER_ADMIN_INITIALIZED',
                "Initial Super Admin ({$data['username']}) completed first-time system setup.",
                'user',
                $newAdminId,
                'Completed',
                $ip
            );

            return [
                'id' => $newAdminId,
                'full_name' => $data['full_name'],
                'username' => $data['username'],
                'email' => $data['email'],
                'role' => 'super_admin',
            ];
        } catch (Throwable $e) {
            if ($pdo->inTransaction()) {
                $pdo->rollBack();
            }
            if ($e instanceof RuntimeException) {
                throw $e;
            }
            throw new RuntimeException('Failed to initialize Super Admin.', 500, $e);
        }
    }
}
