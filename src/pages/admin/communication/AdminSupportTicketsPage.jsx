import React, { useEffect, useState } from 'react';
import { Send } from 'lucide-react';
import ErrorBanner from '../../../components/common/ErrorBanner';
import { Spinner } from '../../../components/common/LoadingScreen';
import Modal from '../../../components/common/Modal';
import { FormSelect, FormTextarea } from '../../../components/forms/FormControls';
import DataTable from '../../../components/tables/DataTable';
import { useToast } from '../../../context/ToastContext';
import { useDocumentTitle } from '../../../hooks/useDocumentTitle';
import notificationService from '../../../services/notificationService';
import { extractApiError, formatDateTime, normalizeArrayResponse } from '../../../utils/formatters';

export default function AdminSupportTicketsPage() {
  const [tickets, setTickets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selected, setSelected] = useState(null);
  const [form, setForm] = useState({ status: 'Resolved', admin_reply: '' });
  const [saving, setSaving] = useState(false);
  const { toast } = useToast();

  useDocumentTitle('Support Tickets');

  const loadTickets = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await notificationService.getAdminSupportTickets();
      setTickets(normalizeArrayResponse(res, ['tickets', 'items', 'data']));
    } catch (err) {
      setError(extractApiError(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadTickets();
  }, []);

  const handleUpdate = async (e) => {
    e.preventDefault();
    if (!selected) return;
    setSaving(true);
    try {
      await notificationService.updateSupportTicket(selected.id, form);
      toast.success('Support ticket updated.');
      setSelected(null);
      loadTickets();
    } catch (err) {
      toast.error(extractApiError(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold">Support Tickets</h1>
        <p className="text-xs text-slate-500 mt-1">Resolve student technical, enrollment, and billing tickets.</p>
      </div>
      {error && <ErrorBanner message={error} onRetry={loadTickets} />}
      <DataTable
        columns={[
          { key: 'ticket_code', header: 'Ticket #', render: (r) => r.ticket_code || r.id },
          { key: 'student_name', header: 'Student' },
          { key: 'subject', header: 'Subject' },
          { key: 'category', header: 'Category' },
          { key: 'priority', header: 'Priority' },
          { key: 'status', header: 'Status', type: 'status' },
          { key: 'created_at', header: 'Created', render: (r) => formatDateTime(r.created_at) },
        ]}
        data={tickets}
        loading={loading}
        filters={[{ key: 'status', label: 'Status', options: ['Pending', 'In Progress', 'Resolved'] }]}
        onView={(row) => {
          setSelected(row);
          setForm({ status: row.status || 'Resolved', admin_reply: row.admin_reply || '' });
        }}
      />

      <Modal
        isOpen={Boolean(selected)}
        onClose={() => setSelected(null)}
        title={`Ticket #${selected?.ticket_code || selected?.id || ''}`}
      >
        {selected && (
          <form onSubmit={handleUpdate} className="space-y-4">
            <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 text-xs space-y-1">
              <p className="font-bold">{selected.subject}</p>
              <p className="text-slate-600 dark:text-slate-300">{selected.description}</p>
            </div>
            <FormSelect
              label="Ticket Status"
              value={form.status}
              options={['Pending', 'In Progress', 'Resolved']}
              onChange={(e) => setForm({ ...form, status: e.target.value })}
            />
            <FormTextarea
              label="Administrator Response"
              required
              rows={4}
              value={form.admin_reply}
              onChange={(e) => setForm({ ...form, admin_reply: e.target.value })}
            />
            <div className="flex justify-end">
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#DC2626] text-white text-xs font-semibold"
              >
                {saving ? <Spinner size="sm" /> : <Send className="w-3.5 h-3.5" />}
                Update Ticket
              </button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
