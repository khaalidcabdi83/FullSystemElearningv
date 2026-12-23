import React from 'react';
import { Globe } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';

export default function LanguageSelector({ compact = false }) {
  const { language, setLanguage, languages, t } = useLanguage();

  return (
    <div
      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold"
      title={t('lang.label', 'Language')}
    >
      <Globe className="w-3.5 h-3.5 text-[#F97316] shrink-0" />
      <select
        aria-label={t('lang.label', 'Language')}
        value={language}
        onChange={(e) => setLanguage(e.target.value)}
        className="bg-transparent text-[#1E293B] dark:text-slate-100 focus:outline-none cursor-pointer text-xs font-semibold"
      >
        {languages.map((lang) => (
          <option key={lang.code} value={lang.code} className="bg-white dark:bg-slate-900">
            {compact ? lang.code.toUpperCase() : lang.nativeLabel}
          </option>
        ))}
      </select>
    </div>
  );
}
