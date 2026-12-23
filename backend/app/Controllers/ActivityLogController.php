<?php

declare(strict_types=1);

namespace App\Controllers;

use App\Config\Database;
use App\Helpers\Request;
use App\Helpers\Response;

final class ActivityLogController
{
    public function index(Request $request): never
    {
        $pdo = Database::connection();
        $limit = min(250, max(1, (int) $request->query('limit', 100)));
        $rows = $pdo->query(
            "SELECT a.*, a.action AS action_type, u.full_name AS user_name, a.resource_type AS related_resource
             FROM admin_activity_logs a
             LEFT JOIN users u ON u.id = a.admin_id
             ORDER BY a.id DESC
             LIMIT {$limit}"
        )->fetchAll();
        Response::success('System activities retrieved.', ['activities' => $rows]);
    }

    public function adminLogs(Request $request): never
    {
        $pdo = Database::connection();
        $rows = $pdo->query(
            "SELECT a.*, a.action AS action_type, u.full_name AS admin_name
             FROM admin_activity_logs a
             LEFT JOIN users u ON u.id = a.admin_id
             WHERE a.actor_role IN ('admin', 'super_admin')
             ORDER BY a.id DESC
             LIMIT 200"
        )->fetchAll();
        Response::success('Admin activity logs retrieved.', ['logs' => $rows]);
    }
}
