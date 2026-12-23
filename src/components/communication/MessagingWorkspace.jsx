import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Check,
  CheckCheck,
  Download,
  Edit3,
  Inbox,
  LogOut,
  MessageSquare,
  Paperclip,
  Plus,
  Radio,
  Search,
  Send,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import ConfirmDialog from '../common/ConfirmDialog';
import EmptyState from '../common/EmptyState';
import ErrorBanner from '../common/ErrorBanner';
import LoadingScreen, { Spinner } from '../common/LoadingScreen';
import Modal from '../common/Modal';
import { FormInput, FormTextarea } from '../forms/FormControls';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import notificationService from '../../services/notificationService';
import {
  extractApiError,
  formatDateTime,
  getInitials,
  normalizeArrayResponse,
  resolveMediaUrl,
} from '../../utils/formatters';

export default function MessagingWorkspace({
  initialConversationId = null,
  isAdminPortal = false,
  onOpenGroupManager = null,
}) {
  const { user, hasPermission } = useAuth();
  const { toast } = useToast();

  const canManageGroups = isAdminPortal && hasPermission('communication.manage');

  const [box, setBox] = useState('all');
  const [search, setSearch] = useState('');
  const [conversations, setConversations] = useState([]);
  const [activeConvId, setActiveConvId] = useState(
    initialConversationId ? Number(initialConversationId) : null
  );
  const [activeConv, setActiveConv] = useState(null);
  const [loadingList, setLoadingList] = useState(true);
  const [loadingThread, setLoadingThread] = useState(false);
  const [threadError, setThreadError] = useState('');
  const [error, setError] = useState('');
  const [liveConnected, setLiveConnected] = useState(true);
  const [showMembersPanel, setShowMembersPanel] = useState(false);
  const [toAdminMode, setToAdminMode] = useState(false);

  const sinceRef = useRef('');
  const activeMessagesRef = useRef([]);
  const activeConvIdRef = useRef(activeConvId);
  const lastErrorToastRef = useRef({ msg: '', at: 0 });

  const showErrorOnce = useCallback(
    (msg) => {
      const now = Date.now();
      if (lastErrorToastRef.current.msg === msg && now - lastErrorToastRef.current.at < 8000) {
        return;
      }
      lastErrorToastRef.current = { msg, at: now };
      toast.error(msg);
    },
    [toast]
  );

  useEffect(() => {
    activeConvIdRef.current = activeConvId;
  }, [activeConvId]);

  useEffect(() => {
    if (initialConversationId) {
      setActiveConvId(Number(initialConversationId));
    }
  }, [initialConversationId]);

  useEffect(() => {
    activeMessagesRef.current = activeConv?.messages || [];
  }, [activeConv]);

  // Reply state & duplicate submission guards
  const [replyBody, setReplyBody] = useState('');
  const [replyFiles, setReplyFiles] = useState([]);
  const [sendingReply, setSendingReply] = useState(false);
  const sendInFlightRef = useRef(false);

  // Edit / Delete Message state
  const [editingMsg, setEditingMsg] = useState(null);
  const [editBody, setEditBody] = useState('');
  const [savingEdit, setSavingEdit] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deletingMsg, setDeletingMsg] = useState(false);

  // Compose modal state
  const [composeOpen, setComposeOpen] = useState(false);
  const [recipientsList, setRecipientsList] = useState([]);
  const [recipientSearch, setRecipientSearch] = useState('');
  const [selectedIds, setSelectedIds] = useState([]);
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [composeFiles, setComposeFiles] = useState([]);
  const [sendingNew, setSendingNew] = useState(false);

  const loadConversations = useCallback(async () => {
    setLoadingList(true);
    setError('');
    try {
      const res = await notificationService.getConversations({
        box,
        ...(search.trim() ? { search: search.trim() } : {}),
      });
      const list = normalizeArrayResponse(res, ['conversations', 'items', 'data']);
      setConversations(list);
      const currentId = activeConvIdRef.current;
      const stillValid = currentId && list.some((c) => Number(c.id) === Number(currentId));
      if (!stillValid) {
        if (list.length > 0) {
          setActiveConvId(list[0].id);
        } else {
          setActiveConvId(null);
          setActiveConv(null);
          setThreadError('');
        }
      }
    } catch (err) {
      setError(extractApiError(err, 'Unable to load conversations.'));
    } finally {
      setLoadingList(false);
    }
  }, [box, search]);

  const loadThread = useCallback(
    async (convId) => {
      if (!convId) {
        setActiveConv(null);
        setThreadError('');
        setLoadingThread(false);
        return;
      }
      setLoadingThread(true);
      setThreadError('');
      try {
        const res = await notificationService.getConversation(convId);
        const conv = res.data?.data || res.data;
        setActiveConv(conv);
        setConversations((prev) =>
          prev.map((c) => (Number(c.id) === Number(convId) ? { ...c, unread_count: 0 } : c))
        );
      } catch (err) {
        const status = err?.response?.status;
        const msg = extractApiError(err, 'Failed loading conversation thread.');
        setActiveConv(null);
        setThreadError(msg);
        showErrorOnce(msg);
        if (status === 403 || status === 404) {
          setConversations((prev) => {
            const next = prev.filter((c) => Number(c.id) !== Number(convId));
            return next;
          });
        }
      } finally {
        setLoadingThread(false);
      }
    },
    [showErrorOnce]
  );

  useEffect(() => {
    loadConversations();
  }, [loadConversations]);

  useEffect(() => {
    if (activeConvId) {
      loadThread(activeConvId);
    }
  }, [activeConvId, loadThread]);

  // Real-time Delta Polling (every 3.5 seconds while mounted & tab visible; stops cleanly on unmount)
  useEffect(() => {
    let active = true;
    const poll = async () => {
      if (!active || document.hidden) return;
      try {
        const currentMsgs = activeMessagesRef.current;
        const lastMsgId =
          currentMsgs.length > 0 ? Math.max(...currentMsgs.map((m) => Number(m.id || 0))) : 0;

        const res = await notificationService.syncRealtime({
          since: sinceRef.current || undefined,
          active_conversation_id: activeConvId || undefined,
          after_message_id: lastMsgId || 0,
          box,
          search: search.trim() || undefined,
          mark_read: 1,
        });
        if (!active) return;

        const payload = res.data?.data || res.data || {};
        if (payload.server_time) {
          sinceRef.current = payload.server_time;
        }
        setLiveConnected(true);

        if (Array.isArray(payload.conversations)) {
          setConversations(payload.conversations);
        }

        const delta = payload.active_delta;
        if (delta?.revoked_or_inactive) {
          setActiveConv(null);
          setActiveConvId(null);
          return;
        }

        if (delta && activeConvId) {
          setActiveConv((prev) => {
            if (!prev || Number(prev.id) !== Number(activeConvId)) return prev;
            const existingMap = new Map((prev.messages || []).map((m) => [Number(m.id), m]));

            // Merge new, edited, or soft-deleted messages without duplicating
            (delta.delta_messages || []).forEach((dm) => {
              const id = Number(dm.id);
              if (dm.deleted_at) {
                existingMap.delete(id);
              } else {
                existingMap.set(id, dm);
              }
            });

            // Apply live read receipt flips on sent messages
            (delta.updated_receipts || []).forEach((ur) => {
              const msg = existingMap.get(Number(ur.message_id));
              if (msg && Array.isArray(msg.recipients)) {
                msg.recipients = msg.recipients.map((r) =>
                  Number(r.recipient_id) === Number(ur.recipient_id)
                    ? { ...r, is_read: ur.is_read, read_at: ur.read_at, delivery_status: ur.delivery_status }
                    : r
                );
              }
            });

            const mergedMessages = Array.from(existingMap.values()).sort(
              (a, b) => Number(a.id) - Number(b.id)
            );
            return {
              ...prev,
              ...(delta.conversation || {}),
              messages: mergedMessages,
            };
          });
        }
      } catch {
        if (active) setLiveConnected(false);
      }
    };

    const timer = setInterval(poll, 3500);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [activeConvId, box, search]);

  const openComposeModal = async () => {
    setComposeOpen(true);
    setSelectedIds([]);
    setToAdminMode(false);
    try {
      const res = await notificationService.getMessageRecipients();
      setRecipientsList(normalizeArrayResponse(res, ['recipients', 'items', 'data']));
    } catch (err) {
      showErrorOnce(extractApiError(err, 'Unable to load available recipients.'));
    }
  };

  const startDirectWithPeer = (peer) => {
    setShowMembersPanel(false);
    setComposeOpen(true);
    setToAdminMode(false);
    setSelectedIds([Number(peer.id)]);
    setSubject(`Private Message — ${peer.full_name}`);
    setRecipientsList((prev) =>
      prev.some((r) => Number(r.id) === Number(peer.id)) ? prev : [peer, ...prev]
    );
  };

  const selectRecipient = (id) => {
    setToAdminMode(false);
    // Students can ONLY send 1-to-1 direct messages to authorized admins/instructors/group peers
    if (!canManageGroups) {
      setSelectedIds([id]);
      return;
    }
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleSendNew = async (e) => {
    e.preventDefault();
    if (sendInFlightRef.current) return;
    if (!toAdminMode && selectedIds.length === 0) {
      toast.error('Select a recipient or Administration Team.');
      return;
    }
    sendInFlightRef.current = true;
    setSendingNew(true);
    try {
      const fd = new FormData();
      if (toAdminMode && !canManageGroups) {
        fd.append('to_admin', '1');
        fd.append('conversation_type', 'support');
      } else {
        fd.append('recipient_ids', JSON.stringify(selectedIds));
      }
      fd.append('subject', subject);
      fd.append('body', body);
      fd.append('idempotency_key', `msg-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`);
      composeFiles.forEach((file) => fd.append('attachments[]', file));

      const res = await notificationService.sendMessage(fd);
      const sent = res.data?.data || res.data;
      toast.success(
        sent.duplicate_prevented
          ? 'Duplicate message request prevented.'
          : toAdminMode
          ? 'Message delivered to the Administration Team inbox.'
          : `Delivered to ${sent.delivered_count || selectedIds.length} recipient(s).`
      );
      setComposeOpen(false);
      setSelectedIds([]);
      setToAdminMode(false);
      setSubject('');
      setBody('');
      setComposeFiles([]);
      setActiveConvId(sent.conversation_id);
      await loadConversations();
      if (sent.conversation_id) {
        await loadThread(sent.conversation_id);
      }
    } catch (err) {
      showErrorOnce(extractApiError(err, 'Failed to deliver message.'));
    } finally {
      setSendingNew(false);
      sendInFlightRef.current = false;
    }
  };

  const handleSendReply = async (e) => {
    e.preventDefault();
    if (sendInFlightRef.current || !activeConvId) return;
    if (!replyBody.trim() && replyFiles.length === 0) {
      toast.error('Enter a reply or attach a file.');
      return;
    }
    sendInFlightRef.current = true;
    setSendingReply(true);
    try {
      const fd = new FormData();
      fd.append('conversation_id', String(activeConvId));
      fd.append('body', replyBody);
      fd.append('idempotency_key', `rpl-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`);
      replyFiles.forEach((f) => fd.append('attachments[]', f));

      const res = await notificationService.sendMessage(fd);
      const sent = res.data?.data || res.data;
      toast.success(
        sent.duplicate_prevented
          ? 'Duplicate reply prevented.'
          : `Reply delivered to ${sent.delivered_count || 1} recipient(s).`
      );
      setReplyBody('');
      setReplyFiles([]);
      await loadThread(activeConvId);
      await loadConversations();
    } catch (err) {
      toast.error(extractApiError(err, 'Failed sending reply.'));
    } finally {
      setSendingReply(false);
      sendInFlightRef.current = false;
    }
  };

  const handleSaveEdit = async (e) => {
    e.preventDefault();
    if (!editingMsg) return;
    setSavingEdit(true);
    try {
      const isMine = Number(editingMsg.sender_id) === Number(user?.id);
      if (canManageGroups && !isMine) {
        await notificationService.adminEditMessage(editingMsg.id, editBody);
      } else {
        await notificationService.editMessage(editingMsg.id, editBody);
      }
      toast.success('Message updated.');
      setEditingMsg(null);
      setEditBody('');
      await loadThread(activeConvId);
      await loadConversations();
    } catch (err) {
      toast.error(extractApiError(err, 'Unable to edit message.'));
    } finally {
      setSavingEdit(false);
    }
  };

  const handleDeleteMessage = async () => {
    if (!deleteTarget) return;
    setDeletingMsg(true);
    try {
      const isMine = Number(deleteTarget.sender_id) === Number(user?.id);
      if (canManageGroups && !isMine) {
        await notificationService.adminDeleteMessage(deleteTarget.id, false, 'Moderated by admin');
      } else {
        await notificationService.deleteMessage(deleteTarget.id, 'Deleted by user');
      }
      toast.success('Message deleted.');
      setDeleteTarget(null);
      await loadThread(activeConvId);
      await loadConversations();
    } catch (err) {
      toast.error(extractApiError(err, 'Unable to delete message.'));
    } finally {
      setDeletingMsg(false);
    }
  };

  const handleLeaveGroup = async () => {
    if (!activeConvId) return;
    try {
      await notificationService.leaveGroup(activeConvId);
      toast.success('Left group conversation.');
      setActiveConvId(null);
      setActiveConv(null);
      await loadConversations();
    } catch (err) {
      toast.error(extractApiError(err));
    }
  };

  const handleDownloadAttachment = async (att) => {
    try {
      const res = await notificationService.downloadAttachment(att.id);
      const url = URL.createObjectURL(new Blob([res.data]));
      const a = document.createElement('a');
      a.href = url;
      a.download = att.original_name || `attachment-${att.id}`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      toast.error(extractApiError(err, 'Unable to download attachment.'));
    }
  };

  const totalUnread = conversations.reduce((sum, c) => sum + Number(c.unread_count || 0), 0);
  const filteredRecipients = recipientsList.filter((r) => {
    const q = recipientSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      String(r.full_name || '').toLowerCase().includes(q) ||
      String(r.email || '').toLowerCase().includes(q) ||
      String(r.username || '').toLowerCase().includes(q) ||
      String(r.student_id || '').toLowerCase().includes(q)
    );
  });

  const renderConvAvatar = (conv) => {
    const imgUrl = resolveMediaUrl(conv?.avatar_path);
    if (imgUrl) {
      return (
        <img
          src={imgUrl}
          alt={conv.title || 'Group'}
          className="w-9 h-9 rounded-lg object-cover border border-slate-200 dark:border-slate-700 shrink-0"
        />
      );
    }
    return (
      <div className="w-9 h-9 rounded-lg bg-[#F97316]/15 text-[#F97316] font-bold text-xs flex items-center justify-center shrink-0">
        {conv?.conversation_type === 'group' ? (
          <Users className="w-4 h-4" />
        ) : (
          getInitials(conv?.display_peer || conv?.title)
        )}
      </div>
    );
  };

  return (
    <div className="space-y-4">
      {error && <ErrorBanner message={error} onRetry={loadConversations} />}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 min-h-[560px]">
        {/* Left Conversation Sidebar */}
        <div className="lg:col-span-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex flex-col overflow-hidden">
          <div className="p-4 border-b border-slate-200 dark:border-slate-800 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 font-bold text-sm">
                <Inbox className="w-4 h-4 text-[#DC2626]" />
                Conversations
                {totalUnread > 0 && (
                  <span className="px-2 py-0.5 rounded-full bg-[#DC2626] text-white text-[10px] font-bold">
                    {totalUnread} unread
                  </span>
                )}
              </div>
              <div className="flex items-center gap-1.5">
                {canManageGroups && onOpenGroupManager && (
                  <button
                    type="button"
                    onClick={onOpenGroupManager}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 hover:border-[#F97316] text-xs font-semibold"
                    title="Manage Groups"
                  >
                    <Users className="w-3.5 h-3.5 text-[#F97316]" /> Groups
                  </button>
                )}
                <button
                  type="button"
                  onClick={openComposeModal}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#DC2626] hover:bg-red-700 text-white text-xs font-semibold"
                >
                  <Plus className="w-3.5 h-3.5" /> New
                </button>
              </div>
            </div>

            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search person, group, or message..."
                className="w-full pl-8 pr-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent text-xs"
              />
            </div>

            <div className="grid grid-cols-4 gap-1 text-[11px] font-semibold">
              {[
                ['all', 'All'],
                ['inbox', 'Inbox'],
                ['sent', 'Sent'],
                ['unread', 'Unread'],
              ].map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setBox(id)}
                  className={`py-1.5 rounded-lg transition-colors ${
                    box === id
                      ? 'bg-[#DC2626] text-white'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex-1 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800 max-h-[480px]">
            {loadingList ? (
              <div className="p-6 text-center">
                <Spinner size="md" />
              </div>
            ) : conversations.length === 0 ? (
              <div className="p-6">
                <EmptyState
                  icon={MessageSquare}
                  title="No conversations"
                  description="Click New to send a direct message."
                />
              </div>
            ) : (
              conversations.map((conv) => {
                const isActive = Number(conv.id) === Number(activeConvId);
                const unread = Number(conv.unread_count || 0) > 0;
                return (
                  <button
                    key={conv.id}
                    type="button"
                    onClick={() => setActiveConvId(conv.id)}
                    className={`w-full text-left p-4 transition-colors hover:bg-slate-50 dark:hover:bg-slate-800/50 ${
                      isActive ? 'bg-red-50/70 dark:bg-red-950/30 border-l-4 border-[#DC2626]' : ''
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        {renderConvAvatar(conv)}
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-[#1E293B] dark:text-white truncate">
                            {conv.conversation_type === 'group'
                              ? conv.title
                              : conv.display_peer || conv.title}
                          </p>
                          <p className="text-[11px] font-semibold text-[#F97316] truncate">
                            {conv.conversation_type === 'group'
                              ? `Group • ${(conv.participants || []).length} members`
                              : conv.title || 'Direct Conversation'}
                          </p>
                        </div>
                      </div>
                      {unread && (
                        <span className="px-1.5 py-0.5 rounded-full bg-[#DC2626] text-white text-[10px] font-bold shrink-0">
                          {conv.unread_count}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-1.5">
                      {conv.last_message_preview || 'No messages yet'}
                    </p>
                    <p className="text-[10px] text-slate-400 mt-1">
                      {formatDateTime(conv.last_message_at || conv.created_at)}
                    </p>
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Right Conversation Thread & Reply Composer */}
        <div className="lg:col-span-8 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex flex-col overflow-hidden">
          {!activeConvId ? (
            <div className="flex-1 flex items-center justify-center p-8">
              <EmptyState
                icon={MessageSquare}
                title="Select a conversation"
                description="Choose a conversation on the left or click New to start messaging."
              />
            </div>
          ) : loadingThread && !activeConv ? (
            <div className="flex-1 flex items-center justify-center p-8">
              <LoadingScreen message="Loading messages..." />
            </div>
          ) : threadError && !activeConv ? (
            <div className="flex-1 flex items-center justify-center p-8">
              <div className="max-w-md w-full space-y-4">
                <ErrorBanner
                  message={threadError}
                  onRetry={() => activeConvId && loadThread(activeConvId)}
                />
                <div className="text-center">
                  <button
                    type="button"
                    onClick={() => {
                      setThreadError('');
                      setActiveConvId(conversations[0]?.id || null);
                    }}
                    className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold hover:border-[#DC2626]"
                  >
                    Return to Conversations
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <>
              {/* Thread Header */}
              <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 bg-slate-50/70 dark:bg-slate-900">
                <div className="flex items-center gap-3 min-w-0">
                  {renderConvAvatar(activeConv)}
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <h3 className="font-bold text-sm text-[#1E293B] dark:text-white truncate">
                        {activeConv?.title || 'Conversation'}
                      </h3>
                      {activeConv?.conversation_type === 'support' && (
                        <span className="px-2 py-0.5 rounded-full bg-orange-100 dark:bg-orange-950/60 text-[#F97316] text-[10px] font-bold shrink-0">
                          Admin Inbox
                        </span>
                      )}
                    </div>
                    {activeConv?.description && (
                      <p className="text-[11px] text-slate-500 truncate">{activeConv.description}</p>
                    )}
                    <div className="flex flex-wrap items-center gap-1.5 mt-1">
                      {activeConv?.conversation_type === 'group' && (
                        <button
                          type="button"
                          onClick={() => setShowMembersPanel((s) => !s)}
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-red-50 dark:bg-red-950/50 text-[#DC2626] text-[10px] font-semibold hover:bg-red-100"
                        >
                          <Users className="w-3 h-3" />
                          {showMembersPanel ? 'Hide' : 'View'} {(activeConv?.participants || []).length} Members
                        </button>
                      )}
                      {(activeConv?.participants || []).slice(0, 5).map((p) => (
                        <span
                          key={p.id}
                          className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-slate-200/80 dark:bg-slate-800 text-slate-700 dark:text-slate-300"
                        >
                          {p.full_name} ({String(p.role).replace('_', ' ')})
                        </span>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <span
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold ${
                      liveConnected
                        ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300'
                        : 'bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300'
                    }`}
                  >
                    <Radio className="w-3 h-3" /> {liveConnected ? 'LIVE' : 'SYNCING'}
                  </span>
                  <span className="text-[11px] font-semibold uppercase px-2.5 py-0.5 rounded-full bg-[#FACC15]/20 text-yellow-800 dark:text-[#FACC15]">
                    {activeConv?.conversation_type || 'direct'}
                  </span>
                  {activeConv?.conversation_type === 'group' &&
                    Number(activeConv?.allow_member_leave) === 1 &&
                    Number(activeConv?.created_by) !== Number(user?.id) && (
                      <button
                        type="button"
                        onClick={handleLeaveGroup}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-red-200 dark:border-red-800 text-[11px] font-semibold text-[#DC2626]"
                      >
                        <LogOut className="w-3 h-3" /> Leave
                      </button>
                    )}
                </div>
              </div>

              {/* Group Members Quick Drawer (with Student-to-Student private Message button) */}
              {showMembersPanel && activeConv?.conversation_type === 'group' && (
                <div className="px-5 py-3 border-b border-slate-200 dark:border-slate-800 bg-slate-50/90 dark:bg-slate-950/60 max-h-48 overflow-y-auto">
                  <div className="flex items-center justify-between mb-2">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                      Group Members ({(activeConv?.participants || []).length})
                    </p>
                    <button
                      type="button"
                      onClick={() => setShowMembersPanel(false)}
                      className="text-xs text-slate-400 hover:text-red-600"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {(activeConv?.participants || []).map((m) => {
                      const isSelf = Number(m.id) === Number(user?.id);
                      return (
                        <div
                          key={m.id}
                          className="flex items-center justify-between gap-2 p-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            {m.profile_image ? (
                              <img
                                src={resolveMediaUrl(m.profile_image)}
                                alt={m.full_name}
                                className="w-7 h-7 rounded-full object-cover shrink-0"
                              />
                            ) : (
                              <span className="w-7 h-7 rounded-full bg-red-100 dark:bg-red-950 text-[#DC2626] text-[10px] font-bold flex items-center justify-center shrink-0">
                                {getInitials(m.full_name)}
                              </span>
                            )}
                            <div className="min-w-0">
                              <p className="text-xs font-semibold truncate">{m.full_name}</p>
                              <p className="text-[10px] text-[#F97316] capitalize">
                                {m.participant_role || m.role}
                              </p>
                            </div>
                          </div>
                          {!isSelf && (
                            <button
                              type="button"
                              onClick={() => startDirectWithPeer(m)}
                              className="px-2 py-1 rounded-lg bg-[#DC2626] text-white text-[10px] font-semibold hover:bg-red-700 shrink-0"
                            >
                              Message
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Message List */}
              <div className="flex-1 overflow-y-auto p-5 space-y-4 max-h-[380px]">
                {(activeConv?.messages || []).length === 0 ? (
                  <p className="text-center text-xs text-slate-400 py-8">
                    No messages in this conversation yet. Send the first message below!
                  </p>
                ) : (
                  (activeConv?.messages || []).map((m) => {
                    const mine = Number(m.sender_id) === Number(user?.id);
                    const canModify = mine || canManageGroups;
                    const allRead =
                      Array.isArray(m.recipients) &&
                      m.recipients.length > 0 &&
                      m.recipients.every((r) => Number(r.is_read) === 1);

                    return (
                      <div
                        key={m.id}
                        className={`flex flex-col ${mine ? 'items-end' : 'items-start'}`}
                      >
                        <div
                          className={`group max-w-[85%] rounded-2xl px-4 py-3 text-sm space-y-1.5 ${
                            mine
                              ? 'bg-[#DC2626] text-white rounded-br-xs'
                              : 'bg-slate-100 dark:bg-slate-800 text-[#1E293B] dark:text-slate-100 rounded-bl-xs'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-4 text-[11px] opacity-85">
                            <span className="font-bold">
                              {mine ? 'You' : `${m.sender_name} (${m.sender_role})`}
                            </span>
                            <div className="flex items-center gap-2">
                              <span>
                                {formatDateTime(m.created_at)}
                                {m.edited_at ? ' (edited)' : ''}
                              </span>
                              {canModify && (
                                <span className="inline-flex items-center gap-1 opacity-80 group-hover:opacity-100">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setEditingMsg(m);
                                      setEditBody(m.message_content || m.body || '');
                                    }}
                                    className="hover:underline"
                                    title="Edit message"
                                  >
                                    <Edit3 className="w-3 h-3" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setDeleteTarget(m)}
                                    className="hover:underline"
                                    title="Delete message"
                                  >
                                    <Trash2 className="w-3 h-3" />
                                  </button>
                                </span>
                              )}
                            </div>
                          </div>

                          {editingMsg?.id === m.id ? (
                            <form onSubmit={handleSaveEdit} className="space-y-2 pt-1">
                              <input
                                value={editBody}
                                onChange={(e) => setEditBody(e.target.value)}
                                className="w-full px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-900 text-[#1E293B] dark:text-white text-xs border border-slate-300 dark:border-slate-700"
                              />
                              <div className="flex justify-end gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => setEditingMsg(null)}
                                  className="px-2 py-1 rounded text-[11px] bg-black/20"
                                >
                                  <X className="w-3 h-3" />
                                </button>
                                <button
                                  type="submit"
                                  disabled={savingEdit}
                                  className="px-2.5 py-1 rounded text-[11px] font-bold bg-black/30"
                                >
                                  {savingEdit ? 'Saving...' : 'Save'}
                                </button>
                              </div>
                            </form>
                          ) : (
                            <p className="whitespace-pre-line leading-relaxed">
                              {m.message_content || m.body}
                            </p>
                          )}

                          {Array.isArray(m.attachments) && m.attachments.length > 0 && (
                            <div className="pt-1.5 space-y-1">
                              {m.attachments.map((att) => (
                                <button
                                  key={att.id}
                                  type="button"
                                  onClick={() => handleDownloadAttachment(att)}
                                  className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-semibold ${
                                    mine
                                      ? 'bg-red-800/70 hover:bg-red-900 text-white'
                                      : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-[#F97316]'
                                  }`}
                                >
                                  <Download className="w-3.5 h-3.5" />
                                  {att.original_name}
                                </button>
                              ))}
                            </div>
                          )}
                        </div>

                        {mine && m.recipients?.length > 0 && (
                          <div className="flex items-center gap-1 text-[10px] text-slate-400 mt-1 px-1">
                            {allRead ? (
                              <>
                                <CheckCheck className="w-3 h-3 text-emerald-500" />
                                Read by {m.recipients.map((r) => r.full_name).join(', ')}
                              </>
                            ) : (
                              <>
                                <Check className="w-3 h-3 text-[#F97316]" />
                                Delivered to {m.recipients.map((r) => r.full_name).join(', ')}
                              </>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })
                )}
              </div>

              {/* Reply Bar */}
              <form
                onSubmit={handleSendReply}
                className="p-4 border-t border-slate-200 dark:border-slate-800 space-y-2.5 bg-slate-50/40 dark:bg-slate-900"
              >
                <textarea
                  rows={2}
                  value={replyBody}
                  onChange={(e) => setReplyBody(e.target.value)}
                  placeholder="Write a reply to this conversation..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-[#1E293B] dark:text-white"
                />
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300 cursor-pointer hover:text-[#F97316]">
                    <Paperclip className="w-4 h-4" />
                    {replyFiles.length > 0
                      ? `${replyFiles.length} file(s) attached`
                      : 'Attach files (PDF, DOC, DOCX, JPG, PNG, WEBP)'}
                    <input
                      type="file"
                      multiple
                      accept=".pdf,.doc,.docx,.jpg,.jpeg,.png,.webp"
                      className="hidden"
                      onChange={(e) => setReplyFiles(Array.from(e.target.files || []))}
                    />
                  </label>
                  <button
                    type="submit"
                    disabled={sendingReply}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#DC2626] hover:bg-red-700 text-white text-xs font-semibold disabled:opacity-60"
                  >
                    {sendingReply ? <Spinner size="sm" /> : <Send className="w-3.5 h-3.5" />}
                    Send Reply
                  </button>
                </div>
              </form>
            </>
          )}
        </div>
      </div>

      {/* Compose New Message Modal */}
      <Modal
        isOpen={composeOpen}
        onClose={() => setComposeOpen(false)}
        title={canManageGroups ? 'Compose Direct or Group Message' : 'Send Message to Administration'}
        subtitle={
          canManageGroups
            ? 'Select one recipient for direct messaging, or multiple recipients to message as a group.'
            : 'Select an authorized administrator or instructor to start a direct conversation.'
        }
        size="lg"
      >
        <form onSubmit={handleSendNew} className="space-y-4">
          {!canManageGroups && (
            <button
              type="button"
              onClick={() => {
                setToAdminMode(true);
                setSelectedIds([]);
                if (!subject) setSubject('Administration Inquiry');
              }}
              className={`w-full flex items-center justify-between gap-3 px-4 py-3 rounded-xl border text-left transition-all ${
                toAdminMode
                  ? 'border-[#DC2626] bg-red-50/70 dark:bg-red-950/30'
                  : 'border-slate-200 dark:border-slate-700 hover:border-[#F97316]'
              }`}
            >
              <div>
                <p className="text-xs font-bold text-[#1E293B] dark:text-white">
                  Message Administration Team (Shared Inbox)
                </p>
                <p className="text-[11px] text-slate-500">
                  Delivered to all authorized administrators in a single shared conversation.
                </p>
              </div>
              <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-[#DC2626] text-white shrink-0">
                {toAdminMode ? 'Selected' : 'Choose'}
              </span>
            </button>
          )}
          <div className="space-y-2">
            <label className="block text-xs font-semibold">
              {canManageGroups
                ? `Select Recipient(s) * (${selectedIds.length} selected)`
                : 'Or Select an Administrator, Instructor, or Group Classmate'}
            </label>
            <input
              value={recipientSearch}
              onChange={(e) => setRecipientSearch(e.target.value)}
              placeholder="Search by name, email, username, or student ID..."
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent text-xs"
            />
            <div className="max-h-40 overflow-y-auto rounded-xl border border-slate-200 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800">
              {filteredRecipients.length === 0 ? (
                <p className="p-3 text-xs text-slate-500">No matching active recipients found.</p>
              ) : (
                filteredRecipients.map((r) => (
                  <label
                    key={r.id}
                    className="flex items-center justify-between gap-3 px-3 py-2 text-xs cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/60"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <input
                        type={canManageGroups ? 'checkbox' : 'radio'}
                        name="direct_recipient"
                        checked={selectedIds.includes(r.id)}
                        onChange={() => selectRecipient(r.id)}
                      />
                      <div className="min-w-0">
                        <span className="font-bold text-[#1E293B] dark:text-white">{r.full_name}</span>
                        <span className="text-slate-400 ml-1.5">{r.email}</span>
                      </div>
                    </div>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-orange-50 dark:bg-orange-950/60 text-[#F97316] uppercase shrink-0">
                      {r.role_name || r.role}
                    </span>
                  </label>
                ))
              )}
            </div>
          </div>

          <FormInput
            label="Subject"
            required
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            placeholder="Course inquiry, academic guidance, or bulletin..."
          />
          <FormTextarea
            label="Message Content"
            required
            rows={4}
            value={body}
            onChange={(e) => setBody(e.target.value)}
          />

          <div>
            <label className="block text-xs font-semibold mb-1">Attachments (optional)</label>
            <input
              type="file"
              multiple
              onChange={(e) => setComposeFiles(Array.from(e.target.files || []))}
              className="block w-full text-xs text-slate-500"
            />
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setComposeOpen(false)}
              className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={sendingNew || selectedIds.length === 0}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#DC2626] text-white text-xs font-semibold disabled:opacity-60"
            >
              {sendingNew ? <Spinner size="sm" /> : <Send className="w-3.5 h-3.5" />}
              Send &amp; Verify Delivery
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDeleteMessage}
        loading={deletingMsg}
        title="Delete Message"
        message="Remove this message from active conversation view? Audit logs preserve moderation accountability."
        confirmLabel="Delete Message"
      />
    </div>
  );
}
