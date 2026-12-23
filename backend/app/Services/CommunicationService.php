<?php

declare(strict_types=1);

namespace App\Services;

use App\Config\Database;
use App\Config\Env;
use App\Helpers\Security;
use App\Services\Backup\BackupService;
use PDO;
use RuntimeException;
use Throwable;

/**
 * Enterprise Communication Service (Messages, Direct/Group Conversations,
 * Targeted/Scheduled Announcements, Attachments, Deduplicated Notifications & Delivery Telemetry).
 */
final class CommunicationService
{
    private const ALLOWED_ATTACHMENT_MIMES = [
        'application/pdf' => 'pdf',
        'application/msword' => 'doc',
        'application/zip' => 'zip',
        'text/plain' => 'txt',
        'text/csv' => 'csv',
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document' => 'docx',
        'application/vnd.openxmlformats-officedocument.presentationml.presentation' => 'pptx',
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' => 'xlsx',
        'image/jpeg' => 'jpg',
        'image/png' => 'png',
        'image/webp' => 'webp',
        'image/gif' => 'gif',
    ];

    public static function attachmentsRoot(): string
    {
        return dirname(__DIR__, 2) . DIRECTORY_SEPARATOR . 'storage' . DIRECTORY_SEPARATOR . 'communication_attachments';
    }

