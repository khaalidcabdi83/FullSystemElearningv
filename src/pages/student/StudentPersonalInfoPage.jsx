import React, { useEffect, useState } from 'react';
import { Save } from 'lucide-react';
import ErrorBanner from '../../components/common/ErrorBanner';
import LoadingScreen, { Spinner } from '../../components/common/LoadingScreen';
import { FormInput, FormTextarea } from '../../components/forms/FormControls';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import userService from '../../services/userService';
import { extractApiError, formatDate, normalizeObjectResponse } from '../../utils/formatters';

export default function StudentPersonalInfoPage() {
  const { user, updateUserState } = useAuth();
  const { toast } = useToast();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [form, setForm] = useState({
    full_name: '',
    phone: '',
    date_of_birth: '',
    gender: '',
    address: '',
    city: '',
    country: '',
    bio: '',
  });
  const [readOnlyMeta, setReadOnlyMeta] = useState({});

  useDocumentTitle('Personal Information');

  useEffect(() => {
    if (!user?.id) return;
    userService
      .getProfile(user.id)
      .then((res) => {
        const d = normalizeObjectResponse(res);
        setForm({
          full_name: d.full_name || '',
          phone: d.phone || '',
          date_of_birth: d.date_of_birth || '',
          gender: d.gender || '',
          address: d.address || '',
          city: d.city || '',
          country: d.country || '',
          bio: d.bio || '',
        });
        setReadOnlyMeta({
          student_code: d.student_code || d.id,
          role: d.role || 'student',
          status: d.status || 'Active',
          created_at: d.created_at,
        });
      })
      .catch((err) => setError(extractApiError(err)))
      .finally(() => setLoading(false));
  }, [user?.id]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      await userService.updateProfile(user.id, form);
      updateUserState({ full_name: form.full_name, phone: form.phone });
      toast.success('Personal information saved.');
    } catch (err) {
      setError(extractApiError(err, 'Unable to update personal information.'));
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <LoadingScreen message="Loading personal information..." />;

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h2 className="text-2xl font-extrabold">Personal Information</h2>
        <p className="text-xs text-slate-500 mt-1">
          Keep your student demographic and contact details accurate.
        </p>
      </div>

      {error && <ErrorBanner message={error} />}

      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 space-y-6">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 text-xs">
          <div>
            <p className="text-slate-500">Student ID</p>
            <p className="font-bold mt-0.5">{readOnlyMeta.student_code || '—'}</p>
          </div>
          <div>
            <p className="text-slate-500">Role</p>
            <p className="font-bold capitalize mt-0.5">{readOnlyMeta.role}</p>
          </div>
          <div>
            <p className="text-slate-500">Account Status</p>
            <p className="font-bold mt-0.5">{readOnlyMeta.status}</p>
          </div>
          <div>
            <p className="text-slate-500">Created Date</p>
            <p className="font-bold mt-0.5">{formatDate(readOnlyMeta.created_at)}</p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid sm:grid-cols-2 gap-4">
            <FormInput
              label="Full Name"
              required
              value={form.full_name}
              onChange={(e) => setForm({ ...form, full_name: e.target.value })}
            />
            <FormInput
              label="Phone Number"
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
            />
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <FormInput
              label="Date of Birth"
              type="date"
              value={form.date_of_birth}
              onChange={(e) => setForm({ ...form, date_of_birth: e.target.value })}
            />
            <FormInput
              label="Gender"
              value={form.gender}
              onChange={(e) => setForm({ ...form, gender: e.target.value })}
              placeholder="Male / Female"
            />
          </div>

          <div className="grid sm:grid-cols-3 gap-4">
            <FormInput
              label="Address"
              value={form.address}
              onChange={(e) => setForm({ ...form, address: e.target.value })}
            />
            <FormInput
              label="City"
              value={form.city}
              onChange={(e) => setForm({ ...form, city: e.target.value })}
            />
            <FormInput
              label="Country"
              value={form.country}
              onChange={(e) => setForm({ ...form, country: e.target.value })}
            />
          </div>

          <FormTextarea
            label="Academic Bio"
            rows={3}
            value={form.bio}
            onChange={(e) => setForm({ ...form, bio: e.target.value })}
          />

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#DC2626] hover:bg-red-700 text-white text-sm font-semibold disabled:opacity-60"
            >
              {saving ? <Spinner size="sm" /> : <Save className="w-4 h-4" />}
              Update Information
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
