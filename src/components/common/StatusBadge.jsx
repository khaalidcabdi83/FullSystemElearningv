import React from 'react';

const STATUS_STYLES = {
  active: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800',
  published: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800',
  approved: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800',
  completed: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800',
  verified: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800',
  passed: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800',
  reachable: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800',
  resolved: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800',
  pending: 'bg-yellow-100 text-yellow-900 dark:bg-yellow-950/60 dark:text-[#FACC15] border-yellow-300 dark:border-yellow-700',
  running: 'bg-orange-100 text-orange-800 dark:bg-orange-950/60 dark:text-orange-300 border-orange-200 dark:border-orange-800',
  in_progress: 'bg-orange-100 text-orange-800 dark:bg-orange-950/60 dark:text-orange-300 border-orange-200 dark:border-orange-800',
  draft: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300 border-slate-200 dark:border-slate-700',
  pruned: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300 border-slate-200 dark:border-slate-700',
  untested: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300 border-slate-200 dark:border-slate-700',
  inactive: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300 border-slate-200 dark:border-slate-700',
  archived: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300 border-slate-200 dark:border-slate-700',
  suspended: 'bg-red-100 text-[#DC2626] dark:bg-red-950/60 dark:text-red-300 border-red-200 dark:border-red-800',
  rejected: 'bg-red-100 text-[#DC2626] dark:bg-red-950/60 dark:text-red-300 border-red-200 dark:border-red-800',
  failed: 'bg-red-100 text-[#DC2626] dark:bg-red-950/60 dark:text-red-300 border-red-200 dark:border-red-800',
  verificationfailed: 'bg-red-100 text-[#DC2626] dark:bg-red-950/60 dark:text-red-300 border-red-200 dark:border-red-800',
  unreachable: 'bg-red-100 text-[#DC2626] dark:bg-red-950/60 dark:text-red-300 border-red-200 dark:border-red-800',
  refunded: 'bg-orange-100 text-[#F97316] dark:bg-orange-950/60 dark:text-orange-300 border-orange-200 dark:border-orange-800',
};

export default function StatusBadge({ status, className = '' }) {
  const normalized = String(status || 'Unknown')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '_');
  const style =
    STATUS_STYLES[normalized] ||
    'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300 border-slate-200 dark:border-slate-700';

  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border capitalize ${style} ${className}`}
    >
      {String(status || 'Unknown').replace(/_/g, ' ')}
    </span>
  );
}
