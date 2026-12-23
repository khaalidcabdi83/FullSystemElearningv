import React from 'react';

const ACCENTS = {
  red: 'bg-red-50 text-[#DC2626] dark:bg-red-950/60 dark:text-red-400',
  orange: 'bg-orange-50 text-[#F97316] dark:bg-orange-950/60 dark:text-orange-400',
  yellow: 'bg-yellow-50 text-yellow-600 dark:bg-yellow-950/60 dark:text-[#FACC15]',
  slate: 'bg-slate-100 text-[#1E293B] dark:bg-slate-800 dark:text-slate-200',
  emerald: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400',
};

export default function StatCard({
  title,
  value,
  subtitle = '',
  icon: Icon = null,
  accent = 'red',
  trend = null,
  className = '',
}) {
  return (
    <div
      className={`rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-5 shadow-xs hover:shadow-md transition-shadow ${className}`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 truncate">
            {title}
          </p>
          <p className="mt-2 text-2xl font-extrabold text-[#1E293B] dark:text-white tracking-tight">
            {value ?? 0}
          </p>
        </div>
        {Icon && (
          <div className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${ACCENTS[accent] || ACCENTS.red}`}>
            <Icon className="w-5 h-5" />
          </div>
        )}
      </div>
      {(subtitle || trend) && (
        <div className="mt-3 flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
          <span className="truncate">{subtitle}</span>
          {trend && (
            <span className="font-semibold text-[#F97316] shrink-0">{trend}</span>
          )}
        </div>
      )}
    </div>
  );
}
