import React, { useEffect, useState } from 'react';
import { Plus, Receipt, Send } from 'lucide-react';
import ErrorBanner from '../../components/common/ErrorBanner';
import { Spinner } from '../../components/common/LoadingScreen';
import Modal from '../../components/common/Modal';
import StatusBadge from '../../components/common/StatusBadge';
import { FormSelect } from '../../components/forms/FormControls';
import DataTable from '../../components/tables/DataTable';
import { useToast } from '../../context/ToastContext';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import enrollmentService from '../../services/enrollmentService';
import paymentService from '../../services/paymentService';
import {
  extractApiError,
  formatCurrency,
  formatDateTime,
  normalizeArrayResponse,
} from '../../utils/formatters';

export default function StudentPaymentsPage() {
  const [payments, setPayments] = useState([]);
  const [enrollments, setEnrollments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [receipt, setReceipt] = useState(null);
  const [payModal, setPayModal] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [payForm, setPayForm] = useState({ course_id: '', payment_method: 'Mobile Money' });
  const { toast } = useToast();

  useDocumentTitle('My Payments');

  const loadPayments = async () => {
    setLoading(true);
    setError('');
    try {
      const [pRes, eRes] = await Promise.all([
        paymentService.getMyPayments(),
        enrollmentService.getMyEnrollments(),
      ]);
      setPayments(normalizeArrayResponse(pRes, ['payments', 'items', 'data']));
      setEnrollments(normalizeArrayResponse(eRes, ['enrollments', 'items', 'data']));
    } catch (err) {
      setError(extractApiError(err, 'Unable to load your payment records.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadPayments();
  }, []);

  const handleSubmitPayment = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await paymentService.initiatePayment(payForm);
      toast.success('Payment submitted for administrator verification.');
      setPayModal(false);
      setPayForm({ course_id: '', payment_method: 'Mobile Money' });
      loadPayments();
    } catch (err) {
      toast.error(extractApiError(err, 'Unable to submit payment.'));
    } finally {
      setSubmitting(false);
    }
  };

  const columns = [
    { key: 'reference', header: 'Reference' },
    { key: 'course_title', header: 'Course' },
    {
      key: 'amount',
      header: 'Amount',
      render: (r) => <span className="font-bold">{formatCurrency(r.amount)}</span>,
    },
    { key: 'payment_method', header: 'Method' },
    { key: 'status', header: 'Status', type: 'status' },
    {
      key: 'created_at',
      header: 'Date',
      render: (r) => formatDateTime(r.created_at),
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-extrabold">My Payments</h2>
          <p className="text-xs text-slate-500 mt-1">
            View tuition payment transactions, statuses, and receipts.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setPayModal(true)}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#DC2626] text-white text-xs font-semibold hover:bg-red-700 self-start"
        >
          <Plus className="w-4 h-4" />
          Submit Tuition Payment
        </button>
      </div>

      {error && <ErrorBanner message={error} onRetry={loadPayments} />}

      <DataTable
        columns={columns}
        data={payments}
        loading={loading}
        searchPlaceholder="Search payment reference or course..."
        filters={[
          {
            key: 'status',
            label: 'Status',
            options: ['Completed', 'Pending', 'Failed', 'Refunded'],
          },
        ]}
        exportFilename="my-payments"
        onView={(row) => setReceipt(row)}
      />

      <Modal isOpen={payModal} onClose={() => setPayModal(false)} title="Submit Tuition Payment" size="sm">
        <form onSubmit={handleSubmitPayment} className="space-y-4">
          <FormSelect
            label="Course"
            required
            placeholder="Select enrolled/requested course"
            value={payForm.course_id}
            onChange={(e) => setPayForm({ ...payForm, course_id: e.target.value })}
            options={enrollments.map((enr) => ({
              value: enr.course_id,
              label: enr.course_title,
            }))}
          />
          <FormSelect
            label="Payment Method"
            value={payForm.payment_method}
            onChange={(e) => setPayForm({ ...payForm, payment_method: e.target.value })}
            options={['Mobile Money', 'Bank Transfer', 'Card', 'Cash']}
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setPayModal(false)}
              className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#DC2626] text-white text-xs font-semibold"
            >
              {submitting ? <Spinner size="sm" /> : <Send className="w-3.5 h-3.5" />}
              Submit Payment
            </button>
          </div>
        </form>
      </Modal>

      <Modal
        isOpen={Boolean(receipt)}
        onClose={() => setReceipt(null)}
        title="Payment Receipt Details"
        size="sm"
      >
        {receipt && (
          <div className="space-y-3 text-sm">
            <div className="flex items-center gap-2 text-[#DC2626] font-bold">
              <Receipt className="w-5 h-5" />
              <span>Transaction #{receipt.reference || receipt.id}</span>
            </div>
            <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800 text-xs">
              <div className="flex justify-between">
                <span className="text-slate-500">Course</span>
                <span className="font-semibold">{receipt.course_title}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Amount</span>
                <span className="font-bold">{formatCurrency(receipt.amount)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Method</span>
                <span>{receipt.payment_method || 'Online'}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Status</span>
                <StatusBadge status={receipt.status} />
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Timestamp</span>
                <span>{formatDateTime(receipt.created_at)}</span>
              </div>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
