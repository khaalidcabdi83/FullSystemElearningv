<?php

declare(strict_types=1);

namespace App\Services;

use App\Config\Database;
use App\Helpers\FileUpload;
use App\Helpers\Security;
use App\Services\Backup\BackupService;
use PDO;
use RuntimeException;
use Throwable;

/**
 * Advanced Group CRUD, Message CRUD & Moderation, Real-Time Delta Sync, and Audit Service.
 * Strictly enforces RBAC: students cannot create/edit/delete groups or manage group members,
 * and can only edit/delete messages they personally sent.
 */
final class CommunicationGroupService
{
    public function listGroups(array $query = []): array
    {
        $pdo = Database::connection();
        $trash = !empty($query['trash']);
        $where = ["c.conversation_type = 'group'", $trash ? 'c.deleted_at IS NOT NULL' : 'c.deleted_at IS NULL'];
        $params = [];

        $status = (string) ($query['status'] ?? '');
        if (!$trash && $status !== '' && $status !== 'all') {
            $where[] = 'c.status = :st';
            $params[':st'] = $status;
        }

        $search = trim((string) ($query['search'] ?? ''));
        if ($search !== '') {
            $where[] = '(c.title LIKE :q1 OR c.description LIKE :q2)';
            $like = '%' . $search . '%';
            $params[':q1'] = $like;
            $params[':q2'] = $like;
        }

        $stmt = $pdo->prepare(
            "SELECT c.*, c.title AS name, c.avatar_path AS avatar_url,
                    u.full_name AS creator_name, u.email AS creator_email,
                    (SELECT COUNT(*) FROM conversation_participants cp WHERE cp.conversation_id = c.id AND cp.left_at IS NULL) AS members_count,
                    (SELECT COUNT(*) FROM messages m WHERE m.conversation_id = c.id AND m.deleted_at IS NULL) AS messages_count,
                    (SELECT m2.message_content FROM messages m2 WHERE m2.conversation_id = c.id AND m2.deleted_at IS NULL ORDER BY m2.id DESC LIMIT 1) AS last_message_preview
             FROM conversations c
             LEFT JOIN users u ON u.id = c.created_by
             WHERE " . implode(' AND ', $where) . '
             ORDER BY c.updated_at DESC, c.id DESC'
        );
        $stmt->execute($params);
        $groups = $stmt->fetchAll();

        $mStmt = $pdo->prepare(
            'SELECT u.id, u.full_name, u.username, u.email, u.profile_image, r.slug AS role, cp.participant_role, cp.joined_at
             FROM conversation_participants cp
             INNER JOIN users u ON u.id = cp.user_id
             INNER JOIN roles r ON r.id = u.role_id
             WHERE cp.conversation_id = :cid AND cp.left_at IS NULL
             ORDER BY FIELD(cp.participant_role, "owner", "moderator", "member"), u.full_name ASC'
        );

        foreach ($groups as &$g) {
            $g['members_count'] = (int) $g['members_count'];
            $g['messages_count'] = (int) $g['messages_count'];
            $g['allow_member_leave'] = (int) ($g['allow_member_leave'] ?? 0);
            $mStmt->execute([':cid' => (int) $g['id']]);
            $g['members'] = $mStmt->fetchAll();
        }
        return $groups;
    }

    public function getGroupDetails(int $groupId): array
    {
        $pdo = Database::connection();
        $stmt = $pdo->prepare(
            "SELECT c.*, c.title AS name, c.avatar_path AS avatar_url, u.full_name AS creator_name
             FROM conversations c
             LEFT JOIN users u ON u.id = c.created_by
             WHERE c.id = :id AND c.conversation_type = 'group' LIMIT 1"
        );
        $stmt->execute([':id' => $groupId]);
        $group = $stmt->fetch();
        if (!$group) {
            throw new RuntimeException('Communication group not found.', 404);
        }

        $mStmt = $pdo->prepare(
            'SELECT u.id, u.student_id, u.full_name, u.username, u.email, u.profile_image, r.slug AS role, r.role_name, cp.participant_role, cp.joined_at, cp.last_read_at
             FROM conversation_participants cp
             INNER JOIN users u ON u.id = cp.user_id
             INNER JOIN roles r ON r.id = u.role_id
             WHERE cp.conversation_id = :cid AND cp.left_at IS NULL
             ORDER BY FIELD(cp.participant_role, "owner", "moderator", "member"), u.full_name ASC'
        );
        $mStmt->execute([':cid' => $groupId]);
        $group['members'] = $mStmt->fetchAll();
        $group['members_count'] = count($group['members']);

        $msgStmt = $pdo->prepare(
            'SELECT m.*, m.message_content AS body, s.full_name AS sender_name, s.email AS sender_email, sr.slug AS sender_role
             FROM messages m
             INNER JOIN users s ON s.id = m.sender_id
             INNER JOIN roles sr ON sr.id = s.role_id
             WHERE m.conversation_id = :cid AND m.deleted_at IS NULL
             ORDER BY m.id ASC'
        );
        $msgStmt->execute([':cid' => $groupId]);
        $messages = $msgStmt->fetchAll();

        $attStmt = $pdo->prepare('SELECT id, original_name, mime_type, file_size_bytes FROM communication_attachments WHERE message_id = :mid');
        foreach ($messages as &$m) {
            $attStmt->execute([':mid' => (int) $m['id']]);
            $m['attachments'] = $attStmt->fetchAll();
        }
        $group['messages'] = $messages;

        return $group;
    }

