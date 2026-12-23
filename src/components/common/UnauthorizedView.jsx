import React from 'react';
import { ShieldAlert } from 'lucide-react';
import { Link } from 'react-router-dom';

export default function UnauthorizedView({
  title = 'Access Restricted',
  message = 'You do not have permission to view this page.',
  actionLabel = 'Go Home',
  actionTo = '/',
}) {
  return (
    <div className="min-h-[70vh] flex items-center justify-center p-6">
      <div className="max-w-md w-full rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-8 text-center shadow-sm">
        <div className="w-14 h-14 mx-auto rounded-2xl bg-red-50 dark:bg-red-950/60 text-[#DC2626] flex items-center justify-center mb-4">
          <ShieldAlert className="w-7 h-7" />
        </div>
        <h2 className="text-xl font-bold text-[#1E293B] dark:text-white">{title}</h2>
        <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">{message}</p>
        <div className="mt-6 flex items-center justify-center gap-3">
          <Link
            to={actionTo}
            className="px-5 py-2.5 rounded-xl bg-[#DC2626] text-white text-sm font-semibold hover:bg-red-700 transition-colors"
          >
            {actionLabel}
          </Link>
        </div>
      </div>
    </div>
  );
}
