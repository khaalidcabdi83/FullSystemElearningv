<?php

declare(strict_types=1);

namespace App\Controllers;

use App\Config\Database;
use App\Helpers\Request;
use App\Helpers\Response;
use App\Helpers\Security;
use App\Helpers\Validator;
use App\Services\ActivityLogService;
use App\Services\CommunicationGroupService;
use App\Services\CommunicationService;

final class NotificationController
{
    private CommunicationService $comm;
    private CommunicationGroupService $groups;

    public function __construct()
    {
        $this->comm = new CommunicationService();
        $this->groups = new CommunicationGroupService();
    }
    public function myNotifications(Request $request): never
    {
        $user = $request->user();
        $uid = (int) $user['id'];
        $isAdmin = in_array($user['role'] ?? '', ['admin', 'super_admin'], true);
        $targetSql = $isAdmin ? "('all_admins', 'all_users')" : "('all_students', 'all_users')";
        $limit = min(50, max(1, (int) $request->query('limit', 30)));

        $this->comm->processScheduledAnnouncements();
        $pdo = Database::connection();
        $stmt = $pdo->prepare(
            "SELECT * FROM notifications WHERE user_id = :uid OR target IN {$targetSql} ORDER BY id DESC LIMIT {$limit}"
        );
        $stmt->execute([':uid' => $uid]);
        $rows = $stmt->fetchAll();

        $unreadStmt = $pdo->prepare(
            "SELECT COUNT(*) FROM notifications WHERE (user_id = :uid OR target IN {$targetSql}) AND is_read = 0"
        );
        $unreadStmt->execute([':uid' => $uid]);
        $unreadCount = (int) $unreadStmt->fetchColumn();

        Response::success('Notifications retrieved.', ['notifications' => $rows, 'unread_count' => $unreadCount]);
    }

    public function markAsRead(Request $request): never
    {
        $id = (int) $request->param('id');
        $uid = (int) $request->userId();
        $pdo = Database::connection();
        $pdo->prepare('UPDATE notifications SET is_read = 1, read_at = NOW() WHERE id = :id AND (user_id = :uid OR user_id IS NULL)')
            ->execute([':id' => $id, ':uid' => $uid]);
        Response::success('Notification marked as read.');
    }

    public function markAllAsRead(Request $request): never
    {
        $uid = (int) $request->userId();
        $pdo = Database::connection();
        $pdo->prepare('UPDATE notifications SET is_read = 1, read_at = NOW() WHERE user_id = :uid AND is_read = 0')
            ->execute([':uid' => $uid]);
        Response::success('All notifications marked as read.');
    }

    public function deleteOwn(Request $request): never
    {
        $id = (int) $request->param('id');
        $uid = (int) $request->userId();
        $pdo = Database::connection();
        $pdo->prepare('DELETE FROM notifications WHERE id = :id AND user_id = :uid')->execute([':id' => $id, ':uid' => $uid]);
        Response::success('Notification deleted.');
    }

    public function adminIndex(Request $request): never
    {
        $pdo = Database::connection();
        $rows = $pdo->query(
            'SELECT n.*, u.full_name AS recipient_name, u.email AS recipient_email
             FROM notifications n
             LEFT JOIN users u ON u.id = n.user_id
             ORDER BY n.id DESC LIMIT 150'
        )->fetchAll();
        Response::success('Notifications retrieved.', ['notifications' => $rows]);
    }

    public function unreadNotificationCount(Request $request): never
    {
        $user = $request->user();
        $uid = (int) $user['id'];
        $isAdmin = in_array($user['role'] ?? '', ['admin', 'super_admin'], true);
        $targetSql = $isAdmin ? "('all_admins', 'all_users')" : "('all_students', 'all_users')";
        $stmt = Database::connection()->prepare(
            "SELECT COUNT(*) FROM notifications WHERE (user_id = :uid OR target IN {$targetSql}) AND is_read = 0"
        );
        $stmt->execute([':uid' => $uid]);
        Response::success('Unread notification count retrieved.', ['unread_count' => (int) $stmt->fetchColumn()]);
    }