    /**
     * Lists active selectable recipients from users table based on actor role.
     */
    public function listAvailableRecipients(array $actor, array $query = []): array
    {
        $pdo = Database::connection();
        $actorId = (int) $actor['id'];
        $actorRole = (string) ($actor['role'] ?? 'student');
        $isAdmin = in_array($actorRole, ['admin', 'super_admin'], true);

        $where = ["u.deleted_at IS NULL", "u.account_status = 'Active'", "u.id <> :selfId"];
        $params = [':selfId' => $actorId];

        if (!$isAdmin) {
            // Students can message administrators, super admins, instructors,
            // AND fellow students sharing at least one active non-deleted group.
            $where[] = "(r.slug IN ('admin', 'super_admin', 'instructor') OR (
                r.slug = 'student' AND EXISTS (
                    SELECT 1 FROM conversation_participants cp_self
                    INNER JOIN conversation_participants cp_peer ON cp_peer.conversation_id = cp_self.conversation_id
                    INNER JOIN conversations cg ON cg.id = cp_self.conversation_id
                    WHERE cp_self.user_id = :selfGrp AND cp_self.left_at IS NULL
                      AND cp_peer.user_id = u.id AND cp_peer.left_at IS NULL
                      AND cg.conversation_type = 'group' AND cg.status = 'Active'
                      AND cg.is_archived = 0 AND cg.deleted_at IS NULL
                )
            ))";
            $params[':selfGrp'] = $actorId;
        } elseif (!empty($query['role'])) {
            $roleFilter = (string) $query['role'];
            if ($roleFilter === 'admins') {
                $where[] = "r.slug IN ('admin', 'super_admin')";
            } else {
                $where[] = 'r.slug = :rf';
                $params[':rf'] = $roleFilter;
            }
        }

        if (!empty($query['search'])) {
            $where[] = '(u.full_name LIKE :q1 OR u.username LIKE :q2 OR u.email LIKE :q3 OR u.student_id LIKE :q4)';
            $q = '%' . trim((string) $query['search']) . '%';
            $params[':q1'] = $q;
            $params[':q2'] = $q;
            $params[':q3'] = $q;
            $params[':q4'] = $q;
        }

        $sharedExpr = $isAdmin
            ? '0 AS shared_groups_count'
            : "(SELECT COUNT(DISTINCT cp_s.conversation_id)
                FROM conversation_participants cp_s
                INNER JOIN conversation_participants cp_p ON cp_p.conversation_id = cp_s.conversation_id
                INNER JOIN conversations cg2 ON cg2.id = cp_s.conversation_id
                WHERE cp_s.user_id = :selfCnt AND cp_s.left_at IS NULL
                  AND cp_p.user_id = u.id AND cp_p.left_at IS NULL
                  AND cg2.conversation_type = 'group' AND cg2.status = 'Active'
                  AND cg2.is_archived = 0 AND cg2.deleted_at IS NULL) AS shared_groups_count";
        if (!$isAdmin) {
            $params[':selfCnt'] = $actorId;
        }

        $stmt = $pdo->prepare(
            "SELECT u.id, u.student_id, u.full_name, u.username, u.email, u.profile_image,
                    r.slug AS role, r.role_name, {$sharedExpr}
             FROM users u
             INNER JOIN roles r ON r.id = u.role_id
             WHERE " . implode(' AND ', $where) . "
             ORDER BY FIELD(r.slug, 'super_admin', 'admin', 'instructor', 'student'), u.full_name ASC
             LIMIT 200"
        );
        $stmt->execute($params);
        $rows = $stmt->fetchAll();
        foreach ($rows as &$row) {
            $row['shared_groups_count'] = (int) ($row['shared_groups_count'] ?? 0);
            $row['is_group_peer'] = ($row['role'] === 'student' && $row['shared_groups_count'] > 0);
        }
        return $rows;
    }

    /**
     * Checks if two users share at least one active, non-deleted, non-archived group.
     */
    public function usersShareActiveGroup(PDO $pdo, int $userA, int $userB): bool
    {
        $stmt = $pdo->prepare(
            "SELECT 1 FROM conversation_participants p1
             INNER JOIN conversation_participants p2 ON p2.conversation_id = p1.conversation_id
             INNER JOIN conversations c ON c.id = p1.conversation_id
             WHERE p1.user_id = :ua AND p1.left_at IS NULL
               AND p2.user_id = :ub AND p2.left_at IS NULL
               AND c.conversation_type = 'group' AND c.status = 'Active'
               AND c.is_archived = 0 AND c.deleted_at IS NULL
             LIMIT 1"
        );
        $stmt->execute([':ua' => $userA, ':ub' => $userB]);
        return (bool) $stmt->fetchColumn();
    }

    /**
     * Lightweight messaging rate limit (40 messages per 60 seconds per user).
     */
    private function enforceMessageRateLimit(PDO $pdo, int $userId): void
    {
        $key = 'msg_send_u_' . $userId;
        try {
            $stmt = $pdo->prepare('SELECT window_start, attempts FROM rate_limits WHERE rate_key = :k LIMIT 1');
            $stmt->execute([':k' => $key]);
            $row = $stmt->fetch();
            $now = time();
            if (!$row || ($now - strtotime((string) $row['window_start'])) >= 60) {
                $pdo->prepare(
                    'INSERT INTO rate_limits (rate_key, attempts, window_start) VALUES (:k, 1, NOW())
                     ON DUPLICATE KEY UPDATE window_start = NOW(), attempts = 1'
                )->execute([':k' => $key]);
                return;
            }
            if ((int) $row['attempts'] >= 40) {
                throw new RuntimeException('Too many messages sent in a short time. Please wait a minute and try again.', 429);
            }
            $pdo->prepare('UPDATE rate_limits SET attempts = attempts + 1 WHERE rate_key = :k')->execute([':k' => $key]);
        } catch (RuntimeException $re) {
            if ($re->getCode() === 429) {
                throw $re;
            }
            // Do not block messaging if rate_limits table schema differs or is unavailable
        } catch (Throwable) {
            // Do not block messaging if rate_limits table is temporarily unavailable
        }
    }

    /**
     * Sends a message into a new or existing conversation inside an atomic DB transaction.
     * Guarantees message_recipients, delivery logs, attachments, and notifications are created consistently.
     */
    public function sendMessage(array $actor, array $input, array $rawFiles, string $ip): array
    {
        $pdo = Database::connection();
        $senderId = (int) $actor['id'];
        $senderRole = (string) ($actor['role'] ?? 'student');
        $senderIsAdmin = in_array($senderRole, ['admin', 'super_admin'], true);

        $body = Security::cleanString((string) ($input['body'] ?? $input['message_content'] ?? $input['message'] ?? ''));
        $subject = Security::cleanString((string) ($input['subject'] ?? ''));
        $convId = !empty($input['conversation_id']) ? (int) $input['conversation_id'] : null;
        $parentMessageId = !empty($input['parent_message_id']) ? (int) $input['parent_message_id'] : null;
        $idempotencyKey = substr(trim((string) ($input['idempotency_key'] ?? '')), 0, 100);
        if ($idempotencyKey === '') {
            $idempotencyKey = null;
        }
        $normalizedFiles = $this->normalizeUploadedFiles($rawFiles);

        if ($idempotencyKey !== null) {
            $dupStmt = $pdo->prepare('SELECT * FROM messages WHERE sender_id = :sid AND idempotency_key = :ik LIMIT 1');
            $dupStmt->execute([':sid' => $senderId, ':ik' => $idempotencyKey]);
            $existingMsg = $dupStmt->fetch();
            if ($existingMsg) {
                $recStmt = $pdo->prepare('SELECT recipient_id AS id, delivery_status, is_read FROM message_recipients WHERE message_id = :mid');
                $recStmt->execute([':mid' => (int) $existingMsg['id']]);
                $existingRecs = $recStmt->fetchAll();
                return [
                    'id' => (int) $existingMsg['id'],
                    'conversation_id' => (int) $existingMsg['conversation_id'],
                    'subject' => (string) ($existingMsg['subject'] ?? ''),
                    'body' => (string) $existingMsg['message_content'],
                    'message_content' => (string) $existingMsg['message_content'],
                    'delivered_count' => count($existingRecs),
                    'delivery_status' => 'delivered',
                    'recipients' => $existingRecs,
                    'duplicate_prevented' => true,
                    'created_at' => (string) $existingMsg['created_at'],
                ];
            }
        }

        if ($body === '' && empty($normalizedFiles)) {
            throw new RuntimeException('Message content or an attachment is required.', 422);
        }
        if ($body === '' && !empty($normalizedFiles)) {
            $body = '[Attachment(s) attached]';
        }

        $this->enforceMessageRateLimit($pdo, $senderId);

        $pdo->beginTransaction();
        $savedDiskFiles = [];

        try {
            $recipients = [];
            $convType = 'direct';
            $toAdmin = !empty($input['to_admin']) || ((string) ($input['conversation_type'] ?? '') === 'support' && !$convId);

            if ($convId !== null && $convId > 0) {
                // Fetch conversation first so we can give accurate 404 vs 403 and support shared Admin Inbox
                $cMetaStmt = $pdo->prepare(
                    'SELECT id, conversation_type, title, status, is_archived, deleted_at, created_by
                     FROM conversations WHERE id = :cid LIMIT 1'
                );
                $cMetaStmt->execute([':cid' => $convId]);
                $conv = $cMetaStmt->fetch();
                if (!$conv || !empty($conv['deleted_at'])) {
                    throw new RuntimeException('This conversation does not exist or has been removed.', 404);
                }

                $partCheck = $pdo->prepare(
                    'SELECT 1 FROM conversation_participants WHERE conversation_id = :cid AND user_id = :uid AND left_at IS NULL LIMIT 1'
                );
                $partCheck->execute([':cid' => $convId, ':uid' => $senderId]);
                $isParticipant = (bool) $partCheck->fetchColumn();
                $isSharedSupportAdmin = ($senderIsAdmin && (string) $conv['conversation_type'] === 'support');

                if (!$isParticipant && !$isSharedSupportAdmin) {
                    throw new RuntimeException('Forbidden: you are not a participant in this conversation.', 403);
                }
                if ((int) ($conv['is_archived'] ?? 0) === 1 || ($conv['status'] ?? 'Active') !== 'Active') {
                    throw new RuntimeException('Forbidden: this group or conversation is currently inactive or archived.', 403);
                }

                // Auto-join authorized admin into shared support thread on reply
                if (!$isParticipant && $isSharedSupportAdmin) {
                    $pdo->prepare(
                        'INSERT INTO conversation_participants (conversation_id, user_id, participant_role, last_read_at, joined_at)
                         VALUES (:cid, :uid, "moderator", NOW(), NOW())
                         ON DUPLICATE KEY UPDATE left_at = NULL, last_read_at = NOW()'
                    )->execute([':cid' => $convId, ':uid' => $senderId]);
                }

                $convType = (string) $conv['conversation_type'];
                if ($subject === '') {
                    $subject = (string) ($conv['title'] ?? 'Re: Conversation');
                }

                // For shared Administration conversations, ensure all active admins are recipients when student replies
                if ($convType === 'support' && !$senderIsAdmin) {
                    $allAdminsStmt = $pdo->query(
                        "SELECT u.id FROM users u INNER JOIN roles r ON r.id = u.role_id
                         WHERE r.slug IN ('admin', 'super_admin') AND u.deleted_at IS NULL AND u.account_status = 'Active'"
                    );
                    $addAdm = $pdo->prepare(
                        'INSERT INTO conversation_participants (conversation_id, user_id, participant_role, joined_at)
                         VALUES (:cid, :uid, "moderator", NOW())
                         ON DUPLICATE KEY UPDATE left_at = NULL'
                    );
                    foreach ($allAdminsStmt->fetchAll() as $admRow) {
                        $addAdm->execute([':cid' => $convId, ':uid' => (int) $admRow['id']]);
                    }
                }

                // Target all active participants except sender
                $pStmt = $pdo->prepare(
                    "SELECT u.id, u.full_name, u.username, u.email, r.slug AS role
                     FROM conversation_participants cp
                     INNER JOIN users u ON u.id = cp.user_id
                     INNER JOIN roles r ON r.id = u.role_id
                     WHERE cp.conversation_id = :cid AND cp.user_id <> :uid AND cp.left_at IS NULL
                       AND u.deleted_at IS NULL AND u.account_status = 'Active'"
                );
                $pStmt->execute([':cid' => $convId, ':uid' => $senderId]);
                $recipients = $pStmt->fetchAll();

                // Self-reply safety fallback if sender is only participant left
                if (empty($recipients)) {
                    throw new RuntimeException('No active recipients found in this conversation.', 422);
                }
            } elseif ($toAdmin && !$senderIsAdmin) {
                // Student-to-Administration SHARED conversation (ONE conversation per student, visible to ALL admins!)
                $admStmt = $pdo->query(
                    "SELECT u.id, u.full_name, u.username, u.email, r.slug AS role
                     FROM users u INNER JOIN roles r ON r.id = u.role_id
                     WHERE r.slug IN ('admin', 'super_admin') AND u.deleted_at IS NULL AND u.account_status = 'Active'"
                );
                $recipients = $admStmt->fetchAll();
                if (empty($recipients)) {
                    throw new RuntimeException('No active administrators are available right now.', 422);
                }

                $convType = 'support';
                if ($subject === '') {
                    $subject = 'Administration Inquiry — ' . ($actor['full_name'] ?? 'Student');
                }

                // Reuse existing active support conversation for this student
                $findSup = $pdo->prepare(
                    "SELECT c.id FROM conversations c
                     INNER JOIN conversation_participants cp ON cp.conversation_id = c.id AND cp.user_id = :uid AND cp.left_at IS NULL
                     WHERE c.conversation_type = 'support' AND c.is_archived = 0 AND c.deleted_at IS NULL AND c.created_by = :cb
                     ORDER BY c.id DESC LIMIT 1"
                );
                $findSup->execute([':uid' => $senderId, ':cb' => $senderId]);
                $existingSup = $findSup->fetchColumn();

                if ($existingSup) {
                    $convId = (int) $existingSup;
                    $insAdmin = $pdo->prepare(
                        'INSERT INTO conversation_participants (conversation_id, user_id, participant_role, joined_at)
                         VALUES (:cid, :uid, "moderator", NOW())
                         ON DUPLICATE KEY UPDATE left_at = NULL'
                    );
                    foreach ($recipients as $adm) {
                        $insAdmin->execute([':cid' => $convId, ':uid' => (int) $adm['id']]);
                    }
                } else {
                    $uuid = BackupService::generateUuidV4();
                    $pdo->prepare(
                        'INSERT INTO conversations (conversation_uuid, title, conversation_type, created_by, status, is_archived, last_message_at)
                         VALUES (:uuid, :title, "support", :cb, "Active", 0, NOW())'
                    )->execute([
                        ':uuid' => $uuid,
                        ':title' => $subject,
                        ':cb' => $senderId,
                    ]);
                    $convId = (int) $pdo->lastInsertId();

                    $insPart = $pdo->prepare(
                        'INSERT INTO conversation_participants (conversation_id, user_id, participant_role, last_read_at, joined_at)
                         VALUES (:cid, :uid, :pr, :lra, NOW())'
                    );
                    $insPart->execute([':cid' => $convId, ':uid' => $senderId, ':pr' => 'owner', ':lra' => date('Y-m-d H:i:s')]);
                    foreach ($recipients as $adm) {
                        $insPart->execute([':cid' => $convId, ':uid' => (int) $adm['id'], ':pr' => 'moderator', ':lra' => null]);
                    }
                }
            } else {
                // Resolve explicit recipients against users table
                $resolvedIds = $this->resolveRecipientIds($pdo, $input, $senderId);
                if (empty($resolvedIds)) {
                    throw new RuntimeException('Please select at least one valid active recipient.', 422);
                }

                $placeholders = implode(',', array_fill(0, count($resolvedIds), '?'));
                $uStmt = $pdo->prepare(
                    "SELECT u.id, u.full_name, u.username, u.email, r.slug AS role
                     FROM users u
                     INNER JOIN roles r ON r.id = u.role_id
                     WHERE u.id IN ({$placeholders}) AND u.deleted_at IS NULL AND u.account_status = 'Active'"
                );
                $uStmt->execute($resolvedIds);
                $recipients = $uStmt->fetchAll();

                if (count($recipients) !== count($resolvedIds)) {
                    throw new RuntimeException('One or more selected recipients are invalid, inactive, or suspended.', 422);
                }

                if (!$senderIsAdmin) {
                    foreach ($recipients as $rec) {
                        $recRole = (string) $rec['role'];
                        if (in_array($recRole, ['admin', 'super_admin', 'instructor'], true)) {
                            continue;
                        }
                        // Student-to-student private DM allowed ONLY if sharing at least one active group
                        if ($recRole === 'student' && count($recipients) === 1 && $this->usersShareActiveGroup($pdo, $senderId, (int) $rec['id'])) {
                            continue;
                        }
                        throw new RuntimeException('Students may only message Administrators, Instructors, or classmates who share an active group.', 403);
                    }
                }

                $requestedType = (string) ($input['conversation_type'] ?? '');
                if (!$senderIsAdmin && (count($recipients) > 1 || $requestedType === 'group')) {
                    throw new RuntimeException('Forbidden: only authorized administrators can create group conversations.', 403);
                }
                $convType = (count($recipients) > 1 || $requestedType === 'group') ? 'group' : 'direct';
                if ($subject === '') {
                    $subject = $convType === 'group' ? 'Group Conversation' : 'Direct Message';
                }

                // Reuse existing 1:1 direct conversation if available
                if ($convType === 'direct' && count($recipients) === 1) {
                    $otherId = (int) $recipients[0]['id'];
                    $findDirect = $pdo->prepare(
                        "SELECT c.id FROM conversations c
                         INNER JOIN conversation_participants p1 ON p1.conversation_id = c.id AND p1.user_id = :u1 AND p1.left_at IS NULL
                         INNER JOIN conversation_participants p2 ON p2.conversation_id = c.id AND p2.user_id = :u2 AND p2.left_at IS NULL
                         WHERE c.conversation_type = 'direct' AND c.is_archived = 0
                           AND (SELECT COUNT(*) FROM conversation_participants p3 WHERE p3.conversation_id = c.id AND p3.left_at IS NULL) = 2
                         ORDER BY c.id DESC LIMIT 1"
                    );
                    $findDirect->execute([':u1' => $senderId, ':u2' => $otherId]);
                    $existingConv = $findDirect->fetchColumn();
                    if ($existingConv) {
                        $convId = (int) $existingConv;
                    }
                }

                if ($convId === null) {
                    $uuid = BackupService::generateUuidV4();
                    $pdo->prepare(
                        'INSERT INTO conversations (conversation_uuid, title, conversation_type, created_by, last_message_at)
                         VALUES (:uuid, :title, :ct, :cb, NOW())'
                    )->execute([
                        ':uuid' => $uuid,
                        ':title' => $subject,
                        ':ct' => $convType,
                        ':cb' => $senderId,
                    ]);
                    $convId = (int) $pdo->lastInsertId();

                    $insPart = $pdo->prepare(
                        'INSERT INTO conversation_participants (conversation_id, user_id, participant_role, last_read_at, joined_at)
                         VALUES (:cid, :uid, :pr, :lra, NOW())'
                    );
                    $insPart->execute([':cid' => $convId, ':uid' => $senderId, ':pr' => 'owner', ':lra' => date('Y-m-d H:i:s')]);
                    foreach ($recipients as $rec) {
                        $insPart->execute([':cid' => $convId, ':uid' => (int) $rec['id'], ':pr' => 'member', ':lra' => null]);
                    }
                }
            }

            $primaryReceiverId = count($recipients) === 1 ? (int) $recipients[0]['id'] : (int) $recipients[0]['id'];
            $msgType = !empty($normalizedFiles) && $body === '[Attachment(s) attached]' ? 'file' : 'text';

            $pdo->prepare(
                'INSERT INTO messages (conversation_id, sender_id, receiver_id, parent_message_id, subject, message_type, idempotency_key, message_content, is_read)
                 VALUES (:cid, :sid, :rid, :pmid, :sub, :mt, :ik, :body, 0)'
            )->execute([
                ':cid' => $convId,
                ':sid' => $senderId,
                ':rid' => $primaryReceiverId,
                ':pmid' => $parentMessageId,
                ':sub' => $subject ?: null,
                ':mt' => $msgType,
                ':ik' => $idempotencyKey,
                ':body' => $body,
            ]);
            $msgId = (int) $pdo->lastInsertId();

            $pdo->prepare('UPDATE conversations SET last_message_at = NOW(), title = COALESCE(NULLIF(title, ""), :t) WHERE id = :cid')
                ->execute([':t' => $subject ?: 'Conversation', ':cid' => $convId]);

            // Store attachments safely outside webroot
            $savedAttachments = [];
            foreach ($normalizedFiles as $file) {
                $stored = $this->storeAttachmentFile($file);
                $savedDiskFiles[] = $stored['abs_path'];
                $pdo->prepare(
                    'INSERT INTO communication_attachments (message_id, uploaded_by, original_name, stored_name, file_path, mime_type, file_size_bytes, sha256_checksum)
                     VALUES (:mid, :ub, :on, :sn, :fp, :mt, :sz, :sha)'
                )->execute([
                    ':mid' => $msgId,
                    ':ub' => $senderId,
                    ':on' => $stored['original_name'],
                    ':sn' => $stored['stored_name'],
                    ':fp' => $stored['relative_path'],
                    ':mt' => $stored['mime_type'],
                    ':sz' => $stored['size_bytes'],
                    ':sha' => $stored['sha256'],
                ]);
                $savedAttachments[] = [
                    'id' => (int) $pdo->lastInsertId(),
                    'original_name' => $stored['original_name'],
                    'mime_type' => $stored['mime_type'],
                    'file_size_bytes' => $stored['size_bytes'],
                ];
            }

            // Create message_recipients + communication_delivery_logs + deduplicated notifications for EVERY recipient
            $mrStmt = $pdo->prepare(
                "INSERT INTO message_recipients (message_id, recipient_id, delivery_status, is_read)
                 VALUES (:mid, :rid, 'delivered', 0)"
            );
            $dlStmt = $pdo->prepare(
                "INSERT INTO communication_delivery_logs (channel, reference_type, reference_id, recipient_user_id, recipient_address, delivery_status, dispatched_at)
                 VALUES ('in_app', 'message', :mid, :uid, :addr, 'delivered', NOW())"
            );

            $deliveredRecipients = [];
            $previewSnippet = mb_strimwidth($body, 0, 120, '...');
            $senderName = (string) ($actor['full_name'] ?? $actor['username'] ?? 'AQOONLEARN User');

            foreach ($recipients as $rec) {
                $rid = (int) $rec['id'];
                $mrStmt->execute([':mid' => $msgId, ':rid' => $rid]);
                $dlStmt->execute([':mid' => $msgId, ':uid' => $rid, ':addr' => (string) $rec['email']]);

                $recPortal = in_array((string) $rec['role'], ['admin', 'super_admin'], true) ? '/professional/messages' : '/student/messages';
                $this->createDeduplicatedNotification(
                    $pdo,
                    $rid,
                    'user',
                    "New Message from {$senderName}",
                    ($subject ? "[{$subject}] " : '') . $previewSnippet,
                    'message',
                    'message',
                    $msgId,
                    "{$recPortal}?conversation={$convId}"
                );

                $deliveredRecipients[] = [
                    'id' => $rid,
                    'full_name' => $rec['full_name'],
                    'email' => $rec['email'],
                    'role' => $rec['role'],
                    'delivery_status' => 'delivered',
                ];
            }

            $pdo->commit();

            ActivityLogService::log(
                $senderId,
                $senderRole,
                'MESSAGE_SENT',
                "Sent message #{$msgId} to " . count($deliveredRecipients) . " recipient(s) in conversation #{$convId}.",
                'message',
                $msgId,
                'Completed',
                $ip
            );

            return [
                'id' => $msgId,
                'conversation_id' => $convId,
                'conversation_type' => $convType,
                'subject' => $subject,
                'body' => $body,
                'message_content' => $body,
                'attachments' => $savedAttachments,
                'delivered_count' => count($deliveredRecipients),
                'delivery_status' => 'delivered',
                'recipients' => $deliveredRecipients,
                'created_at' => date('Y-m-d H:i:s'),
            ];
        } catch (Throwable $e) {
            if ($pdo->inTransaction()) {
                $pdo->rollBack();
            }
            foreach ($savedDiskFiles as $df) {
                if (is_file($df)) {
                    @unlink($df);
                }
            }
            throw $e;
        }
    }

    /**
     * Lists conversations & message summaries for the authenticated user (inbox, sent, unread, all).
     */
    public function listConversations(array $actor, array $query = []): array
    {
        $pdo = Database::connection();
        $uid = (int) $actor['id'];
        $actorRole = (string) ($actor['role'] ?? 'student');
        $isAdmin = in_array($actorRole, ['admin', 'super_admin'], true);
        $box = (string) ($query['box'] ?? 'all');
        $search = trim((string) ($query['search'] ?? ''));

        $accessClause = $isAdmin
            ? "((cp.user_id = :uid1 AND cp.left_at IS NULL) OR c.conversation_type = 'support')"
            : '(cp.user_id = :uid1 AND cp.left_at IS NULL)';

        $where = [$accessClause, 'c.is_archived = 0', 'c.deleted_at IS NULL', "c.status = 'Active'"];
        $params = [
            ':uid1' => $uid,
            ':uid_unread' => $uid,
            ':uid_box1' => $uid,
            ':uid_box2' => $uid,
        ];

        if ($search !== '') {
            $where[] = "(c.title LIKE :q1 OR EXISTS (
                SELECT 1 FROM messages ms WHERE ms.conversation_id = c.id AND ms.deleted_at IS NULL AND (ms.message_content LIKE :q2 OR ms.subject LIKE :q3)
            ) OR EXISTS (
                SELECT 1 FROM conversation_participants cp2 INNER JOIN users u2 ON u2.id = cp2.user_id
                WHERE cp2.conversation_id = c.id AND cp2.user_id <> :uid_search AND (u2.full_name LIKE :q4 OR u2.email LIKE :q5)
            ))";
            $like = '%' . $search . '%';
            $params[':q1'] = $like;
            $params[':q2'] = $like;
            $params[':q3'] = $like;
            $params[':q4'] = $like;
            $params[':q5'] = $like;
            $params[':uid_search'] = $uid;
        }

        $sql = "SELECT DISTINCT c.id, c.conversation_uuid, c.title, c.description, c.avatar_path, c.conversation_type, c.status, c.allow_member_leave, c.created_by, c.last_message_at, c.created_at,
                    (SELECT COUNT(*) FROM messages m
                     INNER JOIN message_recipients mr ON mr.message_id = m.id
                     WHERE m.conversation_id = c.id AND m.deleted_at IS NULL AND mr.recipient_id = :uid_unread AND mr.is_read = 0 AND mr.deleted_by_recipient = 0) AS unread_count,
                    (SELECT COUNT(*) FROM messages m2 WHERE m2.conversation_id = c.id AND m2.deleted_at IS NULL) AS messages_count,
                    (SELECT m3.id FROM messages m3 WHERE m3.conversation_id = c.id AND m3.deleted_at IS NULL ORDER BY m3.id DESC LIMIT 1) AS last_message_id,
                    (SELECT m4.sender_id FROM messages m4 WHERE m4.conversation_id = c.id AND m4.deleted_at IS NULL ORDER BY m4.id DESC LIMIT 1) AS last_sender_id,
                    (SELECT m5.message_content FROM messages m5 WHERE m5.conversation_id = c.id AND m5.deleted_at IS NULL ORDER BY m5.id DESC LIMIT 1) AS last_message_preview,
                    (SELECT EXISTS(SELECT 1 FROM messages mi INNER JOIN message_recipients mri ON mri.message_id = mi.id WHERE mi.conversation_id = c.id AND mri.recipient_id = :uid_box1 AND mi.deleted_at IS NULL)) AS has_inbox,
                    (SELECT EXISTS(SELECT 1 FROM messages ms2 WHERE ms2.conversation_id = c.id AND ms2.sender_id = :uid_box2 AND ms2.deleted_at IS NULL)) AS has_sent
                FROM conversations c
                LEFT JOIN conversation_participants cp ON cp.conversation_id = c.id AND cp.user_id = :uid_join AND cp.left_at IS NULL
                WHERE " . implode(' AND ', $where) . "
                ORDER BY COALESCE(c.last_message_at, c.created_at) DESC, c.id DESC
                LIMIT 100";

        $params[':uid_join'] = $uid;
        $stmt = $pdo->prepare($sql);
        $stmt->execute($params);
        $rows = $stmt->fetchAll();

        // Filter inbox/sent/unread boxes accurately in PHP after aggregate flags
        $rows = array_values(array_filter($rows, function (array $r) use ($box): bool {
            if ($box === 'inbox') return (int) $r['has_inbox'] === 1;
            if ($box === 'sent') return (int) $r['has_sent'] === 1;
            if ($box === 'unread') return (int) $r['unread_count'] > 0;
            return true;
        }));

        $partStmt = $pdo->prepare(
            "SELECT u.id, u.full_name, u.username, u.email, u.profile_image, r.slug AS role, cp.participant_role
             FROM conversation_participants cp
             INNER JOIN users u ON u.id = cp.user_id
             INNER JOIN roles r ON r.id = u.role_id
             WHERE cp.conversation_id = :cid AND cp.left_at IS NULL"
        );

        foreach ($rows as &$r) {
            $r['unread_count'] = (int) $r['unread_count'];
            $r['messages_count'] = (int) $r['messages_count'];
            $r['is_shared_admin'] = ($r['conversation_type'] === 'support');
            $partStmt->execute([':cid' => (int) $r['id']]);
            $parts = $partStmt->fetchAll();
            $r['participants'] = $parts;
            $others = array_values(array_filter($parts, fn ($p) => (int) $p['id'] !== $uid));
            $r['other_participants'] = $others;
            if ($r['conversation_type'] === 'support' && !$isAdmin) {
                $r['display_peer'] = 'Administration Team';
            } else {
                $r['display_peer'] = !empty($others)
                    ? implode(', ', array_map(fn ($p) => $p['full_name'], $others))
                    : ($r['title'] ?: 'Direct Conversation');
            }
        }

        return $rows;
    }

    /**
     * Retrieves full conversation thread and atomically marks incoming unread messages for this user as read.
     */
    public function getConversationDetails(int $convId, int $userId, bool $markAsRead = true, string $actorRole = ''): array
    {
        $pdo = Database::connection();

        if ($actorRole === '') {
            $rStmt = $pdo->prepare('SELECT r.slug FROM users u INNER JOIN roles r ON r.id = u.role_id WHERE u.id = :uid LIMIT 1');
            $rStmt->execute([':uid' => $userId]);
            $actorRole = (string) ($rStmt->fetchColumn() ?: 'student');
        }
        $isAdmin = in_array($actorRole, ['admin', 'super_admin'], true);

        $existStmt = $pdo->prepare('SELECT * FROM conversations WHERE id = :cid LIMIT 1');
        $existStmt->execute([':cid' => $convId]);
        $conv = $existStmt->fetch();
        if (!$conv || !empty($conv['deleted_at'])) {
            throw new RuntimeException('This conversation does not exist or has been removed.', 404);
        }
        if ((int) ($conv['is_archived'] ?? 0) === 1 || ($conv['status'] ?? 'Active') !== 'Active') {
            throw new RuntimeException('Forbidden: this conversation is currently inactive or archived.', 403);
        }

        $pCheck = $pdo->prepare(
            'SELECT 1 FROM conversation_participants WHERE conversation_id = :cid AND user_id = :uid AND left_at IS NULL LIMIT 1'
        );
        $pCheck->execute([':cid' => $convId, ':uid' => $userId]);
        $isParticipant = (bool) $pCheck->fetchColumn();
        $isSharedSupportAdmin = ($isAdmin && (string) $conv['conversation_type'] === 'support');

        if (!$isParticipant && !$isSharedSupportAdmin) {
            throw new RuntimeException('Forbidden: you do not have access to this conversation.', 403);
        }

        if (!$isParticipant && $isSharedSupportAdmin) {
            $pdo->prepare(
                'INSERT INTO conversation_participants (conversation_id, user_id, participant_role, last_read_at, joined_at)
                 VALUES (:cid, :uid, "moderator", NOW(), NOW())
                 ON DUPLICATE KEY UPDATE left_at = NULL'
            )->execute([':cid' => $convId, ':uid' => $userId]);
        }

        if ($markAsRead) {
            $pdo->prepare(
                "UPDATE message_recipients mr
                 INNER JOIN messages m ON m.id = mr.message_id
                 SET mr.is_read = 1, mr.delivery_status = 'read', mr.read_at = COALESCE(mr.read_at, NOW())
                 WHERE m.conversation_id = :cid AND mr.recipient_id = :uid AND mr.is_read = 0"
            )->execute([':cid' => $convId, ':uid' => $userId]);

            $pdo->prepare(
                'UPDATE messages SET is_read = 1, read_at = COALESCE(read_at, NOW())
                 WHERE conversation_id = :cid AND receiver_id = :uid AND is_read = 0'
            )->execute([':cid' => $convId, ':uid' => $userId]);

            $pdo->prepare(
                'UPDATE conversation_participants SET last_read_at = NOW() WHERE conversation_id = :cid AND user_id = :uid'
            )->execute([':cid' => $convId, ':uid' => $userId]);

            $pdo->prepare(
                "UPDATE notifications n
                 INNER JOIN messages m ON m.id = n.related_id AND n.related_type = 'message'
                 SET n.is_read = 1, n.read_at = COALESCE(n.read_at, NOW())
                 WHERE n.user_id = :uid AND m.conversation_id = :cid AND n.is_read = 0"
            )->execute([':uid' => $userId, ':cid' => $convId]);
        }

        $pStmt = $pdo->prepare(
            'SELECT u.id, u.full_name, u.username, u.email, u.profile_image, r.slug AS role, cp.participant_role, cp.last_read_at
             FROM conversation_participants cp
             INNER JOIN users u ON u.id = cp.user_id
             INNER JOIN roles r ON r.id = u.role_id
             WHERE cp.conversation_id = :cid AND cp.left_at IS NULL'
        );
        $pStmt->execute([':cid' => $convId]);
        $conv['participants'] = $pStmt->fetchAll();

        $mStmt = $pdo->prepare(
            'SELECT m.*, m.message_content AS body, s.full_name AS sender_name, s.email AS sender_email, sr.slug AS sender_role
             FROM messages m
             INNER JOIN users s ON s.id = m.sender_id
             INNER JOIN roles sr ON sr.id = s.role_id
             WHERE m.conversation_id = :cid AND m.deleted_at IS NULL
             ORDER BY m.id ASC'
        );
        $mStmt->execute([':cid' => $convId]);
        $messages = $mStmt->fetchAll();

        $attStmt = $pdo->prepare('SELECT id, message_id, original_name, mime_type, file_size_bytes, sha256_checksum, created_at FROM communication_attachments WHERE message_id = :mid ORDER BY id ASC');
        $recStmt = $pdo->prepare(
            'SELECT mr.recipient_id, mr.delivery_status, mr.is_read, mr.read_at, u.full_name, u.email
             FROM message_recipients mr
             INNER JOIN users u ON u.id = mr.recipient_id
             WHERE mr.message_id = :mid ORDER BY mr.id ASC'
        );

        foreach ($messages as &$m) {
            $mid = (int) $m['id'];
            $attStmt->execute([':mid' => $mid]);
            $m['attachments'] = $attStmt->fetchAll();
            $recStmt->execute([':mid' => $mid]);
            $m['recipients'] = $recStmt->fetchAll();
            $m['is_mine'] = ((int) $m['sender_id'] === $userId);
        }

        $conv['messages'] = $messages;
        return $conv;
    }

    public function getMessageDetails(int $msgId, int $userId): array
    {
        $pdo = Database::connection();
        $stmt = $pdo->prepare(
            'SELECT m.*, m.message_content AS body, s.full_name AS sender_name, s.email AS sender_email
             FROM messages m
             INNER JOIN users s ON s.id = m.sender_id
             WHERE m.id = :mid AND m.deleted_at IS NULL LIMIT 1'
        );
        $stmt->execute([':mid' => $msgId]);
        $msg = $stmt->fetch();
        if (!$msg) {
            throw new RuntimeException('Message not found.', 404);
        }

        $allowed = ((int) $msg['sender_id'] === $userId || (int) ($msg['receiver_id'] ?? 0) === $userId);
        if (!$allowed) {
            $rCheck = $pdo->prepare('SELECT 1 FROM message_recipients WHERE message_id = :mid AND recipient_id = :uid LIMIT 1');
            $rCheck->execute([':mid' => $msgId, ':uid' => $userId]);
            $allowed = (bool) $rCheck->fetchColumn();
        }
        if (!$allowed && !empty($msg['conversation_id'])) {
            $cCheck = $pdo->prepare('SELECT 1 FROM conversation_participants WHERE conversation_id = :cid AND user_id = :uid AND left_at IS NULL LIMIT 1');
            $cCheck->execute([':cid' => (int) $msg['conversation_id'], ':uid' => $userId]);
            $allowed = (bool) $cCheck->fetchColumn();
        }
        if (!$allowed) {
            throw new RuntimeException('Forbidden: you do not have access to this message.', 403);
        }

        $this->markMessageRead($msgId, $userId, true);

        $attStmt = $pdo->prepare('SELECT id, original_name, mime_type, file_size_bytes, sha256_checksum, created_at FROM communication_attachments WHERE message_id = :mid');
        $attStmt->execute([':mid' => $msgId]);
        $msg['attachments'] = $attStmt->fetchAll();

        $recStmt = $pdo->prepare(
            'SELECT mr.recipient_id, mr.delivery_status, mr.is_read, mr.read_at, u.full_name, u.email
             FROM message_recipients mr INNER JOIN users u ON u.id = mr.recipient_id WHERE mr.message_id = :mid'
        );
        $recStmt->execute([':mid' => $msgId]);
        $msg['recipients'] = $recStmt->fetchAll();

        return $msg;
    }

    public function markMessageRead(int $msgId, int $userId, bool $read = true): void
    {
        $pdo = Database::connection();
        $accessCheck = $pdo->prepare(
            'SELECT 1 FROM message_recipients WHERE message_id = :mid AND recipient_id = :uid
             UNION SELECT 1 FROM messages WHERE id = :mid2 AND receiver_id = :uid2 LIMIT 1'
        );
        $accessCheck->execute([':mid' => $msgId, ':uid' => $userId, ':mid2' => $msgId, ':uid2' => $userId]);
        if (!$accessCheck->fetchColumn()) {
            return;
        }

        $pdo->prepare(
            "UPDATE message_recipients
             SET is_read = :ir, delivery_status = :ds, read_at = IF(:ir2 = 1, COALESCE(read_at, NOW()), NULL)
             WHERE message_id = :mid AND recipient_id = :uid"
        )->execute([
            ':ir' => $read ? 1 : 0,
            ':ir2' => $read ? 1 : 0,
            ':ds' => $read ? 'read' : 'delivered',
            ':mid' => $msgId,
            ':uid' => $userId,
        ]);

        $pdo->prepare('UPDATE messages SET is_read = :ir, read_at = IF(:ir2 = 1, COALESCE(read_at, NOW()), NULL) WHERE id = :mid AND receiver_id = :uid')
            ->execute([':ir' => $read ? 1 : 0, ':ir2' => $read ? 1 : 0, ':mid' => $msgId, ':uid' => $userId]);

        if ($read) {
            $pdo->prepare("UPDATE notifications SET is_read = 1, read_at = NOW() WHERE user_id = :uid AND related_type = 'message' AND related_id = :mid AND is_read = 0")
                ->execute([':uid' => $userId, ':mid' => $msgId]);
        }
    }

    /**
     * Streams a protected communication attachment ONLY to authorized senders, participants, recipients, or admins.
     */
    public function downloadAttachment(int $attachmentId, array $actor): never
    {
        $pdo = Database::connection();
        $uid = (int) $actor['id'];
        $isAdmin = in_array((string) ($actor['role'] ?? ''), ['admin', 'super_admin'], true);

        $stmt = $pdo->prepare(
            'SELECT ca.*, m.conversation_id, m.sender_id, m.receiver_id
             FROM communication_attachments ca
             LEFT JOIN messages m ON m.id = ca.message_id
             WHERE ca.id = :id LIMIT 1'
        );
        $stmt->execute([':id' => $attachmentId]);
        $att = $stmt->fetch();
        if (!$att) {
            throw new RuntimeException('Attachment not found.', 404);
        }

        $authorized = $isAdmin || ((int) ($att['uploaded_by'] ?? 0) === $uid);
        if (!$authorized && !empty($att['message_id'])) {
            $authorized = ((int) ($att['sender_id'] ?? 0) === $uid || (int) ($att['receiver_id'] ?? 0) === $uid);
            if (!$authorized) {
                $chk = $pdo->prepare('SELECT 1 FROM message_recipients WHERE message_id = :mid AND recipient_id = :uid LIMIT 1');
                $chk->execute([':mid' => (int) $att['message_id'], ':uid' => $uid]);
                $authorized = (bool) $chk->fetchColumn();
            }
            if (!$authorized && !empty($att['conversation_id'])) {
                $chk = $pdo->prepare('SELECT 1 FROM conversation_participants WHERE conversation_id = :cid AND user_id = :uid AND left_at IS NULL LIMIT 1');
                $chk->execute([':cid' => (int) $att['conversation_id'], ':uid' => $uid]);
                $authorized = (bool) $chk->fetchColumn();
            }
        }
        if (!$authorized && !empty($att['announcement_id'])) {
            $chk = $pdo->prepare('SELECT 1 FROM announcement_recipients WHERE announcement_id = :aid AND user_id = :uid LIMIT 1');
            $chk->execute([':aid' => (int) $att['announcement_id'], ':uid' => $uid]);
            $authorized = (bool) $chk->fetchColumn();
        }

        if (!$authorized) {
            throw new RuntimeException('Forbidden: you are not authorized to access this attachment.', 403);
        }

        $fullPath = dirname(__DIR__, 2) . DIRECTORY_SEPARATOR . str_replace('/', DIRECTORY_SEPARATOR, (string) $att['file_path']);
        if (!is_file($fullPath)) {
            throw new RuntimeException('Attachment file missing on server storage.', 404);
        }

        header('Content-Type: ' . ((string) $att['mime_type'] ?: 'application/octet-stream'));
        header('X-Content-Type-Options: nosniff');
        header('Content-Disposition: attachment; filename="' . preg_replace('/[^a-zA-Z0-9._-]/', '_', (string) $att['original_name']) . '"');
        header('Content-Length: ' . (string) filesize($fullPath));
        readfile($fullPath);
        exit;
    }

    /**
     * Promotes any scheduled announcements whose scheduled_at has arrived and dispatches their recipients/notifications.
     */
    public function processScheduledAnnouncements(): void
    {
        $pdo = Database::connection();
        $due = $pdo->query("SELECT * FROM announcements WHERE status = 'Pending' AND scheduled_at IS NOT NULL AND scheduled_at <= NOW()")->fetchAll();
        foreach ($due as $ann) {
            $aid = (int) $ann['id'];
            $pdo->beginTransaction();
            try {
                $pdo->prepare("UPDATE announcements SET status = 'Published', published_at = COALESCE(published_at, NOW()) WHERE id = :id")->execute([':id' => $aid]);
                $existingRecs = $pdo->prepare('SELECT user_id FROM announcement_recipients WHERE announcement_id = :aid');
                $existingRecs->execute([':aid' => $aid]);
                $preIds = array_map('intval', $existingRecs->fetchAll(PDO::FETCH_COLUMN));
                $this->dispatchAnnouncementRecipients($pdo, $aid, (string) $ann['title'], (string) $ann['content'], (string) $ann['targeting_mode'], $ann['target_role_id'] ? (int) $ann['target_role_id'] : null, $preIds);
                $pdo->commit();
            } catch (Throwable) {
                if ($pdo->inTransaction()) $pdo->rollBack();
            }
        }
    }

    public function listAdminAnnouncements(array $query = []): array
    {
        $this->processScheduledAnnouncements();
        $pdo = Database::connection();
        $where = ['1=1'];
        $params = [];

        if (!empty($query['status'])) {
            $where[] = 'a.status = :st';
            $params[':st'] = (string) $query['status'];
        }
        if (!empty($query['search'])) {
            $where[] = '(a.title LIKE :q1 OR a.content LIKE :q2)';
            $q = '%' . trim((string) $query['search']) . '%';
            $params[':q1'] = $q;
            $params[':q2'] = $q;
        }

        $stmt = $pdo->prepare(
            'SELECT a.*, a.content AS body, a.target_audience AS audience, u.full_name AS publisher_name,
                    (SELECT COUNT(*) FROM announcement_recipients ar WHERE ar.announcement_id = a.id) AS total_recipients,
                    (SELECT COUNT(*) FROM announcement_recipients ar2 WHERE ar2.announcement_id = a.id AND ar2.is_read = 1) AS read_count
             FROM announcements a
             LEFT JOIN users u ON u.id = a.published_by
             WHERE ' . implode(' AND ', $where) . '
             ORDER BY a.is_pinned DESC, a.id DESC'
        );
        $stmt->execute($params);
        $rows = $stmt->fetchAll();

        $attStmt = $pdo->prepare('SELECT id, original_name, mime_type, file_size_bytes FROM communication_attachments WHERE announcement_id = :aid');
        foreach ($rows as &$r) {
            $r['total_recipients'] = (int) $r['total_recipients'];
            $r['read_count'] = (int) $r['read_count'];
            $attStmt->execute([':aid' => (int) $r['id']]);
            $r['attachments'] = $attStmt->fetchAll();
        }
        return $rows;
    }

    public function saveAnnouncement(?int $id, int $actorId, string $actorRole, array $input, array $rawFiles, string $ip): array
    {
        $pdo = Database::connection();
        $title = Security::cleanString((string) ($input['title'] ?? ''));
        $body = Security::cleanString((string) ($input['body'] ?? $input['content'] ?? ''));
        if ($title === '' || $body === '') {
            throw new RuntimeException('Announcement title and content are required.', 422);
        }

        $targetingMode = (string) ($input['targeting_mode'] ?? '');
        $audienceLabel = Security::cleanString((string) ($input['audience'] ?? $input['target_audience'] ?? 'All Students'));
        if ($targetingMode === '') {
            $targetingMode = match (strtolower($audienceLabel)) {
                'all administrators', 'administrators', 'admins' => 'all_admins',
                'selected students' => 'selected_students',
                'selected administrators' => 'selected_admins',
                'instructors' => 'instructors',
                'all users', 'everyone' => 'all_users',
                default => 'all_students',
            };
        }
        $allowedModes = ['all_students', 'selected_students', 'all_admins', 'selected_admins', 'all_users', 'instructors', 'custom_role'];
        if (!in_array($targetingMode, $allowedModes, true)) {
            $targetingMode = 'all_students';
        }
        if ($audienceLabel === '') {
            $audienceLabel = match ($targetingMode) {
                'all_admins' => 'All Administrators',
                'selected_admins' => 'Selected Administrators',
                'selected_students' => 'Selected Students',
                'instructors' => 'Instructors',
                'all_users' => 'All Users',
                default => 'All Students',
            };
        }

        $status = (string) ($input['status'] ?? 'Published');
        if (!in_array($status, ['Draft', 'Published', 'Pending', 'Archived'], true)) {
            $status = 'Published';
        }

        $rawPriority = (string) ($input['priority'] ?? 'normal');
        $priority = in_array($rawPriority, ['low', 'normal', 'high', 'urgent'], true)
            ? $rawPriority
            : 'normal';
        $isPinned = !empty($input['is_pinned']) ? 1 : 0;
        $targetRoleId = !empty($input['target_role_id']) ? (int) $input['target_role_id'] : null;

        $scheduledAt = $this->normalizeDatetime($input['scheduled_at'] ?? null);
        $expiresAt = $this->normalizeDatetime($input['expires_at'] ?? null);

        // If scheduled in the future, store as Pending until scheduled_at
        if ($scheduledAt !== null && strtotime($scheduledAt) > time() && $status !== 'Draft' && $status !== 'Archived') {
            $status = 'Pending';
        }

        $selectedIds = $this->parseIdList($input['recipient_ids'] ?? []);
        if (in_array($targetingMode, ['selected_students', 'selected_admins'], true) && empty($selectedIds)) {
            throw new RuntimeException('Please select at least one target recipient for selected audience mode.', 422);
        }

        $normalizedFiles = $this->normalizeUploadedFiles($rawFiles);
        $savedDiskFiles = [];

        $pdo->beginTransaction();
        try {
            if ($id !== null && $id > 0) {
                $pdo->prepare(
                    'UPDATE announcements
                     SET title = :t, content = :b, target_audience = :ta, targeting_mode = :tm, target_role_id = :trid,
                         priority = :pr, is_pinned = :pin, status = :st,
                         published_at = IF(:st2 = "Published", COALESCE(published_at, NOW()), published_at),
                         scheduled_at = :sch, expires_at = :exp
                     WHERE id = :id'
                )->execute([
                    ':t' => $title, ':b' => $body, ':ta' => $audienceLabel, ':tm' => $targetingMode, ':trid' => $targetRoleId,
                    ':pr' => $priority, ':pin' => $isPinned, ':st' => $status, ':st2' => $status,
                    ':sch' => $scheduledAt, ':exp' => $expiresAt, ':id' => $id,
                ]);
                $annId = $id;
            } else {
                $pdo->prepare(
                    'INSERT INTO announcements
                     (title, content, target_audience, targeting_mode, target_role_id, priority, is_pinned, status, published_by, published_at, scheduled_at, expires_at)
                     VALUES (:t, :b, :ta, :tm, :trid, :pr, :pin, :st, :pb, IF(:st2 = "Published", NOW(), NULL), :sch, :exp)'
                )->execute([
                    ':t' => $title, ':b' => $body, ':ta' => $audienceLabel, ':tm' => $targetingMode, ':trid' => $targetRoleId,
                    ':pr' => $priority, ':pin' => $isPinned, ':st' => $status, ':pb' => $actorId, ':st2' => $status,
                    ':sch' => $scheduledAt, ':exp' => $expiresAt,
                ]);
                $annId = (int) $pdo->lastInsertId();
            }

            foreach ($normalizedFiles as $file) {
                $stored = $this->storeAttachmentFile($file);
                $savedDiskFiles[] = $stored['abs_path'];
                $pdo->prepare(
                    'INSERT INTO communication_attachments (announcement_id, uploaded_by, original_name, stored_name, file_path, mime_type, file_size_bytes, sha256_checksum)
                     VALUES (:aid, :ub, :on, :sn, :fp, :mt, :sz, :sha)'
                )->execute([
                    ':aid' => $annId, ':ub' => $actorId, ':on' => $stored['original_name'], ':sn' => $stored['stored_name'],
                    ':fp' => $stored['relative_path'], ':mt' => $stored['mime_type'], ':sz' => $stored['size_bytes'], ':sha' => $stored['sha256'],
                ]);
            }

            $dispatched = 0;
            if ($status === 'Published') {
                $dispatched = $this->dispatchAnnouncementRecipients($pdo, $annId, $title, $body, $targetingMode, $targetRoleId, $selectedIds);
            } elseif ($status === 'Pending' && !empty($selectedIds)) {
                // Pre-stage intended selected recipients so scheduled trigger knows exact recipients
                $ins = $pdo->prepare('INSERT IGNORE INTO announcement_recipients (announcement_id, user_id, is_read) VALUES (:aid, :uid, 0)');
                foreach ($selectedIds as $uid) {
                    $ins->execute([':aid' => $annId, ':uid' => $uid]);
                }
            }

            $pdo->commit();

            ActivityLogService::log(
                $actorId,
                $actorRole,
                $id ? 'ANNOUNCEMENT_UPDATED' : 'ANNOUNCEMENT_CREATED',
                "Saved announcement #{$annId} '{$title}' ({$status}, {$dispatched} dispatched).",
                'announcement',
                $annId,
                'Completed',
                $ip
            );

            return $this->getAnnouncementDetails($annId, $actorId, true);
        } catch (Throwable $e) {
            if ($pdo->inTransaction()) {
                $pdo->rollBack();
            }
            foreach ($savedDiskFiles as $df) {
                if (is_file($df)) @unlink($df);
            }
            throw $e;
        }
    }

    public function getAnnouncementDetails(int $annId, int $actorId, bool $isAdmin): array
    {
        $this->processScheduledAnnouncements();
        $pdo = Database::connection();

        $stmt = $pdo->prepare(
            'SELECT a.*, a.content AS body, a.target_audience AS audience, u.full_name AS publisher_name
             FROM announcements a LEFT JOIN users u ON u.id = a.published_by
             WHERE a.id = :id LIMIT 1'
        );
        $stmt->execute([':id' => $annId]);
        $ann = $stmt->fetch();
        if (!$ann) {
            throw new RuntimeException('Announcement not found.', 404);
        }

        if (!$isAdmin) {
            $recCheck = $pdo->prepare('SELECT * FROM announcement_recipients WHERE announcement_id = :aid AND user_id = :uid LIMIT 1');
            $recCheck->execute([':aid' => $annId, ':uid' => $actorId]);
            $myRec = $recCheck->fetch();
            if (!$myRec || $ann['status'] !== 'Published') {
                throw new RuntimeException('Forbidden: this announcement is not intended for your account.', 403);
            }
            if ((int) $myRec['is_read'] === 0) {
                $this->markAnnouncementRead($annId, $actorId);
            }
            $ann['is_read'] = 1;
            $ann['read_at'] = $myRec['read_at'] ?: date('Y-m-d H:i:s');
        } else {
            $rStmt = $pdo->prepare(
                'SELECT ar.user_id, ar.is_read, ar.read_at, ar.created_at, u.full_name, u.username, u.email, r.slug AS role
                 FROM announcement_recipients ar
                 INNER JOIN users u ON u.id = ar.user_id
                 INNER JOIN roles r ON r.id = u.role_id
                 WHERE ar.announcement_id = :aid
                 ORDER BY ar.is_read DESC, u.full_name ASC'
            );
            $rStmt->execute([':aid' => $annId]);
            $recs = $rStmt->fetchAll();
            $ann['recipients'] = $recs;
            $ann['total_recipients'] = count($recs);
            $ann['read_count'] = count(array_filter($recs, fn ($r) => (int) $r['is_read'] === 1));

            $logStmt = $pdo->prepare("SELECT * FROM communication_delivery_logs WHERE reference_type = 'announcement' AND reference_id = :aid ORDER BY id DESC LIMIT 100");
            $logStmt->execute([':aid' => $annId]);
            $ann['delivery_logs'] = $logStmt->fetchAll();
        }

        $attStmt = $pdo->prepare('SELECT id, original_name, mime_type, file_size_bytes, sha256_checksum FROM communication_attachments WHERE announcement_id = :aid');
        $attStmt->execute([':aid' => $annId]);
        $ann['attachments'] = $attStmt->fetchAll();

        return $ann;
    }

    public function listRecipientAnnouncements(int $userId, array $query = []): array
    {
        $this->processScheduledAnnouncements();
        $pdo = Database::connection();

        $where = [
            'ar.user_id = :uid',
            "a.status = 'Published'",
            '(a.expires_at IS NULL OR a.expires_at > NOW())',
        ];
        $params = [':uid' => $userId];

        if (!empty($query['unread_only'])) {
            $where[] = 'ar.is_read = 0';
        }

        $stmt = $pdo->prepare(
            'SELECT a.*, a.content AS body, a.target_audience AS audience, u.full_name AS publisher_name,
                    ar.is_read, ar.read_at
             FROM announcement_recipients ar
             INNER JOIN announcements a ON a.id = ar.announcement_id
             LEFT JOIN users u ON u.id = a.published_by
             WHERE ' . implode(' AND ', $where) . '
             ORDER BY a.is_pinned DESC, COALESCE(a.published_at, a.created_at) DESC, a.id DESC'
        );
        $stmt->execute($params);
        $rows = $stmt->fetchAll();

        $attStmt = $pdo->prepare('SELECT id, original_name, mime_type, file_size_bytes FROM communication_attachments WHERE announcement_id = :aid');
        foreach ($rows as &$r) {
            $r['is_read'] = (int) $r['is_read'];
            $attStmt->execute([':aid' => (int) $r['id']]);
            $r['attachments'] = $attStmt->fetchAll();
        }
        return $rows;
    }

    public function markAnnouncementRead(int $annId, int $userId): void
    {
        $pdo = Database::connection();
        $chk = $pdo->prepare('SELECT 1 FROM announcement_recipients WHERE announcement_id = :aid AND user_id = :uid LIMIT 1');
        $chk->execute([':aid' => $annId, ':uid' => $userId]);
        if (!$chk->fetchColumn()) {
            throw new RuntimeException('Forbidden: announcement is not addressed to your account.', 403);
        }
        $pdo->prepare('UPDATE announcement_recipients SET is_read = 1, read_at = COALESCE(read_at, NOW()) WHERE announcement_id = :aid AND user_id = :uid')
            ->execute([':aid' => $annId, ':uid' => $userId]);

        $pdo->prepare("UPDATE notifications SET is_read = 1, read_at = NOW() WHERE user_id = :uid AND related_type = 'announcement' AND related_id = :aid AND is_read = 0")
            ->execute([':uid' => $userId, ':aid' => $annId]);
    }

    public function updateAnnouncementStatus(int $annId, string $status, int $actorId, string $actorRole, string $ip): array
    {
        if (!in_array($status, ['Draft', 'Published', 'Pending', 'Archived'], true)) {
            throw new RuntimeException('Invalid announcement status.', 422);
        }
        $pdo = Database::connection();
        $stmt = $pdo->prepare('SELECT * FROM announcements WHERE id = :id LIMIT 1');
        $stmt->execute([':id' => $annId]);
        $ann = $stmt->fetch();
        if (!$ann) {
            throw new RuntimeException('Announcement not found.', 404);
        }

        $pdo->beginTransaction();
        try {
            $pdo->prepare("UPDATE announcements SET status = :st, published_at = IF(:st2 = 'Published', COALESCE(published_at, NOW()), published_at) WHERE id = :id")
                ->execute([':st' => $status, ':st2' => $status, ':id' => $annId]);
            if ($status === 'Published') {
                $existingRecs = $pdo->prepare('SELECT user_id FROM announcement_recipients WHERE announcement_id = :aid');
                $existingRecs->execute([':aid' => $annId]);
                $preIds = array_map('intval', $existingRecs->fetchAll(PDO::FETCH_COLUMN));
                $this->dispatchAnnouncementRecipients(
                    $pdo,
                    $annId,
                    (string) $ann['title'],
                    (string) $ann['content'],
                    (string) $ann['targeting_mode'],
                    $ann['target_role_id'] ? (int) $ann['target_role_id'] : null,
                    $preIds
                );
            }
            $pdo->commit();
        } catch (Throwable $e) {
            if ($pdo->inTransaction()) $pdo->rollBack();
            throw $e;
        }

        ActivityLogService::log($actorId, $actorRole, 'ANNOUNCEMENT_STATUS', "Changed announcement #{$annId} status to {$status}.", 'announcement', $annId, 'Completed', $ip);
        return $this->getAnnouncementDetails($annId, $actorId, true);
    }

    /**
     * Real DB Communication telemetry for Admin Dashboard & Analytics.
     */
    public function getCommunicationStats(int $adminUserId): array
    {
        $this->processScheduledAnnouncements();
        $pdo = Database::connection();

        $totalMessages = (int) $pdo->query('SELECT COUNT(*) FROM messages WHERE deleted_at IS NULL')->fetchColumn();

        $sentByAdmins = (int) $pdo->query(
            "SELECT COUNT(*) FROM messages m
             INNER JOIN users u ON u.id = m.sender_id
             INNER JOIN roles r ON r.id = u.role_id
             WHERE m.deleted_at IS NULL AND r.slug IN ('admin', 'super_admin')"
        )->fetchColumn();

        $receivedByAdmins = (int) $pdo->query(
            "SELECT COUNT(DISTINCT mr.message_id) FROM message_recipients mr
             INNER JOIN messages m ON m.id = mr.message_id
             INNER JOIN users u ON u.id = mr.recipient_id
             INNER JOIN roles r ON r.id = u.role_id
             WHERE m.deleted_at IS NULL AND r.slug IN ('admin', 'super_admin')"
        )->fetchColumn();

        $unreadStmt = $pdo->prepare(
            'SELECT COUNT(*) FROM message_recipients mr
             INNER JOIN messages m ON m.id = mr.message_id
             WHERE mr.recipient_id = :uid AND mr.is_read = 0 AND mr.deleted_by_recipient = 0 AND m.deleted_at IS NULL'
        );
        $unreadStmt->execute([':uid' => $adminUserId]);
        $unreadForMe = (int) $unreadStmt->fetchColumn();

        $totalUnreadSystem = (int) $pdo->query(
            'SELECT COUNT(*) FROM message_recipients mr
             INNER JOIN messages m ON m.id = mr.message_id
             WHERE mr.is_read = 0 AND mr.deleted_by_recipient = 0 AND m.deleted_at IS NULL'
        )->fetchColumn();

        $annStats = $pdo->query(
            "SELECT
                COUNT(*) AS total_announcements,
                SUM(CASE WHEN status = 'Published' THEN 1 ELSE 0 END) AS published_announcements,
                SUM(CASE WHEN status = 'Draft' THEN 1 ELSE 0 END) AS draft_announcements,
                SUM(CASE WHEN status = 'Pending' THEN 1 ELSE 0 END) AS scheduled_announcements
             FROM announcements"
        )->fetch() ?: [];

        $recStats = $pdo->query(
            'SELECT
                COUNT(*) AS total_announcement_deliveries,
                SUM(CASE WHEN is_read = 1 THEN 1 ELSE 0 END) AS read_announcement_deliveries
             FROM announcement_recipients'
        )->fetch() ?: [];

        $msgDelivery = $pdo->query(
            "SELECT
                COUNT(*) AS total_message_deliveries,
                SUM(CASE WHEN is_read = 1 THEN 1 ELSE 0 END) AS read_message_deliveries
             FROM message_recipients"
        )->fetch() ?: [];

        $recentLogs = $pdo->query(
            "SELECT cdl.id, cdl.channel, cdl.reference_type, cdl.reference_id, cdl.delivery_status, cdl.dispatched_at,
                    u.full_name AS recipient_name, u.email AS recipient_email, r.slug AS recipient_role
             FROM communication_delivery_logs cdl
             LEFT JOIN users u ON u.id = cdl.recipient_user_id
             LEFT JOIN roles r ON r.id = u.role_id
             ORDER BY cdl.id DESC LIMIT 12"
        )->fetchAll();

        return [
            'total_messages' => $totalMessages,
            'sent_messages' => $sentByAdmins,
            'received_messages' => $receivedByAdmins,
            'unread_messages' => $totalUnreadSystem,
            'my_unread_messages' => $unreadForMe,
            'total_announcements' => (int) ($annStats['total_announcements'] ?? 0),
            'published_announcements' => (int) ($annStats['published_announcements'] ?? 0),
            'draft_announcements' => (int) ($annStats['draft_announcements'] ?? 0),
            'scheduled_announcements' => (int) ($annStats['scheduled_announcements'] ?? 0),
            'message_deliveries_total' => (int) ($msgDelivery['total_message_deliveries'] ?? 0),
            'message_deliveries_read' => (int) ($msgDelivery['read_message_deliveries'] ?? 0),
            'announcement_deliveries_total' => (int) ($recStats['total_announcement_deliveries'] ?? 0),
            'announcement_deliveries_read' => (int) ($recStats['read_announcement_deliveries'] ?? 0),
            'recent_communication_activity' => $recentLogs,
        ];
    }

    private function dispatchAnnouncementRecipients(
        PDO $pdo,
        int $annId,
        string $title,
        string $body,
        string $targetingMode,
        ?int $targetRoleId,
        array $selectedUserIds
    ): int {
        $users = [];
        if (in_array($targetingMode, ['selected_students', 'selected_admins'], true) || !empty($selectedUserIds)) {
            if (empty($selectedUserIds)) {
                return 0;
            }
            $ph = implode(',', array_fill(0, count($selectedUserIds), '?'));
            $stmt = $pdo->prepare(
                "SELECT u.id, u.email, r.slug AS role
                 FROM users u INNER JOIN roles r ON r.id = u.role_id
                 WHERE u.id IN ({$ph}) AND u.deleted_at IS NULL AND u.account_status = 'Active'"
            );
            $stmt->execute($selectedUserIds);
            $users = $stmt->fetchAll();
        } else {
            $roleSql = match ($targetingMode) {
                'all_admins' => "r.slug IN ('admin', 'super_admin')",
                'instructors' => "r.slug = 'instructor'",
                'all_users' => '1=1',
                'custom_role' => $targetRoleId ? 'u.role_id = ' . $targetRoleId : '1=0',
                default => "r.slug = 'student'",
            };
            $users = $pdo->query(
                "SELECT u.id, u.email, r.slug AS role
                 FROM users u INNER JOIN roles r ON r.id = u.role_id
                 WHERE u.deleted_at IS NULL AND u.account_status = 'Active' AND {$roleSql}"
            )->fetchAll();
        }

        $insRec = $pdo->prepare('INSERT IGNORE INTO announcement_recipients (announcement_id, user_id, is_read) VALUES (:aid, :uid, 0)');
        $chkLog = $pdo->prepare("SELECT 1 FROM communication_delivery_logs WHERE reference_type = 'announcement' AND reference_id = :aid AND recipient_user_id = :uid LIMIT 1");
        $insLog = $pdo->prepare(
            "INSERT INTO communication_delivery_logs (channel, reference_type, reference_id, recipient_user_id, recipient_address, delivery_status, dispatched_at)
             VALUES ('announcement', 'announcement', :aid, :uid, :addr, 'delivered', NOW())"
        );

        $snippet = mb_strimwidth($body, 0, 140, '...');
        $count = 0;

        foreach ($users as $u) {
            $uid = (int) $u['id'];
            $insRec->execute([':aid' => $annId, ':uid' => $uid]);
            $chkLog->execute([':aid' => $annId, ':uid' => $uid]);
            if (!$chkLog->fetchColumn()) {
                $insLog->execute([':aid' => $annId, ':uid' => $uid, ':addr' => (string) $u['email']]);
            }

            $link = in_array((string) $u['role'], ['admin', 'super_admin'], true)
                ? "/professional/announcements?highlight={$annId}"
                : "/student/notifications?announcement={$annId}";

            $this->createDeduplicatedNotification(
                $pdo,
                $uid,
                'user',
                "Announcement: {$title}",
                $snippet,
                'announcement',
                'announcement',
                $annId,
                $link
            );
            $count++;
        }

        return $count;
    }

    private function createDeduplicatedNotification(
        PDO $pdo,
        int $userId,
        string $target,
        string $title,
        string $message,
        string $type,
        string $relatedType,
        int $relatedId,
        string $linkUrl
    ): void {
        $dup = $pdo->prepare(
            'SELECT id FROM notifications WHERE user_id = :uid AND related_type = :rt AND related_id = :rid LIMIT 1'
        );
        $dup->execute([':uid' => $userId, ':rt' => $relatedType, ':rid' => $relatedId]);
        if ($dup->fetchColumn()) {
            return;
        }

        $pdo->prepare(
            'INSERT INTO notifications (user_id, target, title, message, notification_type, related_type, related_id, link_url, is_read)
             VALUES (:uid, :tg, :ti, :msg, :nt, :rt, :rid, :lnk, 0)'
        )->execute([
            ':uid' => $userId,
            ':tg' => $target,
            ':ti' => substr($title, 0, 200),
            ':msg' => $message,
            ':nt' => $type,
            ':rt' => $relatedType,
            ':rid' => $relatedId,
            ':lnk' => $linkUrl,
        ]);
    }

    private function resolveRecipientIds(PDO $pdo, array $input, int $senderId): array
    {
        $ids = $this->parseIdList($input['recipient_ids'] ?? $input['recipient_id'] ?? []);
        if (!empty($ids)) {
            return array_values(array_filter($ids, fn ($id) => $id > 0 && $id !== $senderId));
        }

        // Backward compatible string lookup by exact email, username, or student_id
        $rawRecipient = trim((string) ($input['recipient'] ?? ''));
        if ($rawRecipient !== '') {
            if (ctype_digit($rawRecipient) && (int) $rawRecipient !== $senderId) {
                return [(int) $rawRecipient];
            }
            $rStmt = $pdo->prepare(
                "SELECT id FROM users
                 WHERE (LOWER(email) = :e OR LOWER(username) = :u OR LOWER(student_id) = :s)
                   AND deleted_at IS NULL AND account_status = 'Active' AND id <> :sid
                 LIMIT 1"
            );
            $low = strtolower($rawRecipient);
            $rStmt->execute([':e' => $low, ':u' => $low, ':s' => $low, ':sid' => $senderId]);
            $found = $rStmt->fetchColumn();
            if ($found) {
                return [(int) $found];
            }
        }
        return [];
    }

    private function parseIdList(mixed $raw): array
    {
        if (is_int($raw) || (is_string($raw) && ctype_digit(trim($raw)))) {
            $v = (int) trim((string) $raw);
            return $v > 0 ? [$v] : [];
        }
        if (is_string($raw)) {
            $trimmed = trim($raw);
            if ($trimmed === '') return [];
            $decoded = json_decode($trimmed, true);
            if (is_array($decoded)) {
                $raw = $decoded;
            } else {
                $raw = explode(',', $trimmed);
            }
        }
        if (!is_array($raw)) {
            return [];
        }
        $out = [];
        foreach ($raw as $item) {
            $val = (int) $item;
            if ($val > 0) {
                $out[$val] = $val;
            }
        }
        return array_values($out);
    }

    private function normalizeUploadedFiles(array $rawFiles): array
    {
        $out = [];
        foreach (['attachment', 'attachments', 'file', 'files'] as $key) {
            if (!isset($rawFiles[$key])) {
                continue;
            }
            $entry = $rawFiles[$key];
            if (isset($entry['name']) && is_array($entry['name'])) {
                foreach ($entry['name'] as $idx => $name) {
                    if (($entry['error'][$idx] ?? UPLOAD_ERR_NO_FILE) === UPLOAD_ERR_NO_FILE) {
                        continue;
                    }
                    $out[] = [
                        'name' => $name,
                        'type' => $entry['type'][$idx] ?? '',
                        'tmp_name' => $entry['tmp_name'][$idx] ?? '',
                        'error' => $entry['error'][$idx] ?? UPLOAD_ERR_NO_FILE,
                        'size' => $entry['size'][$idx] ?? 0,
                    ];
                }
            } elseif (isset($entry['error']) && $entry['error'] !== UPLOAD_ERR_NO_FILE) {
                $out[] = $entry;
            }
        }
        return $out;
    }

    private function storeAttachmentFile(array $file): array
    {
        if (!isset($file['error']) || $file['error'] !== UPLOAD_ERR_OK) {
            throw new RuntimeException('Attachment upload failed.', 422);
        }
        $maxBytes = (int) Env::get('UPLOAD_MAX_BYTES', 5242880);
        $size = (int) ($file['size'] ?? 0);
        if ($size <= 0 || $size > $maxBytes) {
            throw new RuntimeException('Attachment exceeds the maximum allowed upload size.', 422);
        }
        $tmpPath = (string) ($file['tmp_name'] ?? '');
        if (!is_uploaded_file($tmpPath) && !is_file($tmpPath)) {
            throw new RuntimeException('Invalid attachment upload source.', 400);
        }

        $origName = basename((string) ($file['name'] ?? 'attachment'));
        if (preg_match('/\.(php\d*|phtml|phar|exe|sh|bat|cmd|js|mjs|html|htm|svg)$/i', $origName)) {
            throw new RuntimeException('Executable or script attachments are strictly prohibited.', 422);
        }

        $finfo = finfo_open(FILEINFO_MIME_TYPE);
        $mime = $finfo ? finfo_file($finfo, $tmpPath) : null;
        unset($finfo);

        if (!$mime || !isset(self::ALLOWED_ATTACHMENT_MIMES[$mime])) {
            throw new RuntimeException('Unsupported or unsafe attachment file type (' . ($mime ?: 'unknown') . ').', 422);
        }

        $root = self::attachmentsRoot();
        if (!is_dir($root) && !mkdir($root, 0750, true) && !is_dir($root)) {
            throw new RuntimeException('Unable to prepare protected attachment storage.', 500);
        }

        $ext = self::ALLOWED_ATTACHMENT_MIMES[$mime];
        $storedName = bin2hex(random_bytes(16)) . '.' . $ext;
        $destPath = $root . DIRECTORY_SEPARATOR . $storedName;

        $moved = is_uploaded_file($tmpPath)
            ? move_uploaded_file($tmpPath, $destPath)
            : rename($tmpPath, $destPath);
        if (!$moved) {
            throw new RuntimeException('Failed saving attachment securely.', 500);
        }

        return [
            'original_name' => Security::cleanString($origName) ?: $storedName,
            'stored_name' => $storedName,
            'relative_path' => 'storage/communication_attachments/' . $storedName,
            'abs_path' => $destPath,
            'mime_type' => $mime,
            'size_bytes' => (int) filesize($destPath),
            'sha256' => hash_file('sha256', $destPath) ?: '',
        ];
    }

    private function normalizeDatetime(mixed $val): ?string
    {
        $str = trim((string) ($val ?? ''));
        if ($str === '') {
            return null;
        }
        $str = str_replace('T', ' ', $str);
        if (strlen($str) === 16) {
            $str .= ':00';
        }
        $ts = strtotime($str);
        return $ts !== false ? date('Y-m-d H:i:s', $ts) : null;
    }
}
