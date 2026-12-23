<?php

declare(strict_types=1);

namespace App\Services;

use App\Config\Database;
use PDO;
use RuntimeException;

/**
 * Centralized 7-Day Retention Recycle Bin Service.
 * Supports soft-deleted Groups, Courses, and Lessons.
 * Restores preserve relationships (group members, course lessons, student progress).
 * Permanent deletion checks shared file references before unlinking local uploads.
 */
final class RecycleBinService
{
    public const RETENTION_DAYS = 7;

    public function listItems(?string $typeFilter = null): array
    {
        $pdo = Database::connection();
        $items = [];

        $includeGroups = ($typeFilter === null || $typeFilter === '' || $typeFilter === 'all' || $typeFilter === 'group');
        $includeCourses = ($typeFilter === null || $typeFilter === '' || $typeFilter === 'all' || $typeFilter === 'course');
        $includeLessons = ($typeFilter === null || $typeFilter === '' || $typeFilter === 'all' || $typeFilter === 'lesson');

        if ($includeGroups) {
            $rows = $pdo->query(
                "SELECT c.id, 'group' AS item_type, c.title, c.description AS subtitle, c.deleted_at, c.deleted_by,
                        u.full_name AS deleted_by_name,
                        DATE_ADD(c.deleted_at, INTERVAL " . self::RETENTION_DAYS . " DAY) AS expires_at,
                        (SELECT COUNT(*) FROM conversation_participants cp WHERE cp.conversation_id = c.id AND cp.left_at IS NULL) AS related_count
                 FROM conversations c
                 LEFT JOIN users u ON u.id = c.deleted_by
                 WHERE c.conversation_type = 'group' AND c.deleted_at IS NOT NULL
                 ORDER BY c.deleted_at DESC"
            )->fetchAll();
            foreach ($rows as $r) {
                $r['days_remaining'] = self::calcDaysRemaining((string) $r['expires_at']);
                $r['related_label'] = (int) $r['related_count'] . ' member(s)';
                $items[] = $r;
            }
        }

        if ($includeCourses) {
            $rows = $pdo->query(
                "SELECT c.id, 'course' AS item_type, c.title, c.slug AS subtitle, c.deleted_at, c.deleted_by,
                        u.full_name AS deleted_by_name,
                        DATE_ADD(c.deleted_at, INTERVAL " . self::RETENTION_DAYS . " DAY) AS expires_at,
                        (SELECT COUNT(*) FROM lessons l WHERE l.course_id = c.id) AS related_count
                 FROM courses c
                 LEFT JOIN users u ON u.id = c.deleted_by
                 WHERE c.deleted_at IS NOT NULL
                 ORDER BY c.deleted_at DESC"
            )->fetchAll();
            foreach ($rows as $r) {
                $r['days_remaining'] = self::calcDaysRemaining((string) $r['expires_at']);
                $r['related_label'] = (int) $r['related_count'] . ' lesson(s)';
                $items[] = $r;
            }
        }

        if ($includeLessons) {
            $rows = $pdo->query(
                "SELECT l.id, 'lesson' AS item_type, l.title, COALESCE(c.title, 'Course') AS subtitle, l.deleted_at, l.deleted_by,
                        u.full_name AS deleted_by_name,
                        DATE_ADD(l.deleted_at, INTERVAL " . self::RETENTION_DAYS . " DAY) AS expires_at,
                        (SELECT COUNT(*) FROM lesson_progress lp WHERE lp.lesson_id = l.id AND lp.is_completed = 1) AS related_count
                 FROM lessons l
                 LEFT JOIN courses c ON c.id = l.course_id
                 LEFT JOIN users u ON u.id = l.deleted_by
                 WHERE l.deleted_at IS NOT NULL
                 ORDER BY l.deleted_at DESC"
            )->fetchAll();
            foreach ($rows as $r) {
                $r['days_remaining'] = self::calcDaysRemaining((string) $r['expires_at']);
                $r['related_label'] = (int) $r['related_count'] . ' progress record(s)';
                $items[] = $r;
            }
        }

        usort($items, fn (array $a, array $b) => strcmp((string) $b['deleted_at'], (string) $a['deleted_at']));
        return $items;
    }