    public function unreadMessageCount(Request $request): never
    {
        $uid = (int) $request->userId();
        $stmt = Database::connection()->prepare(
            'SELECT COUNT(*) FROM message_recipients mr
             INNER JOIN messages m ON m.id = mr.message_id
             WHERE mr.recipient_id = :uid AND mr.is_read = 0 AND mr.deleted_by_recipient = 0 AND m.deleted_at IS NULL'
        );
        $stmt->execute([':uid' => $uid]);
        Response::success('Unread message count retrieved.', ['unread_count' => (int) $stmt->fetchColumn()]);
    }

    public function adminSend(Request $request): never
    {
        $actor = $request->user();
        $actorId = (int) $actor['id'];
        $actorRole = (string) $actor['role'];
        $input = $request->all();
        Validator::validateOrFail($input, ['title' => 'required|min:2', 'message' => 'required|min:2']);

        $mode = (string) ($input['mode'] ?? $input['target'] ?? 'individual');
        $title = Security::cleanString((string) $input['title']);
        $message = Security::cleanString((string) $input['message']);
        $notifType = Security::cleanString((string) ($input['notification_type'] ?? 'admin_alert')) ?: 'admin_alert';
        $linkUrl = Security::cleanString((string) ($input['link_url'] ?? '')) ?: null;
        if ($linkUrl !== null && !str_starts_with($linkUrl, '/') && !preg_match('#^https?://#i', $linkUrl)) {
            $linkUrl = '/' . ltrim($linkUrl, '/');
        }
        $idempotencyKey = substr(trim((string) ($input['idempotency_key'] ?? '')), 0, 100) ?: null;

        $pdo = Database::connection();

        // Determine exact active recipient list based on explicit mode (deduplicated strictly)
        $recipientRows = [];
        $targetLabel = 'user';

        if ($mode === 'individual' || (!empty($input['user_id']) && !in_array($mode, ['multiple', 'group', 'all_students', 'all_admins', 'all_users'], true))) {
            $targetUserId = (int) ($input['user_id'] ?? 0);
            if ($targetUserId <= 0) {
                Response::error('Please select a valid individual recipient.', 422);
            }
            $uStmt = $pdo->prepare(
                "SELECT u.id, u.full_name, u.email, r.slug AS role
                 FROM users u INNER JOIN roles r ON r.id = u.role_id
                 WHERE u.id = :id AND u.deleted_at IS NULL AND u.account_status = 'Active' LIMIT 1"
            );
            $uStmt->execute([':id' => $targetUserId]);
            $row = $uStmt->fetch();
            if (!$row) {
                Response::error('Selected recipient does not exist or is inactive.', 422);
            }
            $recipientRows = [$row];
            $targetLabel = 'user';
        } elseif ($mode === 'multiple') {
            $rawIds = $input['recipient_ids'] ?? $input['user_ids'] ?? [];
            if (is_string($rawIds)) {
                $rawIds = json_decode($rawIds, true) ?: explode(',', $rawIds);
            }
            $ids = array_values(array_unique(array_filter(array_map('intval', is_array($rawIds) ? $rawIds : []))));
            if (empty($ids)) {
                Response::error('Select at least one recipient.', 422);
            }
            $ph = implode(',', array_fill(0, count($ids), '?'));
            $uStmt = $pdo->prepare(
                "SELECT u.id, u.full_name, u.email, r.slug AS role
                 FROM users u INNER JOIN roles r ON r.id = u.role_id
                 WHERE u.id IN ({$ph}) AND u.deleted_at IS NULL AND u.account_status = 'Active'"
            );
            $uStmt->execute($ids);
            $recipientRows = $uStmt->fetchAll();
            $targetLabel = 'selected_users';
        } elseif ($mode === 'group') {
            $groupId = (int) ($input['group_id'] ?? 0);
            if ($groupId <= 0) {
                Response::error('Select a valid communication group.', 422);
            }
            $gStmt = $pdo->prepare(
                "SELECT DISTINCT u.id, u.full_name, u.email, r.slug AS role
                 FROM conversation_participants cp
                 INNER JOIN users u ON u.id = cp.user_id
                 INNER JOIN roles r ON r.id = u.role_id
                 WHERE cp.conversation_id = :cid AND cp.left_at IS NULL AND u.deleted_at IS NULL AND u.account_status = 'Active'"
            );
            $gStmt->execute([':cid' => $groupId]);
            $recipientRows = $gStmt->fetchAll();
            $targetLabel = "group:{$groupId}";
        } else {
            $roleFilter = match ($mode) {
                'all_admins' => "r.slug IN ('admin', 'super_admin')",
                'all_users' => '1=1',
                default => "r.slug = 'student'",
            };
            $recipientRows = $pdo->query(
                "SELECT u.id, u.full_name, u.email, r.slug AS role FROM users u INNER JOIN roles r ON r.id = u.role_id
                 WHERE u.deleted_at IS NULL AND u.account_status = 'Active' AND {$roleFilter}"
            )->fetchAll();
            $targetLabel = in_array($mode, ['all_students', 'all_admins', 'all_users'], true) ? $mode : 'all_students';
        }

        if (empty($recipientRows)) {
            Response::error('No active recipients matched the selected target.', 422);
        }

        // Deduplicate recipients strictly by user_id
        $uniqueRecipients = [];
        foreach ($recipientRows as $r) {
            $uniqueRecipients[(int) $r['id']] = $r;
        }
        $recipientRows = array_values($uniqueRecipients);

        $pdo->beginTransaction();
        $created = 0;
        $skippedDup = 0;
        $lastId = null;

        try {
            $dupStmt = $pdo->prepare('SELECT id FROM notifications WHERE user_id = :uid AND idempotency_key = :ik LIMIT 1');
            $ins = $pdo->prepare(
                'INSERT INTO notifications (user_id, target, title, message, notification_type, link_url, idempotency_key, is_read)
                 VALUES (:uid, :tg, :ti, :msg, :nt, :lnk, :ik, 0)'
            );

            foreach ($recipientRows as $u) {
                $uid = (int) $u['id'];
                if ($idempotencyKey !== null) {
                    $dupStmt->execute([':uid' => $uid, ':ik' => $idempotencyKey]);
                    $found = $dupStmt->fetchColumn();
                    if ($found) {
                        $skippedDup++;
                        $lastId = (int) $found;
                        continue;
                    }
                }
                $defaultLink = in_array((string) $u['role'], ['admin', 'super_admin'], true)
                    ? '/professional/notifications'
                    : '/student/notifications';

                $ins->execute([
                    ':uid' => $uid,
                    ':tg' => $targetLabel,
                    ':ti' => $title,
                    ':msg' => $message,
                    ':nt' => $notifType,
                    ':lnk' => $linkUrl ?: $defaultLink,
                    ':ik' => $idempotencyKey,
                ]);
                $lastId = (int) $pdo->lastInsertId();
                $created++;
            }

            try {
                $pdo->prepare(
                    'INSERT INTO communication_audit_logs (actor_id, actor_role, action, entity_type, entity_id, description, ip_address)
                     VALUES (:aid, :ar, "NOTIFICATION_DISPATCHED", "notification", :eid, :desc, :ip)'
                )->execute([
                    ':aid' => $actorId,
                    ':ar' => $actorRole,
                    ':eid' => $lastId !== null ? (string) $lastId : null,
                    ':desc' => "Dispatched notification '{$title}' ({$mode}) to {$created} recipient(s)" . ($skippedDup > 0 ? " ({$skippedDup} duplicate(s) prevented)." : '.'),
                    ':ip' => $request->ip(),
                ]);
            } catch (\Throwable) {
            }

            $pdo->commit();
        } catch (\Throwable $e) {
            if ($pdo->inTransaction()) {
                $pdo->rollBack();
            }
            throw $e;
        }

        ActivityLogService::log(
            $actorId,
            $actorRole,
            'NOTIFICATION_DISPATCHED',
            "Sent notification '{$title}' ({$mode}) to {$created} recipient(s).",
            'notification',
            $lastId,
            'Completed',
            $request->ip()
        );

        Response::success(
            $skippedDup > 0 && $created === 0
                ? 'Duplicate notification request prevented.'
                : "Notification delivered to {$created} recipient(s).",
            [
                'id' => $lastId,
                'dispatched' => $created,
                'duplicates_prevented' => $skippedDup,
                'mode' => $mode,
                'recipients' => array_map(fn ($r) => ['id' => (int) $r['id'], 'full_name' => $r['full_name'], 'email' => $r['email']], $recipientRows),
            ],
            $skippedDup > 0 && $created === 0 ? 200 : 201
        );
    }