    public function createGroup(array $actor, array $input, array $files, string $ip): array
    {
        $this->assertAdminActor($actor, 'create communication groups');

        $name = Security::cleanString((string) ($input['name'] ?? $input['title'] ?? ''));
        $description = Security::cleanString((string) ($input['description'] ?? ''));
        $rawStatus = (string) ($input['status'] ?? 'Active');
        $status = in_array($rawStatus, ['Active', 'Inactive', 'Archived'], true) ? $rawStatus : 'Active';
        $allowLeave = !empty($input['allow_member_leave']) ? 1 : 0;

        if (strlen($name) < 2) {
            throw new RuntimeException('Group name must be at least 2 characters.', 422);
        }

        $memberIds = $this->parseIds($input['member_ids'] ?? []);
        $creatorId = (int) $actor['id'];

        $avatarPath = null;
        $avatarFile = $files['avatar'] ?? $files['image'] ?? null;
        if (is_array($avatarFile) && ($avatarFile['error'] ?? UPLOAD_ERR_NO_FILE) === UPLOAD_ERR_OK) {
            $rel = FileUpload::storeImage($avatarFile, 'groups');
            $avatarPath = '/uploads/' . $rel;
        }

        $pdo = Database::connection();
        $pdo->beginTransaction();

        try {
            $validMembers = $this->validateActiveUsers($pdo, $memberIds);
            $uuid = BackupService::generateUuidV4();
            $isArch = $status === 'Archived' ? 1 : 0;

            $pdo->prepare(
                'INSERT INTO conversations (conversation_uuid, title, description, avatar_path, conversation_type, created_by, is_archived, status, allow_member_leave, last_message_at)
                 VALUES (:uuid, :t, :d, :av, "group", :cb, :ia, :st, :aml, NOW())'
            )->execute([
                ':uuid' => $uuid,
                ':t' => $name,
                ':d' => $description ?: null,
                ':av' => $avatarPath,
                ':cb' => $creatorId,
                ':ia' => $isArch,
                ':st' => $status,
                ':aml' => $allowLeave,
            ]);
            $groupId = (int) $pdo->lastInsertId();

            $insPart = $pdo->prepare(
                'INSERT INTO conversation_participants (conversation_id, user_id, participant_role, joined_at)
                 VALUES (:cid, :uid, :pr, NOW())
                 ON DUPLICATE KEY UPDATE left_at = NULL, participant_role = VALUES(participant_role)'
            );
            $insPart->execute([':cid' => $groupId, ':uid' => $creatorId, ':pr' => 'owner']);

            $notifStmt = $pdo->prepare(
                'INSERT INTO notifications (user_id, target, title, message, notification_type, related_type, related_id, link_url, is_read)
                 VALUES (:uid, "user", :ti, :msg, "group", "conversation", :cid, :lnk, 0)'
            );

            foreach ($validMembers as $m) {
                $mid = (int) $m['id'];
                if ($mid === $creatorId) {
                    continue;
                }
                $insPart->execute([':cid' => $groupId, ':uid' => $mid, ':pr' => 'member']);
                $portal = in_array((string) $m['role'], ['admin', 'super_admin'], true) ? '/professional/messages' : '/student/messages';
                $notifStmt->execute([
                    ':uid' => $mid,
                    ':ti' => "Added to Group: {$name}",
                    ':msg' => ($actor['full_name'] ?? 'Administrator') . " added you to the group '{$name}'.",
                    ':cid' => $groupId,
                    ':lnk' => "{$portal}?conversation={$groupId}",
                ]);
            }

            $pdo->commit();

            ActivityLogService::log(
                $creatorId,
                (string) $actor['role'],
                'GROUP_CREATED',
                "Created group #{$groupId} '{$name}' with " . count($validMembers) . ' member(s).',
                'conversation_group',
                $groupId,
                'Completed',
                $ip
            );

            return $this->getGroupDetails($groupId);
        } catch (Throwable $e) {
            if ($pdo->inTransaction()) {
                $pdo->rollBack();
            }
            if ($avatarPath !== null) {
                $this->deleteLocalUpload($avatarPath);
            }
            throw $e;
        }
    }

