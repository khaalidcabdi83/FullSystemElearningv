import React, { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, Eye, Plus, Power, Save, Upload } from 'lucide-react';
import ConfirmDialog from '../common/ConfirmDialog';
import ErrorBanner from '../common/ErrorBanner';
import { Spinner } from '../common/LoadingScreen';
import Modal from '../common/Modal';
import StatusBadge from '../common/StatusBadge';
import { FormInput, FormSelect, FormTextarea } from '../forms/FormControls';
import DataTable from '../tables/DataTable';
import { useCMS } from '../../context/CMSContext';
import { useToast } from '../../context/ToastContext';
import contentService from '../../services/contentService';
import { CONTENT_STATUSES } from '../../utils/constants';
import { extractApiError, normalizeArrayResponse, normalizeObjectResponse, resolveMediaUrl } from '../../utils/formatters';

export default function CMSCollectionManager({
  resource,
  title,
  subtitle,
  columns = [],
  fields = [],
  defaultItem = {},
}) {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [editorOpen, setEditorOpen] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [form, setForm] = useState(defaultItem);
  const [saving, setSaving] = useState(false);
  const [uploadingField, setUploadingField] = useState('');

  const [previewItem, setPreviewItem] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const { toast } = useToast();
  const { refreshCMS } = useCMS();

  const loadItems = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await contentService.getCollection(resource);
      setItems(normalizeArrayResponse(res, [resource, 'items', 'data']));
    } catch (err) {
      setError(extractApiError(err, `Failed to load ${title}.`));
    } finally {
      setLoading(false);
    }
  }, [resource, title]);

  useEffect(() => {
    loadItems();
  }, [loadItems]);

  const openCreate = () => {
    setEditingItem(null);
    setForm({ status: 'Published', is_active: true, ...defaultItem });
    setEditorOpen(true);
  };

  const openEdit = (row) => {
    setEditingItem(row);
    setForm({ ...defaultItem, ...row });
    setEditorOpen(true);
  };

  const handleSave = async (e) => {
    e?.preventDefault();
    setSaving(true);
    try {
      if (editingItem?.id) {
        await contentService.updateCollectionItem(resource, editingItem.id, form);
        toast.success('Item updated successfully.');
      } else {
        await contentService.createCollectionItem(resource, form);
        toast.success('Item created successfully.');
      }
      setEditorOpen(false);
      await loadItems();
      await refreshCMS();
    } catch (err) {
      toast.error(extractApiError(err, 'Unable to save item.'));
    } finally {
      setSaving(false);
    }
  };

  const handleToggleStatus = async (row) => {
    const isPublished = String(row.status).toLowerCase() === 'published';
    const nextStatus = isPublished ? 'Draft' : 'Published';
    const nextActive = !isPublished;
    try {
      await contentService.updateCollectionItemStatus(resource, row.id, {
        status: nextStatus,
        is_active: nextActive,
      });
      toast.success(`Item ${isPublished ? 'unpublished' : 'published'}.`);
      await loadItems();
      await refreshCMS();
    } catch (err) {
      toast.error(extractApiError(err, 'Failed to change status.'));
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await contentService.deleteCollectionItem(resource, deleteTarget.id);
      toast.success('Item deleted.');
      setDeleteTarget(null);
      await loadItems();
      await refreshCMS();
    } catch (err) {
      toast.error(extractApiError(err, 'Unable to delete item.'));
    } finally {
      setDeleting(false);
    }
  };

  const handleImageUpload = async (fieldName, file) => {
    if (!file) return;
    const fd = new FormData();
    fd.append('file', file);
    setUploadingField(fieldName);
    try {
      const res = await contentService.uploadMediaAsset(fd);
      const data = normalizeObjectResponse(res);
      setForm((prev) => ({ ...prev, [fieldName]: data.url || data.path }));
      toast.success('Media uploaded.');
    } catch (err) {
      toast.error(extractApiError(err, 'Media upload failed.'));
    } finally {
      setUploadingField('');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold">{title}</h1>
          {subtitle && <p className="text-xs text-slate-500 mt-1">{subtitle}</p>}
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#DC2626] hover:bg-red-700 text-white text-xs font-semibold self-start"
        >
          <Plus className="w-4 h-4" />
          Add New
        </button>
      </div>

      {error && <ErrorBanner message={error} onRetry={loadItems} />}

      <DataTable
        columns={[
          ...columns,
          { key: 'status', header: 'Status', type: 'status' },
        ]}
        data={items}
        loading={loading}
        filters={[{ key: 'status', label: 'Status', options: CONTENT_STATUSES }]}
        onView={(row) => setPreviewItem(row)}
        onEdit={openEdit}
        onDelete={(row) => setDeleteTarget(row)}
        renderActions={(row) => (
          <button
            type="button"
            onClick={() => handleToggleStatus(row)}
            className="p-1.5 rounded-lg text-slate-500 hover:text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950/40"
            title={String(row.status).toLowerCase() === 'published' ? 'Unpublish' : 'Publish'}
          >
            <Power className="w-4 h-4" />
          </button>
        )}
      />

      {/* Create / Edit Modal */}
      <Modal
        isOpen={editorOpen}
        onClose={() => setEditorOpen(false)}
        title={editingItem ? `Edit ${title}` : `Create ${title}`}
        size="lg"
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid sm:grid-cols-2 gap-4">
            {fields.map((field) => {
              const val = form[field.name] ?? '';
              if (field.type === 'textarea') {
                return (
                  <FormTextarea
                    key={field.name}
                    className={field.fullWidth ? 'sm:col-span-2' : ''}
                    label={field.label}
                    required={field.required}
                    rows={field.rows || 3}
                    value={val}
                    onChange={(e) => setForm({ ...form, [field.name]: e.target.value })}
                  />
                );
              }
              if (field.type === 'select') {
                return (
                  <FormSelect
                    key={field.name}
                    label={field.label}
                    required={field.required}
                    value={val}
                    options={field.options || []}
                    onChange={(e) => setForm({ ...form, [field.name]: e.target.value })}
                  />
                );
              }
              if (field.type === 'image') {
                return (
                  <div key={field.name} className={field.fullWidth ? 'sm:col-span-2 space-y-2' : 'space-y-2'}>
                    <FormInput
                      label={field.label}
                      value={val}
                      onChange={(e) => setForm({ ...form, [field.name]: e.target.value })}
                      placeholder="https://..."
                    />
                    <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold cursor-pointer">
                      {uploadingField === field.name ? (
                        <Spinner size="sm" />
                      ) : (
                        <Upload className="w-3.5 h-3.5" />
                      )}
                      Upload File
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => handleImageUpload(field.name, e.target.files?.[0])}
                      />
                    </label>
                  </div>
                );
              }
              return (
                <FormInput
                  key={field.name}
                  className={field.fullWidth ? 'sm:col-span-2' : ''}
                  label={field.label}
                  type={field.type || 'text'}
                  required={field.required}
                  value={val}
                  onChange={(e) => setForm({ ...form, [field.name]: e.target.value })}
                />
              );
            })}

            <FormSelect
              label="Status"
              value={form.status || 'Published'}
              options={CONTENT_STATUSES}
              onChange={(e) => setForm({ ...form, status: e.target.value })}
            />
            <div className="flex items-end pb-2">
              <label className="inline-flex items-center gap-2 text-xs font-semibold cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.is_active !== false}
                  onChange={(e) => setForm({ ...form, is_active: e.target.checked })}
                  className="w-4 h-4 accent-[#DC2626]"
                />
                Active
              </label>
            </div>
          </div>

          <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setPreviewItem(form)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold"
            >
              <Eye className="w-3.5 h-3.5" />
              Preview
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#DC2626] text-white text-xs font-semibold disabled:opacity-60"
            >
              {saving ? <Spinner size="sm" /> : <Save className="w-3.5 h-3.5" />}
              Save Item
            </button>
          </div>
        </form>
      </Modal>

      {/* Preview Modal */}
      <Modal
        isOpen={Boolean(previewItem)}
        onClose={() => setPreviewItem(null)}
        title="Content Preview"
      >
        {previewItem && (
          <div className="space-y-3 text-sm">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase text-[#F97316]">Preview Mode</span>
              <StatusBadge status={previewItem.status || 'Draft'} />
            </div>
            {(previewItem.image_url || previewItem.url) &&
              /\.(png|jpg|jpeg|webp|gif|svg)/i.test(previewItem.image_url || previewItem.url) && (
                <img
                  src={resolveMediaUrl(previewItem.image_url || previewItem.url)}
                  alt="Preview"
                  className="w-full max-h-52 object-cover rounded-xl"
                />
              )}
            <div className="space-y-1.5">
              {Object.entries(previewItem)
                .filter(([k]) => !['id', 'created_at', 'updated_at'].includes(k))
                .map(([k, v]) => (
                  <div key={k} className="text-xs border-b border-slate-100 dark:border-slate-800 py-1.5">
                    <span className="font-semibold capitalize text-slate-500">
                      {k.replace(/_/g, ' ')}:
                    </span>{' '}
                    <span>{String(v ?? '—')}</span>
                  </div>
                ))}
            </div>
            {previewItem.id && String(previewItem.status).toLowerCase() !== 'published' && (
              <button
                type="button"
                onClick={async () => {
                  await handleToggleStatus(previewItem);
                  setPreviewItem(null);
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-semibold"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                Publish Now
              </button>
            )}
          </div>
        )}
      </Modal>

      {/* Delete Confirmation */}
      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        loading={deleting}
        title="Delete CMS Item"
        message="Are you sure you want to permanently remove this content item?"
        confirmLabel="Delete"
      />
    </div>
  );
}