    public function announcements(Request $request): never
    {
        $rows = $this->comm->listAdminAnnouncements($request->queryAll());
        Response::success('Announcements retrieved.', ['announcements' => $rows]);
    }

    public function showAnnouncement(Request $request): never
    {
        $user = $request->user();
        $isAdmin = in_array($user['role'] ?? '', ['admin', 'super_admin'], true);
        $ann = $this->comm->getAnnouncementDetails((int) $request->param('id'), (int) $user['id'], $isAdmin);
        Response::success('Announcement retrieved.', $ann);
    }

    public function myAnnouncements(Request $request): never
    {
        $rows = $this->comm->listRecipientAnnouncements((int) $request->userId(), $request->queryAll());
        $unread = count(array_filter($rows, fn ($r) => (int) ($r['is_read'] ?? 0) === 0));
        Response::success('Announcements retrieved.', ['announcements' => $rows, 'unread_count' => $unread]);
    }

    public function markAnnouncementRead(Request $request): never
    {
        $this->comm->markAnnouncementRead((int) $request->param('id'), (int) $request->userId());
        Response::success('Announcement marked as read.');
    }

    public function createAnnouncement(Request $request): never
    {
        $actor = $request->user();
        $ann = $this->comm->saveAnnouncement(null, (int) $actor['id'], (string) $actor['role'], $request->all(), $_FILES, $request->ip());
        Response::success('Announcement saved.', $ann, 201);
    }

