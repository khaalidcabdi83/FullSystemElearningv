import React, { useEffect, useState } from 'react';
import { Check, Plus, Save } from 'lucide-react';
import ErrorBanner from '../../../components/common/ErrorBanner';
import { Spinner } from '../../../components/common/LoadingScreen';
import Modal from '../../../components/common/Modal';
import { FormInput, FormTextarea } from '../../../components/forms/FormControls';
import DataTable from '../../../components/tables/DataTable';
import { useToast } from '../../../context/ToastContext';
import { useDocumentTitle } from '../../../hooks/useDocumentTitle';
import paymentService from '../../../services/paymentService';
import {
  extractApiError,
  formatCurrency,
  formatDateTime,
  normalizeArrayResponse,
} from '../../../utils/formatters';

export default function AdminRefundsPage() {
  const [refunds, setRefunds] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ payment_id: '', amount: '', reason: '' });

  const { toast } = useToast();
  useDocumentTitle('Refund Records');

  const loadRefunds = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await paymentService.getRefunds();
      setRefunds(normalizeArrayResponse(res, ['refunds', 'items', 'data']));
    } catch (err) {
      setError(extractApiError(err, 'Failed to load refund records.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadRefunds();
  }, []);

  const handleCreate = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await paymentService.createRefund({ ...form, amount: Number(form.amount) });
      toast.success('Refund record created.');
      setModalOpen(false);
      setForm({ payment_id: '', amount: '', reason: '' });
      loadRefunds();
    } catch (err) {
      toast.error(extractApiError(err));
    } finally {
      setSaving(false);
    }
  };

  const handleApprove = async (row) => {
    try {
      await paymentService.updateRefundStatus(row.id, 'Completed');
      toast.success('Refund marked completed.');
      loadRefunds();
    } catch (err) {
      toast.error(extractApiError(err));
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold">Refund Records</h1>
          <p className="text-xs text-slate-500 mt-1">Audit and process tuition refunds.</p>
        </div>
        <button
          type="button"
          onClick={() => setModalOpen(true)}
          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#DC2626] text-white text-xs font-semibold"
        >
          <Plus className="w-4 h-4" />
          Issue Refund
        </button>
      </div>

      {error && <ErrorBanner message={error} onRetry={loadRefunds} />}

      <DataTable
        columns={[
          { key: 'payment_reference', header: 'Payment Ref', render: (r) => r.payment_reference || r.payment_id },
          { key: 'student_name', header: 'Student' },
          { key: 'amount', header: 'Amount', render: (r) => formatCurrency(r.amount) },
          { key: 'reason', header: 'Reason' },
          { key: 'status', header: 'Status', type: 'status' },
          { key: 'created_at', header: 'Date', render: (r) => formatDateTime(r.created_at) },
        ]}
        data={refunds}
        loading={loading}
        exportFilename="refund-records"
        renderActions={(row) =>
          String(row.status).toLowerCase() !== 'completed' ? (
            <button
              type="button"
              onClick={() => handleApprove(row)}
              className="p-1.5 rounded-lg text-emerald-600 hover:bg-emerald-50"
              title="Complete Refund"
            >
              <Check className="w-4 h-4" />
            </button>
          ) : null
        }
      />

      <Modal isOpen={modalOpen} onClose={() => setModalOpen(false)} title="Issue Refund">
        <form onSubmit={handleCreate} className="space-y-4">
          <FormInput
            label="Payment ID / Reference"
            required
            value={form.payment_id}
            onChange={(e) => setForm({ ...form, payment_id: e.target.value })}
          />
          <FormInput
            label="Refund Amount (USD)"
            type="number"
            step="0.01"
            required
            value={form.amount}
            onChange={(e) => setForm({ ...form, amount: e.target.value })}
          />
          <FormTextarea
            label="Reason"
            required
            rows={3}
            value={form.reason}
            onChange={(e) => setForm({ ...form, reason: e.target.value })}
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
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
              Submit Refund
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