    public function updateGroup(int $groupId, array $actor, array $input, array $files, string $ip): array
    {
        $this->assertAdminActor($actor, 'update communication groups');
        $existing = $this->getGroupDetails($groupId);

        $name = Security::cleanString((string) ($input['name'] ?? $input['title'] ?? $existing['title'] ?? ''));
        $description = array_key_exists('description', $input)
            ? Security::cleanString((string) $input['description'])
            : (string) ($existing['description'] ?? '');
        $rawStatus = (string) ($input['status'] ?? $existing['status'] ?? 'Active');
        $status = in_array($rawStatus, ['Active', 'Inactive', 'Archived'], true) ? $rawStatus : 'Active';
        $allowLeave = array_key_exists('allow_member_leave', $input)
            ? (!empty($input['allow_member_leave']) ? 1 : 0)
            : (int) ($existing['allow_member_leave'] ?? 0);

        if (strlen($name) < 2) {
            throw new RuntimeException('Group name must be at least 2 characters.', 422);
        }

        $avatarPath = $existing['avatar_path'] ?? null;
        if (!empty($input['remove_avatar'])) {
            if ($avatarPath) {
                $this->deleteLocalUpload((string) $avatarPath);
            }
            $avatarPath = null;
        }

        $avatarFile = $files['avatar'] ?? $files['image'] ?? null;
        if (is_array($avatarFile) && ($avatarFile['error'] ?? UPLOAD_ERR_NO_FILE) === UPLOAD_ERR_OK) {
            $rel = FileUpload::storeImage($avatarFile, 'groups');
            if ($avatarPath) {
                $this->deleteLocalUpload((string) $avatarPath);
            }
            $avatarPath = '/uploads/' . $rel;
        }

        $pdo = Database::connection();
        $pdo->prepare(
            'UPDATE conversations
             SET title = :t, description = :d, avatar_path = :av, status = :st, is_archived = :ia, allow_member_leave = :aml
             WHERE id = :id AND conversation_type = "group"'
        )->execute([
            ':t' => $name,
            ':d' => $description !== '' ? $description : null,
            ':av' => $avatarPath,
            ':st' => $status,
            ':ia' => $status === 'Archived' ? 1 : 0,
            ':aml' => $allowLeave,
            ':id' => $groupId,
        ]);

        if (array_key_exists('member_ids', $input)) {
            $this->syncMembers($groupId, $actor, $this->parseIds($input['member_ids']), $ip);
        }

        ActivityLogService::log(
            (int) $actor['id'],
            (string) $actor['role'],
            'GROUP_UPDATED',
            "Updated group #{$groupId} '{$name}' ({$status}).",
            'conversation_group',
            $groupId,
            'Completed',
            $ip
        );

        return $this->getGroupDetails($groupId);
    }

    public function uploadGroupAvatar(int $groupId, array $actor, array $files, string $ip): array
    {
        $this->assertAdminActor($actor, 'change group profile pictures');
        $existing = $this->getGroupDetails($groupId);
        $avatarFile = $files['avatar'] ?? $files['image'] ?? $files['file'] ?? [];
        $rel = FileUpload::storeImage($avatarFile, 'groups');
        $newPath = '/uploads/' . $rel;

        if (!empty($existing['avatar_path'])) {
            $this->deleteLocalUpload((string) $existing['avatar_path']);
        }

        Database::connection()->prepare('UPDATE conversations SET avatar_path = :av WHERE id = :id')
            ->execute([':av' => $newPath, ':id' => $groupId]);

        ActivityLogService::log((int) $actor['id'], (string) $actor['role'], 'GROUP_AVATAR_UPDATED', "Updated group #{$groupId} profile picture.", 'conversation_group', $groupId, 'Completed', $ip);
        return $this->getGroupDetails($groupId);
    }

    public function removeGroupAvatar(int $groupId, array $actor, string $ip): array
    {
        $this->assertAdminActor($actor, 'remove group profile pictures');
        $existing = $this->getGroupDetails($groupId);
        if (!empty($existing['avatar_path'])) {
            $this->deleteLocalUpload((string) $existing['avatar_path']);
        }
        Database::connection()->prepare('UPDATE conversations SET avatar_path = NULL WHERE id = :id')
            ->execute([':id' => $groupId]);

        ActivityLogService::log((int) $actor['id'], (string) $actor['role'], 'GROUP_AVATAR_REMOVED', "Removed group #{$groupId} profile picture.", 'conversation_group', $groupId, 'Completed', $ip);
        return $this->getGroupDetails($groupId);
    }

    public function updateGroupStatus(int $groupId, array $actor, string $status, string $ip): array
    {
        $this->assertAdminActor($actor, 'change group status');
        if (!in_array($status, ['Active', 'Inactive', 'Archived'], true)) {
            throw new RuntimeException('Invalid group status. Expected Active, Inactive, or Archived.', 422);
        }
        $this->getGroupDetails($groupId);
        Database::connection()->prepare('UPDATE conversations SET status = :st, is_archived = :ia WHERE id = :id')
            ->execute([':st' => $status, ':ia' => $status === 'Archived' ? 1 : 0, ':id' => $groupId]);

        ActivityLogService::log((int) $actor['id'], (string) $actor['role'], 'GROUP_STATUS_UPDATED', "Changed group #{$groupId} status to {$status}.", 'conversation_group', $groupId, 'Completed', $ip);
        return $this->getGroupDetails($groupId);
    }

