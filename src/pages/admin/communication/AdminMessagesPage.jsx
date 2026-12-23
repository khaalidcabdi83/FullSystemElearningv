import React, { useCallback, useEffect, useState } from 'react';
import { Mail, MessageSquare, Reply, Send, ShieldAlert, Users } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import ErrorBanner from '../../../components/common/ErrorBanner';
import { Spinner } from '../../../components/common/LoadingScreen';
import Modal from '../../../components/common/Modal';
import AdminGroupManager from '../../../components/communication/AdminGroupManager';
import AdminMessageModeration from '../../../components/communication/AdminMessageModeration';
import MessagingWorkspace from '../../../components/communication/MessagingWorkspace';
import { FormTextarea } from '../../../components/forms/FormControls';
import DataTable from '../../../components/tables/DataTable';
import { useToast } from '../../../context/ToastContext';
import { useDocumentTitle } from '../../../hooks/useDocumentTitle';
import notificationService from '../../../services/notificationService';
import { extractApiError, formatDateTime, normalizeArrayResponse } from '../../../utils/formatters';

export default function AdminMessagesPage() {
  const [searchParams] = useSearchParams();
  const initialConv = searchParams.get('conversation');
  const [selectedConvId, setSelectedConvId] = useState(initialConv);
  const [tab, setTab] = useState('internal');

  // Public contact inquiries state
  const [inquiries, setInquiries] = useState([]);
  const [loadingInq, setLoadingInq] = useState(false);
  const [inqError, setInqError] = useState('');
  const [selectedInq, setSelectedInq] = useState(null);
  const [replyText, setReplyText] = useState('');
  const [sending, setSending] = useState(false);
  const { toast } = useToast();

  useDocumentTitle('Messages & Communication');

  const loadInquiries = useCallback(async () => {
    setLoadingInq(true);
    setInqError('');
    try {
      const res = await notificationService.getContactInquiries();
      setInquiries(normalizeArrayResponse(res, ['inquiries', 'messages', 'data']));
    } catch (err) {
      setInqError(extractApiError(err));
    } finally {
      setLoadingInq(false);
    }
  }, []);

  useEffect(() => {
    if (tab === 'contact') {
      loadInquiries();
    }
  }, [tab, loadInquiries]);

  const handleReplyInq = async (e) => {
    e.preventDefault();
    if (!selectedInq) return;
    setSending(true);
    try {
      await notificationService.replyAdminMessage(selectedInq.id, { reply: replyText });
      toast.success('Contact inquiry reply saved.');
      setSelectedInq(null);
      setReplyText('');
      loadInquiries();
    } catch (err) {
      toast.error(extractApiError(err));
    } finally {
      setSending(false);
    }
  };

  const tabs = [
    { id: 'internal', label: 'Direct & Group Messages', icon: MessageSquare },
    { id: 'groups', label: 'Group Management', icon: Users },
    { id: 'moderation', label: 'Message Moderation', icon: ShieldAlert },
    { id: 'contact', label: 'Public Contact Inquiries', icon: Mail },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold flex items-center gap-2 text-[#1E293B] dark:text-white">
            <MessageSquare className="w-6 h-6 text-[#DC2626]" />
            Communication &amp; Messages
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Real-time direct &amp; group messaging, full group CRUD, message moderation, and public contact inquiries.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {tabs.map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition-colors ${
                  tab === t.id
                    ? 'bg-[#DC2626] text-white'
                    : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:border-[#F97316]'
                }`}
              >
                <Icon className="w-4 h-4" /> {t.label}
              </button>
            );
          })}
        </div>
      </div>

      {tab === 'internal' && (
        <MessagingWorkspace
          initialConversationId={selectedConvId}
          isAdminPortal
          onOpenGroupManager={() => setTab('groups')}
        />
      )}

      {tab === 'groups' && (
        <AdminGroupManager
          onOpenConversation={(groupId) => {
            setSelectedConvId(String(groupId));
            setTab('internal');
          }}
        />
      )}

      {tab === 'moderation' && <AdminMessageModeration />}

      {tab === 'contact' && (
        <div className="space-y-4">
          {inqError && <ErrorBanner message={inqError} onRetry={loadInquiries} />}
          <DataTable
            columns={[
              { key: 'sender_name', header: 'Sender', render: (r) => r.sender_name || r.name },
              { key: 'sender_email', header: 'Email', render: (r) => r.sender_email || r.email },
              { key: 'subject', header: 'Subject' },
              { key: 'status', header: 'Status', type: 'status' },
              { key: 'created_at', header: 'Received', render: (r) => formatDateTime(r.created_at) },
            ]}
            data={inquiries}
            loading={loadingInq}
            onView={(row) => setSelectedInq(row)}
            renderActions={(row) => (
              <button
                type="button"
                onClick={() => setSelectedInq(row)}
                className="p-1.5 rounded-lg text-[#F97316] hover:bg-orange-50 dark:hover:bg-orange-950/40"
                title="Reply"
              >
                <Reply className="w-4 h-4" />
              </button>
            )}
          />

          <Modal
            isOpen={Boolean(selectedInq)}
            onClose={() => setSelectedInq(null)}
            title={selectedInq?.subject || 'Contact Inquiry Details'}
          >
            {selectedInq && (
              <div className="space-y-4">
                <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 text-xs space-y-1">
                  <p className="font-bold">
                    From: {selectedInq.sender_name || selectedInq.name} (
                    {selectedInq.sender_email || selectedInq.email})
                  </p>
                  <p className="text-slate-600 dark:text-slate-300 pt-2 whitespace-pre-line">
                    {selectedInq.body || selectedInq.message}
                  </p>
                </div>
                <form onSubmit={handleReplyInq} className="space-y-3">
                  <FormTextarea
                    label="Response"
                    required
                    rows={4}
                    value={replyText}
                    onChange={(e) => setReplyText(e.target.value)}
                    placeholder="Write your response..."
                  />
                  <div className="flex justify-end">
                    <button
                      type="submit"
                      disabled={sending}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#DC2626] text-white text-xs font-semibold"
                    >
                      {sending ? <Spinner size="sm" /> : <Send className="w-3.5 h-3.5" />}
                      Send Reply
                    </button>
                  </div>
                </form>
              </div>
            )}
          </Modal>
        </div>
      )}
    </div>
  );
}
