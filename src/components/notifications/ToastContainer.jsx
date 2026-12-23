import React from 'react';
import { AlertTriangle, CheckCircle2, Info, X, XCircle } from 'lucide-react';
import { useToast } from '../../context/ToastContext';

const STYLES = {
  success: {
    icon: CheckCircle2,
    wrap: 'border-emerald-200 dark:border-emerald-800 bg-white dark:bg-slate-900',
    iconColor: 'text-emerald-600',
  },
  error: {
    icon: XCircle,
    wrap: 'border-red-200 dark:border-red-800 bg-white dark:bg-slate-900',
    iconColor: 'text-[#DC2626]',
  },
  warning: {
    icon: AlertTriangle,
    wrap: 'border-orange-200 dark:border-orange-800 bg-white dark:bg-slate-900',
    iconColor: 'text-[#F97316]',
  },
  info: {
    icon: Info,
    wrap: 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900',
    iconColor: 'text-[#1E293B] dark:text-[#FACC15]',
  },
};

export default function ToastContainer() {
  const { toasts, removeToast } = useToast();

  if (toasts.length === 0) return null;

  return (
    <div className="fixed bottom-4 right-4 z-[100] flex flex-col gap-2.5 max-w-sm w-full pointer-events-none px-4 sm:px-0">
      {toasts.map((item) => {
        const cfg = STYLES[item.type] || STYLES.info;
        const Icon = cfg.icon;
        return (
          <div
            key={item.id}
            className={`pointer-events-auto flex items-start gap-3 p-4 rounded-2xl border shadow-xl animate-fade-in ${cfg.wrap}`}
            role="status"
          >
            <Icon className={`w-5 h-5 shrink-0 mt-0.5 ${cfg.iconColor}`} />
            <div className="flex-1 min-w-0">
              {item.title && (
                <p className="text-xs font-bold text-[#1E293B] dark:text-white">{item.title}</p>
              )}
              <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5 break-words">
                {item.message}
              </p>
            </div>
            <button
              type="button"
              onClick={() => removeToast(item.id)}
              className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
              aria-label="Dismiss notification"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
