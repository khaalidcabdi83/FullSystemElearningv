import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, Circle, TrendingUp } from 'lucide-react';
import { CategoryBarChart } from '../../components/charts/AnalyticsCharts';
import EmptyState from '../../components/common/EmptyState';
import ErrorBanner from '../../components/common/ErrorBanner';
import LoadingScreen from '../../components/common/LoadingScreen';
import StatCard from '../../components/common/StatCard';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import lessonService from '../../services/lessonService';
import {
  extractApiError,
  formatDateTime,
  formatPercentage,
  normalizeObjectResponse,
} from '../../utils/formatters';

export default function StudentProgressPage() {
  const [progressData, setProgressData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useDocumentTitle('Learning Progress');

  const loadProgress = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await lessonService.getLearningProgress();
      setProgressData(normalizeObjectResponse(res));
    } catch (err) {
      setError(extractApiError(err, 'Unable to load learning progress.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadProgress();
  }, []);

  if (loading) return <LoadingScreen message="Loading learning progress..." />;

  const courses = Array.isArray(progressData?.courses) ? progressData.courses : [];
  const completedLessons = Array.isArray(progressData?.completed_lessons)
    ? progressData.completed_lessons
    : [];
  const incompleteLessons = Array.isArray(progressData?.incomplete_lessons)
    ? progressData.incomplete_lessons
    : [];
  const history = Array.isArray(progressData?.completion_history)
    ? progressData.completion_history
    : [];

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-extrabold">Learning Progress</h2>
        <p className="text-xs text-slate-500 mt-1">
          Track completed lessons, remaining modules, and course completion milestones.
        </p>
      </div>

      {error && <ErrorBanner message={error} onRetry={loadProgress} />}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title="Overall Completion"
          value={formatPercentage(progressData?.overall_percentage ?? 0)}
          icon={TrendingUp}
          accent="red"
        />
        <StatCard
          title="Completed Lessons"
          value={progressData?.completed_count ?? completedLessons.length}
          icon={CheckCircle2}
          accent="emerald"
        />
        <StatCard
          title="Incomplete Lessons"
          value={progressData?.incomplete_count ?? incompleteLessons.length}
          icon={Circle}
          accent="orange"
        />
        <StatCard
          title="Last Activity"
          value={
            progressData?.last_activity_at
              ? formatDateTime(progressData.last_activity_at)
              : '—'
          }
          accent="slate"
        />
      </div>

      <CategoryBarChart
        title="Progress by Course"
        subtitle="Percentage completed per enrolled course"
        data={courses.map((c) => ({
          course: c.title,
          progress: Number(c.progress_percentage ?? c.progress ?? 0),
        }))}
        xKey="course"
        bars={[{ dataKey: 'progress', name: 'Completion %', color: '#DC2626' }]}
      />

      {/* Per-Course Progress Cards */}
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 space-y-4">
        <h3 className="text-base font-bold">Course Progress Details</h3>
        {courses.length === 0 ? (
          <EmptyState title="No active courses to track" />
        ) : (
          <div className="space-y-4">
            {courses.map((c) => {
              const pct = Number(c.progress_percentage ?? c.progress ?? 0);
              return (
                <div
                  key={c.id}
                  className="p-4 rounded-xl border border-slate-100 dark:border-slate-800 space-y-2"
                >
                  <div className="flex items-center justify-between gap-4">
                    <Link
                      to={`/student/courses/${c.id}`}
                      className="text-sm font-bold hover:text-[#DC2626]"
                    >
                      {c.title}
                    </Link>
                    <span className="text-xs font-bold text-[#DC2626]">{formatPercentage(pct)}</span>
                  </div>
                  <div className="w-full h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    <div className="h-full bg-[#DC2626]" style={{ width: formatPercentage(pct) }} />
                  </div>
                  <p className="text-xs text-slate-500">
                    {c.completed_lessons ?? 0} of {c.total_lessons ?? 0} lessons completed • Last
                    activity: {formatDateTime(c.last_activity_at)}
                  </p>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Completed & Incomplete Breakdown */}
      <div className="grid lg:grid-cols-2 gap-6">
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 space-y-3">
          <h3 className="text-base font-bold">Completed Lessons ({completedLessons.length})</h3>
          {completedLessons.length === 0 ? (
            <p className="text-xs text-slate-500">No completed lessons yet.</p>
          ) : (
            <ul className="space-y-2 max-h-72 overflow-y-auto text-xs">
              {completedLessons.map((l) => (
                <li
                  key={l.id}
                  className="p-3 rounded-xl bg-emerald-50/60 dark:bg-emerald-950/20 flex items-center justify-between"
                >
                  <div>
                    <p className="font-semibold">{l.title}</p>
                    <p className="text-slate-500">{l.course_title}</p>
                  </div>
                  <span className="text-emerald-700 dark:text-emerald-300 font-semibold">
                    {formatDateTime(l.completed_at)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 space-y-3">
          <h3 className="text-base font-bold">Incomplete Lessons ({incompleteLessons.length})</h3>
          {incompleteLessons.length === 0 ? (
            <p className="text-xs text-slate-500">All assigned lessons completed!</p>
          ) : (
            <ul className="space-y-2 max-h-72 overflow-y-auto text-xs">
              {incompleteLessons.map((l) => (
                <li
                  key={l.id}
                  className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 flex items-center justify-between gap-2"
                >
                  <div>
                    <p className="font-semibold">{l.title}</p>
                    <p className="text-slate-500">{l.course_title}</p>
                  </div>
                  <Link
                    to={`/student/courses/${l.course_id}?lesson=${l.id}`}
                    className="px-3 py-1 rounded-lg bg-[#F97316] text-white font-semibold shrink-0"
                  >
                    Resume
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      {history.length > 0 && (
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 space-y-3">
          <h3 className="text-base font-bold">Course Completion History</h3>
          <ul className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
            {history.map((h, i) => (
              <li key={h.id || i} className="py-3 flex items-center justify-between">
                <span className="font-semibold">{h.course_title}</span>
                <span className="text-slate-500">Completed {formatDateTime(h.completed_at)}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
