import React, { useEffect, useState } from 'react';
import { Save } from 'lucide-react';
import ErrorBanner from '../../../components/common/ErrorBanner';
import LoadingScreen, { Spinner } from '../../../components/common/LoadingScreen';
import { FormInput, FormSelect, FormTextarea } from '../../../components/forms/FormControls';
import { useToast } from '../../../context/ToastContext';
import adminService from '../../../services/adminService';
import { extractApiError, normalizeObjectResponse } from '../../../utils/formatters';

export default function SystemSettingsForm({ group, title, subtitle, fields = [] }) {
  const [form, setForm] = useState({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const { toast } = useToast();

  useEffect(() => {
    setLoading(true);
    setError('');
    adminService
      .getSystemSettings(group)
      .then((res) => setForm(normalizeObjectResponse(res)))
      .catch((err) => setError(extractApiError(err, `Failed to load ${title}.`)))
      .finally(() => setLoading(false));
  }, [group, title]);

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      await adminService.updateSystemSettings(group, form);
      toast.success(`${title} saved successfully.`);
    } catch (err) {
      setError(extractApiError(err, `Failed to save ${title}.`));
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <LoadingScreen message={`Loading ${title}...`} />;

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold">{title}</h1>
        {subtitle && <p className="text-xs text-slate-500 mt-1">{subtitle}</p>}
      </div>

      {error && <ErrorBanner message={error} />}

      <form
        onSubmit={handleSave}
        className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 space-y-4"
      >
        <div className="grid sm:grid-cols-2 gap-4">
          {fields.map((field) => {
            if (field.type === 'checkbox') {
              return (
                <label
                  key={field.name}
                  className="sm:col-span-2 flex items-center justify-between gap-4 p-3 rounded-xl border border-slate-200 dark:border-slate-800 cursor-pointer"
                >
                  <div>
                    <p className="text-sm font-semibold">{field.label}</p>
                    {field.hint && <p className="text-xs text-slate-500">{field.hint}</p>}
                  </div>
                  <input
                    type="checkbox"
                    checked={Boolean(form[field.name])}
                    onChange={(e) => setForm({ ...form, [field.name]: e.target.checked })}
                    className="w-5 h-5 accent-[#DC2626]"
                  />
                </label>
              );
            }
            if (field.type === 'select') {
              return (
                <FormSelect
                  key={field.name}
                  label={field.label}
                  value={form[field.name] ?? ''}
                  options={field.options || []}
                  onChange={(e) => setForm({ ...form, [field.name]: e.target.value })}
                />
              );
            }
            if (field.type === 'textarea') {
              return (
                <FormTextarea
                  key={field.name}
                  className={field.fullWidth ? 'sm:col-span-2' : ''}
                  label={field.label}
                  rows={field.rows || 3}
                  value={form[field.name] ?? ''}
                  onChange={(e) => setForm({ ...form, [field.name]: e.target.value })}
                />
              );
            }
            return (
              <FormInput
                key={field.name}
                className={field.fullWidth ? 'sm:col-span-2' : ''}
                label={field.label}
                type={field.type || 'text'}
                value={form[field.name] ?? ''}
                onChange={(e) => setForm({ ...form, [field.name]: e.target.value })}
              />
            );
          })}
        </div>

        <div className="pt-2 flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#DC2626] hover:bg-red-700 text-white text-xs font-semibold disabled:opacity-60"
          >
            {saving ? <Spinner size="sm" /> : <Save className="w-4 h-4" />}
            Save Settings
          </button>
        </div>
      </form>
    </div>
  );
}
