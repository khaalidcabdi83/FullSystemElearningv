<?php

declare(strict_types=1);

namespace App\Services;

use App\Config\Database;
use Throwable;

final class ActivityLogService
{
    public static function log(
        ?int $actorId,
        string $actorRole,
        string $actionType,
        string $description,
        ?string $resourceType = null,
        string|int|null $resourceId = null,
        string $status = 'Completed',
        ?string $ipAddress = null
    ): void {
        try {
            $pdo = Database::connection();
            $stmt = $pdo->prepare(
                'INSERT INTO admin_activity_logs (admin_id, actor_role, action, description, resource_type, resource_id, status, ip_address)
                 VALUES (:actor_id, :actor_role, :action_type, :description, :resource_type, :resource_id, :status, :ip)'
            );
            $stmt->execute([
                ':actor_id' => $actorId,
                ':actor_role' => $actorRole,
                ':action_type' => $actionType,
                ':description' => substr($description, 0, 500),
                ':resource_type' => $resourceType,
                ':resource_id' => $resourceId !== null ? (string) $resourceId : null,
                ':status' => $status,
                ':ip' => $ipAddress ?? ($_SERVER['REMOTE_ADDR'] ?? '127.0.0.1'),
            ]);
        } catch (Throwable) {
            // Do not interrupt user operation if audit logger fails unexpectedly
        }
    }

    public static function logSystem(string $level, string $channel, string $message, array $context = []): void
    {
        try {
            $pdo = Database::connection();
            $stmt = $pdo->prepare(
                'INSERT INTO system_logs (level, channel, message, context_json) VALUES (:lvl, :ch, :msg, :ctx)'
            );
            $stmt->execute([
                ':lvl' => in_array($level, ['INFO', 'WARNING', 'ERROR'], true) ? $level : 'INFO',
                ':ch' => $channel,
                ':msg' => $message,
                ':ctx' => !empty($context) ? json_encode($context) : null,
            ]);
        } catch (Throwable) {
            $logDir = dirname(__DIR__, 2) . '/storage/logs';
            if (is_dir($logDir)) {
                @file_put_contents(
                    $logDir . '/app.log',
                    sprintf("[%s] %s.%s: %s\n", date('c'), $level, $channel, $message),
                    FILE_APPEND
                );
            }
        }
    }
}
