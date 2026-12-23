import React, { useCallback, useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { Award, BookOpen, Mail, Users } from 'lucide-react';
import CourseCard from '../../components/common/CourseCard';
import EmptyState from '../../components/common/EmptyState';
import ErrorBanner from '../../components/common/ErrorBanner';
import LoadingScreen from '../../components/common/LoadingScreen';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import courseService from '../../services/courseService';
import { extractApiError, normalizeObjectResponse, resolveMediaUrl } from '../../utils/formatters';

export default function InstructorDetailsPage() {
  const { id } = useParams();
  const [instructor, setInstructor] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useDocumentTitle(instructor?.full_name || instructor?.name || 'Instructor Profile');

  const loadInstructor = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await courseService.getInstructorById(id);
      setInstructor(normalizeObjectResponse(res));
    } catch (err) {
      setError(extractApiError(err, 'Unable to load instructor profile.'));
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadInstructor();
  }, [loadInstructor]);

  if (loading) return <LoadingScreen message="Loading instructor profile..." />;
  if (error || !instructor) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-12">
        <ErrorBanner message={error || 'Instructor not found.'} onRetry={loadInstructor} />
      </div>
    );
  }

  const courses = Array.isArray(instructor.courses) ? instructor.courses : [];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-10">
      <div className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-8 flex flex-col md:flex-row items-start md:items-center gap-8 shadow-xs">
        <div className="w-28 h-28 rounded-3xl overflow-hidden bg-slate-100 dark:bg-slate-800 flex items-center justify-center shrink-0">
          {instructor.avatar || instructor.photo ? (
            <img
              src={resolveMediaUrl(instructor.avatar || instructor.photo)}
              alt={instructor.full_name || instructor.name}
              className="w-full h-full object-cover"
            />
          ) : (
            <Users className="w-12 h-12 text-[#DC2626]" />
          )}
        </div>

        <div className="space-y-2 flex-1">
          <span className="inline-block px-3 py-1 rounded-full bg-orange-50 dark:bg-orange-950/60 text-[#F97316] text-xs font-bold">
            {instructor.specialty || instructor.title || 'Instructor'}
          </span>
          <h1 className="text-3xl font-extrabold">{instructor.full_name || instructor.name}</h1>
          <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed max-w-3xl">
            {instructor.bio}
          </p>
          <div className="flex flex-wrap items-center gap-6 pt-2 text-xs text-slate-500 dark:text-slate-400">
            {instructor.email && (
              <span className="inline-flex items-center gap-1.5">
                <Mail className="w-4 h-4 text-[#DC2626]" />
                {instructor.email}
              </span>
            )}
            <span className="inline-flex items-center gap-1.5">
              <BookOpen className="w-4 h-4 text-[#F97316]" />
              {courses.length || instructor.courses_count || 0} Courses
            </span>
            {instructor.experience && (
              <span className="inline-flex items-center gap-1.5">
                <Award className="w-4 h-4 text-[#FACC15]" />
                {instructor.experience}
              </span>
            )}
          </div>
        </div>
      </div>

      <div className="space-y-6">
        <h2 className="text-2xl font-extrabold">Courses by {instructor.full_name || instructor.name}</h2>
        {courses.length === 0 ? (
          <EmptyState title="No published courses assigned yet" />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {courses.map((course) => (
              <CourseCard key={course.id} course={course} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