    public function updateAnnouncement(Request $request): never
    {
        $actor = $request->user();
        $ann = $this->comm->saveAnnouncement((int) $request->param('id'), (int) $actor['id'], (string) $actor['role'], $request->all(), $_FILES, $request->ip());
        Response::success('Announcement updated.', $ann);
    }

    public function updateAnnouncementStatus(Request $request): never
    {
        $actor = $request->user();
        $status = (string) $request->input('status', 'Published');
        $ann = $this->comm->updateAnnouncementStatus((int) $request->param('id'), $status, (int) $actor['id'], (string) $actor['role'], $request->ip());
        Response::success('Announcement status updated.', $ann);
    }

    public function deleteAnnouncement(Request $request): never
    {
        $id = (int) $request->param('id');
        Database::connection()->prepare('DELETE FROM announcements WHERE id = :id')->execute([':id' => $id]);
        $actor = $request->user();
        ActivityLogService::log((int) $actor['id'], (string) $actor['role'], 'ANNOUNCEMENT_DELETED', "Deleted announcement #{$id}.", 'announcement', $id, 'Completed', $request->ip());
        Response::success('Announcement deleted.');
    }

    public function recipients(Request $request): never
    {
        $rows = $this->comm->listAvailableRecipients($request->user(), $request->queryAll());
        Response::success('Recipients retrieved.', ['recipients' => $rows]);
    }

    public function myConversations(Request $request): never
    {
        $rows = $this->comm->listConversations($request->user(), $request->queryAll());
        Response::success('Conversations retrieved.', ['conversations' => $rows]);
    }

    public function showConversation(Request $request): never
    {
        $user = $request->user();
        $markRead = filter_var($request->query('mark_read', true), FILTER_VALIDATE_BOOLEAN);
        $conv = $this->comm->getConversationDetails(
            (int) $request->param('id'),
            (int) $user['id'],
            $markRead,
            (string) ($user['role'] ?? 'student')
        );
        Response::success('Conversation retrieved.', $conv);
    }

