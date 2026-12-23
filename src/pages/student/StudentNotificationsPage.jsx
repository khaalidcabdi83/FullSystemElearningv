import React, { useEffect, useState } from 'react';
import { Bell, CheckCheck, Download, Megaphone, Trash2 } from 'lucide-react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import EmptyState from '../../components/common/EmptyState';
import ErrorBanner from '../../components/common/ErrorBanner';
import LoadingScreen from '../../components/common/LoadingScreen';
import { useToast } from '../../context/ToastContext';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import notificationService from '../../services/notificationService';
import { extractApiError, formatDateTime, normalizeArrayResponse } from '../../utils/formatters';

export default function StudentNotificationsPage() {
  const [searchParams] = useSearchParams();
  const initialTab = searchParams.get('announcement') ? 'announcements' : 'notifications';
  const [tab, setTab] = useState(initialTab);
  const [items, setItems] = useState([]);
  const [announcements, setAnnouncements] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const { toast } = useToast();
  const navigate = useNavigate();

  useDocumentTitle('Notifications & Announcements');

  const loadData = async () => {
    setLoading(true);
    setError('');
    try {
      const [notifRes, annRes] = await Promise.all([
        notificationService.getMyNotifications(),
        notificationService.getMyAnnouncements(),
      ]);
      setItems(normalizeArrayResponse(notifRes, ['notifications', 'items', 'data']));
      setAnnouncements(normalizeArrayResponse(annRes, ['announcements', 'items', 'data']));
    } catch (err) {
      setError(extractApiError(err, 'Unable to load notifications & announcements.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleMarkRead = async (n) => {
    try {
      await notificationService.markAsRead(n.id);
      setItems((prev) => prev.map((x) => (x.id === n.id ? { ...x, is_read: 1 } : x)));
      if (n.link_url && !n.link_url.startsWith('/student/notifications')) {
        navigate(n.link_url);
      }
    } catch (err) {
      toast.error(extractApiError(err));
    }
  };

  const handleMarkAll = async () => {
    try {
      await notificationService.markAllAsRead();
      setItems((prev) => prev.map((n) => ({ ...n, is_read: 1 })));
      toast.success('All notifications marked as read.');
    } catch (err) {
      toast.error(extractApiError(err));
    }
  };

  const handleDelete = async (id) => {
    try {
      await notificationService.deleteNotification(id);
      setItems((prev) => prev.filter((n) => n.id !== id));
    } catch (err) {
      toast.error(extractApiError(err));
    }
  };

  const handleMarkAnnouncementRead = async (annId) => {
    try {
      await notificationService.markAnnouncementRead(annId);
      setAnnouncements((prev) =>
        prev.map((a) => (a.id === annId ? { ...a, is_read: 1, read_at: new Date().toISOString() } : a))
      );
      toast.success('Announcement marked as read.');
    } catch (err) {
      toast.error(extractApiError(err));
    }
  };

  const handleDownloadAttachment = async (att) => {
    try {
      const res = await notificationService.downloadAttachment(att.id);
      const url = URL.createObjectURL(new Blob([res.data]));
      const a = document.createElement('a');
      a.href = url;
      a.download = att.original_name || `attachment-${att.id}`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      toast.error(extractApiError(err));
    }
  };

  if (loading) return <LoadingScreen message="Loading notifications & announcements..." />;

  const unreadNotifs = items.filter((n) => !Number(n.is_read) && !n.read_at).length;
  const unreadAnn = announcements.filter((a) => !Number(a.is_read)).length;

  return (
    <div className="max-w-4xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-extrabold">Notifications &amp; Announcements</h2>
          <p className="text-xs text-slate-500 mt-1">
            Messages alerts, targeted university bulletins, enrollment updates, and payment notices.
          </p>
        </div>
        {tab === 'notifications' && unreadNotifs > 0 && (
          <button
            type="button"
            onClick={handleMarkAll}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#F97316] text-white text-xs font-semibold hover:bg-orange-600"
          >
            <CheckCheck className="w-4 h-4" /> Mark All Read
          </button>
        )}
      </div>

      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => setTab('notifications')}
          className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold ${
            tab === 'notifications'
              ? 'bg-[#DC2626] text-white'
              : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300'
          }`}
        >
          <Bell className="w-4 h-4" /> Notifications ({unreadNotifs} unread)
        </button>
        <button
          type="button"
          onClick={() => setTab('announcements')}
          className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold ${
            tab === 'announcements'
              ? 'bg-[#DC2626] text-white'
              : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300'
          }`}
        >
          <Megaphone className="w-4 h-4" /> Announcements ({unreadAnn} unread)
        </button>
      </div>

      {error && <ErrorBanner message={error} onRetry={loadData} />}

      {tab === 'notifications' ? (
        items.length === 0 ? (
          <EmptyState icon={Bell} title="You're all caught up" description="No notifications found." />
        ) : (
          <div className="space-y-3">
            {items.map((n) => {
              const unread = !Number(n.is_read) && !n.read_at;
              return (
                <div
                  key={n.id}
                  className={`rounded-2xl border p-4 flex items-start justify-between gap-4 transition-colors ${
                    unread
                      ? 'bg-red-50/40 dark:bg-red-950/20 border-red-200 dark:border-red-900/60'
                      : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800'
                  }`}
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      {unread && <span className="w-2 h-2 rounded-full bg-[#DC2626]" />}
                      <h3 className="text-sm font-bold">{n.title || 'Notification'}</h3>
                    </div>
                    <p className="text-sm text-slate-600 dark:text-slate-300">{n.message || n.body}</p>
                    <p className="text-[11px] text-slate-400">{formatDateTime(n.created_at)}</p>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    {(unread || n.link_url) && (
                      <button
                        type="button"
                        onClick={() => handleMarkRead(n)}
                        className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs font-semibold hover:text-[#DC2626]"
                      >
                        {n.link_url && !n.link_url.startsWith('/student/notifications') ? 'Open' : 'Mark Read'}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => handleDelete(n.id)}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-[#DC2626]"
                      aria-label="Delete notification"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )
      ) : announcements.length === 0 ? (
        <EmptyState icon={Megaphone} title="No announcements" description="Targeted academic announcements will appear here." />
      ) : (
        <div className="space-y-3">
          {announcements.map((a) => {
            const unread = !Number(a.is_read);
            return (
              <div
                key={a.id}
                className={`rounded-2xl border p-5 space-y-2.5 ${
                  unread
                    ? 'bg-amber-50/40 dark:bg-amber-950/20 border-amber-200 dark:border-amber-800'
                    : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    {unread && <span className="w-2 h-2 rounded-full bg-[#DC2626]" />}
                    <h3 className="text-sm font-extrabold">{a.title}</h3>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#FACC15]/25 text-yellow-800 dark:text-[#FACC15] uppercase">
                      {a.priority || 'normal'}
                    </span>
                  </div>
                  <span className="text-[11px] text-slate-400">
                    Published {formatDateTime(a.published_at || a.created_at)}
                  </span>
                </div>
                <p className="text-sm text-slate-600 dark:text-slate-300 whitespace-pre-line">
                  {a.body || a.content}
                </p>
                {Array.isArray(a.attachments) && a.attachments.length > 0 && (
                  <div className="flex flex-wrap gap-2 pt-1">
                    {a.attachments.map((att) => (
                      <button
                        key={att.id}
                        type="button"
                        onClick={() => handleDownloadAttachment(att)}
                        className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs font-semibold text-[#F97316]"
                      >
                        <Download className="w-3.5 h-3.5" /> {att.original_name}
                      </button>
                    ))}
                  </div>
                )}
                <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-slate-800 text-xs">
                  <span className="text-slate-400">From: {a.publisher_name || 'Administration'}</span>
                  {unread ? (
                    <button
                      type="button"
                      onClick={() => handleMarkAnnouncementRead(a.id)}
                      className="px-3 py-1 rounded-lg bg-[#DC2626] text-white font-semibold"
                    >
                      Mark as Read
                    </button>
                  ) : (
                    <span className="text-emerald-600 font-semibold">Read {a.read_at ? formatDateTime(a.read_at) : ''}</span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
