import React, { useEffect, useState } from 'react';
import ErrorBanner from '../../../components/common/ErrorBanner';
import DataTable from '../../../components/tables/DataTable';
import { useDocumentTitle } from '../../../hooks/useDocumentTitle';
import paymentService from '../../../services/paymentService';
import { PAYMENT_STATUSES } from '../../../utils/constants';
import {
  extractApiError,
  formatCurrency,
  formatDateTime,
  normalizeArrayResponse,
} from '../../../utils/formatters';

export default function AdminStudentPaymentsPage() {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useDocumentTitle('Student Payments');

  const loadPayments = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await paymentService.getAdminPayments();
      setRows(normalizeArrayResponse(res, ['payments', 'items', 'data']));
    } catch (err) {
      setError(extractApiError(err, 'Failed to load student payments.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadPayments();
  }, []);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold">Student Payments</h1>
        <p className="text-xs text-slate-500 mt-1">All tuition transactions associated with student accounts.</p>
      </div>
      {error && <ErrorBanner message={error} onRetry={loadPayments} />}
      <DataTable
        columns={[
          { key: 'reference', header: 'Reference' },
          { key: 'student_name', header: 'Student' },
          { key: 'course_title', header: 'Course' },
          { key: 'amount', header: 'Amount', render: (r) => formatCurrency(r.amount) },
          { key: 'payment_method', header: 'Method' },
          { key: 'status', header: 'Status', type: 'status' },
          { key: 'created_at', header: 'Date', render: (r) => formatDateTime(r.created_at) },
        ]}
        data={rows}
        loading={loading}
        filters={[{ key: 'status', label: 'Status', options: PAYMENT_STATUSES }]}
        exportFilename="student-payments"
      />
    </div>
  );
}
