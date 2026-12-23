import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Bell, CheckCircle2, Eye, Search, Send, Users } from 'lucide-react';
import ConfirmDialog from '../../../components/common/ConfirmDialog';
import ErrorBanner from '../../../components/common/ErrorBanner';
import { Spinner } from '../../../components/common/LoadingScreen';
import Modal from '../../../components/common/Modal';
import StatCard from '../../../components/common/StatCard';
import StatusBadge from '../../../components/common/StatusBadge';
import { FormInput, FormSelect, FormTextarea } from '../../../components/forms/FormControls';
import DataTable from '../../../components/tables/DataTable';
import { useToast } from '../../../context/ToastContext';
import { useDocumentTitle } from '../../../hooks/useDocumentTitle';
import notificationService from '../../../services/notificationService';
import { extractApiError, formatDateTime, normalizeArrayResponse } from '../../../utils/formatters';

function genKey() {
  return `ntf-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export default function AdminNotificationsPage() {
  const [items, setItems] = useState([]);
  const [usersDir, setUsersDir] = useState([]);
  const [groups, setGroups] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [sending, setSending] = useState(false);
  const [confirmBulkOpen, setConfirmBulkOpen] = useState(false);
  const inFlightRef = useRef(false);

  const [userSearch, setUserSearch] = useState('');
  const [form, setForm] = useState({
    mode: 'individual',
    user_id: '',
    recipient_ids: [],
    group_id: '',
    notification_type: 'admin_alert',
    title: '',
    message: '',
    link_url: '',
    idempotency_key: genKey(),
  });

  const { toast } = useToast();
  useDocumentTitle('Admin Notifications');

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [notifRes, recRes, grpRes] = await Promise.all([
        notificationService.getAdminNotifications(),
        notificationService.getMessageRecipients(),
        notificationService.getGroups(),
      ]);
      setItems(normalizeArrayResponse(notifRes, ['notifications', 'items', 'data']));
      setUsersDir(normalizeArrayResponse(recRes, ['recipients', 'items', 'data']));
      setGroups(normalizeArrayResponse(grpRes, ['groups', 'items', 'data']));
    } catch (err) {
      setError(extractApiError(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const openModal = () => {
    setUserSearch('');
    setForm({
      mode: 'individual',
      user_id: '',
      recipient_ids: [],
      group_id: '',
      notification_type: 'admin_alert',
      title: '',
      message: '',
      link_url: '',
      idempotency_key: genKey(),
    });
    setModalOpen(true);
  };

  const isBulkMode = ['multiple', 'group', 'all_students', 'all_admins', 'all_users'].includes(form.mode);

  const selectedRecipientCount = () => {
    if (form.mode === 'individual') return form.user_id ? 1 : 0;
    if (form.mode === 'multiple') return form.recipient_ids.length;
    if (form.mode === 'group') {
      const grp = groups.find((g) => Number(g.id) === Number(form.group_id));
      return grp ? Number(grp.members_count || grp.members?.length || 0) : 0;
    }
    if (form.mode === 'all_students') return usersDir.filter((u) => u.role === 'student').length;
    if (form.mode === 'all_admins') {
      return usersDir.filter((u) => ['admin', 'super_admin'].includes(u.role)).length + 1;
    }
    return usersDir.length + 1;
  };

  const executeDispatch = async () => {
    if (inFlightRef.current) return;
    inFlightRef.current = true;
    setSending(true);
    try {
      const payload = {
        mode: form.mode,
        title: form.title,
        message: form.message,
        notification_type: form.notification_type,
        link_url: form.link_url || undefined,
        idempotency_key: form.idempotency_key,
      };
      if (form.mode === 'individual') payload.user_id = Number(form.user_id);
      if (form.mode === 'multiple') payload.recipient_ids = form.recipient_ids;
      if (form.mode === 'group') payload.group_id = Number(form.group_id);

      const res = await notificationService.sendNotification(payload);
      const result = res.data?.data || res.data || {};
      if (result.duplicates_prevented > 0 && result.dispatched === 0) {
        toast.info('Duplicate notification request prevented.');
      } else {
        toast.success(`Notification delivered to ${result.dispatched ?? 1} recipient(s).`);
      }
      setConfirmBulkOpen(false);
      setModalOpen(false);
      await loadData();
    } catch (err) {
      toast.error(extractApiError(err));
    } finally {
      setSending(false);
      inFlightRef.current = false;
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (form.mode === 'individual' && !form.user_id) {
      toast.error('Please select one recipient.');
      return;
    }
    if (form.mode === 'multiple' && form.recipient_ids.length === 0) {
      toast.error('Please select at least one recipient.');
      return;
    }
    if (form.mode === 'group' && !form.group_id) {
      toast.error('Please select a communication group.');
      return;
    }
    if (isBulkMode) {
      setConfirmBulkOpen(true);
      return;
    }
    await executeDispatch();
  };

  const filteredUsers = usersDir.filter((u) => {
    const q = userSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      String(u.full_name || '').toLowerCase().includes(q) ||
      String(u.email || '').toLowerCase().includes(q) ||
      String(u.username || '').toLowerCase().includes(q) ||
      String(u.student_id || '').toLowerCase().includes(q) ||
      String(u.id || '').includes(q)
    );
  });

  const readCount = items.filter((n) => Number(n.is_read) === 1 || n.read_at).length;
  const unreadCount = items.length - readCount;
  const selectedSingleUser = usersDir.find((u) => Number(u.id) === Number(form.user_id));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold flex items-center gap-2 text-[#1E293B] dark:text-white">
            <Bell className="w-6 h-6 text-[#DC2626]" />
            Notifications Center
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Send targeted individual notifications to one user, a group, or confirmed bulk audiences with duplicate prevention and read tracking.
          </p>
        </div>
        <button
          type="button"
          onClick={openModal}
          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#DC2626] hover:bg-red-700 text-white text-xs font-semibold"
        >
          <Send className="w-4 h-4" /> Send Notification
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <StatCard title="Total Dispatched" value={items.length} icon={Bell} accent="red" />
        <StatCard title="Read by Recipients" value={readCount} icon={CheckCircle2} accent="emerald" />
        <StatCard title="Unread Queue" value={unreadCount} icon={Users} accent="orange" />
      </div>

      {error && <ErrorBanner message={error} onRetry={loadData} />}

      <DataTable
        columns={[
          {
            key: 'recipient_name',
            header: 'Recipient',
            render: (r) => (
              <div className="text-xs">
                <div className="font-bold text-[#1E293B] dark:text-white">
                  {r.recipient_name || r.target}
                </div>
                <div className="text-[11px] text-slate-400">{r.recipient_email || `Target: ${r.target}`}</div>
              </div>
            ),
          },
          {
            key: 'title',
            header: 'Notification',
            render: (r) => (
              <div className="max-w-md text-xs">
                <div className="font-bold">{r.title}</div>
                <div className="text-slate-500 line-clamp-1">{r.message}</div>
              </div>
            ),
          },
          { key: 'notification_type', header: 'Type' },
          {
            key: 'is_read',
            header: 'Status',
            render: (r) => (
              <StatusBadge status={Number(r.is_read) === 1 || r.read_at ? 'Completed' : 'Pending'} />
            ),
          },
          { key: 'created_at', header: 'Sent At', render: (r) => formatDateTime(r.created_at) },
        ]}
        data={items}
        loading={loading}
        searchableKeys={['title', 'message', 'recipient_name', 'recipient_email', 'target']}
      />

      <Modal
        isOpen={modalOpen}
        onClose={() => !sending && setModalOpen(false)}
        title="Send Individual or Targeted Notification"
        subtitle="Creates deduplicated records inside the existing AQOONLEARN notifications table."
        size="lg"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <FormSelect
              label="Recipient Mode"
              value={form.mode}
              onChange={(e) =>
                setForm({
                  ...form,
                  mode: e.target.value,
                  user_id: '',
                  recipient_ids: [],
                  group_id: '',
                })
              }
              options={[
                { value: 'individual', label: 'One Individual User' },
                { value: 'multiple', label: 'Multiple Selected Users' },
                { value: 'group', label: 'One Communication Group' },
                { value: 'all_students', label: 'All Active Students (Bulk)' },
                { value: 'all_admins', label: 'All Active Administrators (Bulk)' },
              ]}
            />
            <FormSelect
              label="Notification Type"
              value={form.notification_type}
              onChange={(e) => setForm({ ...form, notification_type: e.target.value })}
              options={[
                { value: 'general_announcement', label: 'General Announcement' },
                { value: 'course_update', label: 'Course Update' },
                { value: 'new_lesson', label: 'New Lesson' },
                { value: 'message', label: 'Message Notification' },
                { value: 'group_announcement', label: 'Group Announcement' },
                { value: 'admin_alert', label: 'Important Administrative Notice' },
              ]}
            />
          </div>

          {/* Individual / Multiple User Selector */}
          {(form.mode === 'individual' || form.mode === 'multiple') && (
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs font-semibold">
                <label>
                  {form.mode === 'individual'
                    ? 'Select One User *'
                    : `Select Recipients * (${form.recipient_ids.length} selected)`}
                </label>
                {form.mode === 'individual' && selectedSingleUser && (
                  <span className="text-[#F97316]">
                    Selected: {selectedSingleUser.full_name} (ID #{selectedSingleUser.id})
                  </span>
                )}
              </div>
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  value={userSearch}
                  onChange={(e) => setUserSearch(e.target.value)}
                  placeholder="Search by name, email, student ID, or user ID..."
                  className="w-full pl-8 pr-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent text-xs"
                />
              </div>
              <div className="max-h-40 overflow-y-auto rounded-xl border border-slate-200 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800">
                {filteredUsers.map((u) => {
                  const uid = Number(u.id);
                  const checked =
                    form.mode === 'individual'
                      ? Number(form.user_id) === uid
                      : form.recipient_ids.includes(uid);
                  return (
                    <label
                      key={uid}
                      className="flex items-center justify-between gap-2 px-3 py-2 text-xs cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/50"
                    >
                      <span className="flex items-center gap-2 min-w-0">
                        <input
                          type={form.mode === 'individual' ? 'radio' : 'checkbox'}
                          name="notif_user"
                          checked={checked}
                          onChange={() => {
                            if (form.mode === 'individual') {
                              setForm((p) => ({ ...p, user_id: String(uid) }));
                            } else {
                              setForm((p) => ({
                                ...p,
                                recipient_ids: checked
                                  ? p.recipient_ids.filter((id) => id !== uid)
                                  : [...p.recipient_ids, uid],
                              }));
                            }
                          }}
                        />
                        <span className="font-semibold truncate">{u.full_name}</span>
                        <span className="text-slate-400 truncate">({u.email})</span>
                      </span>
                      <span className="text-[10px] font-bold uppercase text-[#F97316] shrink-0">
                        #{uid} &bull; {u.role}
                      </span>
                    </label>
                  );
                })}
              </div>
            </div>
          )}

          {/* Group Selector */}
          {form.mode === 'group' && (
            <FormSelect
              label="Select Communication Group"
              required
              placeholder="Choose a group..."
              value={form.group_id}
              onChange={(e) => setForm({ ...form, group_id: e.target.value })}
              options={groups.map((g) => ({
                value: String(g.id),
                label: `${g.title} (${g.members_count} members)`,
              }))}
            />
          )}

          <FormInput
            label="Notification Title"
            required
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
          />
          <FormTextarea
            label="Notification Message"
            required
            rows={3}
            value={form.message}
            onChange={(e) => setForm({ ...form, message: e.target.value })}
          />
          <FormInput
            label="Optional Destination Link"
            value={form.link_url}
            onChange={(e) => setForm({ ...form, link_url: e.target.value })}
            placeholder="/student/courses or /student/payments"
          />

          {/* Live Preview */}
          {(form.title || form.message) && (
            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 text-xs space-y-1">
              <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase text-[#F97316]">
                <Eye className="w-3.5 h-3.5" /> Recipient Preview ({selectedRecipientCount()} recipient(s))
              </div>
              <p className="font-bold text-[#1E293B] dark:text-white">{form.title || 'Title preview'}</p>
              <p className="text-slate-600 dark:text-slate-300">{form.message || 'Message preview'}</p>
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              disabled={sending}
              onClick={() => setModalOpen(false)}
              className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={sending}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#DC2626] text-white text-xs font-semibold disabled:opacity-60"
            >
              {sending ? <Spinner size="sm" /> : <Send className="w-3.5 h-3.5" />}
              {isBulkMode ? `Review Bulk Send (${selectedRecipientCount()})` : 'Send Notification'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={confirmBulkOpen}
        onClose={() => setConfirmBulkOpen(false)}
        onConfirm={executeDispatch}
        loading={sending}
        variant="warning"
        title="Confirm Bulk Notification Delivery"
        message={`Dispatch "${form.title}" to approximately ${selectedRecipientCount()} active recipient(s)? Duplicates are automatically prevented server-side.`}
        confirmLabel="Confirm & Dispatch"
      />
    </div>
  );
}