    public function myMessages(Request $request): never
    {
        $uid = (int) $request->userId();
        $box = (string) $request->query('box', 'all');
        $search = trim((string) $request->query('search', ''));
        $pdo = Database::connection();

        $where = ['m.deleted_at IS NULL'];
        $params = [':uid_mr' => $uid];

        if ($box === 'inbox') {
            $where[] = '(mr.recipient_id = :uid_in OR m.receiver_id = :uid_in2) AND m.sender_id <> :uid_notself';
            $params[':uid_in'] = $uid;
            $params[':uid_in2'] = $uid;
            $params[':uid_notself'] = $uid;
        } elseif ($box === 'sent') {
            $where[] = 'm.sender_id = :uid_s';
            $params[':uid_s'] = $uid;
        } elseif ($box === 'unread') {
            $where[] = '((mr.recipient_id = :uid_u1 AND mr.is_read = 0) OR (m.receiver_id = :uid_u2 AND m.is_read = 0 AND mr.id IS NULL))';
            $params[':uid_u1'] = $uid;
            $params[':uid_u2'] = $uid;
        } else {
            $where[] = '(m.sender_id = :uid_a1 OR m.receiver_id = :uid_a2 OR mr.recipient_id = :uid_a3)';
            $params[':uid_a1'] = $uid;
            $params[':uid_a2'] = $uid;
            $params[':uid_a3'] = $uid;
        }

        if ($search !== '') {
            $where[] = '(m.subject LIKE :q1 OR m.message_content LIKE :q2 OR s.full_name LIKE :q3 OR r.full_name LIKE :q4)';
            $q = '%' . $search . '%';
            $params[':q1'] = $q;
            $params[':q2'] = $q;
            $params[':q3'] = $q;
            $params[':q4'] = $q;
        }

        $stmt = $pdo->prepare(
            'SELECT m.*, m.message_content AS body,
                    s.full_name AS sender_name, s.email AS sender_email, sr.slug AS sender_role,
                    COALESCE(r.full_name, "Group / Multiple") AS receiver_name, COALESCE(r.email, "") AS receiver_email,
                    COALESCE(mr.is_read, m.is_read) AS recipient_is_read,
                    mr.delivery_status,
                    COALESCE(mr.read_at, m.read_at) AS recipient_read_at,
                    (SELECT COUNT(*) FROM communication_attachments ca WHERE ca.message_id = m.id) AS attachments_count
             FROM messages m
             INNER JOIN users s ON s.id = m.sender_id
             INNER JOIN roles sr ON sr.id = s.role_id
             LEFT JOIN users r ON r.id = m.receiver_id
             LEFT JOIN message_recipients mr ON mr.message_id = m.id AND mr.recipient_id = :uid_mr
             WHERE ' . implode(' AND ', $where) . '
             ORDER BY m.id DESC
             LIMIT 150'
        );
        $stmt->execute($params);
        $messages = $stmt->fetchAll();

        $conversations = $this->comm->listConversations($request->user(), $request->queryAll());
        $unreadCount = array_sum(array_map(fn ($c) => (int) ($c['unread_count'] ?? 0), $conversations));

        Response::success('Messages retrieved.', [
            'messages' => $messages,
            'conversations' => $conversations,
            'unread_count' => $unreadCount,
        ]);
    }

    public function showMessage(Request $request): never
    {
        $msg = $this->comm->getMessageDetails((int) $request->param('id'), (int) $request->userId());
        Response::success('Message retrieved.', $msg);
    }

    public function markMessageRead(Request $request): never
    {
        $read = !array_key_exists('is_read', $request->all()) || (bool) $request->input('is_read', true);
        $this->comm->markMessageRead((int) $request->param('id'), (int) $request->userId(), $read);
        Response::success('Message read status updated.');
    }

    public function sendMessage(Request $request): never
    {
        $res = $this->comm->sendMessage($request->user(), $request->all(), $_FILES, $request->ip());
        Response::success('Message delivered.', $res, 201);
    }

    public function downloadAttachment(Request $request): never
    {
        $this->comm->downloadAttachment((int) $request->param('id'), $request->user());
    }

    public function syncRealtime(Request $request): never
    {
        $res = $this->groups->syncRealtimeUpdates($request->user(), $request->queryAll());
        Response::success('Realtime sync retrieved.', $res);
    }

    public function editOwnMessage(Request $request): never
    {
        $body = (string) ($request->input('body') ?? $request->input('message_content') ?? '');
        $msg = $this->groups->editMessage((int) $request->param('id'), $request->user(), $body, false, $request->ip());
        Response::success('Message updated.', $msg);
    }

    public function deleteOwnMessage(Request $request): never
    {
        $this->groups->deleteMessage((int) $request->param('id'), $request->user(), false, false, (string) $request->input('reason', ''), $request->ip());
        Response::success('Message deleted.');
    }

