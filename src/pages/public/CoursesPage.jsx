import React, { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { BookOpen, Search, SlidersHorizontal } from 'lucide-react';
import CourseCard from '../../components/common/CourseCard';
import EmptyState from '../../components/common/EmptyState';
import ErrorBanner from '../../components/common/ErrorBanner';
import LoadingScreen from '../../components/common/LoadingScreen';
import { useDebounce } from '../../hooks/useDebounce';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import courseService from '../../services/courseService';
import { DIFFICULTY_LEVELS } from '../../utils/constants';
import { extractApiError, normalizeArrayResponse } from '../../utils/formatters';

export default function CoursesPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [courses, setCourses] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [query, setQuery] = useState(searchParams.get('q') || '');
  const [category, setCategory] = useState(searchParams.get('category') || '');
  const [difficulty, setDifficulty] = useState(searchParams.get('difficulty') || '');
  const [sort, setSort] = useState(searchParams.get('sort') || 'latest');
  const debouncedQuery = useDebounce(query, 350);

  useDocumentTitle('Courses', 'Browse all published courses on AQOONLEARN');

  useEffect(() => {
    courseService
      .getCategories()
      .then((res) => setCategories(normalizeArrayResponse(res, ['categories', 'items', 'data'])))
      .catch(() => {});
  }, []);

  const fetchCourses = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = {
        status: 'Published',
        ...(debouncedQuery ? { q: debouncedQuery } : {}),
        ...(category ? { category } : {}),
        ...(difficulty ? { difficulty } : {}),
        ...(sort ? { sort } : {}),
      };
      const res = await courseService.getPublicCourses(params);
      setCourses(normalizeArrayResponse(res, ['courses', 'items', 'data']));
    } catch (err) {
      setError(extractApiError(err, 'Failed to load courses.'));
    } finally {
      setLoading(false);
    }
  }, [debouncedQuery, category, difficulty, sort]);

  useEffect(() => {
    fetchCourses();
  }, [fetchCourses]);

  const handleResetFilters = () => {
    setQuery('');
    setCategory('');
    setDifficulty('');
    setSort('latest');
    setSearchParams({});
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-[#F97316]">
            Course Catalog
          </span>
          <h1 className="text-3xl font-extrabold mt-1">Explore Published Courses</h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            Filter by discipline, difficulty level, or keyword to find your next program.
          </p>
        </div>
        {(query || category || difficulty) && (
          <button
            type="button"
            onClick={handleResetFilters}
            className="text-xs font-semibold text-[#DC2626] hover:underline"
          >
            Clear Filters
          </button>
        )}
      </div>

      {/* Filters Bar */}
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 shadow-xs">
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search courses..."
            className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm focus:outline-none focus:border-[#DC2626]"
          />
        </div>

        <select
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          className="px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm focus:outline-none focus:border-[#DC2626]"
        >
          <option value="">All Categories</option>
          {categories.map((cat) => (
            <option key={cat.id} value={cat.slug || cat.id}>
              {cat.name}
            </option>
          ))}
        </select>

        <select
          value={difficulty}
          onChange={(e) => setDifficulty(e.target.value)}
          className="px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm focus:outline-none focus:border-[#DC2626]"
        >
          <option value="">All Levels</option>
          {DIFFICULTY_LEVELS.map((lvl) => (
            <option key={lvl} value={lvl}>
              {lvl}
            </option>
          ))}
        </select>

        <div className="relative flex items-center">
          <SlidersHorizontal className="w-4 h-4 text-slate-400 absolute left-3.5" />
          <select
            value={sort}
            onChange={(e) => setSort(e.target.value)}
            className="w-full pl-9 pr-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm focus:outline-none focus:border-[#DC2626]"
          >
            <option value="latest">Newest First</option>
            <option value="popular">Most Popular</option>
            <option value="price_asc">Price: Low to High</option>
            <option value="price_desc">Price: High to Low</option>
          </select>
        </div>
      </div>

      {error && <ErrorBanner message={error} onRetry={fetchCourses} />}

      {loading ? (
        <LoadingScreen message="Loading course catalog..." />
      ) : courses.length === 0 ? (
        <EmptyState
          icon={BookOpen}
          title="No matching courses found"
          description="Try clearing filters or searching with another keyword."
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {courses.map((course) => (
            <CourseCard key={course.id} course={course} />
          ))}
        </div>
      )}
    </div>
  );
}
