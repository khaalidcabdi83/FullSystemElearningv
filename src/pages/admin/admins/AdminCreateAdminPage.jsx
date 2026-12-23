import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, UserPlus } from 'lucide-react';
import ErrorBanner from '../../../components/common/ErrorBanner';
import { Spinner } from '../../../components/common/LoadingScreen';
import { FormInput, FormSelect } from '../../../components/forms/FormControls';
import { useToast } from '../../../context/ToastContext';
import { useDocumentTitle } from '../../../hooks/useDocumentTitle';
import adminService from '../../../services/adminService';
import { ACCOUNT_STATUSES, ADMIN_PERMISSIONS } from '../../../utils/constants';
import { extractApiError, normalizeArrayResponse } from '../../../utils/formatters';
import { isStrongPassword, isValidEmail } from '../../../utils/validators';

export default function AdminCreateAdminPage() {
  const [roles, setRoles] = useState([]);
  const [form, setForm] = useState({
    full_name: '',
    username: '',
    email: '',
    password: '',
    role: 'admin',
    status: 'Active',
    permissions: ['dashboard.view'],
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const navigate = useNavigate();
  const { toast } = useToast();
  useDocumentTitle('Create Administrator');

  useEffect(() => {
    adminService
      .getRoles()
      .then((res) => setRoles(normalizeArrayResponse(res, ['roles', 'items', 'data'])))
      .catch(() => {});
  }, []);

  const togglePermission = (perm) => {
    setForm((prev) => ({
      ...prev,
      permissions: prev.permissions.includes(perm)
        ? prev.permissions.filter((p) => p !== perm)
        : [...prev.permissions, perm],
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (!isValidEmail(form.email)) return setError('Invalid email address.');
    if (!isStrongPassword(form.password)) {
      return setError('Password must be 8+ characters with uppercase, lowercase, and a number.');
    }
    setSaving(true);
    try {
      await adminService.createAdmin(form);
      toast.success('Administrator account created.');
      navigate('/professional/admins');
    } catch (err) {
      setError(extractApiError(err, 'Unable to create administrator.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-3xl space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-extrabold">Create Administrator</h1>
          <p className="text-xs text-slate-500 mt-1">
            Provision a new admin user with explicit role and module permissions.
          </p>
        </div>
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
        onSubmit={handleSubmit}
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
          <FormInput
            label="Password"
            type="password"
            required
            value={form.password}
            onChange={(e) => setForm({ ...form, password: e.target.value })}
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
          <FormSelect
            label="Account Status"
            value={form.status}
            onChange={(e) => setForm({ ...form, status: e.target.value })}
            options={ACCOUNT_STATUSES}
          />
        </div>

        <div className="space-y-2">
          <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
            Assigned Module Permissions
          </p>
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
            {saving ? <Spinner size="sm" /> : <UserPlus className="w-4 h-4" />}
            Create Administrator
          </button>
        </div>
      </form>
    </div>
  );
}
