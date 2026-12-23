import React, { useCallback, useEffect, useState } from 'react';
import { Eye, Globe, Power, Save, Upload } from 'lucide-react';
import ErrorBanner from '../common/ErrorBanner';
import LoadingScreen, { Spinner } from '../common/LoadingScreen';
import Modal from '../common/Modal';
import StatusBadge from '../common/StatusBadge';
import { FormInput, FormSelect, FormTextarea } from '../forms/FormControls';
import { useCMS } from '../../context/CMSContext';
import { useToast } from '../../context/ToastContext';
import contentService from '../../services/contentService';
import { CONTENT_STATUSES } from '../../utils/constants';
import { extractApiError, normalizeObjectResponse, resolveMediaUrl } from '../../utils/formatters';

export default function CMSDocumentEditor({
  pageKey,
  title,
  subtitle,
  fields = [],
  renderPreview = null,
}) {
  const [form, setForm] = useState({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploadingField, setUploadingField] = useState('');
  const [error, setError] = useState('');
  const [previewOpen, setPreviewOpen] = useState(false);

  const { toast } = useToast();
  const { refreshCMS } = useCMS();

  const loadDocument = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await contentService.getAdminPage(pageKey);
      const data = normalizeObjectResponse(res);
      setForm({
        status: 'Published',
        is_active: true,
        ...data,
      });
    } catch (err) {
      setError(extractApiError(err, `Failed to load ${title} content.`));
    } finally {
      setLoading(false);
    }
  }, [pageKey, title]);

  useEffect(() => {
    loadDocument();
  }, [loadDocument]);

  const handleSave = async (nextStatus = null) => {
    setSaving(true);
    setError('');
    try {
      const payload = {
        ...form,
        ...(nextStatus ? { status: nextStatus } : {}),
      };
      await contentService.saveAdminPage(pageKey, payload);
      setForm(payload);
      await refreshCMS();
      toast.success(`${title} saved successfully.`);
    } catch (err) {
      setError(extractApiError(err, `Failed to save ${title}.`));
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async () => {
    const nextActive = !form.is_active;
    const nextStatus = nextActive ? 'Published' : 'Draft';
    await handleSave(nextStatus);
    setForm((prev) => ({ ...prev, is_active: nextActive, status: nextStatus }));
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
      toast.success('Image uploaded.');
    } catch (err) {
      toast.error(extractApiError(err, 'Image upload failed.'));
    } finally {
      setUploadingField('');
    }
  };

  if (loading) return <LoadingScreen message={`Loading ${title}...`} />;

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl font-extrabold">{title}</h1>
            <StatusBadge status={form.status || 'Draft'} />
          </div>
          {subtitle && <p className="text-xs text-slate-500 mt-1">{subtitle}</p>}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setPreviewOpen(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold hover:border-[#F97316]"
          >
            <Eye className="w-3.5 h-3.5" />
            Preview
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={handleToggleActive}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold hover:border-[#DC2626]"
          >
            <Power className="w-3.5 h-3.5 text-[#F97316]" />
            {form.status === 'Published' ? 'Unpublish' : 'Publish'}
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={() => handleSave()}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#DC2626] hover:bg-red-700 text-white text-xs font-semibold disabled:opacity-60"
          >
            {saving ? <Spinner size="sm" /> : <Save className="w-3.5 h-3.5" />}
            Save Changes
          </button>
        </div>
      </div>

      {error && <ErrorBanner message={error} onRetry={loadDocument} />}

      <form
        onSubmit={(e) => {
          e.preventDefault();
          handleSave();
        }}
        className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 space-y-5"
      >
        <div className="grid sm:grid-cols-2 gap-4 pb-4 border-b border-slate-100 dark:border-slate-800">
          <FormSelect
            label="Publication Status"
            value={form.status || 'Published'}
            onChange={(e) => setForm({ ...form, status: e.target.value })}
            options={CONTENT_STATUSES}
          />
          <div className="flex items-end pb-1">
            <label className="inline-flex items-center gap-2.5 text-sm font-medium cursor-pointer">
              <input
                type="checkbox"
                checked={form.is_active !== false}
                onChange={(e) => setForm({ ...form, is_active: e.target.checked })}
                className="w-4 h-4 accent-[#DC2626]"
              />
              Active on Public Website
            </label>
          </div>
        </div>

        <div className="grid sm:grid-cols-2 gap-4">
          {fields.map((field) => {
            const val = form[field.name] ?? '';
            if (field.type === 'textarea') {
              return (
                <FormTextarea
                  key={field.name}
                  className={field.fullWidth ? 'sm:col-span-2' : ''}
                  label={field.label}
                  rows={field.rows || 4}
                  required={field.required}
                  placeholder={field.placeholder}
                  value={val}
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
                    placeholder="https://... or upload image"
                  />
                  <div className="flex items-center gap-3">
                    <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold cursor-pointer hover:border-[#F97316]">
                      {uploadingField === field.name ? (
                        <Spinner size="sm" />
                      ) : (
                        <Upload className="w-3.5 h-3.5" />
                      )}
                      Upload Image
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => handleImageUpload(field.name, e.target.files?.[0])}
                      />
                    </label>
                    {val && (
                      <img
                        src={resolveMediaUrl(val)}
                        alt={field.label}
                        className="h-10 w-16 rounded-lg object-cover border border-slate-200"
                      />
                    )}
                  </div>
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
                placeholder={field.placeholder}
                value={val}
                onChange={(e) => setForm({ ...form, [field.name]: e.target.value })}
              />
            );
          })}
        </div>

        {/* SEO Metadata Section */}
        <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-4">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#F97316]">
            <Globe className="w-4 h-4" />
            SEO Metadata
          </div>
          <div className="grid sm:grid-cols-2 gap-4">
            <FormInput
              label="SEO Title"
              value={form.seo_title || ''}
              onChange={(e) => setForm({ ...form, seo_title: e.target.value })}
              placeholder="Page title for search engines"
            />
            <FormInput
              label="SEO Keywords"
              value={form.seo_keywords || ''}
              onChange={(e) => setForm({ ...form, seo_keywords: e.target.value })}
              placeholder="e-learning, courses, aqoonlearn"
            />
            <FormTextarea
              className="sm:col-span-2"
              label="SEO Description"
              rows={2}
              value={form.seo_description || ''}
              onChange={(e) => setForm({ ...form, seo_description: e.target.value })}
              placeholder="Meta description summary..."
            />
          </div>
        </div>
      </form>

      {/* Preview Before Publishing Modal */}
      <Modal
        isOpen={previewOpen}
        onClose={() => setPreviewOpen(false)}
        title={`Live Preview: ${title}`}
        subtitle={`Current Status: ${form.status || 'Draft'}`}
        size="lg"
        footer={
          <>
            <button
              type="button"
              onClick={() => setPreviewOpen(false)}
              className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold"
            >
              Close Preview
            </button>
            <button
              type="button"
              onClick={async () => {
                await handleSave('Published');
                setPreviewOpen(false);
              }}
              className="px-4 py-2 rounded-xl bg-[#DC2626] text-white text-xs font-semibold"
            >
              Approve &amp; Publish
            </button>
          </>
        }
      >
        {renderPreview ? (
          renderPreview(form)
        ) : (
          <div className="space-y-4">
            <h2 className="text-2xl font-extrabold">{form.heading || form.title || title}</h2>
            {(form.hero_image || form.image_url) && (
              <img
                src={resolveMediaUrl(form.hero_image || form.image_url)}
                alt="Preview"
                className="w-full max-h-60 object-cover rounded-2xl"
              />
            )}
            <p className="text-sm text-slate-600 dark:text-slate-300 whitespace-pre-line">
              {form.description || form.content || form.body || 'No body text entered yet.'}
            </p>
          </div>
        )}
      </Modal>
    </div>
  );
}
