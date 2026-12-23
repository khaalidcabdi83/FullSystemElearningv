import React, { useEffect, useState } from 'react';
import ErrorBanner from '../../components/common/ErrorBanner';
import LoadingScreen from '../../components/common/LoadingScreen';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import contentService from '../../services/contentService';
import { extractApiError, formatDate, normalizeObjectResponse } from '../../utils/formatters';

export default function TermsPage() {
  const [doc, setDoc] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useDocumentTitle(doc?.seo_title || 'Terms & Conditions', doc?.seo_description);

  const loadDoc = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await contentService.getPageContent('terms');
      setDoc(normalizeObjectResponse(res));
    } catch (err) {
      setError(extractApiError(err, 'Unable to load Terms & Conditions.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDoc();
  }, []);

  if (loading) return <LoadingScreen message="Loading Terms & Conditions..." />;

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-6">
      {error && <ErrorBanner message={error} onRetry={loadDoc} />}
      <div className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-8 sm:p-10 shadow-xs space-y-4">
        <span className="text-xs font-bold uppercase tracking-wider text-[#F97316]">
          Legal Documentation
        </span>
        <h1 className="text-3xl font-extrabold">{doc.title || 'Terms & Conditions'}</h1>
        {doc.updated_at && (
          <p className="text-xs text-slate-500">Last updated: {formatDate(doc.updated_at)}</p>
        )}
        <div className="pt-4 border-t border-slate-100 dark:border-slate-800 text-sm text-slate-700 dark:text-slate-300 leading-relaxed whitespace-pre-line">
          {doc.content ||
            doc.body ||
            'Terms and conditions managed via the AQOONLEARN CMS will be rendered here.'}
        </div>
      </div>
    </div>
  );
}
