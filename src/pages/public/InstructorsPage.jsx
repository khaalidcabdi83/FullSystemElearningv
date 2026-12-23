import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { BookOpen, Search, Users } from 'lucide-react';
import EmptyState from '../../components/common/EmptyState';
import ErrorBanner from '../../components/common/ErrorBanner';
import LoadingScreen from '../../components/common/LoadingScreen';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import contentService from '../../services/contentService';
import courseService from '../../services/courseService';
import {
  extractApiError,
  normalizeArrayResponse,
  normalizeObjectResponse,
  resolveMediaUrl,
} from '../../utils/formatters';

export default function InstructorsPage() {
  const [instructors, setInstructors] = useState([]);
  const [pageDoc, setPageDoc] = useState({});
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useDocumentTitle(
    pageDoc.seo_title || pageDoc.heading || 'Instructors',
    pageDoc.seo_description || pageDoc.description || 'Meet our expert faculty and course instructors'
  );

  const loadInstructors = async () => {
    setLoading(true);
    setError('');
    try {
      const [instRes, cmsRes] = await Promise.allSettled([
        courseService.getInstructors(),
        contentService.getPageContent('instructors'),
      ]);
      if (instRes.status === 'fulfilled') {
        setInstructors(normalizeArrayResponse(instRes.value, ['instructors', 'items', 'data']));
      } else {
        throw instRes.reason;
      }
      if (cmsRes.status === 'fulfilled') {
        setPageDoc(normalizeObjectResponse(cmsRes.value) || {});
      }
    } catch (err) {
      setError(extractApiError(err, 'Failed to load instructors.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadInstructors();
  }, []);

  const filtered = instructors.filter((i) =>
    `${i.full_name || i.name} ${i.specialty || ''} ${i.bio || ''} ${i.experience || ''}`
      .toLowerCase()
      .includes(query.trim().toLowerCase())
  );

  if (loading) return <LoadingScreen message="Loading instructors..." />;

  const eyebrow = pageDoc.subtitle || 'Academic Faculty';
  const heading = pageDoc.heading || 'Our Instructors';
  const description = pageDoc.description || '';
  const searchPlaceholder = pageDoc.search_placeholder || 'Search instructors...';
  const ctaLabel = pageDoc.cta_label || 'View Profile';
  const emptyMessage = pageDoc.empty_message || 'No instructors found';

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-[#F97316]">
            {eyebrow}
          </span>
          <h1 className="text-3xl font-extrabold mt-1">{heading}</h1>
          {description && (
            <p className="text-sm text-slate-600 dark:text-slate-400 mt-2 max-w-2xl">
              {description}
            </p>
          )}
        </div>
        <div className="relative w-full md:w-72">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={searchPlaceholder}
            className="w-full pl-9 pr-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm focus:outline-none focus:border-[#DC2626]"
          />
        </div>
      </div>

      {error && <ErrorBanner message={error} onRetry={loadInstructors} />}

      {filtered.length === 0 ? (
        <EmptyState icon={Users} title={emptyMessage} />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {filtered.map((inst) => (
            <Link
              key={inst.id}
              to={`/instructors/${inst.id}`}
              className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 hover:border-[#DC2626] transition-all shadow-xs flex flex-col"
            >
              <div className="flex items-center gap-4">
                <div className="w-16 h-16 rounded-2xl overflow-hidden bg-slate-100 dark:bg-slate-800 flex items-center justify-center shrink-0">
                  {inst.avatar || inst.photo ? (
                    <img
                      src={resolveMediaUrl(inst.avatar || inst.photo)}
                      alt={inst.full_name || inst.name}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <Users className="w-7 h-7 text-[#DC2626]" />
                  )}
                </div>
                <div>
                  <h2 className="text-base font-bold text-[#1E293B] dark:text-white">
                    {inst.full_name || inst.name}
                  </h2>
                  <p className="text-xs font-semibold text-[#F97316]">
                    {inst.specialty || inst.title || 'Course Instructor'}
                  </p>
                </div>
              </div>
              <p className="mt-4 text-sm text-slate-600 dark:text-slate-400 line-clamp-3 flex-1">
                {inst.bio || 'Dedicated educator on AQOONLEARN.'}
              </p>
              <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs text-slate-500">
                <span className="inline-flex items-center gap-1">
                  <BookOpen className="w-3.5 h-3.5 text-[#DC2626]" />
                  {inst.courses_count ?? 0} Courses
                </span>
                <span className="font-semibold text-[#DC2626]">{ctaLabel} →</span>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
