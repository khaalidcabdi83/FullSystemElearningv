<?php

declare(strict_types=1);

namespace App\Middleware;

use App\Helpers\Request;
use App\Helpers\Response;

final class PermissionMiddleware
{
    public static function requirePermission(Request $request, string $permission): void
    {
        $user = $request->user();
        if (!$user) {
            Response::error('Authentication required.', 401);
        }

        if (($user['role'] ?? '') === 'super_admin') {
            return;
        }

        $perms = $user['permissions'] ?? [];
        if (in_array('*', $perms, true) || in_array($permission, $perms, true)) {
            return;
        }

        Response::error("Missing required permission: {$permission}.", 403);
    }
}
