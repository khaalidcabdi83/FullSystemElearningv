import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { FolderOpen } from 'lucide-react';
import EmptyState from '../../components/common/EmptyState';
import ErrorBanner from '../../components/common/ErrorBanner';
import LoadingScreen from '../../components/common/LoadingScreen';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import courseService from '../../services/courseService';
import { extractApiError, normalizeArrayResponse } from '../../utils/formatters';

export default function CategoriesPage() {
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useDocumentTitle('Categories', 'Browse AQOONLEARN course categories');

  const loadCategories = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await courseService.getCategories();
      setCategories(normalizeArrayResponse(res, ['categories', 'items', 'data']));
    } catch (err) {
      setError(extractApiError(err, 'Unable to load categories.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadCategories();
  }, []);

  if (loading) return <LoadingScreen message="Loading categories..." />;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-8">
      <div>
        <span className="text-xs font-bold uppercase tracking-wider text-[#F97316]">
          Academic Tracks
        </span>
        <h1 className="text-3xl font-extrabold mt-1">Course Categories</h1>
        <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
          Select a specialization to view available courses.
        </p>
      </div>

      {error && <ErrorBanner message={error} onRetry={loadCategories} />}

      {categories.length === 0 ? (
        <EmptyState icon={FolderOpen} title="No categories available" />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {categories.map((cat) => (
            <Link
              key={cat.id}
              to={`/courses?category=${encodeURIComponent(cat.slug || cat.id)}`}
              className="group rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 hover:border-[#DC2626] transition-all shadow-xs"
            >
              <div className="w-12 h-12 rounded-xl bg-red-50 dark:bg-red-950/60 text-[#DC2626] flex items-center justify-center mb-4 group-hover:bg-[#DC2626] group-hover:text-white transition-colors">
                <FolderOpen className="w-6 h-6" />
              </div>
              <h2 className="text-lg font-bold text-[#1E293B] dark:text-white">{cat.name}</h2>
              {cat.description && (
                <p className="text-sm text-slate-600 dark:text-slate-400 mt-2 line-clamp-2">
                  {cat.description}
                </p>
              )}
              <div className="mt-4 text-xs font-semibold text-[#F97316]">
                {cat.courses_count ?? 0} Published Courses →
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