    public function restoreItem(string $type, int $id, array $actor, string $ip): void
    {
        $pdo = Database::connection();
        $actorId = (int) $actor['id'];
        $actorRole = (string) ($actor['role'] ?? 'admin');

        if ($type === 'group') {
            $stmt = $pdo->prepare("SELECT id, title FROM conversations WHERE id = :id AND conversation_type = 'group' AND deleted_at IS NOT NULL LIMIT 1");
            $stmt->execute([':id' => $id]);
            $row = $stmt->fetch();
            if (!$row) {
                throw new RuntimeException('Deleted group not found in Recycle Bin.', 404);
            }
            $pdo->prepare("UPDATE conversations SET deleted_at = NULL, deleted_by = NULL, status = 'Active', is_archived = 0 WHERE id = :id")->execute([':id' => $id]);
            ActivityLogService::log($actorId, $actorRole, 'RECYCLE_BIN_RESTORED', "Restored group #{$id} '{$row['title']}'.", 'conversation_group', $id, 'Completed', $ip);
            return;
        }

        if ($type === 'course') {
            $stmt = $pdo->prepare('SELECT id, title FROM courses WHERE id = :id AND deleted_at IS NOT NULL LIMIT 1');
            $stmt->execute([':id' => $id]);
            $row = $stmt->fetch();
            if (!$row) {
                throw new RuntimeException('Deleted course not found in Recycle Bin.', 404);
            }
            $pdo->prepare("UPDATE courses SET deleted_at = NULL, deleted_by = NULL, status = 'Draft' WHERE id = :id")->execute([':id' => $id]);
            ActivityLogService::log($actorId, $actorRole, 'RECYCLE_BIN_RESTORED', "Restored course #{$id} '{$row['title']}' with lessons & progress preserved.", 'course', $id, 'Completed', $ip);
            return;
        }

        if ($type === 'lesson') {
            $stmt = $pdo->prepare('SELECT id, title, course_id FROM lessons WHERE id = :id AND deleted_at IS NOT NULL LIMIT 1');
            $stmt->execute([':id' => $id]);
            $row = $stmt->fetch();
            if (!$row) {
                throw new RuntimeException('Deleted lesson not found in Recycle Bin.', 404);
            }
            $pdo->prepare("UPDATE lessons SET deleted_at = NULL, deleted_by = NULL, status = 'Published' WHERE id = :id")->execute([':id' => $id]);
            ActivityLogService::log($actorId, $actorRole, 'RECYCLE_BIN_RESTORED', "Restored lesson #{$id} '{$row['title']}' with course link & progress preserved.", 'lesson', $id, 'Completed', $ip);
            return;
        }

        throw new RuntimeException('Unsupported Recycle Bin item type.', 422);
    }

    public function permanentlyDeleteItem(string $type, int $id, array $actor, string $ip): void
    {
        $pdo = Database::connection();
        $actorId = (int) $actor['id'];
        $actorRole = (string) ($actor['role'] ?? 'admin');

        if ($type === 'group') {
            $stmt = $pdo->prepare("SELECT id, title, avatar_path FROM conversations WHERE id = :id AND conversation_type = 'group' AND deleted_at IS NOT NULL LIMIT 1");
            $stmt->execute([':id' => $id]);
            $row = $stmt->fetch();
            if (!$row) {
                throw new RuntimeException('Deleted group not found in Recycle Bin.', 404);
            }
            $pdo->prepare("DELETE FROM conversations WHERE id = :id AND conversation_type = 'group'")->execute([':id' => $id]);
            if (!empty($row['avatar_path'])) {
                $this->safeUnlinkSharedFile($pdo, (string) $row['avatar_path'], 'conversations', 'avatar_path');
            }
            ActivityLogService::log($actorId, $actorRole, 'RECYCLE_BIN_PURGED', "Permanently deleted group #{$id} '{$row['title']}'.", 'conversation_group', $id, 'Completed', $ip);
            return;
        }

        if ($type === 'course') {
            $stmt = $pdo->prepare('SELECT id, title, thumbnail FROM courses WHERE id = :id AND deleted_at IS NOT NULL LIMIT 1');
            $stmt->execute([':id' => $id]);
            $row = $stmt->fetch();
            if (!$row) {
                throw new RuntimeException('Deleted course not found in Recycle Bin.', 404);
            }
            $pdo->prepare('DELETE FROM courses WHERE id = :id')->execute([':id' => $id]);
            if (!empty($row['thumbnail'])) {
                $this->safeUnlinkSharedFile($pdo, (string) $row['thumbnail'], 'courses', 'thumbnail');
            }
            ActivityLogService::log($actorId, $actorRole, 'RECYCLE_BIN_PURGED', "Permanently deleted course #{$id} '{$row['title']}'.", 'course', $id, 'Completed', $ip);
            return;
        }

        if ($type === 'lesson') {
            $stmt = $pdo->prepare('SELECT id, title FROM lessons WHERE id = :id AND deleted_at IS NOT NULL LIMIT 1');
            $stmt->execute([':id' => $id]);
            $row = $stmt->fetch();
            if (!$row) {
                throw new RuntimeException('Deleted lesson not found in Recycle Bin.', 404);
            }
            $pdo->prepare('DELETE FROM lessons WHERE id = :id')->execute([':id' => $id]);
            ActivityLogService::log($actorId, $actorRole, 'RECYCLE_BIN_PURGED', "Permanently deleted lesson #{$id} '{$row['title']}'.", 'lesson', $id, 'Completed', $ip);
            return;
        }

        throw new RuntimeException('Unsupported Recycle Bin item type.', 422);
    }

