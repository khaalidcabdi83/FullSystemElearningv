import React, { useCallback, useEffect, useState } from 'react';
import { Edit3, ShieldAlert, Trash2 } from 'lucide-react';
import ConfirmDialog from '../common/ConfirmDialog';
import ErrorBanner from '../common/ErrorBanner';
import Modal from '../common/Modal';
import StatusBadge from '../common/StatusBadge';
import { FormTextarea } from '../forms/FormControls';
import DataTable from '../tables/DataTable';
import { useToast } from '../../context/ToastContext';
import notificationService from '../../services/notificationService';
import { extractApiError, formatDateTime, normalizeArrayResponse } from '../../utils/formatters';

export default function AdminMessageModeration() {
  const { toast } = useToast();
  const [messages, setMessages] = useState([]);
  const [filter, setFilter] = useState('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [editing, setEditing] = useState(null);
  const [editBody, setEditBody] = useState('');
  const [saving, setSaving] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleteReason, setDeleteReason] = useState('');
  const [deletePermanent, setDeletePermanent] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const loadMessages = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await notificationService.getAdminModerationMessages({ filter });
      setMessages(normalizeArrayResponse(res, ['messages', 'items', 'data']));
    } catch (err) {
      setError(extractApiError(err, 'Unable to load message moderation history.'));
    } finally {
      setLoading(false);
    }
  }, [filter]);

  useEffect(() => {
    loadMessages();
  }, [loadMessages]);

  const handleSaveEdit = async (e) => {
    e.preventDefault();
    if (!editing) return;
    setSaving(true);
    try {
      await notificationService.adminEditMessage(editing.id, editBody);
      toast.success('Message moderated and audit-logged.');
      setEditing(null);
      await loadMessages();
    } catch (err) {
      toast.error(extractApiError(err));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await notificationService.adminDeleteMessage(
        deleteTarget.id,
        deletePermanent,
        deleteReason || 'Admin moderation'
      );
      toast.success(deletePermanent ? 'Message permanently purged.' : 'Message soft-deleted and audited.');
      setDeleteTarget(null);
      setDeleteReason('');
      setDeletePermanent(false);
      await loadMessages();
    } catch (err) {
      toast.error(extractApiError(err));
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
          <ShieldAlert className="w-4 h-4 text-[#F97316]" />
          <span>Every moderation edit or deletion records original content metadata and is logged in the audit trail.</span>
        </div>

        <div className="flex gap-1 text-xs font-semibold">
          {[
            ['all', 'All'],
            ['active', 'Active'],
            ['edited', 'Edited'],
            ['deleted', 'Soft-Deleted'],
          ].map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setFilter(key)}
              className={`px-3 py-1.5 rounded-xl transition-colors ${
                filter === key
                  ? 'bg-[#DC2626] text-white'
                  : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {error && <ErrorBanner message={error} onRetry={loadMessages} />}

      <DataTable
        columns={[
          {
            key: 'sender_name',
            header: 'Sender & Context',
            render: (r) => (
              <div className="text-xs">
                <div className="font-bold text-[#1E293B] dark:text-white">
                  {r.sender_name} <span className="text-[10px] uppercase text-[#F97316]">({r.sender_role})</span>
                </div>
                <div className="text-[11px] text-slate-400">
                  {r.conversation_title || 'Direct'} &bull; {r.conversation_type || 'direct'}
                </div>
              </div>
            ),
          },
          {
            key: 'message_content',
            header: 'Message',
            render: (r) => (
              <div className="max-w-md text-xs">
                <p className={`line-clamp-2 ${r.deleted_at ? 'line-through text-slate-400' : ''}`}>
                  {r.message_content || r.body}
                </p>
                {r.edited_at && (
                  <span className="text-[10px] text-[#F97316] font-semibold">
                    Edited {formatDateTime(r.edited_at)}
                  </span>
                )}
                {r.deletion_reason && (
                  <span className="block text-[10px] text-[#DC2626]">
                    Reason: {r.deletion_reason}
                  </span>
                )}
              </div>
            ),
          },
          {
            key: 'read_count',
            header: 'Delivery / Read',
            render: (r) => (
              <span className="text-xs font-semibold">
                {r.read_count ?? 0} / {r.recipients_count ?? 0} read
              </span>
            ),
          },
          {
            key: 'status',
            header: 'Status',
            render: (r) => (
              <StatusBadge status={r.deleted_at ? 'Archived' : r.edited_at ? 'Pending' : 'Active'} />
            ),
          },
          { key: 'created_at', header: 'Sent At', render: (r) => formatDateTime(r.created_at) },
        ]}
        data={messages}
        loading={loading}
        searchableKeys={['sender_name', 'conversation_title', 'message_content']}
        renderActions={(row) => (
          <div className="inline-flex items-center gap-1">
            {!row.deleted_at && (
              <button
                type="button"
                onClick={() => {
                  setEditing(row);
                  setEditBody(row.message_content || row.body || '');
                }}
                className="p-1.5 rounded-lg text-[#F97316] hover:bg-orange-50 dark:hover:bg-orange-950/40"
                title="Moderate / Edit Message"
              >
                <Edit3 className="w-4 h-4" />
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setDeleteTarget(row);
                setDeletePermanent(Boolean(row.deleted_at));
              }}
              className="p-1.5 rounded-lg text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40"
              title={row.deleted_at ? 'Permanently Purge' : 'Soft Delete Message'}
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        )}
      />

      <Modal
        isOpen={Boolean(editing)}
        onClose={() => setEditing(null)}
        title={`Moderate Message #${editing?.id || ''}`}
      >
        <form onSubmit={handleSaveEdit} className="space-y-4">
          <FormTextarea
            label="Updated Message Content"
            required
            rows={4}
            value={editBody}
            onChange={(e) => setEditBody(e.target.value)}
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setEditing(null)}
              className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 rounded-xl bg-[#DC2626] text-white text-xs font-semibold"
            >
              {saving ? 'Saving...' : 'Save Moderation Edit'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        loading={deleting}
        title={deletePermanent ? 'Permanently Delete Message' : 'Soft Delete Message'}
        message={
          <div className="space-y-3 text-xs">
            <input
              value={deleteReason}
              onChange={(e) => setDeleteReason(e.target.value)}
              placeholder="Moderation reason (recorded in audit log)..."
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent"
            />
            <label className="flex items-center gap-2 text-[#DC2626] font-semibold">
              <input
                type="checkbox"
                checked={deletePermanent}
                onChange={(e) => setDeletePermanent(e.target.checked)}
              />
              Permanently purge message from database
            </label>
          </div>
        }
        confirmLabel={deletePermanent ? 'Purge Permanently' : 'Soft Delete'}
      />
    </div>
  );
}
