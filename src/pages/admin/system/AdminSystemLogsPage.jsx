import React, { useEffect, useState } from 'react';
import ErrorBanner from '../../../components/common/ErrorBanner';
import DataTable from '../../../components/tables/DataTable';
import { useDocumentTitle } from '../../../hooks/useDocumentTitle';
import adminService from '../../../services/adminService';
import { extractApiError, formatDateTime, normalizeArrayResponse } from '../../../utils/formatters';

export default function AdminSystemLogsPage() {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useDocumentTitle('System Logs');

  const loadLogs = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await adminService.getSystemLogs();
      setLogs(normalizeArrayResponse(res, ['logs', 'items', 'data']));
    } catch (err) {
      setError(extractApiError(err, 'Unable to load system logs.'));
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
        <h1 className="text-2xl font-extrabold">System Logs</h1>
        <p className="text-xs text-slate-500 mt-1">API errors, security events, and background job logs.</p>
      </div>
      {error && <ErrorBanner message={error} onRetry={loadLogs} />}
      <DataTable
        columns={[
          { key: 'level', header: 'Level', type: 'status' },
          { key: 'channel', header: 'Channel' },
          { key: 'message', header: 'Log Message' },
          { key: 'created_at', header: 'Timestamp', render: (r) => formatDateTime(r.created_at) },
        ]}
        data={logs}
        loading={loading}
        filters={[{ key: 'level', label: 'Level', options: ['INFO', 'WARNING', 'ERROR'] }]}
        exportFilename="system-logs"
      />
    </div>
  );
}