    public function leaveGroup(Request $request): never
    {
        $this->groups->leaveGroup((int) $request->param('id'), $request->user(), $request->ip());
        Response::success('You have left the group.');
    }

    // ---- Admin Group CRUD & Message Moderation ----
    public function adminGroups(Request $request): never
    {
        Response::success('Communication groups retrieved.', ['groups' => $this->groups->listGroups($request->queryAll())]);
    }

    public function adminShowGroup(Request $request): never
    {
        Response::success('Group details retrieved.', $this->groups->getGroupDetails((int) $request->param('id')));
    }

    public function adminCreateGroup(Request $request): never
    {
        $group = $this->groups->createGroup($request->user(), $request->all(), $_FILES, $request->ip());
        Response::success('Communication group created.', $group, 201);
    }

    public function adminUpdateGroup(Request $request): never
    {
        $group = $this->groups->updateGroup((int) $request->param('id'), $request->user(), $request->all(), $_FILES, $request->ip());
        Response::success('Communication group updated.', $group);
    }

    public function adminUploadGroupAvatar(Request $request): never
    {
        $group = $this->groups->uploadGroupAvatar((int) $request->param('id'), $request->user(), $_FILES, $request->ip());
        Response::success('Group profile picture updated.', $group);
    }

    public function adminRemoveGroupAvatar(Request $request): never
    {
        $group = $this->groups->removeGroupAvatar((int) $request->param('id'), $request->user(), $request->ip());
        Response::success('Group profile picture removed.', $group);
    }

    public function adminUpdateGroupStatus(Request $request): never
    {
        $group = $this->groups->updateGroupStatus((int) $request->param('id'), $request->user(), (string) $request->input('status', 'Active'), $request->ip());
        Response::success('Group status updated.', $group);
    }

    public function adminAddGroupMembers(Request $request): never
    {
        $ids = $request->input('member_ids', $request->input('user_ids', []));
        $idsArr = is_array($ids) ? $ids : [$ids];
        $group = $this->groups->addMembers((int) $request->param('id'), $request->user(), $idsArr, $request->ip());
        Response::success('Group members added.', $group);
    }

    public function adminRemoveGroupMember(Request $request): never
    {
        $group = $this->groups->removeMember((int) $request->param('id'), $request->user(), (int) $request->param('userId'), $request->ip());
        Response::success('Member removed from group.', $group);
    }

    public function adminUpdateGroupMemberRole(Request $request): never
    {
        $role = (string) $request->input('participant_role', $request->input('role', 'member'));
        $group = $this->groups->updateMemberRole((int) $request->param('id'), $request->user(), (int) $request->param('userId'), $role, $request->ip());
        Response::success('Group member role updated.', $group);
    }

    public function adminRestoreGroup(Request $request): never
    {
        $group = $this->groups->restoreGroup((int) $request->param('id'), $request->user(), $request->ip());
        Response::success('Group restored from Recycle Bin.', $group);
    }

    public function adminDeleteGroup(Request $request): never
    {
        $permanent = filter_var($request->query('permanent', $request->input('permanent', false)), FILTER_VALIDATE_BOOLEAN);
        $this->groups->deleteGroup((int) $request->param('id'), $request->user(), $permanent, $request->ip());
        Response::success($permanent ? 'Group permanently deleted.' : 'Group moved to Recycle Bin.');
    }

    public function adminModerationMessages(Request $request): never
    {
        Response::success('Moderation messages retrieved.', ['messages' => $this->groups->listAdminModerationMessages($request->queryAll())]);
    }

    public function adminEditMessage(Request $request): never
    {
        $body = (string) ($request->input('body') ?? $request->input('message_content') ?? '');
        $msg = $this->groups->editMessage((int) $request->param('id'), $request->user(), $body, true, $request->ip());
        Response::success('Message moderated successfully.', $msg);
    }

    public function adminDeleteMessage(Request $request): never
    {
        $permanent = filter_var($request->query('permanent', $request->input('permanent', false)), FILTER_VALIDATE_BOOLEAN);
        $reason = (string) ($request->input('reason') ?? $request->query('reason', ''));
        $this->groups->deleteMessage((int) $request->param('id'), $request->user(), true, $permanent, $reason, $request->ip());
        Response::success($permanent ? 'Message permanently deleted.' : 'Message soft-deleted.');
    }

