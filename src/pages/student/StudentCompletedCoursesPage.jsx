import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Award, BookCheck } from 'lucide-react';
import EmptyState from '../../components/common/EmptyState';
import ErrorBanner from '../../components/common/ErrorBanner';
import LoadingScreen from '../../components/common/LoadingScreen';
import StatusBadge from '../../components/common/StatusBadge';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import enrollmentService from '../../services/enrollmentService';
import { extractApiError, formatDate, normalizeArrayResponse } from '../../utils/formatters';

export default function StudentCompletedCoursesPage() {
  const [courses, setCourses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useDocumentTitle('Completed Courses');

  const loadCompleted = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await enrollmentService.getCompletedCourses();
      setCourses(normalizeArrayResponse(res, ['courses', 'items', 'data']));
    } catch (err) {
      setError(extractApiError(err, 'Unable to load completed courses.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadCompleted();
  }, []);

  if (loading) return <LoadingScreen message="Loading completed courses..." />;

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-extrabold">Completed Courses</h2>
        <p className="text-xs text-slate-500 mt-1">
          Courses where you have satisfied 100% of completion requirements.
        </p>
      </div>

      {error && <ErrorBanner message={error} onRetry={loadCompleted} />}

      {courses.length === 0 ? (
        <EmptyState
          icon={BookCheck}
          title="No completed courses yet"
          description="Finish all lessons in an enrolled course to earn your completion status and certificate."
        />
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {courses.map((course) => (
            <div
              key={course.id}
              className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 space-y-4 shadow-xs"
            >
              <div className="flex items-start justify-between gap-2">
                <BookCheck className="w-8 h-8 text-emerald-600 shrink-0" />
                <StatusBadge status="Completed" />
              </div>
              <div>
                <h3 className="text-base font-bold">{course.title}</h3>
                <p className="text-xs text-slate-500 mt-1">
                  Instructor: {course.instructor_name || 'Faculty'}
                </p>
                <p className="text-xs text-slate-500">
                  Completed on: {formatDate(course.completed_at)}
                </p>
              </div>
              <div className="flex items-center gap-2 pt-2">
                <Link
                  to="/student/certificates"
                  className="flex-1 inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-[#DC2626] text-white text-xs font-semibold hover:bg-red-700"
                >
                  <Award className="w-4 h-4" />
                  View Certificate
                </Link>
                <Link
                  to={`/student/courses/${course.id}`}
                  className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold"
                >
                  Review
                </Link>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
