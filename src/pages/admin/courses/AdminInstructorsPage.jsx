import React, { useEffect, useState } from 'react';
import { Plus, Save } from 'lucide-react';
import ConfirmDialog from '../../../components/common/ConfirmDialog';
import ErrorBanner from '../../../components/common/ErrorBanner';
import { Spinner } from '../../../components/common/LoadingScreen';
import Modal from '../../../components/common/Modal';
import { FormInput, FormSelect, FormTextarea } from '../../../components/forms/FormControls';
import DataTable from '../../../components/tables/DataTable';
import { useToast } from '../../../context/ToastContext';
import { useDocumentTitle } from '../../../hooks/useDocumentTitle';
import courseService from '../../../services/courseService';
import { ACCOUNT_STATUSES } from '../../../utils/constants';
import { extractApiError, normalizeArrayResponse } from '../../../utils/formatters';

export default function AdminInstructorsPage() {
  const [instructors, setInstructors] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({
    full_name: '',
    email: '',
    specialty: '',
    bio: '',
    avatar: '',
    status: 'Active',
  });
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const { toast } = useToast();
  useDocumentTitle('Instructors');

  const loadInstructors = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await courseService.getAdminInstructors();
      setInstructors(normalizeArrayResponse(res, ['instructors', 'items', 'data']));
    } catch (err) {
      setError(extractApiError(err, 'Failed to load instructors.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadInstructors();
  }, []);

  const openCreate = () => {
    setEditing(null);
    setForm({ full_name: '', email: '', specialty: '', bio: '', avatar: '', status: 'Active' });
    setModalOpen(true);
  };

  const openEdit = (row) => {
    setEditing(row);
    setForm({
      full_name: row.full_name || row.name || '',
      email: row.email || '',
      specialty: row.specialty || row.title || '',
      bio: row.bio || '',
      avatar: row.avatar || row.photo || '',
      status: row.status || 'Active',
    });
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (editing) {
        await courseService.updateInstructor(editing.id, form);
        toast.success('Instructor updated.');
      } else {
        await courseService.createInstructor(form);
        toast.success('Instructor created.');
      }
      setModalOpen(false);
      loadInstructors();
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
      await courseService.deleteInstructor(deleteTarget.id);
      toast.success('Instructor deleted.');
      setDeleteTarget(null);
      loadInstructors();
    } catch (err) {
      toast.error(extractApiError(err));
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold">Instructors</h1>
          <p className="text-xs text-slate-500 mt-1">Manage faculty profiles and course assignments.</p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#DC2626] text-white text-xs font-semibold"
        >
          <Plus className="w-4 h-4" />
          Add Instructor
        </button>
      </div>

      {error && <ErrorBanner message={error} onRetry={loadInstructors} />}

      <DataTable
        columns={[
          { key: 'full_name', header: 'Full Name', render: (r) => r.full_name || r.name },
          { key: 'email', header: 'Email' },
          { key: 'specialty', header: 'Specialty' },
          { key: 'courses_count', header: 'Courses' },
          { key: 'status', header: 'Status', type: 'status' },
        ]}
        data={instructors}
        loading={loading}
        onEdit={openEdit}
        onDelete={(row) => setDeleteTarget(row)}
      />

      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Instructor' : 'Add Instructor'}
      >
        <form onSubmit={handleSave} className="space-y-4">
          <FormInput
            label="Full Name"
            required
            value={form.full_name}
            onChange={(e) => setForm({ ...form, full_name: e.target.value })}
          />
          <FormInput
            label="Email Address"
            type="email"
            required
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
          />
          <FormInput
            label="Specialty / Title"
            required
            value={form.specialty}
            onChange={(e) => setForm({ ...form, specialty: e.target.value })}
          />
          <FormInput
            label="Avatar Image URL"
            value={form.avatar}
            onChange={(e) => setForm({ ...form, avatar: e.target.value })}
          />
          <FormTextarea
            label="Biography"
            rows={3}
            value={form.bio}
            onChange={(e) => setForm({ ...form, bio: e.target.value })}
          />
          <FormSelect
            label="Status"
            value={form.status}
            options={ACCOUNT_STATUSES}
            onChange={(e) => setForm({ ...form, status: e.target.value })}
          />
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
              Save
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        loading={deleting}
        title="Delete Instructor"
        message={`Delete instructor "${deleteTarget?.full_name || deleteTarget?.name}"?`}
      />
    </div>
  );
}
