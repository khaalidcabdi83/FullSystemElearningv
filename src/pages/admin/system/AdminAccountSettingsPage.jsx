import React, { useState } from 'react';
import { KeyRound, Save } from 'lucide-react';
import ErrorBanner from '../../../components/common/ErrorBanner';
import { Spinner } from '../../../components/common/LoadingScreen';
import { FormInput } from '../../../components/forms/FormControls';
import { useAuth } from '../../../context/AuthContext';
import { useToast } from '../../../context/ToastContext';
import { useDocumentTitle } from '../../../hooks/useDocumentTitle';
import adminService from '../../../services/adminService';
import userService from '../../../services/userService';
import { extractApiError } from '../../../utils/formatters';
import { isStrongPassword } from '../../../utils/validators';

export default function AdminAccountSettingsPage() {
  const { user, updateUserState } = useAuth();
  const { toast } = useToast();
  const [profile, setProfile] = useState({
    full_name: user?.full_name || '',
    username: user?.username || '',
    email: user?.email || '',
  });
  const [passwords, setPasswords] = useState({
    current_password: '',
    new_password: '',
    confirm_password: '',
  });
  const [savingProfile, setSavingProfile] = useState(false);
  const [savingPass, setSavingPass] = useState(false);
  const [error, setError] = useState('');

  useDocumentTitle('Account Settings');

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setSavingProfile(true);
    setError('');
    try {
      await adminService.updateAdmin(user.id, profile);
      updateUserState(profile);
      toast.success('Administrator profile updated.');
    } catch (err) {
      setError(extractApiError(err));
    } finally {
      setSavingProfile(false);
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    setError('');
    if (!isStrongPassword(passwords.new_password)) {
      return setError('Password must be 8+ chars with uppercase, lowercase, and a number.');
    }
    if (passwords.new_password !== passwords.confirm_password) {
      return setError('Passwords do not match.');
    }
    setSavingPass(true);
    try {
      await userService.changePassword({
        current_password: passwords.current_password,
        new_password: passwords.new_password,
      });
      toast.success('Administrator password changed.');
      setPasswords({ current_password: '', new_password: '', confirm_password: '' });
    } catch (err) {
      setError(extractApiError(err));
    } finally {
      setSavingPass(false);
    }
  };

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold">Account Settings</h1>
        <p className="text-xs text-slate-500 mt-1">Manage your personal administrator credentials.</p>
      </div>

      {error && <ErrorBanner message={error} />}

      <form
        onSubmit={handleSaveProfile}
        className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 space-y-4"
      >
        <h2 className="text-base font-bold">Profile Details</h2>
        <div className="grid sm:grid-cols-3 gap-4">
          <FormInput
            label="Full Name"
            required
            value={profile.full_name}
            onChange={(e) => setProfile({ ...profile, full_name: e.target.value })}
          />
          <FormInput
            label="Username"
            required
            value={profile.username}
            onChange={(e) => setProfile({ ...profile, username: e.target.value })}
          />
          <FormInput
            label="Email"
            type="email"
            required
            value={profile.email}
            onChange={(e) => setProfile({ ...profile, email: e.target.value })}
          />
        </div>
        <div className="flex justify-end">
          <button
            type="submit"
            disabled={savingProfile}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#DC2626] text-white text-xs font-semibold"
          >
            {savingProfile ? <Spinner size="sm" /> : <Save className="w-3.5 h-3.5" />}
            Save Profile
          </button>
        </div>
      </form>

      <form
        onSubmit={handleChangePassword}
        className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 space-y-4"
      >
        <h2 className="text-base font-bold">Update Password</h2>
        <div className="grid sm:grid-cols-3 gap-4">
          <FormInput
            label="Current Password"
            type="password"
            required
            value={passwords.current_password}
            onChange={(e) => setPasswords({ ...passwords, current_password: e.target.value })}
          />
          <FormInput
            label="New Password"
            type="password"
            required
            value={passwords.new_password}
            onChange={(e) => setPasswords({ ...passwords, new_password: e.target.value })}
          />
          <FormInput
            label="Confirm Password"
            type="password"
            required
            value={passwords.confirm_password}
            onChange={(e) => setPasswords({ ...passwords, confirm_password: e.target.value })}
          />
        </div>
        <div className="flex justify-end">
          <button
            type="submit"
            disabled={savingPass}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#F97316] text-white text-xs font-semibold"
          >
            {savingPass ? <Spinner size="sm" /> : <KeyRound className="w-3.5 h-3.5" />}
            Change Password
          </button>
        </div>
      </form>
    </div>
  );
}
