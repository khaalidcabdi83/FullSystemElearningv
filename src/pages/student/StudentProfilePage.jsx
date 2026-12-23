import React, { useEffect, useState } from 'react';
import { Camera, Save } from 'lucide-react';
import { Link } from 'react-router-dom';
import ErrorBanner from '../../components/common/ErrorBanner';
import LoadingScreen, { Spinner } from '../../components/common/LoadingScreen';
import StatusBadge from '../../components/common/StatusBadge';
import { FormInput } from '../../components/forms/FormControls';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import userService from '../../services/userService';
import {
  extractApiError,
  formatDate,
  getInitials,
  normalizeObjectResponse,
  resolveMediaUrl,
} from '../../utils/formatters';

export default function StudentProfilePage() {
  const { user, updateUserState } = useAuth();
  const { toast } = useToast();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [error, setError] = useState('');

  const [form, setForm] = useState({
    full_name: user?.full_name || '',
    username: user?.username || '',
    email: user?.email || '',
    phone: user?.phone || '',
  });
  const [meta, setMeta] = useState({
    student_code: user?.student_code || user?.id,
    status: user?.status || 'Active',
    created_at: user?.created_at,
    avatar: user?.avatar || user?.profile_picture,
    can_edit_username: true,
  });

  useDocumentTitle('My Profile');

  useEffect(() => {
    if (!user?.id) return;
    setLoading(true);
    userService
      .getProfile(user.id)
      .then((res) => {
        const data = normalizeObjectResponse(res);
        setForm({
          full_name: data.full_name || '',
          username: data.username || '',
          email: data.email || '',
          phone: data.phone || '',
        });
        setMeta({
          student_code: data.student_code || data.id,
          status: data.status || 'Active',
          created_at: data.created_at,
          avatar: data.avatar || data.profile_picture,
          can_edit_username: data.can_edit_username !== false,
        });
      })
      .catch((err) => setError(extractApiError(err, 'Unable to load profile.')))
      .finally(() => setLoading(false));
  }, [user?.id]);

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      const res = await userService.updateProfile(user.id, form);
      const updated = normalizeObjectResponse(res);
      updateUserState({
        full_name: updated.full_name || form.full_name,
        username: updated.username || form.username,
        email: updated.email || form.email,
        phone: updated.phone || form.phone,
      });
      toast.success(
        updated.email_verification_sent
          ? 'Profile updated. Please check your inbox to verify your new email address.'
          : 'Profile updated successfully.'
      );
    } catch (err) {
      setError(extractApiError(err, 'Failed to update profile.'));
    } finally {
      setSaving(false);
    }
  };

  const handleAvatarUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const fd = new FormData();
    fd.append('avatar', file);
    setUploadingAvatar(true);
    try {
      const res = await userService.uploadProfilePicture(user.id, fd);
      const data = normalizeObjectResponse(res);
      const nextAvatar = data.avatar || data.profile_picture || data.url;
      setMeta((prev) => ({ ...prev, avatar: nextAvatar }));
      updateUserState({ avatar: nextAvatar, profile_picture: nextAvatar });
      toast.success('Profile picture updated.');
    } catch (err) {
      toast.error(extractApiError(err, 'Unable to upload profile picture.'));
    } finally {
      setUploadingAvatar(false);
    }
  };

  if (loading) return <LoadingScreen message="Loading profile..." />;

  const avatarUrl = resolveMediaUrl(meta.avatar);

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h2 className="text-2xl font-extrabold">My Profile</h2>
        <p className="text-xs text-slate-500 mt-1">
          Manage your student identity, contact info, and profile picture.
        </p>
      </div>

      {error && <ErrorBanner message={error} />}

      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-4">
            <div className="relative">
              {avatarUrl ? (
                <img
                  src={avatarUrl}
                  alt={form.full_name}
                  className="w-20 h-20 rounded-2xl object-cover border border-slate-200 dark:border-slate-700"
                />
              ) : (
                <div className="w-20 h-20 rounded-2xl bg-[#DC2626] text-white text-2xl font-bold flex items-center justify-center">
                  {getInitials(form.full_name || form.username)}
                </div>
              )}
              <label className="absolute -bottom-2 -right-2 w-8 h-8 rounded-xl bg-[#F97316] text-white flex items-center justify-center cursor-pointer shadow-md hover:bg-orange-600 transition-colors">
                {uploadingAvatar ? <Spinner size="sm" /> : <Camera className="w-4 h-4" />}
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={handleAvatarUpload}
                  disabled={uploadingAvatar}
                />
              </label>
            </div>
            <div>
              <p className="text-lg font-bold">{form.full_name}</p>
              <p className="text-xs text-slate-500">Student ID: {meta.student_code}</p>
              <div className="mt-1.5 flex items-center gap-2">
                <StatusBadge status={meta.status} />
                <span className="text-xs text-slate-400">
                  Member since {formatDate(meta.created_at)}
                </span>
              </div>
            </div>
          </div>

          <Link
            to="/student/change-password"
            className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold hover:border-[#DC2626]"
          >
            Change Password
          </Link>
        </div>

        <form onSubmit={handleSave} className="space-y-4">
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
              disabled={!meta.can_edit_username}
              hint={!meta.can_edit_username ? 'Username changes are restricted by admin policy.' : ''}
              value={form.username}
              onChange={(e) => setForm({ ...form, username: e.target.value })}
            />
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <FormInput
              label="Email Address"
              type="email"
              required
              hint="Changing your email requires re-verification."
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
            />
            <FormInput
              label="Phone Number"
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
            />
          </div>

          <div className="pt-2 flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#DC2626] hover:bg-red-700 text-white text-sm font-semibold disabled:opacity-60"
            >
              {saving ? <Spinner size="sm" /> : <Save className="w-4 h-4" />}
              Save Changes
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
