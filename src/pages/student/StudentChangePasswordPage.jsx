import React, { useState } from 'react';
import { KeyRound } from 'lucide-react';
import ErrorBanner from '../../components/common/ErrorBanner';
import { Spinner } from '../../components/common/LoadingScreen';
import { FormInput } from '../../components/forms/FormControls';
import { useToast } from '../../context/ToastContext';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import userService from '../../services/userService';
import { extractApiError } from '../../utils/formatters';
import { isStrongPassword } from '../../utils/validators';

export default function StudentChangePasswordPage() {
  const [form, setForm] = useState({
    current_password: '',
    new_password: '',
    confirm_password: '',
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const { toast } = useToast();

  useDocumentTitle('Change Password');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (!isStrongPassword(form.new_password)) {
      return setError(
        'New password must be at least 8 characters and include uppercase, lowercase, and a number.'
      );
    }
    if (form.new_password !== form.confirm_password) {
      return setError('New password and confirmation do not match.');
    }
    setSubmitting(true);
    try {
      await userService.changePassword({
        current_password: form.current_password,
        new_password: form.new_password,
      });
      toast.success('Password changed successfully.');
      setForm({ current_password: '', new_password: '', confirm_password: '' });
    } catch (err) {
      setError(extractApiError(err, 'Unable to change password.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-xl space-y-6">
      <div>
        <h2 className="text-2xl font-extrabold">Change Password</h2>
        <p className="text-xs text-slate-500 mt-1">
          Update your password regularly to keep your account secure.
        </p>
      </div>

      {error && <ErrorBanner message={error} />}

      <form
        onSubmit={handleSubmit}
        className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 space-y-4"
      >
        <FormInput
          label="Current Password"
          type="password"
          required
          value={form.current_password}
          onChange={(e) => setForm({ ...form, current_password: e.target.value })}
        />
        <FormInput
          label="New Password"
          type="password"
          required
          hint="Minimum 8 characters with uppercase, lowercase, and number."
          value={form.new_password}
          onChange={(e) => setForm({ ...form, new_password: e.target.value })}
        />
        <FormInput
          label="Confirm New Password"
          type="password"
          required
          value={form.confirm_password}
          onChange={(e) => setForm({ ...form, confirm_password: e.target.value })}
        />

        <div className="pt-2 flex justify-end">
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#DC2626] hover:bg-red-700 text-white text-sm font-semibold disabled:opacity-60"
          >
            {submitting ? <Spinner size="sm" /> : <KeyRound className="w-4 h-4" />}
            Update Password
          </button>
        </div>
      </form>
    </div>
  );
}