    public function addMembers(int $groupId, array $actor, array $memberIds, string $ip): array
    {
        $this->assertAdminActor($actor, 'add group members');
        $group = $this->getGroupDetails($groupId);
        $ids = $this->parseIds($memberIds);
        if (empty($ids)) {
            throw new RuntimeException('Select at least one active user to add.', 422);
        }

        $pdo = Database::connection();
        $validUsers = $this->validateActiveUsers($pdo, $ids);
        $ins = $pdo->prepare(
            'INSERT INTO conversation_participants (conversation_id, user_id, participant_role, joined_at)
             VALUES (:cid, :uid, "member", NOW())
             ON DUPLICATE KEY UPDATE left_at = NULL'
        );
        $notif = $pdo->prepare(
            'INSERT INTO notifications (user_id, target, title, message, notification_type, related_type, related_id, link_url, is_read)
             SELECT :uid, "user", :ti, :msg, "group", "conversation", :cid, :lnk, 0
             FROM DUAL WHERE NOT EXISTS (SELECT 1 FROM notifications WHERE user_id = :uid2 AND related_type = "conversation" AND related_id = :cid2)'
        );

        foreach ($validUsers as $u) {
            $uid = (int) $u['id'];
            $ins->execute([':cid' => $groupId, ':uid' => $uid]);
            $portal = in_array((string) $u['role'], ['admin', 'super_admin'], true) ? '/professional/messages' : '/student/messages';
            $notif->execute([
                ':uid' => $uid,
                ':uid2' => $uid,
                ':ti' => "Added to Group: {$group['title']}",
                ':msg' => "You have been added to group '{$group['title']}'.",
                ':cid' => $groupId,
                ':cid2' => $groupId,
                ':lnk' => "{$portal}?conversation={$groupId}",
            ]);
        }

        Database::connection()->prepare('UPDATE conversations SET updated_at = NOW() WHERE id = :id')->execute([':id' => $groupId]);
        ActivityLogService::log((int) $actor['id'], (string) $actor['role'], 'GROUP_MEMBERS_ADDED', "Added " . count($validUsers) . " member(s) to group #{$groupId}.", 'conversation_group', $groupId, 'Completed', $ip);
        return $this->getGroupDetails($groupId);
    }

    public function removeMember(int $groupId, array $actor, int $targetUserId, string $ip): array
    {
        $this->assertAdminActor($actor, 'remove group members');
        $group = $this->getGroupDetails($groupId);
        if ((int) ($group['created_by'] ?? 0) === $targetUserId && (string) $actor['role'] !== 'super_admin') {
            throw new RuntimeException('Only a Super Admin can remove the group creator.', 403);
        }

        $pdo = Database::connection();
        $pdo->prepare('UPDATE conversation_participants SET left_at = NOW() WHERE conversation_id = :cid AND user_id = :uid')
            ->execute([':cid' => $groupId, ':uid' => $targetUserId]);
        $pdo->prepare('UPDATE conversations SET updated_at = NOW() WHERE id = :id')->execute([':id' => $groupId]);

        ActivityLogService::log((int) $actor['id'], (string) $actor['role'], 'GROUP_MEMBER_REMOVED', "Removed user #{$targetUserId} from group #{$groupId}.", 'conversation_group', $groupId, 'Completed', $ip);
        return $this->getGroupDetails($groupId);
    }

    public function deleteGroup(int $groupId, array $actor, bool $permanent, string $ip): void
    {
        $this->assertAdminActor($actor, 'delete groups');
        $group = $this->getGroupDetails($groupId);
        $pdo = Database::connection();

        if ($permanent) {
            if (!empty($group['avatar_path'])) {
                $this->deleteLocalUpload((string) $group['avatar_path']);
            }
            $pdo->prepare('DELETE FROM conversations WHERE id = :id AND conversation_type = "group"')->execute([':id' => $groupId]);
            ActivityLogService::log((int) $actor['id'], (string) $actor['role'], 'GROUP_DELETED_PERMANENT', "Permanently deleted group #{$groupId} '{$group['title']}'.", 'conversation_group', $groupId, 'Completed', $ip);
        } else {
            // Move group to Recycle Bin (soft-delete; can be restored)
            $pdo->prepare('UPDATE conversations SET status = "Archived", is_archived = 1, deleted_at = NOW(), deleted_by = :uid WHERE id = :id AND conversation_type = "group"')
                ->execute([':uid' => (int) $actor['id'], ':id' => $groupId]);
            ActivityLogService::log((int) $actor['id'], (string) $actor['role'], 'GROUP_MOVED_TO_TRASH', "Moved group #{$groupId} '{$group['title']}' to Recycle Bin.", 'conversation_group', $groupId, 'Completed', $ip);
        }
    }

    public function restoreGroup(int $groupId, array $actor, string $ip): array
    {
        $this->assertAdminActor($actor, 'restore deleted groups');
        $pdo = Database::connection();
        $stmt = $pdo->prepare('SELECT id, title FROM conversations WHERE id = :id AND conversation_type = "group" LIMIT 1');
        $stmt->execute([':id' => $groupId]);
        $row = $stmt->fetch();
        if (!$row) {
            throw new RuntimeException('Group not found.', 404);
        }

        $pdo->prepare('UPDATE conversations SET status = "Active", is_archived = 0, deleted_at = NULL, deleted_by = NULL WHERE id = :id AND conversation_type = "group"')
            ->execute([':id' => $groupId]);
        ActivityLogService::log((int) $actor['id'], (string) $actor['role'], 'GROUP_RESTORED', "Restored group #{$groupId} '{$row['title']}' from Recycle Bin.", 'conversation_group', $groupId, 'Completed', $ip);
        return $this->getGroupDetails($groupId);
    }

