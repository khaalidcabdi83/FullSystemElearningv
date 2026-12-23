<?php

declare(strict_types=1);

namespace App\Middleware;

use App\Helpers\Request;
use App\Helpers\Response;

final class RoleMiddleware
{
    public static function requireRoles(Request $request, array $allowedRoles): void
    {
        $user = $request->user();
        if (!$user) {
            Response::error('Authentication required.', 401);
        }

        $role = strtolower((string) ($user['role'] ?? ''));
        if (!in_array($role, $allowedRoles, true)) {
            Response::error('Access forbidden for your account role.', 403);
        }
    }
}