    public function publicContact(Request $request): never
    {
        Validator::validateOrFail($request->all(), ['name' => 'required|min:2', 'email' => 'required|email', 'subject' => 'required', 'message' => 'required']);
        $pdo = Database::connection();
        $pdo->prepare(
            "INSERT INTO contact_messages (full_name, email, subject, message, status) VALUES (:fn, :em, :sub, :msg, 'Pending')"
        )->execute([
            ':fn' => Security::cleanString((string) $request->input('name')),
            ':em' => strtolower(Security::cleanString((string) $request->input('email'))),
            ':sub' => Security::cleanString((string) $request->input('subject')),
            ':msg' => Security::cleanString((string) $request->input('message')),
        ]);
        Response::success('Contact inquiry received.', null, 201);
    }

    public function adminMessages(Request $request): never
    {
        // Now returns real authenticated internal conversations & messages for this admin + contact inquiries separated
        $uid = (int) $request->userId();
        $conversations = $this->comm->listConversations($request->user(), $request->queryAll());
        $unreadCount = array_sum(array_map(fn ($c) => (int) ($c['unread_count'] ?? 0), $conversations));
        $stats = $this->comm->getCommunicationStats($uid);
        $contactInquiries = Database::connection()->query(
            'SELECT id, full_name AS sender_name, email AS sender_email, subject, message AS body, status, reply_message AS admin_reply, created_at
             FROM contact_messages ORDER BY id DESC'
        )->fetchAll();

        Response::success('Communication inbox retrieved.', [
            'conversations' => $conversations,
            'unread_count' => $unreadCount,
            'stats' => $stats,
            'contact_inquiries' => $contactInquiries,
        ]);
    }

    public function adminContactInquiries(Request $request): never
    {
        $rows = Database::connection()->query(
            'SELECT id, full_name AS sender_name, email AS sender_email, subject, message AS body, status, reply_message AS admin_reply, created_at
             FROM contact_messages ORDER BY id DESC'
        )->fetchAll();
        Response::success('Contact inquiries retrieved.', ['inquiries' => $rows, 'messages' => $rows]);
    }

    public function adminCommunicationStats(Request $request): never
    {
        Response::success('Communication stats retrieved.', $this->comm->getCommunicationStats((int) $request->userId()));
    }

    public function replyMessage(Request $request): never
    {
        $id = (int) $request->param('id');
        Validator::validateOrFail($request->all(), ['reply' => 'required']);
        Database::connection()->prepare("UPDATE contact_messages SET reply_message = :r, replied_by = :rb, status = 'Replied' WHERE id = :id")
            ->execute([':r' => Security::cleanString((string) $request->input('reply')), ':rb' => (int) $request->userId(), ':id' => $id]);
        Response::success('Reply recorded.');
    }

    public function myTickets(Request $request): never
    {
        $stmt = Database::connection()->prepare(
            'SELECT t.*,
                    (SELECT tr.message FROM ticket_replies tr WHERE tr.ticket_id = t.id ORDER BY tr.id DESC LIMIT 1) AS admin_reply
             FROM support_tickets t WHERE t.user_id = :uid ORDER BY t.id DESC'
        );
        $stmt->execute([':uid' => (int) $request->userId()]);
        Response::success('Support tickets retrieved.', ['tickets' => $stmt->fetchAll()]);
    }

    public function createTicket(Request $request): never
    {
        Validator::validateOrFail($request->all(), ['subject' => 'required', 'description' => 'required']);
        $code = 'TKT-' . strtoupper(substr(bin2hex(random_bytes(3)), 0, 6));
        $pdo = Database::connection();
        $pdo->prepare(
            "INSERT INTO support_tickets (ticket_code, user_id, subject, category, priority, description, status)
             VALUES (:tc, :uid, :sub, :cat, :pri, :desc, 'Pending')"
        )->execute([
            ':tc' => $code,
            ':uid' => (int) $request->userId(),
            ':sub' => Security::cleanString((string) $request->input('subject')),
            ':cat' => Security::cleanString((string) $request->input('category', 'Technical')),
            ':pri' => in_array($request->input('priority'), ['Low', 'Medium', 'High'], true) ? $request->input('priority') : 'Medium',
            ':desc' => Security::cleanString((string) $request->input('description')),
        ]);
        Response::success('Support ticket created.', ['id' => (int) $pdo->lastInsertId(), 'ticket_code' => $code], 201);
    }