    public function updateMemberRole(int $groupId, array $actor, int $targetUserId, string $role, string $ip): array
    {
        $this->assertAdminActor($actor, 'assign group administrators');
        if (!in_array($role, ['moderator', 'member'], true)) {
            throw new RuntimeException('Invalid group role. Expected moderator or member.', 422);
        }
        $this->getGroupDetails($groupId);
        $pdo = Database::connection();
        $check = $pdo->prepare('SELECT participant_role FROM conversation_participants WHERE conversation_id = :cid AND user_id = :uid AND left_at IS NULL LIMIT 1');
        $check->execute([':cid' => $groupId, ':uid' => $targetUserId]);
        $current = $check->fetchColumn();
        if (!$current) {
            throw new RuntimeException('Member is not active in this group.', 404);
        }
        if ($current === 'owner') {
            throw new RuntimeException('Cannot change the group creator role.', 422);
        }
        $pdo->prepare('UPDATE conversation_participants SET participant_role = :pr WHERE conversation_id = :cid AND user_id = :uid')
            ->execute([':pr' => $role, ':cid' => $groupId, ':uid' => $targetUserId]);
        $pdo->prepare('UPDATE conversations SET updated_at = NOW() WHERE id = :id')->execute([':id' => $groupId]);
        ActivityLogService::log((int) $actor['id'], (string) $actor['role'], 'GROUP_MEMBER_ROLE_UPDATED', "Set user #{$targetUserId} role to '{$role}' in group #{$groupId}.", 'conversation_group', $groupId, 'Completed', $ip);
        return $this->getGroupDetails($groupId);
    }

    public function leaveGroup(int $groupId, array $actor, string $ip): void
    {
        $uid = (int) $actor['id'];
        $pdo = Database::connection();
        $stmt = $pdo->prepare(
            'SELECT c.id, c.allow_member_leave, c.title, cp.participant_role
             FROM conversations c
             INNER JOIN conversation_participants cp ON cp.conversation_id = c.id
             WHERE c.id = :cid AND cp.user_id = :uid AND cp.left_at IS NULL AND c.conversation_type = "group" LIMIT 1'
        );
        $stmt->execute([':cid' => $groupId, ':uid' => $uid]);
        $row = $stmt->fetch();
        if (!$row) {
            throw new RuntimeException('Group membership not found.', 404);
        }
        if ((int) $row['allow_member_leave'] !== 1) {
            throw new RuntimeException('Group policy does not allow leaving this administrative group.', 403);
        }
        if ($row['participant_role'] === 'owner') {
            throw new RuntimeException('Group creator cannot leave their own group.', 422);
        }
        $pdo->prepare('UPDATE conversation_participants SET left_at = NOW() WHERE conversation_id = :cid AND user_id = :uid')
            ->execute([':cid' => $groupId, ':uid' => $uid]);
        ActivityLogService::log($uid, (string) $actor['role'], 'GROUP_LEFT', "User left group #{$groupId} '{$row['title']}'.", 'conversation_group', $groupId, 'Completed', $ip);
    }

    /**
     * Edits a message: Students can ONLY edit their own messages; Authorized Admins can edit within policy.
     */
    public function editMessage(int $msgId, array $actor, string $newContent, bool $isAdminContext, string $ip): array
    {
        $clean = Security::cleanString($newContent);
        if ($clean === '') {
            throw new RuntimeException('Updated message content cannot be empty.', 422);
        }

        $pdo = Database::connection();
        $stmt = $pdo->prepare('SELECT * FROM messages WHERE id = :id AND deleted_at IS NULL LIMIT 1');
        $stmt->execute([':id' => $msgId]);
        $msg = $stmt->fetch();
        if (!$msg) {
            throw new RuntimeException('Message not found or already deleted.', 404);
        }

        $uid = (int) $actor['id'];
        $isOwner = ((int) $msg['sender_id'] === $uid);
        $isAdmin = in_array((string) ($actor['role'] ?? ''), ['admin', 'super_admin'], true);

        if (!$isAdminContext && !$isOwner) {
            throw new RuntimeException('Forbidden: you can only edit messages that you sent.', 403);
        }
        if ($isAdminContext && !$isAdmin) {
            throw new RuntimeException('Forbidden: administrator moderation permission required.', 403);
        }

        $pdo->prepare(
            'UPDATE messages
             SET original_content = COALESCE(original_content, message_content),
                 message_content = :body,
                 edited_at = NOW(),
                 updated_at = NOW()
             WHERE id = :id'
        )->execute([':body' => $clean, ':id' => $msgId]);

        if (!empty($msg['conversation_id'])) {
            $pdo->prepare('UPDATE conversations SET updated_at = NOW() WHERE id = :cid')->execute([':cid' => (int) $msg['conversation_id']]);
        }

        ActivityLogService::log(
            $uid,
            (string) $actor['role'],
            'MESSAGE_EDITED',
            "Edited message #{$msgId}" . (!$isOwner ? ' (Admin Moderation).' : '.'),
            'message',
            $msgId,
            'Completed',
            $ip
        );

        $updated = $pdo->prepare('SELECT *, message_content AS body FROM messages WHERE id = :id LIMIT 1');
        $updated->execute([':id' => $msgId]);
        return $updated->fetch() ?: [];
    }

