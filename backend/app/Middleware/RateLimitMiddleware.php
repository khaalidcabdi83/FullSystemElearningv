<?php

declare(strict_types=1);

namespace App\Middleware;

use App\Config\Database;
use App\Config\Env;
use App\Helpers\Request;
use App\Helpers\Response;

final class RateLimitMiddleware
{
    public static function check(Request $request, string $scope, ?int $maxAttempts = null, ?int $windowMinutes = null): void
    {
        $max = $maxAttempts ?? (int) Env::get('RATE_LIMIT_MAX_ATTEMPTS', 15);
        $win = $windowMinutes ?? (int) Env::get('RATE_LIMIT_WINDOW_MINUTES', 15);
        $key = substr($scope . ':' . $request->ip(), 0, 160);

        $pdo = Database::connection();
        $stmt = $pdo->prepare('SELECT * FROM rate_limits WHERE rate_key = :k LIMIT 1');
        $stmt->execute([':k' => $key]);
        $row = $stmt->fetch();

        $now = time();
        if ($row) {
            if (!empty($row['blocked_until']) && strtotime($row['blocked_until']) > $now) {
                Response::error('Too many attempts. Please try again later.', 429);
            }

            $windowStart = strtotime($row['window_start']);
            if (($now - $windowStart) > ($win * 60)) {
                $upd = $pdo->prepare('UPDATE rate_limits SET attempts = 1, window_start = NOW(), blocked_until = NULL WHERE id = :id');
                $upd->execute([':id' => $row['id']]);
                return;
            }

            $nextAttempts = (int) $row['attempts'] + 1;
            if ($nextAttempts > $max) {
                $upd = $pdo->prepare('UPDATE rate_limits SET attempts = :a, blocked_until = DATE_ADD(NOW(), INTERVAL :w MINUTE) WHERE id = :id');
                $upd->execute([':a' => $nextAttempts, ':w' => $win, ':id' => $row['id']]);
                Response::error('Too many attempts. Please wait before trying again.', 429);
            }

            $upd = $pdo->prepare('UPDATE rate_limits SET attempts = :a WHERE id = :id');
            $upd->execute([':a' => $nextAttempts, ':id' => $row['id']]);
            return;
        }

        $ins = $pdo->prepare('INSERT INTO rate_limits (rate_key, attempts, window_start) VALUES (:k, 1, NOW())');
        $ins->execute([':k' => $key]);
    }
}
