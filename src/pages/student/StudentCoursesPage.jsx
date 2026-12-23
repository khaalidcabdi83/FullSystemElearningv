import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { BookOpen, PlayCircle, User } from 'lucide-react';
import EmptyState from '../../components/common/EmptyState';
import ErrorBanner from '../../components/common/ErrorBanner';
import LoadingScreen from '../../components/common/LoadingScreen';
import StatusBadge from '../../components/common/StatusBadge';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import courseService from '../../services/courseService';
import {
  extractApiError,
  formatDate,
  formatPercentage,
  normalizeArrayResponse,
  resolveMediaUrl,
} from '../../utils/formatters';

export default function StudentCoursesPage() {
  const [courses, setCourses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useDocumentTitle('My Courses');

  const loadCourses = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await courseService.getMyCourses();
      setCourses(normalizeArrayResponse(res, ['courses', 'items', 'data']));
    } catch (err) {
      setError(extractApiError(err, 'Unable to load your enrolled courses.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadCourses();
  }, []);

  if (loading) return <LoadingScreen message="Loading your courses..." />;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-extrabold">My Courses</h2>
          <p className="text-xs text-slate-500 mt-1">
            Courses you are authorized to study on AQOONLEARN.
          </p>
        </div>
        <Link
          to="/courses"
          className="px-4 py-2 rounded-xl bg-[#F97316] text-white text-xs font-semibold hover:bg-orange-600 transition-colors self-start"
        >
          Browse More Courses
        </Link>
      </div>

      {error && <ErrorBanner message={error} onRetry={loadCourses} />}

      {courses.length === 0 ? (
        <EmptyState
          icon={BookOpen}
          title="No enrolled courses yet"
          description="Request enrollment from the course catalog to begin learning."
          action={
            <Link
              to="/courses"
              className="px-4 py-2 rounded-xl bg-[#DC2626] text-white text-xs font-semibold"
            >
              Explore Courses
            </Link>
          }
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
          {courses.map((course) => {
            const thumb = resolveMediaUrl(course.thumbnail);
            const progress = Number(course.progress_percentage ?? course.progress ?? 0);
            return (
              <div
                key={course.id}
                className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden shadow-xs flex flex-col"
              >
                <div className="aspect-video bg-slate-100 dark:bg-slate-800 relative">
                  {thumb ? (
                    <img src={thumb} alt={course.title} className="w-full h-full object-cover" />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center bg-[#111827]">
                      <BookOpen className="w-10 h-10 text-[#FACC15]" />
                    </div>
                  )}
                  <div className="absolute top-3 right-3">
                    <StatusBadge status={course.enrollment_status || course.status || 'Active'} />
                  </div>
                </div>

                <div className="p-5 flex-1 flex flex-col space-y-3">
                  <h3 className="text-base font-bold line-clamp-2">{course.title}</h3>
                  <div className="text-xs text-slate-500 space-y-1">
                    <p className="inline-flex items-center gap-1.5">
                      <User className="w-3.5 h-3.5 text-[#F97316]" />
                      {course.instructor_name || 'Instructor'}
                    </p>
                    <p>Enrolled: {formatDate(course.enrollment_date || course.enrolled_at)}</p>
                  </div>

                  <div className="pt-2 space-y-1.5">
                    <div className="flex items-center justify-between text-xs font-semibold">
                      <span>
                        {course.completed_lessons ?? 0} / {course.total_lessons ?? 0} lessons
                      </span>
                      <span className="text-[#DC2626]">{formatPercentage(progress)}</span>
                    </div>
                    <div className="w-full h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-[#DC2626] transition-all"
                        style={{ width: formatPercentage(progress) }}
                      />
                    </div>
                  </div>

                  <div className="pt-3 mt-auto">
                    <Link
                      to={`/student/courses/${course.id}`}
                      className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#DC2626] hover:bg-red-700 text-white text-xs font-semibold transition-colors"
                    >
                      <PlayCircle className="w-4 h-4" />
                      Continue Learning
                    </Link>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