    /**
     * Soft deletes (or admin permanently deletes when permitted) a message with strict ownership/audit logging.
     */
    public function deleteMessage(int $msgId, array $actor, bool $isAdminContext, bool $permanent, string $reason, string $ip): void
    {
        $pdo = Database::connection();
        $stmt = $pdo->prepare('SELECT * FROM messages WHERE id = :id LIMIT 1');
        $stmt->execute([':id' => $msgId]);
        $msg = $stmt->fetch();
        if (!$msg) {
            throw new RuntimeException('Message not found.', 404);
        }

        $uid = (int) $actor['id'];
        $isOwner = ((int) $msg['sender_id'] === $uid);
        $isAdmin = in_array((string) ($actor['role'] ?? ''), ['admin', 'super_admin'], true);

        if (!$isAdminContext && !$isOwner) {
            throw new RuntimeException('Forbidden: you can only delete your own messages.', 403);
        }
        if ($isAdminContext && !$isAdmin) {
            throw new RuntimeException('Forbidden: administrator moderation permission required.', 403);
        }
        if ($permanent && !$isAdmin) {
            throw new RuntimeException('Forbidden: students cannot permanently purge retained audit records.', 403);
        }

        $cleanReason = Security::cleanString($reason) ?: ($isOwner ? 'Deleted by sender' : 'Moderated by administrator');

        if ($permanent && $isAdminContext) {
            $attStmt = $pdo->prepare('SELECT file_path FROM communication_attachments WHERE message_id = :mid');
            $attStmt->execute([':mid' => $msgId]);
            foreach ($attStmt->fetchAll(PDO::FETCH_COLUMN) as $rel) {
                $abs = dirname(__DIR__, 2) . DIRECTORY_SEPARATOR . str_replace('/', DIRECTORY_SEPARATOR, (string) $rel);
                if (is_file($abs)) {
                    @unlink($abs);
                }
            }
            $pdo->prepare('DELETE FROM messages WHERE id = :id')->execute([':id' => $msgId]);
            ActivityLogService::log($uid, (string) $actor['role'], 'MESSAGE_PERMANENT_DELETED', "Permanently deleted message #{$msgId} ({$cleanReason}).", 'message', $msgId, 'Completed', $ip);
        } else {
            $pdo->prepare(
                'UPDATE messages SET deleted_at = NOW(), deleted_by = :db, deletion_reason = :dr, updated_at = NOW() WHERE id = :id'
            )->execute([':db' => $uid, ':dr' => $cleanReason, ':id' => $msgId]);

            if (!empty($msg['conversation_id'])) {
                $pdo->prepare('UPDATE conversations SET updated_at = NOW() WHERE id = :cid')->execute([':cid' => (int) $msg['conversation_id']]);
            }
            ActivityLogService::log($uid, (string) $actor['role'], 'MESSAGE_SOFT_DELETED', "Soft deleted message #{$msgId} ({$cleanReason}).", 'message', $msgId, 'Completed', $ip);
        }
    }

    public function listAdminModerationMessages(array $query = []): array
    {
        $pdo = Database::connection();
        $where = ['1=1'];
        $params = [];

        $filter = (string) ($query['filter'] ?? 'all');
        if ($filter === 'deleted') {
            $where[] = 'm.deleted_at IS NOT NULL';
        } elseif ($filter === 'edited') {
            $where[] = 'm.edited_at IS NOT NULL AND m.deleted_at IS NULL';
        } elseif ($filter === 'active') {
            $where[] = 'm.deleted_at IS NULL';
        }

        $search = trim((string) ($query['search'] ?? ''));
        if ($search !== '') {
            $where[] = '(m.message_content LIKE :q1 OR m.subject LIKE :q2 OR s.full_name LIKE :q3 OR c.title LIKE :q4)';
            $like = '%' . $search . '%';
            $params[':q1'] = $like;
            $params[':q2'] = $like;
            $params[':q3'] = $like;
            $params[':q4'] = $like;
        }

        $stmt = $pdo->prepare(
            'SELECT m.*, m.message_content AS body,
                    s.full_name AS sender_name, s.email AS sender_email, sr.slug AS sender_role,
                    c.title AS conversation_title, c.conversation_type,
                    (SELECT COUNT(*) FROM message_recipients mr WHERE mr.message_id = m.id) AS recipients_count,
                    (SELECT COUNT(*) FROM message_recipients mr2 WHERE mr2.message_id = m.id AND mr2.is_read = 1) AS read_count,
                    (SELECT COUNT(*) FROM communication_attachments ca WHERE ca.message_id = m.id) AS attachments_count
             FROM messages m
             INNER JOIN users s ON s.id = m.sender_id
             INNER JOIN roles sr ON sr.id = s.role_id
             LEFT JOIN conversations c ON c.id = m.conversation_id
             WHERE ' . implode(' AND ', $where) . '
             ORDER BY m.id DESC LIMIT 200'
        );
        $stmt->execute($params);
        return $stmt->fetchAll();
    }

