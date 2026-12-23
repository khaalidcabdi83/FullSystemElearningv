import React, { useEffect, useState } from 'react';
import ErrorBanner from '../../../components/common/ErrorBanner';
import DataTable from '../../../components/tables/DataTable';
import { useDocumentTitle } from '../../../hooks/useDocumentTitle';
import adminService from '../../../services/adminService';
import { extractApiError, formatDateTime, normalizeArrayResponse } from '../../../utils/formatters';

export default function AdminActivityLogsPage() {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useDocumentTitle('Admin Activity Logs');

  const loadLogs = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await adminService.getAdminActivityLogs();
      setLogs(normalizeArrayResponse(res, ['logs', 'activities', 'items', 'data']));
    } catch (err) {
      setError(extractApiError(err, 'Unable to load admin activity logs.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadLogs();
  }, []);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold">Admin Activity Logs</h1>
        <p className="text-xs text-slate-500 mt-1">
          Audit trail of administrative modifications, approvals, and security events.
        </p>
      </div>
      {error && <ErrorBanner message={error} onRetry={loadLogs} />}
      <DataTable
        columns={[
          { key: 'admin_name', header: 'Administrator', render: (r) => r.admin_name || r.user_name },
          { key: 'action_type', header: 'Action' },
          { key: 'description', header: 'Details' },
          { key: 'ip_address', header: 'IP Address' },
          { key: 'created_at', header: 'Date & Time', render: (r) => formatDateTime(r.created_at) },
        ]}
        data={logs}
        loading={loading}
        exportFilename="admin-activity-logs"
      />
    </div>
  );
}
