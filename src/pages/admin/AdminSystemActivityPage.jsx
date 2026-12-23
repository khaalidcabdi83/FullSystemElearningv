import React, { useEffect, useState } from 'react';
import ErrorBanner from '../../components/common/ErrorBanner';
import DataTable from '../../components/tables/DataTable';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import adminService from '../../services/adminService';
import { extractApiError, formatDateTime, normalizeArrayResponse } from '../../utils/formatters';

export default function AdminSystemActivityPage() {
  const [activities, setActivities] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useDocumentTitle('System Activity Center');

  const loadActivities = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await adminService.getSystemActivities();
      setActivities(normalizeArrayResponse(res, ['activities', 'items', 'data']));
    } catch (err) {
      setError(extractApiError(err, 'Failed to load system activity events.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadActivities();
  }, []);

  const columns = [
    { key: 'description', header: 'Activity Description' },
    { key: 'user_name', header: 'User Responsible', render: (r) => r.user_name || r.actor_name || 'System' },
    { key: 'action_type', header: 'Action Type' },
    { key: 'related_resource', header: 'Related Resource', render: (r) => r.related_resource || r.resource || '—' },
    { key: 'created_at', header: 'Date & Time', render: (r) => formatDateTime(r.created_at) },
    { key: 'status', header: 'Status', type: 'status' },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold">System Activity Center</h1>
        <p className="text-xs text-slate-500 mt-1">
          Audited live events recorded across students, courses, enrollments, payments, and settings.
        </p>
      </div>

      {error && <ErrorBanner message={error} onRetry={loadActivities} />}

      <DataTable
        columns={columns}
        data={activities}
        loading={loading}
        searchPlaceholder="Search activity description, user, or resource..."
        filters={[
          {
            key: 'status',
            label: 'Status',
            options: ['Completed', 'Success', 'Pending', 'Failed'],
          },
        ]}
        exportFilename="system-activity-logs"
      />
    </div>
  );
}
