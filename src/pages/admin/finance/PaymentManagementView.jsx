import React, { useCallback, useEffect, useState } from 'react';
import { Check, Plus, Save, X } from 'lucide-react';
import ErrorBanner from '../../../components/common/ErrorBanner';
import { Spinner } from '../../../components/common/LoadingScreen';
import Modal from '../../../components/common/Modal';
import StatusBadge from '../../../components/common/StatusBadge';
import { FormInput, FormSelect } from '../../../components/forms/FormControls';
import DataTable from '../../../components/tables/DataTable';
import { useToast } from '../../../context/ToastContext';
import paymentService from '../../../services/paymentService';
import { PAYMENT_STATUSES } from '../../../utils/constants';
import {
  extractApiError,
  formatCurrency,
  formatDateTime,
  normalizeArrayResponse,
} from '../../../utils/formatters';

export default function PaymentManagementView({ title, subtitle, statusFilter = '' }) {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [viewPayment, setViewPayment] = useState(null);
  const [recordOpen, setRecordOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    student_id: '',
    course_id: '',
    amount: '',
    payment_method: 'Bank Transfer',
    reference: '',
    status: 'Completed',
  });

  const { toast } = useToast();

  const loadPayments = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await paymentService.getAdminPayments(
        statusFilter ? { status: statusFilter } : {}
      );
      let list = normalizeArrayResponse(res, ['payments', 'items', 'data']);
      if (statusFilter) {
        list = list.filter((p) => String(p.status).toLowerCase() === statusFilter.toLowerCase());
      }
      setRows(list);
    } catch (err) {
      setError(extractApiError(err, 'Failed to load payment records.'));
    } finally {
      setLoading(false);
    }
  }, [statusFilter]);

  useEffect(() => {
    loadPayments();
  }, [loadPayments]);

  const handleStatusUpdate = async (row, nextStatus) => {
    try {
      await paymentService.updatePaymentStatus(row.id, nextStatus);
      toast.success(`Payment ${row.reference || row.id} updated to ${nextStatus}.`);
      loadPayments();
    } catch (err) {
      toast.error(extractApiError(err));
    }
  };

  const handleRecordPayment = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await paymentService.recordManualPayment({
        ...form,
        amount: Number(form.amount),
      });
      toast.success('Payment recorded successfully.');
      setRecordOpen(false);
      setForm({
        student_id: '',
        course_id: '',
        amount: '',
        payment_method: 'Bank Transfer',
        reference: '',
        status: 'Completed',
      });
      loadPayments();
    } catch (err) {
      toast.error(extractApiError(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold">{title}</h1>
          {subtitle && <p className="text-xs text-slate-500 mt-1">{subtitle}</p>}
        </div>
        <button
          type="button"
          onClick={() => setRecordOpen(true)}
          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#DC2626] text-white text-xs font-semibold self-start"
        >
          <Plus className="w-4 h-4" />
          Record Payment
        </button>
      </div>

      {error && <ErrorBanner message={error} onRetry={loadPayments} />}

      <DataTable
        columns={[
          { key: 'reference', header: 'Reference' },
          { key: 'student_name', header: 'Student' },
          { key: 'course_title', header: 'Course' },
          {
            key: 'amount',
            header: 'Amount',
            render: (r) => <span className="font-bold">{formatCurrency(r.amount)}</span>,
          },
          { key: 'payment_method', header: 'Method' },
          { key: 'status', header: 'Status', type: 'status' },
          { key: 'created_at', header: 'Date', render: (r) => formatDateTime(r.created_at) },
        ]}
        data={rows}
        loading={loading}
        filters={
          !statusFilter ? [{ key: 'status', label: 'Status', options: PAYMENT_STATUSES }] : []
        }
        exportFilename={`payments-${statusFilter || 'all'}`}
        onView={(row) => setViewPayment(row)}
        renderActions={(row) => (
          <>
            {String(row.status).toLowerCase() !== 'completed' && (
              <button
                type="button"
                onClick={() => handleStatusUpdate(row, 'Completed')}
                className="p-1.5 rounded-lg text-emerald-600 hover:bg-emerald-50"
                title="Mark Completed"
              >
                <Check className="w-4 h-4" />
              </button>
            )}
            {String(row.status).toLowerCase() !== 'failed' && (
              <button
                type="button"
                onClick={() => handleStatusUpdate(row, 'Failed')}
                className="p-1.5 rounded-lg text-[#DC2626] hover:bg-red-50"
                title="Mark Failed"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </>
        )}
      />

      <Modal
        isOpen={Boolean(viewPayment)}
        onClose={() => setViewPayment(null)}
        title="Payment Details"
        size="sm"
      >
        {viewPayment && (
          <div className="space-y-2 text-xs">
            <div className="flex justify-between">
              <span className="text-slate-500">Reference</span>
              <strong>{viewPayment.reference || viewPayment.id}</strong>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Student</span>
              <span>{viewPayment.student_name}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Course</span>
              <span>{viewPayment.course_title}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Amount</span>
              <strong>{formatCurrency(viewPayment.amount)}</strong>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Status</span>
              <StatusBadge status={viewPayment.status} />
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Date</span>
              <span>{formatDateTime(viewPayment.created_at)}</span>
            </div>
          </div>
        )}
      </Modal>

      <Modal isOpen={recordOpen} onClose={() => setRecordOpen(false)} title="Record Payment">
        <form onSubmit={handleRecordPayment} className="space-y-4">
          <div className="grid sm:grid-cols-2 gap-4">
            <FormInput
              label="Student ID"
              required
              value={form.student_id}
              onChange={(e) => setForm({ ...form, student_id: e.target.value })}
            />
            <FormInput
              label="Course ID"
              required
              value={form.course_id}
              onChange={(e) => setForm({ ...form, course_id: e.target.value })}
            />
          </div>
          <div className="grid sm:grid-cols-2 gap-4">
            <FormInput
              label="Amount (USD)"
              type="number"
              step="0.01"
              required
              value={form.amount}
              onChange={(e) => setForm({ ...form, amount: e.target.value })}
            />
            <FormInput
              label="Transaction Reference"
              required
              value={form.reference}
              onChange={(e) => setForm({ ...form, reference: e.target.value })}
            />
          </div>
          <div className="grid sm:grid-cols-2 gap-4">
            <FormSelect
              label="Method"
              value={form.payment_method}
              options={['Bank Transfer', 'Mobile Money', 'Card', 'Cash']}
              onChange={(e) => setForm({ ...form, payment_method: e.target.value })}
            />
            <FormSelect
              label="Status"
              value={form.status}
              options={PAYMENT_STATUSES}
              onChange={(e) => setForm({ ...form, status: e.target.value })}
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setRecordOpen(false)}
              className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#DC2626] text-white text-xs font-semibold"
            >
              {saving ? <Spinner size="sm" /> : <Save className="w-3.5 h-3.5" />}
              Save Payment
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