    public function replyOwnTicket(Request $request): never
    {
        $ticketId = (int) $request->param('id');
        $uid = (int) $request->userId();
        $message = Security::cleanString((string) ($request->input('message') ?? $request->input('reply') ?? ''));
        if ($message === '') {
            Response::error('Reply message is required.', 422);
        }

        $pdo = Database::connection();
        $tStmt = $pdo->prepare('SELECT id, user_id FROM support_tickets WHERE id = :id LIMIT 1');
        $tStmt->execute([':id' => $ticketId]);
        $ticket = $tStmt->fetch();
        if (!$ticket) {
            Response::error('Support ticket not found.', 404);
        }
        if ((int) $ticket['user_id'] !== $uid) {
            Response::error('Forbidden: you cannot reply to another student\'s support ticket.', 403);
        }

        $pdo->prepare('INSERT INTO ticket_replies (ticket_id, user_id, message) VALUES (:tid, :uid, :msg)')
            ->execute([':tid' => $ticketId, ':uid' => $uid, ':msg' => $message]);

        Response::success('Ticket reply posted.', null, 201);
    }

    public function adminTickets(Request $request): never
    {
        $rows = Database::connection()->query(
            'SELECT t.*, u.full_name AS student_name, u.email AS student_email,
                    (SELECT tr.message FROM ticket_replies tr WHERE tr.ticket_id = t.id ORDER BY tr.id DESC LIMIT 1) AS admin_reply
             FROM support_tickets t INNER JOIN users u ON u.id = t.user_id ORDER BY t.id DESC'
        )->fetchAll();
        Response::success('Support tickets retrieved.', ['tickets' => $rows]);
    }

    public function adminUpdateTicket(Request $request): never
    {
        $id = (int) $request->param('id');
        $status = $request->input('status', 'Resolved');
        if (!in_array($status, ['Pending', 'In Progress', 'Resolved'], true)) {
            Response::error('Invalid ticket status.', 422);
        }
        $pdo = Database::connection();
        $pdo->prepare('UPDATE support_tickets SET status = :st, assigned_to = :at WHERE id = :id')
            ->execute([':st' => $status, ':at' => (int) $request->userId(), ':id' => $id]);

        $reply = trim((string) $request->input('admin_reply', ''));
        if ($reply !== '') {
            $pdo->prepare('INSERT INTO ticket_replies (ticket_id, user_id, message) VALUES (:tid, :uid, :msg)')
                ->execute([':tid' => $id, ':uid' => (int) $request->userId(), ':msg' => Security::cleanString($reply)]);
        }
        Response::success('Support ticket updated.');
    }

    public function subscribeNewsletter(Request $request): never
    {
        $email = strtolower(Security::cleanString((string) $request->input('email', '')));
        Validator::validateOrFail(['email' => $email], ['email' => 'required|email']);
        Database::connection()->prepare(
            "INSERT INTO newsletter_subscribers (email, subscription_status) VALUES (:e, 'Active') ON DUPLICATE KEY UPDATE subscription_status = 'Active'"
        )->execute([':e' => $email]);
        ActivityLogService::log(null, 'guest', 'NEWSLETTER_SUBSCRIBED', "Subscribed email: {$email}", 'newsletter', null, 'Completed', $request->ip());
        Response::success('Subscribed to newsletter.', null, 201);
    }

    public function adminNewsletter(Request $request): never
    {
        $rows = Database::connection()->query(
            'SELECT id, email, subscription_status AS status, subscribed_at AS created_at FROM newsletter_subscribers ORDER BY id DESC'
        )->fetchAll();
        Response::success('Subscribers retrieved.', ['subscribers' => $rows]);
    }

    public function deleteNewsletter(Request $request): never
    {
        Database::connection()->prepare('DELETE FROM newsletter_subscribers WHERE id = :id')->execute([':id' => (int) $request->param('id')]);
        Response::success('Subscriber removed.');
    }
}