    /**
     * Lightweight real-time delta sync endpoint executed via 3-4s frontend polling.
     * Fetches only new/updated/deleted records since cursor, updates read receipts, and returns live counts.
     */
    public function syncRealtimeUpdates(array $actor, array $query): array
    {
        $pdo = Database::connection();
        $uid = (int) $actor['id'];
        $serverTime = (string) $pdo->query("SELECT DATE_FORMAT(NOW(), '%Y-%m-%d %H:%i:%s')")->fetchColumn();

        $sinceRaw = trim((string) ($query['since'] ?? ''));
        $hasExplicitSince = preg_match('/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/', $sinceRaw) === 1;
        $since = $hasExplicitSince ? $sinceRaw : date('Y-m-d H:i:s', time() - 60);

        $activeConvId = !empty($query['active_conversation_id']) ? (int) $query['active_conversation_id'] : null;
        $afterMsgId = !empty($query['after_message_id']) ? (int) $query['after_message_id'] : 0;
        $markRead = filter_var($query['mark_read'] ?? true, FILTER_VALIDATE_BOOLEAN);

        $commService = new CommunicationService();
        $conversations = $commService->listConversations($actor, [
            'box' => (string) ($query['box'] ?? 'all'),
            'search' => (string) ($query['search'] ?? ''),
        ]);

        $totalUnreadMessages = array_sum(array_map(fn ($c) => (int) ($c['unread_count'] ?? 0), $conversations));
        $isAdmin = in_array((string) ($actor['role'] ?? ''), ['admin', 'super_admin'], true);
        $targetSql = $isAdmin ? "('all_admins', 'all_users')" : "('all_students', 'all_users')";
        $nStmt = $pdo->prepare("SELECT COUNT(*) FROM notifications WHERE (user_id = :uid OR target IN {$targetSql}) AND is_read = 0");
        $nStmt->execute([':uid' => $uid]);
        $unreadNotifications = (int) $nStmt->fetchColumn();

        $activeDelta = null;
        if ($activeConvId !== null && $activeConvId > 0) {
            if ($isAdmin) {
                $cStmt = $pdo->prepare(
                    "SELECT c.* FROM conversations c
                     LEFT JOIN conversation_participants cp ON cp.conversation_id = c.id AND cp.user_id = :uid AND cp.left_at IS NULL
                     WHERE c.id = :cid AND c.is_archived = 0 AND c.deleted_at IS NULL AND c.status = 'Active'
                       AND (cp.user_id IS NOT NULL OR c.conversation_type = 'support')
                     LIMIT 1"
                );
            } else {
                $cStmt = $pdo->prepare(
                    "SELECT c.* FROM conversations c
                     INNER JOIN conversation_participants cp ON cp.conversation_id = c.id
                     WHERE c.id = :cid AND cp.user_id = :uid AND cp.left_at IS NULL AND c.is_archived = 0 AND c.deleted_at IS NULL AND c.status = 'Active' LIMIT 1"
                );
            }
            $cStmt->execute([':cid' => $activeConvId, ':uid' => $uid]);
            $convMeta = $cStmt->fetch();

            if ($convMeta) {
                if ($markRead) {
                    $pdo->prepare(
                        "UPDATE message_recipients mr
                         INNER JOIN messages m ON m.id = mr.message_id
                         SET mr.is_read = 1, mr.delivery_status = 'read', mr.read_at = COALESCE(mr.read_at, NOW())
                         WHERE m.conversation_id = :cid AND mr.recipient_id = :uid AND mr.is_read = 0"
                    )->execute([':cid' => $activeConvId, ':uid' => $uid]);

                    $pdo->prepare(
                        "UPDATE notifications n INNER JOIN messages m ON m.id = n.related_id AND n.related_type = 'message'
                         SET n.is_read = 1, n.read_at = NOW()
                         WHERE n.user_id = :uid AND m.conversation_id = :cid AND n.is_read = 0"
                    )->execute([':uid' => $uid, ':cid' => $activeConvId]);

                    // Reflect zero unread immediately for this active thread
                    foreach ($conversations as &$cv) {
                        if ((int) $cv['id'] === $activeConvId) {
                            $cv['unread_count'] = 0;
                        }
                    }
                    $totalUnreadMessages = array_sum(array_map(fn ($c) => (int) ($c['unread_count'] ?? 0), $conversations));
                }

                // Delta messages: new messages (> afterMsgId), plus edited/soft-deleted records when an explicit since cursor is provided
                if ($hasExplicitSince) {
                    $mStmt = $pdo->prepare(
                        'SELECT m.*, m.message_content AS body, s.full_name AS sender_name, s.email AS sender_email, sr.slug AS sender_role
                         FROM messages m
                         INNER JOIN users s ON s.id = m.sender_id
                         INNER JOIN roles sr ON sr.id = s.role_id
                         WHERE m.conversation_id = :cid
                           AND (m.id > :amid OR m.edited_at >= :s1 OR m.deleted_at >= :s2 OR m.updated_at >= :s3)
                         ORDER BY m.id ASC'
                    );
                    $mStmt->execute([':cid' => $activeConvId, ':amid' => $afterMsgId, ':s1' => $since, ':s2' => $since, ':s3' => $since]);
                } else {
                    $mStmt = $pdo->prepare(
                        'SELECT m.*, m.message_content AS body, s.full_name AS sender_name, s.email AS sender_email, sr.slug AS sender_role
                         FROM messages m
                         INNER JOIN users s ON s.id = m.sender_id
                         INNER JOIN roles sr ON sr.id = s.role_id
                         WHERE m.conversation_id = :cid AND m.id > :amid AND m.deleted_at IS NULL
                         ORDER BY m.id ASC'
                    );
                    $mStmt->execute([':cid' => $activeConvId, ':amid' => $afterMsgId]);
                }
                $deltaMessages = $mStmt->fetchAll();

                $attStmt = $pdo->prepare('SELECT id, message_id, original_name, mime_type, file_size_bytes FROM communication_attachments WHERE message_id = :mid');
                $recStmt = $pdo->prepare(
                    'SELECT mr.recipient_id, mr.delivery_status, mr.is_read, mr.read_at, u.full_name, u.email
                     FROM message_recipients mr INNER JOIN users u ON u.id = mr.recipient_id WHERE mr.message_id = :mid'
                );

                foreach ($deltaMessages as &$dm) {
                    $mid = (int) $dm['id'];
                    $attStmt->execute([':mid' => $mid]);
                    $dm['attachments'] = $attStmt->fetchAll();
                    $recStmt->execute([':mid' => $mid]);
                    $dm['recipients'] = $recStmt->fetchAll();
                    $dm['is_mine'] = ((int) $dm['sender_id'] === $uid);
                }

                // Updated read receipts on existing messages sent by this user
                $rStmt = $pdo->prepare(
                    'SELECT mr.message_id, mr.recipient_id, mr.delivery_status, mr.is_read, mr.read_at, u.full_name
                     FROM message_recipients mr
                     INNER JOIN messages m ON m.id = mr.message_id
                     INNER JOIN users u ON u.id = mr.recipient_id
                     WHERE m.conversation_id = :cid AND m.sender_id = :uid AND mr.read_at >= :s'
                );
                $rStmt->execute([':cid' => $activeConvId, ':uid' => $uid, ':s' => $since]);
                $updatedReceipts = $rStmt->fetchAll();

                $pStmt = $pdo->prepare(
                    'SELECT u.id, u.full_name, u.username, u.email, u.profile_image, r.slug AS role, cp.participant_role
                     FROM conversation_participants cp INNER JOIN users u ON u.id = cp.user_id INNER JOIN roles r ON r.id = u.role_id
                     WHERE cp.conversation_id = :cid AND cp.left_at IS NULL'
                );
                $pStmt->execute([':cid' => $activeConvId]);
                $convMeta['participants'] = $pStmt->fetchAll();

                $activeDelta = [
                    'conversation' => $convMeta,
                    'delta_messages' => $deltaMessages,
                    'updated_receipts' => $updatedReceipts,
                ];
            } else {
                $activeDelta = ['revoked_or_inactive' => true];
            }
        }

        return [
            'server_time' => $serverTime,
            'total_unread_messages' => $totalUnreadMessages,
            'unread_notifications' => $unreadNotifications,
            'conversations' => $conversations,
            'active_delta' => $activeDelta,
        ];
    }

