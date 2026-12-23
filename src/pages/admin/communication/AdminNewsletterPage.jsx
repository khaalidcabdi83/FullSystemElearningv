import React, { useEffect, useState } from 'react';
import ConfirmDialog from '../../../components/common/ConfirmDialog';
import ErrorBanner from '../../../components/common/ErrorBanner';
import DataTable from '../../../components/tables/DataTable';
import { useToast } from '../../../context/ToastContext';
import { useDocumentTitle } from '../../../hooks/useDocumentTitle';
import notificationService from '../../../services/notificationService';
import { extractApiError, formatDateTime, normalizeArrayResponse } from '../../../utils/formatters';

export default function AdminNewsletterPage() {
  const [subscribers, setSubscribers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const { toast } = useToast();

  useDocumentTitle('Newsletter Subscribers');

  const loadData = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await notificationService.getNewsletterSubscribers();
      setSubscribers(normalizeArrayResponse(res, ['subscribers', 'items', 'data']));
    } catch (err) {
      setError(extractApiError(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await notificationService.deleteNewsletterSubscriber(deleteTarget.id);
      toast.success('Subscriber removed.');
      setDeleteTarget(null);
      loadData();
    } catch (err) {
      toast.error(extractApiError(err));
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold">Newsletter Subscribers</h1>
        <p className="text-xs text-slate-500 mt-1">Manage email subscribers collected from the public website.</p>
      </div>
      {error && <ErrorBanner message={error} onRetry={loadData} />}
      <DataTable
        columns={[
          { key: 'email', header: 'Email Address' },
          { key: 'status', header: 'Status', type: 'status' },
          { key: 'created_at', header: 'Subscribed At', render: (r) => formatDateTime(r.created_at) },
        ]}
        data={subscribers}
        loading={loading}
        exportFilename="newsletter-subscribers"
        onDelete={(row) => setDeleteTarget(row)}
      />
      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        loading={deleting}
        title="Remove Subscriber"
        message={`Remove ${deleteTarget?.email} from the newsletter list?`}
      />
    </div>
  );
}
