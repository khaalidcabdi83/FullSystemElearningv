import React, { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, KeyRound, Save } from 'lucide-react';
import ErrorBanner from '../../../components/common/ErrorBanner';
import LoadingScreen, { Spinner } from '../../../components/common/LoadingScreen';
import { FormInput, FormSelect } from '../../../components/forms/FormControls';
import { useAuth } from '../../../context/AuthContext';
import { useToast } from '../../../context/ToastContext';
import { useDocumentTitle } from '../../../hooks/useDocumentTitle';
import adminService from '../../../services/adminService';
import { ACCOUNT_STATUSES, ADMIN_PERMISSIONS } from '../../../utils/constants';
import { extractApiError, normalizeArrayResponse, normalizeObjectResponse } from '../../../utils/formatters';
import { isStrongPassword } from '../../../utils/validators';

export default function AdminEditAdminPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user, refreshUser } = useAuth();
  const { toast } = useToast();

  const [roles, setRoles] = useState([]);
  const [form, setForm] = useState({
    full_name: '',
    username: '',
    email: '',
    role: 'admin',
    status: 'Active',
    permissions: [],
  });
  const [newPassword, setNewPassword] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useDocumentTitle('Edit Administrator');

  useEffect(() => {
    Promise.all([adminService.getAdminById(id), adminService.getRoles()])
      .then(([aRes, rRes]) => {
        const a = normalizeObjectResponse(aRes);
        setForm({
          full_name: a.full_name || '',
          username: a.username || '',
          email: a.email || '',
          role: a.role || 'admin',
          status: a.status || 'Active',
          permissions: Array.isArray(a.permissions) ? a.permissions : [],
        });
        setRoles(normalizeArrayResponse(rRes, ['roles', 'items', 'data']));
      })
      .catch((err) => setError(extractApiError(err, 'Unable to load administrator record.')))
      .finally(() => setLoading(false));
  }, [id]);

  const togglePermission = (perm) => {
    setForm((prev) => ({
      ...prev,
      permissions: prev.permissions.includes(perm)
        ? prev.permissions.filter((p) => p !== perm)
        : [...prev.permissions, perm],
    }));
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      await adminService.updateAdmin(id, form);
      toast.success('Administrator details updated.');
      if (String(id) === String(user?.id)) {
        await refreshUser();
      }
      navigate('/professional/admins');
    } catch (err) {
      setError(extractApiError(err, 'Failed to update administrator.'));
    } finally {
      setSaving(false);
    }
  };

  const handleResetPassword = async () => {
    if (!isStrongPassword(newPassword)) {
      return toast.error('Password must be 8+ characters with uppercase, lowercase, and number.');
    }
    try {
      await adminService.resetAdminPassword(id, { password: newPassword });
      toast.success('Administrator password reset.');
      setNewPassword('');
    } catch (err) {
      toast.error(extractApiError(err));
    }
  };

  if (loading) return <LoadingScreen message="Loading administrator details..." />;

  return (
    <div className="max-w-3xl space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-extrabold">Edit Administrator</h1>
        <button
          type="button"
          onClick={() => navigate('/professional/admins')}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold"
        >
          <ArrowLeft className="w-4 h-4" />
          Back
        </button>
      </div>

      {error && <ErrorBanner message={error} />}

      <form
        onSubmit={handleSave}
        className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 space-y-5"
      >
        <div className="grid sm:grid-cols-2 gap-4">
          <FormInput
            label="Full Name"
            required
            value={form.full_name}
            onChange={(e) => setForm({ ...form, full_name: e.target.value })}
          />
          <FormInput
            label="Username"
            required
            value={form.username}
            onChange={(e) => setForm({ ...form, username: e.target.value })}
          />
          <FormInput
            label="Email"
            type="email"
            required
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
          />
          <FormSelect
            label="Status"
            value={form.status}
            onChange={(e) => setForm({ ...form, status: e.target.value })}
            options={ACCOUNT_STATUSES}
          />
          <FormSelect
            label="Role"
            value={form.role}
            onChange={(e) => setForm({ ...form, role: e.target.value })}
            options={
              roles.length > 0
                ? roles.map((r) => ({ value: r.slug || r.name, label: r.name }))
                : [
                    { value: 'admin', label: 'Administrator' },
                    { value: 'super_admin', label: 'Super Administrator' },
                  ]
            }
          />
        </div>

        <div className="space-y-2">
          <p className="text-xs font-bold uppercase tracking-wider text-slate-500">Permissions</p>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60">
            {ADMIN_PERMISSIONS.map((perm) => (
              <label key={perm} className="inline-flex items-center gap-2 text-xs cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.permissions.includes(perm)}
                  onChange={() => togglePermission(perm)}
                  className="w-4 h-4 accent-[#DC2626]"
                />
                <span>{perm}</span>
              </label>
            ))}
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#DC2626] text-white text-xs font-semibold disabled:opacity-60"
          >
            {saving ? <Spinner size="sm" /> : <Save className="w-4 h-4" />}
            Save Administrator
          </button>
        </div>
      </form>

      {/* Password Reset Card */}
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 flex flex-col sm:flex-row sm:items-end gap-4">
        <FormInput
          className="flex-1"
          label="Reset Administrator Password"
          type="password"
          value={newPassword}
          onChange={(e) => setNewPassword(e.target.value)}
          placeholder="Enter new strong password"
        />
        <button
          type="button"
          onClick={handleResetPassword}
          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#F97316] text-white text-xs font-semibold hover:bg-orange-600 shrink-0"
        >
          <KeyRound className="w-4 h-4" />
          Reset Password
        </button>
      </div>
    </div>
  );
}
