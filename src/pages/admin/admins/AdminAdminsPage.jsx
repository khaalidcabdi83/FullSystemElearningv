import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Ban, CheckCircle, KeyRound, Plus, Power } from 'lucide-react';
import ConfirmDialog from '../../../components/common/ConfirmDialog';
import ErrorBanner from '../../../components/common/ErrorBanner';
import Modal from '../../../components/common/Modal';
import { FormInput } from '../../../components/forms/FormControls';
import DataTable from '../../../components/tables/DataTable';
import { useAuth } from '../../../context/AuthContext';
import { useToast } from '../../../context/ToastContext';
import { useDocumentTitle } from '../../../hooks/useDocumentTitle';
import adminService from '../../../services/adminService';
import { ACCOUNT_STATUSES } from '../../../utils/constants';
import { extractApiError, formatDate, normalizeArrayResponse } from '../../../utils/formatters';
import { isStrongPassword } from '../../../utils/validators';

export default function AdminAdminsPage() {
  const [admins, setAdmins] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [resetTarget, setResetTarget] = useState(null);
  const [newPassword, setNewPassword] = useState('');
  const [resetting, setResetting] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const { user, refreshUser } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();

  useDocumentTitle('All Administrators');

  const loadAdmins = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await adminService.getAdmins();
      setAdmins(normalizeArrayResponse(res, ['administrators', 'admins', 'items', 'data']));
    } catch (err) {
      setError(extractApiError(err, 'Unable to load administrators.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAdmins();
  }, []);

  const handleStatusChange = async (admin, status) => {
    try {
      await adminService.updateAdminStatus(admin.id, status);
      toast.success(`Administrator ${admin.username} set to ${status}.`);
      if (String(admin.id) === String(user?.id)) {
        await refreshUser();
      }
      loadAdmins();
    } catch (err) {
      toast.error(extractApiError(err, 'Failed to change administrator status.'));
    }
  };

  const handleResetPassword = async (e) => {
    e.preventDefault();
    if (!isStrongPassword(newPassword)) {
      return toast.error('Password must be 8+ characters with uppercase, lowercase, and number.');
    }
    setResetting(true);
    try {
      await adminService.resetAdminPassword(resetTarget.id, { password: newPassword });
      toast.success(`Password reset for ${resetTarget.username}.`);
      setResetTarget(null);
      setNewPassword('');
    } catch (err) {
      toast.error(extractApiError(err));
    } finally {
      setResetting(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await adminService.deleteAdmin(deleteTarget.id);
      toast.success('Administrator account deleted.');
      setDeleteTarget(null);
      loadAdmins();
    } catch (err) {
      toast.error(extractApiError(err));
    } finally {
      setDeleting(false);
    }
  };

  const columns = [
    { key: 'full_name', header: 'Full Name' },
    { key: 'username', header: 'Username' },
    { key: 'email', header: 'Email' },
    { key: 'role', header: 'Role' },
    { key: 'status', header: 'Status', type: 'status' },
    { key: 'created_at', header: 'Created', render: (r) => formatDate(r.created_at) },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold">All Administrators</h1>
          <p className="text-xs text-slate-500 mt-1">
            Super Admin management of administrator accounts, roles, passwords, and suspensions.
          </p>
        </div>
        <Link
          to="/professional/admins/new"
          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#DC2626] text-white text-xs font-semibold self-start"
        >
          <Plus className="w-4 h-4" />
          Create Administrator
        </Link>
      </div>

      {error && <ErrorBanner message={error} onRetry={loadAdmins} />}

      <DataTable
        columns={columns}
        data={admins}
        loading={loading}
        filters={[{ key: 'status', label: 'Status', options: ACCOUNT_STATUSES }]}
        onEdit={(row) => navigate(`/professional/admins/${row.id}/edit`)}
        onDelete={(row) =>
          String(row.id) === String(user?.id)
            ? toast.warning('You cannot delete your own active Super Admin account.')
            : setDeleteTarget(row)
        }
        renderActions={(row) => {
          const statusLower = String(row.status || '').toLowerCase();
          return (
            <>
              <button
                type="button"
                onClick={() => setResetTarget(row)}
                className="p-1.5 rounded-lg text-slate-500 hover:text-[#F97316]"
                title="Reset Password"
              >
                <KeyRound className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() =>
                  handleStatusChange(row, statusLower === 'active' ? 'Inactive' : 'Active')
                }
                className="p-1.5 rounded-lg text-slate-500 hover:text-emerald-600"
                title={statusLower === 'active' ? 'Deactivate' : 'Activate'}
              >
                <Power className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() =>
                  handleStatusChange(row, statusLower === 'suspended' ? 'Active' : 'Suspended')
                }
                className={`p-1.5 rounded-lg ${
                  statusLower === 'suspended' ? 'text-emerald-600' : 'text-[#DC2626]'
                }`}
                title={statusLower === 'suspended' ? 'Unsuspend' : 'Suspend Administrator'}
              >
                {statusLower === 'suspended' ? (
                  <CheckCircle className="w-4 h-4" />
                ) : (
                  <Ban className="w-4 h-4" />
                )}
              </button>
            </>
          );
        }}
      />

      <Modal
        isOpen={Boolean(resetTarget)}
        onClose={() => setResetTarget(null)}
        title={`Reset Password: ${resetTarget?.username || ''}`}
        size="sm"
      >
        <form onSubmit={handleResetPassword} className="space-y-4">
          <FormInput
            label="New Password"
            type="password"
            required
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            placeholder="Min 8 chars, Aa1"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setResetTarget(null)}
              className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={resetting}
              className="px-4 py-2 rounded-xl bg-[#DC2626] text-white text-xs font-semibold"
            >
              {resetting ? 'Resetting...' : 'Reset Password'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        loading={deleting}
        title="Delete Administrator"
        message={`Permanently delete administrator "${deleteTarget?.full_name}"?`}
      />
    </div>
  );
}
