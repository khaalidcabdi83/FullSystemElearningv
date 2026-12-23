import React, { useEffect, useState } from 'react';
import { HelpCircle, Plus, Send } from 'lucide-react';
import EmptyState from '../../components/common/EmptyState';
import ErrorBanner from '../../components/common/ErrorBanner';
import LoadingScreen, { Spinner } from '../../components/common/LoadingScreen';
import Modal from '../../components/common/Modal';
import StatusBadge from '../../components/common/StatusBadge';
import { FormInput, FormSelect, FormTextarea } from '../../components/forms/FormControls';
import { useToast } from '../../context/ToastContext';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import userService from '../../services/userService';
import { extractApiError, formatDateTime, normalizeArrayResponse } from '../../utils/formatters';

export default function StudentSupportTicketsPage() {
  const [tickets, setTickets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [form, setForm] = useState({ subject: '', category: 'Technical', priority: 'Medium', description: '' });
  const { toast } = useToast();

  useDocumentTitle('Support Tickets');

  const loadTickets = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await userService.getSupportTickets();
      setTickets(normalizeArrayResponse(res, ['tickets', 'items', 'data']));
    } catch (err) {
      setError(extractApiError(err, 'Unable to load support tickets.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadTickets();
  }, []);

  const handleCreate = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await userService.createSupportTicket(form);
      toast.success('Support ticket created.');
      setModalOpen(false);
      setForm({ subject: '', category: 'Technical', priority: 'Medium', description: '' });
      loadTickets();
    } catch (err) {
      toast.error(extractApiError(err, 'Unable to submit ticket.'));
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return <LoadingScreen message="Loading support tickets..." />;

  return (
    <div className="max-w-4xl space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-extrabold">Support Tickets</h2>
          <p className="text-xs text-slate-500 mt-1">
            Submit technical, billing, or academic inquiries to our support team.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setModalOpen(true)}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#DC2626] text-white text-xs font-semibold hover:bg-red-700"
        >
          <Plus className="w-4 h-4" />
          Open Ticket
        </button>
      </div>

      {error && <ErrorBanner message={error} onRetry={loadTickets} />}

      {tickets.length === 0 ? (
        <EmptyState icon={HelpCircle} title="No support tickets opened" />
      ) : (
        <div className="space-y-3">
          {tickets.map((t) => (
            <div
              key={t.id}
              className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-2"
            >
              <div className="flex items-center justify-between gap-3">
                <h3 className="text-sm font-bold">
                  #{t.ticket_code || t.id} — {t.subject}
                </h3>
                <StatusBadge status={t.status || 'Pending'} />
              </div>
              <p className="text-xs text-slate-500">
                Category: {t.category} • Priority: {t.priority} • Created:{' '}
                {formatDateTime(t.created_at)}
              </p>
              <p className="text-sm text-slate-600 dark:text-slate-300">{t.description}</p>
              {t.admin_reply && (
                <div className="mt-2 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 text-xs">
                  <strong className="text-[#DC2626]">Support Response:</strong> {t.admin_reply}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      <Modal isOpen={modalOpen} onClose={() => setModalOpen(false)} title="Create Support Ticket">
        <form onSubmit={handleCreate} className="space-y-4">
          <FormInput
            label="Subject"
            required
            value={form.subject}
            onChange={(e) => setForm({ ...form, subject: e.target.value })}
          />
          <div className="grid grid-cols-2 gap-4">
            <FormSelect
              label="Category"
              value={form.category}
              onChange={(e) => setForm({ ...form, category: e.target.value })}
              options={['Technical', 'Enrollment', 'Billing / Payment', 'Certificate', 'Other']}
            />
            <FormSelect
              label="Priority"
              value={form.priority}
              onChange={(e) => setForm({ ...form, priority: e.target.value })}
              options={['Low', 'Medium', 'High']}
            />
          </div>
          <FormTextarea
            label="Description"
            required
            rows={4}
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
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
              disabled={submitting}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#DC2626] text-white text-xs font-semibold"
            >
              {submitting ? <Spinner size="sm" /> : <Send className="w-3.5 h-3.5" />}
              Submit Ticket
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
