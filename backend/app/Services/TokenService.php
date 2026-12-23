<?php

declare(strict_types=1);

namespace App\Services;

use App\Config\Database;
use App\Config\Env;
use App\Helpers\Security;

final class TokenService
{
    public static function issue(int $userId, string $portal, string $ip, string $userAgent, ?int $ttlMinutes = null): string
    {
        $plain = Security::generateToken(32);
        $hash = Security::hashToken($plain);
        $ttl = $ttlMinutes ?? (int) Env::get('TOKEN_TTL_MINUTES', 120);

        $pdo = Database::connection();
        $stmt = $pdo->prepare(
            'INSERT INTO user_sessions (user_id, session_token_hash, portal, ip_address, user_agent, expires_at)
             VALUES (:uid, :th, :portal, :ip, :ua, DATE_ADD(NOW(), INTERVAL :ttl MINUTE))'
        );
        $stmt->execute([
            ':uid' => $userId,
            ':th' => $hash,
            ':portal' => $portal === 'admin' ? 'admin' : 'student',
            ':ip' => $ip,
            ':ua' => $userAgent,
            ':ttl' => max(15, $ttl),
        ]);

        return $plain;
    }

    public static function revokeToken(string $plainToken): void
    {
        $pdo = Database::connection();
        $stmt = $pdo->prepare('UPDATE user_sessions SET revoked_at = NOW() WHERE session_token_hash = :th AND revoked_at IS NULL');
        $stmt->execute([':th' => Security::hashToken($plainToken)]);
    }

    public static function revokeAllForUser(int $userId): void
    {
        $pdo = Database::connection();
        $stmt = $pdo->prepare('UPDATE user_sessions SET revoked_at = NOW() WHERE user_id = :uid AND revoked_at IS NULL');
        $stmt->execute([':uid' => $userId]);
    }
}