    private function syncMembers(int $groupId, array $actor, array $memberIds, string $ip): void
    {
        $pdo = Database::connection();
        $creatorId = (int) ($pdo->query("SELECT created_by FROM conversations WHERE id = {$groupId}")->fetchColumn() ?: 0);
        $validUsers = $this->validateActiveUsers($pdo, $memberIds);
        $keepIds = array_unique(array_merge([$creatorId, (int) $actor['id']], array_map(fn ($u) => (int) $u['id'], $validUsers)));

        if (!empty($keepIds)) {
            $ph = implode(',', array_map('intval', $keepIds));
            $pdo->exec("UPDATE conversation_participants SET left_at = NOW() WHERE conversation_id = {$groupId} AND user_id NOT IN ({$ph})");
        }
        $ins = $pdo->prepare(
            'INSERT INTO conversation_participants (conversation_id, user_id, participant_role, joined_at)
             VALUES (:cid, :uid, "member", NOW()) ON DUPLICATE KEY UPDATE left_at = NULL'
        );
        foreach ($validUsers as $u) {
            $ins->execute([':cid' => $groupId, ':uid' => (int) $u['id']]);
        }
    }

    private function assertAdminActor(array $actor, string $action): void
    {
        $role = (string) ($actor['role'] ?? '');
        if (!in_array($role, ['admin', 'super_admin'], true)) {
            throw new RuntimeException("Forbidden: only authorized administrators can {$action}.", 403);
        }
    }

    private function validateActiveUsers(PDO $pdo, array $ids): array
    {
        if (empty($ids)) {
            return [];
        }
        $ph = implode(',', array_fill(0, count($ids), '?'));
        $stmt = $pdo->prepare(
            "SELECT u.id, u.full_name, u.email, r.slug AS role
             FROM users u INNER JOIN roles r ON r.id = u.role_id
             WHERE u.id IN ({$ph}) AND u.deleted_at IS NULL AND u.account_status = 'Active'"
        );
        $stmt->execute($ids);
        $rows = $stmt->fetchAll();
        if (count($rows) !== count($ids)) {
            throw new RuntimeException('One or more selected group members are invalid or inactive.', 422);
        }
        return $rows;
    }

    private function parseIds(mixed $raw): array
    {
        if (is_int($raw) || (is_string($raw) && ctype_digit(trim($raw)))) {
            $v = (int) trim((string) $raw);
            return $v > 0 ? [$v] : [];
        }
        if (is_string($raw)) {
            $trimmed = trim($raw);
            if ($trimmed === '') return [];
            $dec = json_decode($trimmed, true);
            $raw = is_array($dec) ? $dec : explode(',', $trimmed);
        }
        if (!is_array($raw)) return [];
        $out = [];
        foreach ($raw as $item) {
            $id = (int) $item;
            if ($id > 0) $out[$id] = $id;
        }
        return array_values($out);
    }

    private function deleteLocalUpload(string $relUrl): void
    {
        $rel = ltrim(str_replace('\\', '/', $relUrl), '/');
        if (!str_starts_with($rel, 'uploads/groups/')) {
            return;
        }
        $abs = dirname(__DIR__, 2) . DIRECTORY_SEPARATOR . 'public' . DIRECTORY_SEPARATOR . str_replace('/', DIRECTORY_SEPARATOR, $rel);
        if (is_file($abs)) {
            @unlink($abs);
        }
    }
}
