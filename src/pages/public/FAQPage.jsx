import React, { useEffect, useState } from 'react';
import { ChevronDown, HelpCircle, Search } from 'lucide-react';
import EmptyState from '../../components/common/EmptyState';
import ErrorBanner from '../../components/common/ErrorBanner';
import LoadingScreen from '../../components/common/LoadingScreen';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import contentService from '../../services/contentService';
import { extractApiError, normalizeArrayResponse } from '../../utils/formatters';

export default function FAQPage() {
  const [faqs, setFaqs] = useState([]);
  const [query, setQuery] = useState('');
  const [openId, setOpenId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useDocumentTitle('FAQ', 'Frequently Asked Questions about AQOONLEARN');

  const loadFaqs = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await contentService.getFaqs({ status: 'Published' });
      setFaqs(normalizeArrayResponse(res, ['faqs', 'items', 'data']));
    } catch (err) {
      setError(extractApiError(err, 'Failed to load FAQs.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadFaqs();
  }, []);

  const filtered = faqs.filter((f) =>
    `${f.question} ${f.answer} ${f.category || ''}`
      .toLowerCase()
      .includes(query.trim().toLowerCase())
  );

  if (loading) return <LoadingScreen message="Loading FAQs..." />;

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-8">
      <div className="text-center space-y-3">
        <span className="text-xs font-bold uppercase tracking-wider text-[#F97316]">
          Help Center
        </span>
        <h1 className="text-3xl sm:text-4xl font-extrabold">Frequently Asked Questions</h1>
        <div className="relative max-w-md mx-auto pt-2">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 mt-1" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search questions..."
            className="w-full pl-9 pr-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm focus:outline-none focus:border-[#DC2626]"
          />
        </div>
      </div>

      {error && <ErrorBanner message={error} onRetry={loadFaqs} />}

      {filtered.length === 0 ? (
        <EmptyState icon={HelpCircle} title="No FAQs found" />
      ) : (
        <div className="space-y-3">
          {filtered.map((faq, idx) => {
            const key = faq.id || idx;
            const isOpen = openId === key;
            return (
              <div
                key={key}
                className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden"
              >
                <button
                  type="button"
                  onClick={() => setOpenId(isOpen ? null : key)}
                  className="w-full px-6 py-4 text-left flex items-center justify-between gap-4 font-semibold text-sm"
                >
                  <span>{faq.question}</span>
                  <ChevronDown
                    className={`w-4 h-4 shrink-0 transition-transform ${
                      isOpen ? 'rotate-180 text-[#DC2626]' : ''
                    }`}
                  />
                </button>
                {isOpen && (
                  <div className="px-6 pb-5 text-sm text-slate-600 dark:text-slate-300 leading-relaxed whitespace-pre-line">
                    {faq.answer}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
