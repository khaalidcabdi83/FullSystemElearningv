import React, { useEffect, useState } from 'react';
import { Save } from 'lucide-react';
import EmptyState from '../../../components/common/EmptyState';
import ErrorBanner from '../../../components/common/ErrorBanner';
import LoadingScreen, { Spinner } from '../../../components/common/LoadingScreen';
import { useToast } from '../../../context/ToastContext';
import { useDocumentTitle } from '../../../hooks/useDocumentTitle';
import adminService from '../../../services/adminService';
import { ADMIN_PERMISSIONS } from '../../../utils/constants';
import { extractApiError, normalizeArrayResponse } from '../../../utils/formatters';

export default function AdminPermissionsPage() {
  const [roles, setRoles] = useState([]);
  const [permissions, setPermissions] = useState(ADMIN_PERMISSIONS);
  const [selectedRoleId, setSelectedRoleId] = useState('');
  const [selectedPerms, setSelectedPerms] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const { toast } = useToast();
  useDocumentTitle('Permissions');

  const loadData = async () => {
    setLoading(true);
    setError('');
    try {
      const [rRes, pRes] = await Promise.allSettled([
        adminService.getRoles(),
        adminService.getPermissions(),
      ]);
      const roleList =
        rRes.status === 'fulfilled'
          ? normalizeArrayResponse(rRes.value, ['roles', 'items', 'data'])
          : [];
      setRoles(roleList);
      if (roleList[0]) {
        setSelectedRoleId(String(roleList[0].id));
        setSelectedPerms(Array.isArray(roleList[0].permissions) ? roleList[0].permissions : []);
      }
      if (pRes.status === 'fulfilled') {
        const pList = normalizeArrayResponse(pRes.value, ['permissions', 'items', 'data']);
        if (pList.length > 0) setPermissions(pList.map((p) => (typeof p === 'string' ? p : p.key || p.name)));
      }
    } catch (err) {
      setError(extractApiError(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleRoleSelect = (roleId) => {
    setSelectedRoleId(roleId);
    const found = roles.find((r) => String(r.id) === String(roleId));
    setSelectedPerms(Array.isArray(found?.permissions) ? found.permissions : []);
  };

  const togglePerm = (perm) => {
    setSelectedPerms((prev) =>
      prev.includes(perm) ? prev.filter((p) => p !== perm) : [...prev, perm]
    );
  };

  const handleSave = async () => {
    if (!selectedRoleId) return;
    setSaving(true);
    try {
      await adminService.updateRolePermissions(selectedRoleId, selectedPerms);
      toast.success('Role permissions updated.');
      setRoles((prev) =>
        prev.map((r) =>
          String(r.id) === String(selectedRoleId) ? { ...r, permissions: selectedPerms } : r
        )
      );
    } catch (err) {
      toast.error(extractApiError(err));
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <LoadingScreen message="Loading permissions matrix..." />;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold">Permissions Matrix</h1>
        <p className="text-xs text-slate-500 mt-1">
          Assign granular module permissions to administrative roles.
        </p>
      </div>

      {error && <ErrorBanner message={error} onRetry={loadData} />}

      {roles.length === 0 ? (
        <EmptyState title="No roles configured" description="Create roles first to assign permissions." />
      ) : (
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 space-y-6">
          <div className="flex flex-wrap gap-2">
            {roles.map((r) => (
              <button
                key={r.id}
                type="button"
                onClick={() => handleRoleSelect(String(r.id))}
                className={`px-4 py-2 rounded-xl text-xs font-semibold ${
                  String(selectedRoleId) === String(r.id)
                    ? 'bg-[#DC2626] text-white'
                    : 'border border-slate-200 dark:border-slate-700'
                }`}
              >
                {r.name}
              </button>
            ))}
          </div>

          <div className="grid sm:grid-cols-2 md:grid-cols-3 gap-3">
            {permissions.map((perm) => (
              <label
                key={perm}
                className="flex items-center gap-2.5 p-3 rounded-xl border border-slate-200 dark:border-slate-800 text-xs font-medium cursor-pointer hover:border-[#F97316]"
              >
                <input
                  type="checkbox"
                  checked={selectedPerms.includes(perm)}
                  onChange={() => togglePerm(perm)}
                  className="w-4 h-4 accent-[#DC2626]"
                />
                <span>{perm}</span>
              </label>
            ))}
          </div>

          <div className="flex justify-end">
            <button
              type="button"
              disabled={saving}
              onClick={handleSave}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#DC2626] text-white text-xs font-semibold"
            >
              {saving ? <Spinner size="sm" /> : <Save className="w-4 h-4" />}
              Save Permissions
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
