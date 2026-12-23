import React, { useEffect, useState } from 'react';
import { Save, ShieldCheck } from 'lucide-react';
import ErrorBanner from '../../components/common/ErrorBanner';
import LoadingScreen, { Spinner } from '../../components/common/LoadingScreen';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import userService from '../../services/userService';
import { extractApiError, normalizeObjectResponse } from '../../utils/formatters';

export default function StudentSecurityPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [settings, setSettings] = useState({
    two_factor_enabled: false,
    login_alerts: true,
    session_timeout_minutes: 60,
  });

  useDocumentTitle('Security Settings');

  useEffect(() => {
    if (!user?.id) return;
    userService
      .getSecuritySettings(user.id)
      .then((res) => {
        const d = normalizeObjectResponse(res);
        setSettings({
          two_factor_enabled: Boolean(d.two_factor_enabled),
          login_alerts: d.login_alerts !== false,
          session_timeout_minutes: Number(d.session_timeout_minutes || 60),
        });
      })
      .catch((err) => setError(extractApiError(err)))
      .finally(() => setLoading(false));
  }, [user?.id]);

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      await userService.updateSecuritySettings(user.id, settings);
      toast.success('Security preferences updated.');
    } catch (err) {
      setError(extractApiError(err, 'Failed to save security settings.'));
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <LoadingScreen message="Loading security settings..." />;

  return (
    <div className="max-w-2xl space-y-6">
      <div>
        <h2 className="text-2xl font-extrabold">Security Settings</h2>
        <p className="text-xs text-slate-500 mt-1">
          Protect your AQOONLEARN student account with login notifications and session controls.
        </p>
      </div>

      {error && <ErrorBanner message={error} />}

      <form
        onSubmit={handleSave}
        className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 space-y-5"
      >
        <div className="flex items-center gap-3 pb-4 border-b border-slate-100 dark:border-slate-800">
          <ShieldCheck className="w-6 h-6 text-[#DC2626]" />
          <div>
            <p className="text-sm font-bold">Account Protection</p>
            <p className="text-xs text-slate-500">Verified email: {user?.email}</p>
          </div>
        </div>

        <label className="flex items-center justify-between gap-4 cursor-pointer">
          <div>
            <p className="text-sm font-semibold">Two-Factor Authentication (Email OTP)</p>
            <p className="text-xs text-slate-500">Require a verification code on new device sign-ins.</p>
          </div>
          <input
            type="checkbox"
            checked={settings.two_factor_enabled}
            onChange={(e) =>
              setSettings((prev) => ({ ...prev, two_factor_enabled: e.target.checked }))
            }
            className="w-5 h-5 accent-[#DC2626]"
          />
        </label>

        <label className="flex items-center justify-between gap-4 cursor-pointer">
          <div>
            <p className="text-sm font-semibold">Login Activity Alerts</p>
            <p className="text-xs text-slate-500">Receive email notifications on sign-in events.</p>
          </div>
          <input
            type="checkbox"
            checked={settings.login_alerts}
            onChange={(e) => setSettings((prev) => ({ ...prev, login_alerts: e.target.checked }))}
            className="w-5 h-5 accent-[#DC2626]"
          />
        </label>

        <div className="pt-2 flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#DC2626] hover:bg-red-700 text-white text-sm font-semibold disabled:opacity-60"
          >
            {saving ? <Spinner size="sm" /> : <Save className="w-4 h-4" />}
            Save Security Settings
          </button>
        </div>
      </form>
    </div>
  );
}