    /**
     * Permanently deletes records soft-deleted more than RETENTION_DAYS (7) days ago.
     * Safe to run repeatedly from CLI cron or on-demand admin action.
     */
    public function purgeExpired(int $actorId = 0, string $actorRole = 'system', string $ip = '127.0.0.1'): array
    {
        $pdo = Database::connection();
        $days = self::RETENTION_DAYS;
        $purged = ['groups' => 0, 'courses' => 0, 'lessons' => 0];

        $gStmt = $pdo->prepare("SELECT id, title, avatar_path FROM conversations WHERE conversation_type = 'group' AND deleted_at IS NOT NULL AND deleted_at <= DATE_SUB(NOW(), INTERVAL {$days} DAY)");
        $gStmt->execute();
        foreach ($gStmt->fetchAll() as $g) {
            $pdo->prepare('DELETE FROM conversations WHERE id = :id')->execute([':id' => (int) $g['id']]);
            if (!empty($g['avatar_path'])) {
                $this->safeUnlinkSharedFile($pdo, (string) $g['avatar_path'], 'conversations', 'avatar_path');
            }
            $purged['groups']++;
        }

        $lStmt = $pdo->prepare("SELECT id FROM lessons WHERE deleted_at IS NOT NULL AND deleted_at <= DATE_SUB(NOW(), INTERVAL {$days} DAY)");
        $lStmt->execute();
        foreach ($lStmt->fetchAll() as $l) {
            $pdo->prepare('DELETE FROM lessons WHERE id = :id')->execute([':id' => (int) $l['id']]);
            $purged['lessons']++;
        }

        $cStmt = $pdo->prepare("SELECT id, thumbnail FROM courses WHERE deleted_at IS NOT NULL AND deleted_at <= DATE_SUB(NOW(), INTERVAL {$days} DAY)");
        $cStmt->execute();
        foreach ($cStmt->fetchAll() as $c) {
            $pdo->prepare('DELETE FROM courses WHERE id = :id')->execute([':id' => (int) $c['id']]);
            if (!empty($c['thumbnail'])) {
                $this->safeUnlinkSharedFile($pdo, (string) $c['thumbnail'], 'courses', 'thumbnail');
            }
            $purged['courses']++;
        }

        $total = $purged['groups'] + $purged['courses'] + $purged['lessons'];
        if ($total > 0 && $actorId > 0) {
            ActivityLogService::log(
                $actorId,
                $actorRole,
                'RECYCLE_BIN_AUTO_PURGE',
                "Purged {$total} expired item(s) (groups={$purged['groups']}, courses={$purged['courses']}, lessons={$purged['lessons']}).",
                'recycle_bin',
                null,
                'Completed',
                $ip
            );
        }

        return $purged + ['total' => $total, 'retention_days' => $days];
    }

    private function safeUnlinkSharedFile(PDO $pdo, string $path, string $table, string $column): void
    {
        if (!str_starts_with($path, '/uploads/')) {
            return;
        }
        // Only delete physical file if NO other DB record still references it
        $stmt = $pdo->prepare("SELECT COUNT(*) FROM `{$table}` WHERE `{$column}` = :p");
        $stmt->execute([':p' => $path]);
        if ((int) $stmt->fetchColumn() > 0) {
            return;
        }
        $abs = dirname(__DIR__, 2) . DIRECTORY_SEPARATOR . 'public' . str_replace('/', DIRECTORY_SEPARATOR, $path);
        if (is_file($abs)) {
            @unlink($abs);
        }
    }

    private static function calcDaysRemaining(string $expiresAt): int
    {
        $diff = strtotime($expiresAt) - time();
        return max(0, (int) ceil($diff / 86400));
    }
}
