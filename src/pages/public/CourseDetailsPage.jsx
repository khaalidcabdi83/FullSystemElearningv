import React, { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  Award,
  BookOpen,
  CheckCircle2,
  Clock,
  Lock,
  PlayCircle,
  Star,
  User,
} from 'lucide-react';
import ErrorBanner from '../../components/common/ErrorBanner';
import LoadingScreen, { Spinner } from '../../components/common/LoadingScreen';
import { FormTextarea } from '../../components/forms/FormControls';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import courseService from '../../services/courseService';
import enrollmentService from '../../services/enrollmentService';
import {
  extractApiError,
  formatCurrency,
  formatDate,
  formatDuration,
  normalizeArrayResponse,
  normalizeObjectResponse,
  resolveMediaUrl,
} from '../../utils/formatters';

export default function CourseDetailsPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { isAuthenticated, isStudent } = useAuth();
  const { toast } = useToast();

  const [course, setCourse] = useState(null);
  const [reviews, setReviews] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [enrolling, setEnrolling] = useState(false);

  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);

  useDocumentTitle(course?.title || 'Course Details', course?.description);

  const loadCourse = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await courseService.getCourseBySlugOrId(id);
      const data = normalizeObjectResponse(res);
      setCourse(data);
      const revRes = await courseService.getCourseReviews(data.id || id).catch(() => null);
      if (revRes) {
        setReviews(normalizeArrayResponse(revRes, ['reviews', 'items', 'data']));
      }
    } catch (err) {
      setError(extractApiError(err, 'Unable to load course details.'));
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadCourse();
  }, [loadCourse]);

  const handleEnroll = async () => {
    if (!isAuthenticated) {
      navigate('/login', { state: { from: `/courses/${id}` } });
      return;
    }
    if (!isStudent) {
      toast.warning('Only student accounts can request course enrollment.');
      return;
    }
    setEnrolling(true);
    try {
      await enrollmentService.requestEnrollment(course.id);
      toast.success('Enrollment request submitted! Check your Student Dashboard for status.');
      navigate('/student/enrollments');
    } catch (err) {
      toast.error(extractApiError(err, 'Could not submit enrollment request.'));
    } finally {
      setEnrolling(false);
    }
  };

  const handleReviewSubmit = async (e) => {
    e.preventDefault();
    if (!comment.trim()) return;
    setSubmittingReview(true);
    try {
      await courseService.submitCourseReview(course.id, { rating, comment });
      toast.success('Review submitted successfully.');
      setComment('');
      loadCourse();
    } catch (err) {
      toast.error(extractApiError(err, 'Unable to submit review.'));
    } finally {
      setSubmittingReview(false);
    }
  };

  if (loading) return <LoadingScreen message="Loading course details..." />;
  if (error || !course) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-12">
        <ErrorBanner message={error || 'Course not found.'} onRetry={loadCourse} />
      </div>
    );
  }

  const lessons = Array.isArray(course.lessons) ? course.lessons : [];
  const outcomes = Array.isArray(course.learning_outcomes)
    ? course.learning_outcomes
    : String(course.learning_outcomes || '')
        .split('\n')
        .filter(Boolean);
  const requirements = Array.isArray(course.requirements)
    ? course.requirements
    : String(course.requirements || '')
        .split('\n')
        .filter(Boolean);

  return (
    <div>
      {/* Course Banner */}
      <section className="bg-[#111827] text-white py-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-8 space-y-4">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              {course.category_name && (
                <span className="px-3 py-1 rounded-full bg-[#DC2626] font-semibold">
                  {course.category_name}
                </span>
              )}
              {course.difficulty && (
                <span className="px-3 py-1 rounded-full bg-[#FACC15] text-[#111827] font-bold">
                  {course.difficulty}
                </span>
              )}
            </div>
            <h1 className="text-3xl sm:text-4xl font-extrabold">{course.title}</h1>
            <p className="text-slate-300 text-sm sm:text-base leading-relaxed">
              {course.description}
            </p>
            <div className="flex flex-wrap items-center gap-6 text-xs text-slate-300 pt-2">
              {course.instructor_name && (
                <span className="inline-flex items-center gap-1.5">
                  <User className="w-4 h-4 text-[#F97316]" />
                  Instructor:{' '}
                  <Link
                    to={`/instructors/${course.instructor_id || ''}`}
                    className="font-semibold text-white hover:underline"
                  >
                    {course.instructor_name}
                  </Link>
                </span>
              )}
              {course.duration && (
                <span className="inline-flex items-center gap-1.5">
                  <Clock className="w-4 h-4 text-[#F97316]" />
                  {formatDuration(course.duration)}
                </span>
              )}
              <span className="inline-flex items-center gap-1.5">
                <BookOpen className="w-4 h-4 text-[#F97316]" />
                {lessons.length || course.lessons_count || 0} Lessons
              </span>
            </div>
          </div>

          {/* Enrollment Card */}
          <div className="lg:col-span-4">
            <div className="rounded-2xl bg-white dark:bg-slate-900 text-[#1E293B] dark:text-white border border-slate-200 dark:border-slate-800 overflow-hidden shadow-2xl">
              {course.thumbnail && (
                <img
                  src={resolveMediaUrl(course.thumbnail)}
                  alt={course.title}
                  className="w-full aspect-video object-cover"
                />
              )}
              <div className="p-6 space-y-4">
                <div className="flex items-baseline justify-between">
                  <span className="text-3xl font-extrabold text-[#DC2626]">
                    {Number(course.price) > 0 ? formatCurrency(course.price) : 'Free'}
                  </span>
                  <span className="text-xs font-medium text-slate-500">Certificate Included</span>
                </div>

                <button
                  type="button"
                  onClick={handleEnroll}
                  disabled={enrolling}
                  className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-[#DC2626] hover:bg-red-700 text-white text-sm font-bold transition-colors disabled:opacity-60"
                >
                  {enrolling && <Spinner size="sm" />}
                  {course.is_enrolled ? 'Go to My Course' : 'Request Enrollment'}
                </button>

                <ul className="space-y-2 text-xs text-slate-600 dark:text-slate-300 pt-2 border-t border-slate-100 dark:border-slate-800">
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-[#F97316]" />
                    Full lifetime course access upon approval
                  </li>
                  <li className="flex items-center gap-2">
                    <Award className="w-4 h-4 text-[#F97316]" />
                    Verifiable AQOONLEARN Completion Certificate
                  </li>
                </ul>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Main Course Info */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 grid lg:grid-cols-12 gap-8">
        <div className="lg:col-span-8 space-y-8">
          {outcomes.length > 0 && (
            <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6">
              <h2 className="text-lg font-bold mb-4">What You Will Learn</h2>
              <div className="grid sm:grid-cols-2 gap-3">
                {outcomes.map((item, i) => (
                  <div key={i} className="flex items-start gap-2.5 text-sm text-slate-600 dark:text-slate-300">
                    <CheckCircle2 className="w-4 h-4 text-[#DC2626] shrink-0 mt-0.5" />
                    <span>{item}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {requirements.length > 0 && (
            <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6">
              <h2 className="text-lg font-bold mb-3">Requirements</h2>
              <ul className="list-disc pl-5 space-y-1.5 text-sm text-slate-600 dark:text-slate-300">
                {requirements.map((req, i) => (
                  <li key={i}>{req}</li>
                ))}
              </ul>
            </div>
          )}

          {/* Curriculum */}
          <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6">
            <h2 className="text-lg font-bold mb-4">Course Curriculum</h2>
            {lessons.length === 0 ? (
              <p className="text-sm text-slate-500">Lesson syllabus will be displayed once lessons are published.</p>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {lessons.map((lesson, idx) => (
                  <div key={lesson.id || idx} className="py-3.5 flex items-center justify-between gap-4">
                    <div className="flex items-center gap-3">
                      {lesson.is_free || course.is_enrolled ? (
                        <PlayCircle className="w-5 h-5 text-[#DC2626] shrink-0" />
                      ) : (
                        <Lock className="w-4 h-4 text-slate-400 shrink-0" />
                      )}
                      <div>
                        <p className="text-sm font-semibold text-[#1E293B] dark:text-white">
                          {idx + 1}. {lesson.title}
                        </p>
                        {lesson.description && (
                          <p className="text-xs text-slate-500 line-clamp-1">{lesson.description}</p>
                        )}
                      </div>
                    </div>
                    <span className="text-xs text-slate-500 shrink-0">
                      {formatDuration(lesson.duration)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Student Reviews */}
          <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 space-y-6">
            <h2 className="text-lg font-bold">Student Reviews ({reviews.length})</h2>
            {reviews.length === 0 ? (
              <p className="text-sm text-slate-500">No reviews yet for this course.</p>
            ) : (
              <div className="space-y-4">
                {reviews.map((rev, idx) => (
                  <div key={rev.id || idx} className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60">
                    <div className="flex items-center justify-between">
                      <p className="text-sm font-bold">{rev.student_name || 'Student'}</p>
                      <span className="text-xs text-slate-400">{formatDate(rev.created_at)}</span>
                    </div>
                    <div className="flex items-center gap-1 my-1 text-[#FACC15]">
                      {Array.from({ length: Number(rev.rating || 5) }).map((_, i) => (
                        <Star key={i} className="w-3.5 h-3.5 fill-[#FACC15]" />
                      ))}
                    </div>
                    <p className="text-sm text-slate-600 dark:text-slate-300">{rev.comment}</p>
                  </div>
                ))}
              </div>
            )}

            {isStudent && (
              <form onSubmit={handleReviewSubmit} className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-3">
                <h3 className="text-sm font-bold">Leave a Review</h3>
                <div className="flex items-center gap-2">
                  <span className="text-xs font-medium">Rating:</span>
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      onClick={() => setRating(star)}
                      className="p-1"
                    >
                      <Star
                        className={`w-5 h-5 ${
                          star <= rating ? 'fill-[#FACC15] text-[#FACC15]' : 'text-slate-300'
                        }`}
                      />
                    </button>
                  ))}
                </div>
                <FormTextarea
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  placeholder="Share your learning experience..."
                  rows={3}
                  required
                />
                <button
                  type="submit"
                  disabled={submittingReview}
                  className="px-4 py-2 rounded-xl bg-[#F97316] hover:bg-orange-600 text-white text-xs font-semibold"
                >
                  {submittingReview ? 'Submitting...' : 'Post Review'}
                </button>
              </form>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
