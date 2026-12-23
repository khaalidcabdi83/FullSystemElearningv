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
import { extractApiError, normalizeArrayResponse, slugify } from '../../../utils/formatters';

export default function AdminCategoriesPage() {
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({ name: '', slug: '', description: '', status: 'Active' });
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const { toast } = useToast();
  useDocumentTitle('Categories');

  const loadCategories = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await courseService.getAdminCategories();
      setCategories(normalizeArrayResponse(res, ['categories', 'items', 'data']));
    } catch (err) {
      setError(extractApiError(err, 'Failed to load categories.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadCategories();
  }, []);

  const openCreate = () => {
    setEditing(null);
    setForm({ name: '', slug: '', description: '', status: 'Active' });
    setModalOpen(true);
  };

  const openEdit = (row) => {
    setEditing(row);
    setForm({
      name: row.name || '',
      slug: row.slug || '',
      description: row.description || '',
      status: row.status || 'Active',
    });
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (editing) {
        await courseService.updateCategory(editing.id, form);
        toast.success('Category updated.');
      } else {
        await courseService.createCategory(form);
        toast.success('Category created.');
      }
      setModalOpen(false);
      loadCategories();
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
      await courseService.deleteCategory(deleteTarget.id);
      toast.success('Category deleted.');
      setDeleteTarget(null);
      loadCategories();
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
          <h1 className="text-2xl font-extrabold">Course Categories</h1>
          <p className="text-xs text-slate-500 mt-1">Organize courses into structured academic tracks.</p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#DC2626] text-white text-xs font-semibold"
        >
          <Plus className="w-4 h-4" />
          Add Category
        </button>
      </div>

      {error && <ErrorBanner message={error} onRetry={loadCategories} />}

      <DataTable
        columns={[
          { key: 'name', header: 'Name' },
          { key: 'slug', header: 'Slug' },
          { key: 'courses_count', header: 'Courses' },
          { key: 'status', header: 'Status', type: 'status' },
        ]}
        data={categories}
        loading={loading}
        onEdit={openEdit}
        onDelete={(row) => setDeleteTarget(row)}
      />

      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Category' : 'Add Category'}
      >
        <form onSubmit={handleSave} className="space-y-4">
          <FormInput
            label="Category Name"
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
            label="Slug"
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
        title="Delete Category"
        message={`Delete category "${deleteTarget?.name}"?`}
      />
    </div>
  );
}
