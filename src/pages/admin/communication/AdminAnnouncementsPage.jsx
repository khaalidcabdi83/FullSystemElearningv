import React, { useEffect, useState } from 'react';
import {
  Archive,
  CheckCircle2,
  Download,
  Eye,
  Megaphone,
  Plus,
  Save,
  Send,
  Users,
} from 'lucide-react';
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

const TARGETING_OPTIONS = [
  { value: 'all_students', label: 'All Active Students' },
  { value: 'selected_students', label: 'Selected Students' },
  { value: 'all_admins', label: 'All Administrators' },
  { value: 'selected_admins', label: 'Selected Administrators' },
  { value: 'instructors', label: 'Instructors' },
  { value: 'all_users', label: 'All Platform Users' },
];

export default function AdminAnnouncementsPage() {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  // Target users directory & detail/tracking modal
  const [usersDir, setUsersDir] = useState([]);
  const [userSearch, setUserSearch] = useState('');
  const [inspectDetail, setInspectDetail] = useState(null);
  const [loadingDetail, setLoadingDetail] = useState(false);

  const [form, setForm] = useState({
    title: '',
    body: '',
    targeting_mode: 'all_students',
    priority: 'normal',
    is_pinned: false,
    status: 'Published',
    scheduled_at: '',
    expires_at: '',
    recipient_ids: [],
    files: [],
  });

  const { toast } = useToast();
  useDocumentTitle('Announcements & Bulletins');

  const loadData = async () => {
    setLoading(true);
    setError('');
    try {
      const [annRes, recRes] = await Promise.all([
        notificationService.getAnnouncements(),
        notificationService.getMessageRecipients(),
      ]);
      setRows(normalizeArrayResponse(annRes, ['announcements', 'items', 'data']));
      setUsersDir(normalizeArrayResponse(recRes, ['recipients', 'items', 'data']));
    } catch (err) {
      setError(extractApiError(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const openCreateModal = () => {
    setEditing(null);
    setForm({
      title: '',
      body: '',
      targeting_mode: 'all_students',
      priority: 'normal',
      is_pinned: false,
      status: 'Published',
      scheduled_at: '',
      expires_at: '',
      recipient_ids: [],
      files: [],
    });
    setModalOpen(true);
  };

  const openEditModal = (row) => {
    setEditing(row);
    setForm({
      title: row.title,
      body: row.body || row.content || '',
      targeting_mode: row.targeting_mode || 'all_students',
      priority: row.priority || 'normal',
      is_pinned: Boolean(Number(row.is_pinned)),
      status: row.status || 'Published',
      scheduled_at: row.scheduled_at ? String(row.scheduled_at).replace(' ', 'T').slice(0, 16) : '',
      expires_at: row.expires_at ? String(row.expires_at).replace(' ', 'T').slice(0, 16) : '',
      recipient_ids: [],
      files: [],
    });
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const fd = new FormData();
      fd.append('title', form.title);
      fd.append('body', form.body);
      fd.append('targeting_mode', form.targeting_mode);
      fd.append('priority', form.priority);
      fd.append('is_pinned', form.is_pinned ? '1' : '0');
      fd.append('status', form.status);
      if (form.scheduled_at) fd.append('scheduled_at', form.scheduled_at);
      if (form.expires_at) fd.append('expires_at', form.expires_at);
      if (form.recipient_ids.length > 0) {
        fd.append('recipient_ids', JSON.stringify(form.recipient_ids));
      }
      form.files.forEach((f) => fd.append('attachments[]', f));

      let res;
      if (editing) {
        res = await notificationService.updateAnnouncement(editing.id, fd);
        toast.success('Announcement updated.');
      } else {
        res = await notificationService.createAnnouncement(fd);
        const saved = res.data?.data || res.data;
        toast.success(
          saved?.status === 'Published'
            ? `Announcement published to ${saved.total_recipients ?? 0} recipient(s).`
            : `Announcement saved as ${saved?.status || form.status}.`
        );
      }
      setModalOpen(false);
      await loadData();
    } catch (err) {
      toast.error(extractApiError(err));
    } finally {
      setSaving(false);
    }
  };

  const handleStatusChange = async (row, nextStatus) => {
    try {
      const res = await notificationService.updateAnnouncementStatus(row.id, nextStatus);
      const updated = res.data?.data || res.data;
      toast.success(
        nextStatus === 'Published'
          ? `Published to ${updated.total_recipients ?? 0} recipient(s).`
          : `Announcement status updated to ${nextStatus}.`
      );
      loadData();
    } catch (err) {
      toast.error(extractApiError(err));
    }
  };

  const handleInspect = async (row) => {
    setLoadingDetail(true);
    setInspectDetail(row);
    try {
      const res = await notificationService.getAnnouncementDetails(row.id, true);
      setInspectDetail(res.data?.data || res.data);
    } catch (err) {
      toast.error(extractApiError(err));
    } finally {
      setLoadingDetail(false);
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
      toast.error(extractApiError(err));
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await notificationService.deleteAnnouncement(deleteTarget.id);
      toast.success('Announcement deleted.');
      setDeleteTarget(null);
      loadData();
    } catch (err) {
      toast.error(extractApiError(err));
    } finally {
      setDeleting(false);
    }
  };

  const needsIndividualSelection =
    form.targeting_mode === 'selected_students' || form.targeting_mode === 'selected_admins';
  const selectableUsers = usersDir.filter((u) => {
    const roleMatch =
      form.targeting_mode === 'selected_students'
        ? u.role === 'student'
        : form.targeting_mode === 'selected_admins'
        ? ['admin', 'super_admin'].includes(u.role)
        : true;
    const q = userSearch.trim().toLowerCase();
    const queryMatch =
      !q ||
      String(u.full_name || '').toLowerCase().includes(q) ||
      String(u.email || '').toLowerCase().includes(q);
    return roleMatch && queryMatch;
  });

  const publishedCount = rows.filter((r) => r.status === 'Published').length;
  const draftCount = rows.filter((r) => r.status === 'Draft').length;
  const totalDeliveries = rows.reduce((s, r) => s + Number(r.total_recipients || 0), 0);
  const totalReads = rows.reduce((s, r) => s + Number(r.read_count || 0), 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold flex items-center gap-2">
            <Megaphone className="w-6 h-6 text-[#DC2626]" />
            Announcements &amp; Targeted Bulletins
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Publish targeted or scheduled announcements with individual recipient delivery and read tracking.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#DC2626] hover:bg-red-700 text-white text-xs font-semibold"
        >
          <Plus className="w-4 h-4" /> New Announcement
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
        <StatCard title="Total Announcements" value={rows.length} icon={Megaphone} accent="red" />
        <StatCard title="Published Active" value={publishedCount} icon={CheckCircle2} accent="emerald" />
        <StatCard title="Drafts / Pending" value={draftCount} icon={Archive} accent="yellow" />
        <StatCard
          title="Deliveries / Read"
          value={`${totalDeliveries} / ${totalReads}`}
          icon={Users}
          accent="orange"
        />
      </div>

      {error && <ErrorBanner message={error} onRetry={loadData} />}

      <DataTable
        columns={[
          {
            key: 'title',
            header: 'Announcement',
            render: (r) => (
              <div>
                <div className="font-bold text-[#1E293B] dark:text-white flex items-center gap-1.5">
                  {r.title}
                  {Number(r.is_pinned) === 1 && (
                    <span className="px-1.5 py-0.5 rounded bg-[#FACC15]/25 text-yellow-800 dark:text-[#FACC15] text-[10px]">
                      PINNED
                    </span>
                  )}
                </div>
                <div className="text-[11px] text-slate-400">
                  Priority: {r.priority || 'normal'} {r.expires_at ? `• Expires ${formatDateTime(r.expires_at)}` : ''}
                </div>
              </div>
            ),
          },
          { key: 'audience', header: 'Target Audience' },
          {
            key: 'total_recipients',
            header: 'Delivery / Read',
            render: (r) => (
              <span className="text-xs font-semibold">
                {r.read_count ?? 0} / {r.total_recipients ?? 0} read
              </span>
            ),
          },
          { key: 'status', header: 'Status', type: 'status' },
          { key: 'created_at', header: 'Created', render: (r) => formatDateTime(r.created_at) },
        ]}
        data={rows}
        loading={loading}
        searchableKeys={['title', 'audience', 'status']}
        onEdit={openEditModal}
        onDelete={(row) => setDeleteTarget(row)}
        renderActions={(row) => (
          <div className="inline-flex items-center gap-1">
            <button
              type="button"
              onClick={() => handleInspect(row)}
              className="p-1.5 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
              title="Inspect Delivery & Read Tracking"
            >
              <Eye className="w-4 h-4" />
            </button>
            {row.status !== 'Published' ? (
              <button
                type="button"
                onClick={() => handleStatusChange(row, 'Published')}
                className="p-1.5 rounded-lg text-emerald-600 hover:bg-emerald-50"
                title="Publish & Dispatch Now"
              >
                <Send className="w-4 h-4" />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => handleStatusChange(row, 'Archived')}
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100"
                title="Archive"
              >
                <Archive className="w-4 h-4" />
              </button>
            )}
          </div>
        )}
      />

      {/* Create / Edit Modal */}
      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Announcement' : 'Create & Target Announcement'}
        size="lg"
      >
        <form onSubmit={handleSave} className="space-y-4">
          <FormInput
            label="Title"
            required
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
          />
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <FormSelect
              label="Target Audience"
              value={form.targeting_mode}
              options={TARGETING_OPTIONS}
              onChange={(e) =>
                setForm({ ...form, targeting_mode: e.target.value, recipient_ids: [] })
              }
            />
            <FormSelect
              label="Status"
              value={form.status}
              options={['Published', 'Draft', 'Pending', 'Archived']}
              onChange={(e) => setForm({ ...form, status: e.target.value })}
            />
            <FormSelect
              label="Priority"
              value={form.priority}
              options={['low', 'normal', 'high', 'urgent']}
              onChange={(e) => setForm({ ...form, priority: e.target.value })}
            />
          </div>

          {needsIndividualSelection && (
            <div className="space-y-2">
              <label className="block text-xs font-semibold">
                Select Target Recipients * ({form.recipient_ids.length} selected)
              </label>
              <input
                value={userSearch}
                onChange={(e) => setUserSearch(e.target.value)}
                placeholder="Filter users..."
                className="w-full px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent text-xs"
              />
              <div className="max-h-36 overflow-y-auto rounded-xl border border-slate-200 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800">
                {selectableUsers.map((u) => (
                  <label
                    key={u.id}
                    className="flex items-center gap-2 px-3 py-2 text-xs cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/50"
                  >
                    <input
                      type="checkbox"
                      checked={form.recipient_ids.includes(u.id)}
                      onChange={() =>
                        setForm((p) => ({
                          ...p,
                          recipient_ids: p.recipient_ids.includes(u.id)
                            ? p.recipient_ids.filter((x) => x !== u.id)
                            : [...p.recipient_ids, u.id],
                        }))
                      }
                    />
                    <span className="font-semibold">{u.full_name}</span>
                    <span className="text-slate-400">({u.email})</span>
                  </label>
                ))}
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold mb-1">Scheduled Publish Date (optional)</label>
              <input
                type="datetime-local"
                value={form.scheduled_at}
                onChange={(e) => setForm({ ...form, scheduled_at: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Expiration Date (optional)</label>
              <input
                type="datetime-local"
                value={form.expires_at}
                onChange={(e) => setForm({ ...form, expires_at: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent text-xs"
              />
            </div>
          </div>

          <FormTextarea
            label="Announcement Content"
            required
            rows={4}
            value={form.body}
            onChange={(e) => setForm({ ...form, body: e.target.value })}
          />

          <div className="flex flex-wrap items-center justify-between gap-3">
            <label className="flex items-center gap-2 text-xs font-medium">
              <input
                type="checkbox"
                checked={form.is_pinned}
                onChange={(e) => setForm({ ...form, is_pinned: e.target.checked })}
              />
              Pin announcement at top of recipient inbox
            </label>
            <input
              type="file"
              multiple
              onChange={(e) => setForm({ ...form, files: Array.from(e.target.files || []) })}
              className="text-xs text-slate-500"
            />
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#DC2626] text-white text-xs font-semibold"
            >
              {saving ? <Spinner size="sm" /> : <Save className="w-3.5 h-3.5" />}
              Save Announcement
            </button>
          </div>
        </form>
      </Modal>

      {/* Delivery & Read Status Tracking Modal */}
      <Modal
        isOpen={Boolean(inspectDetail)}
        onClose={() => setInspectDetail(null)}
        title={inspectDetail?.title || 'Announcement Delivery Details'}
        subtitle={`${inspectDetail?.audience || ''} • ${inspectDetail?.read_count ?? 0} of ${inspectDetail?.total_recipients ?? 0} recipients read`}
        size="lg"
      >
        {inspectDetail && (
          <div className="space-y-4 text-xs">
            <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/70 whitespace-pre-line">
              {inspectDetail.body || inspectDetail.content}
            </div>

            {Array.isArray(inspectDetail.attachments) && inspectDetail.attachments.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {inspectDetail.attachments.map((att) => (
                  <button
                    key={att.id}
                    type="button"
                    onClick={() => handleDownloadAttachment(att)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-orange-50 dark:bg-orange-950/40 text-[#F97316] font-semibold"
                  >
                    <Download className="w-3.5 h-3.5" /> {att.original_name}
                  </button>
                ))}
              </div>
            )}

            <div>
              <h4 className="font-bold mb-2">Individual Recipient Delivery &amp; Read Tracking</h4>
              {loadingDetail ? (
                <Spinner size="sm" />
              ) : (inspectDetail.recipients || []).length === 0 ? (
                <p className="text-slate-500">No recipients dispatched yet (Draft or Pending schedule).</p>
              ) : (
                <div className="max-h-64 overflow-y-auto rounded-xl border border-slate-200 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800">
                  {(inspectDetail.recipients || []).map((rec) => (
                    <div key={rec.user_id} className="px-3 py-2 flex items-center justify-between gap-2">
                      <div>
                        <span className="font-semibold">{rec.full_name}</span>{' '}
                        <span className="text-slate-400">({rec.email} • {rec.role})</span>
                      </div>
                      <div className="flex items-center gap-2">
                        {rec.read_at && (
                          <span className="text-[11px] text-slate-400">{formatDateTime(rec.read_at)}</span>
                        )}
                        <StatusBadge status={Number(rec.is_read) === 1 ? 'Completed' : 'Pending'} />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        loading={deleting}
        title="Delete Announcement"
        message={`Delete "${deleteTarget?.title || ''}"? Associated recipient logs will be removed cleanly.`}
      />
    </div>
  );
}
