import React, { useEffect, useState } from 'react';
import { Plus, Save } from 'lucide-react';
import ConfirmDialog from '../../../components/common/ConfirmDialog';
import ErrorBanner from '../../../components/common/ErrorBanner';
import { Spinner } from '../../../components/common/LoadingScreen';
import Modal from '../../../components/common/Modal';
import { FormInput, FormTextarea } from '../../../components/forms/FormControls';
import DataTable from '../../../components/tables/DataTable';
import { useToast } from '../../../context/ToastContext';
import { useDocumentTitle } from '../../../hooks/useDocumentTitle';
import adminService from '../../../services/adminService';
import { extractApiError, normalizeArrayResponse, slugify } from '../../../utils/formatters';

export default function AdminRolesPage() {
  const [roles, setRoles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({ name: '', slug: '', description: '' });
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const { toast } = useToast();
  useDocumentTitle('Roles');

  const loadRoles = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await adminService.getRoles();
      setRoles(normalizeArrayResponse(res, ['roles', 'items', 'data']));
    } catch (err) {
      setError(extractApiError(err, 'Failed to load roles.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadRoles();
  }, []);

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (editing) {
        await adminService.updateRole(editing.id, form);
        toast.success('Role updated.');
      } else {
        await adminService.createRole(form);
        toast.success('Role created.');
      }
      setModalOpen(false);
      loadRoles();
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
      await adminService.deleteRole(deleteTarget.id);
      toast.success('Role deleted.');
      setDeleteTarget(null);
      loadRoles();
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
          <h1 className="text-2xl font-extrabold">Administrator Roles</h1>
          <p className="text-xs text-slate-500 mt-1">Define institutional roles for administrative staff.</p>
        </div>
        <button
          type="button"
          onClick={() => {
            setEditing(null);
            setForm({ name: '', slug: '', description: '' });
            setModalOpen(true);
          }}
          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#DC2626] text-white text-xs font-semibold"
        >
          <Plus className="w-4 h-4" />
          Add Role
        </button>
      </div>

      {error && <ErrorBanner message={error} onRetry={loadRoles} />}

      <DataTable
        columns={[
          { key: 'name', header: 'Role Name' },
          { key: 'slug', header: 'Slug' },
          { key: 'description', header: 'Description' },
        ]}
        data={roles}
        loading={loading}
        onEdit={(row) => {
          setEditing(row);
          setForm({ name: row.name, slug: row.slug, description: row.description || '' });
          setModalOpen(true);
        }}
        onDelete={(row) => setDeleteTarget(row)}
      />

      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Role' : 'Create Role'}
      >
        <form onSubmit={handleSave} className="space-y-4">
          <FormInput
            label="Role Name"
            required
            value={form.name}
            onChange={(e) =>
              setForm({
                ...form,
                name: e.target.value,
                slug: editing ? form.slug : slugify(e.target.value),
              })
            }
          />
          <FormInput
            label="Role Slug"
            required
            value={form.slug}
            onChange={(e) => setForm({ ...form, slug: slugify(e.target.value) })}
          />
          <FormTextarea
            label="Description"
            rows={3}
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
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
              Save Role
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        loading={deleting}
        title="Delete Role"
        message={`Delete role "${deleteTarget?.name}"?`}
      />
    </div>
  );
}
