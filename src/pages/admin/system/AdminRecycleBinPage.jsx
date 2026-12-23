import React, { useCallback, useEffect, useState } from 'react';
import { BookOpen, Clock, PlaySquare, RotateCcw, Sparkles, Trash2, Users } from 'lucide-react';
import ConfirmDialog from '../../../components/common/ConfirmDialog';
import EmptyState from '../../../components/common/EmptyState';
import ErrorBanner from '../../../components/common/ErrorBanner';
import LoadingScreen from '../../../components/common/LoadingScreen';
import { useLanguage } from '../../../context/LanguageContext';
import { useToast } from '../../../context/ToastContext';
import { useDocumentTitle } from '../../../hooks/useDocumentTitle';
import recycleBinService from '../../../services/recycleBinService';
import { extractApiError, formatDateTime, normalizeArrayResponse } from '../../../utils/formatters';

const TYPE_ICONS = {
  group: Users,
  course: BookOpen,
  lesson: PlaySquare,
};

export default function AdminRecycleBinPage() {
  const { t } = useLanguage();
  const { toast } = useToast();
  useDocumentTitle('Recycle Bin');

  const [filter, setFilter] = useState('all');
  const [items, setItems] = useState([]);
  const [retentionDays, setRetentionDays] = useState(7);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busyKey, setBusyKey] = useState('');
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const loadItems = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await recycleBinService.getItems(filter);
      const data = res.data?.data || res.data || {};
      setItems(normalizeArrayResponse(res, ['items', 'data']));
      if (data.retention_days) setRetentionDays(Number(data.retention_days));
    } catch (err) {
      setError(extractApiError(err, 'Failed to load Recycle Bin items.'));
    } finally {
      setLoading(false);
    }
  }, [filter]);

  useEffect(() => {
    loadItems();
  }, [loadItems]);

  const handleRestore = async (item) => {
    const key = `${item.item_type}-${item.id}`;
    setBusyKey(key);
    try {
      await recycleBinService.restoreItem(item.item_type, item.id);
      toast.success(`Restored "${item.title}".`);
      loadItems();
    } catch (err) {
      toast.error(extractApiError(err, 'Failed to restore item.'));
    } finally {
      setBusyKey('');
    }
  };

  const handlePermanentDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await recycleBinService.permanentlyDeleteItem(deleteTarget.item_type, deleteTarget.id);
      toast.success(`Permanently deleted "${deleteTarget.title}".`);
      setDeleteTarget(null);
      loadItems();
    } catch (err) {
      toast.error(extractApiError(err, 'Failed to permanently delete item.'));
    } finally {
      setDeleting(false);
    }
  };

  const handlePurgeExpired = async () => {
    setBusyKey('purge');
    try {
      const res = await recycleBinService.purgeExpired();
      const d = res.data?.data || {};
      toast.success(`Purged ${d.total || 0} expired item(s).`);
      loadItems();
    } catch (err) {
      toast.error(extractApiError(err, 'Failed to purge expired items.'));
    } finally {
      setBusyKey('');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="text-[11px] font-bold uppercase tracking-wider text-[#F97316]">
            {retentionDays}-Day Safety Retention
          </span>
          <h1 className="text-2xl font-extrabold mt-0.5">{t('recycle.title', 'Recycle Bin')}</h1>
          <p className="text-xs text-slate-500 mt-1">{t('recycle.subtitle')}</p>
        </div>

        <button
          type="button"
          disabled={busyKey === 'purge'}
          onClick={handlePurgeExpired}
          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/30 text-[#DC2626] text-xs font-bold hover:bg-red-100 disabled:opacity-60"
        >
          <Sparkles className="w-4 h-4" />
          {t('recycle.purgeExpired', 'Purge Expired Now')}
        </button>
      </div>

      {/* Filter Tabs */}
      <div className="inline-flex flex-wrap p-1 rounded-2xl bg-slate-100 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 gap-1">
        {[
          { key: 'all', label: t('recycle.all', 'All Items') },
          { key: 'group', label: t('recycle.groups', 'Groups') },
          { key: 'course', label: t('recycle.courses', 'Courses') },
          { key: 'lesson', label: t('recycle.lessons', 'Lessons') },
        ].map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setFilter(tab.key)}
            className={`px-4 py-2 rounded-xl text-xs font-semibold transition-all ${
              filter === tab.key
                ? 'bg-[#DC2626] text-white'
                : 'text-slate-600 dark:text-slate-300 hover:text-[#DC2626]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {error && <ErrorBanner message={error} onRetry={loadItems} />}

      {loading ? (
        <LoadingScreen message="Loading Recycle Bin..." />
      ) : items.length === 0 ? (
        <EmptyState
          icon={Trash2}
          title={t('recycle.empty', 'Recycle Bin is empty')}
          description="Soft-deleted groups, courses, and lessons will appear here for 7 days."
        />
      ) : (
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800 overflow-hidden">
          {items.map((item) => {
            const Icon = TYPE_ICONS[item.item_type] || Trash2;
            const key = `${item.item_type}-${item.id}`;
            return (
              <div
                key={key}
                className="p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 hover:bg-slate-50/70 dark:hover:bg-slate-800/40"
              >
                <div className="flex items-start gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-xl bg-red-50 dark:bg-red-950/50 text-[#DC2626] flex items-center justify-center shrink-0">
                    <Icon className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-bold text-sm truncate">{item.title}</p>
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-orange-50 dark:bg-orange-950/60 text-[#F97316]">
                        {item.item_type}
                      </span>
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#FACC15]/20 text-yellow-800 dark:text-[#FACC15] inline-flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        {item.days_remaining} {t('recycle.daysLeft', 'days left')}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 mt-1">
                      {item.related_label} • Deleted by {item.deleted_by_name || 'Admin'} on{' '}
                      {formatDateTime(item.deleted_at)} • Auto-purge on{' '}
                      {formatDateTime(item.expires_at)}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    disabled={busyKey === key}
                    onClick={() => handleRestore(item)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold disabled:opacity-60"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    {t('action.restore', 'Restore')}
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(item)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-red-200 dark:border-red-900 text-[#DC2626] text-xs font-semibold hover:bg-red-50 dark:hover:bg-red-950/40"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    {t('recycle.permanentDelete', 'Delete Permanently')}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handlePermanentDelete}
        loading={deleting}
        title={t('recycle.permanentDelete', 'Delete Permanently')}
        message={`Permanently delete "${deleteTarget?.title}"? This action cannot be undone.`}
      />
    </div>
  );
}
