import React, { useCallback, useEffect, useState } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { CheckCircle2, ChevronLeft, ChevronRight, Circle, FileText, PlayCircle } from 'lucide-react';
import EmptyState from '../../components/common/EmptyState';
import ErrorBanner from '../../components/common/ErrorBanner';
import LoadingScreen, { Spinner } from '../../components/common/LoadingScreen';
import YouTubePlayer from '../../components/common/YouTubePlayer';
import { useLanguage } from '../../context/LanguageContext';
import { useToast } from '../../context/ToastContext';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import courseService from '../../services/courseService';
import lessonService from '../../services/lessonService';
import {
  extractApiError,
  formatDuration,
  formatPercentage,
  normalizeArrayResponse,
  normalizeObjectResponse,
  resolveMediaUrl,
} from '../../utils/formatters';

export default function StudentCourseDetailsPage() {
  const { id } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const { toast } = useToast();
  const { t } = useLanguage();

  const [course, setCourse] = useState(null);
  const [lessons, setLessons] = useState([]);
  const [activeLesson, setActiveLesson] = useState(null);
  const [loading, setLoading] = useState(true);
  const [toggling, setToggling] = useState(false);
  const [error, setError] = useState('');

  useDocumentTitle(course?.title || 'Course Player');

  const loadCourseAndLessons = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [cRes, lRes] = await Promise.all([
        courseService.getMyCourseDetails(id),
        lessonService.getCourseLessons(id),
      ]);
      const courseData = normalizeObjectResponse(cRes);
      const lessonList = normalizeArrayResponse(lRes, ['lessons', 'items', 'data']);
      setCourse(courseData);
      setLessons(lessonList);

      const requestedLessonId = searchParams.get('lesson');
      const initial =
        lessonList.find((l) => String(l.id) === String(requestedLessonId)) || lessonList[0] || null;
      setActiveLesson(initial);
    } catch (err) {
      setError(extractApiError(err, 'You are not authorized or unable to load this course.'));
    } finally {
      setLoading(false);
    }
  }, [id, searchParams]);

  useEffect(() => {
    loadCourseAndLessons();
  }, [loadCourseAndLessons]);

  const handleToggleComplete = async (lesson) => {
    if (!lesson) return;
    const nextState = !lesson.is_completed;
    setToggling(true);
    try {
      await lessonService.markLessonCompleted(lesson.id, nextState);
      setLessons((prev) =>
        prev.map((l) => (l.id === lesson.id ? { ...l, is_completed: nextState } : l))
      );
      setActiveLesson((prev) => (prev?.id === lesson.id ? { ...prev, is_completed: nextState } : prev));
      toast.success(nextState ? 'Lesson marked as completed!' : 'Lesson marked incomplete.');
    } catch (err) {
      toast.error(extractApiError(err, 'Failed to update lesson progress.'));
    } finally {
      setToggling(false);
    }
  };

  if (loading) return <LoadingScreen message="Loading course workspace..." />;
  if (error || !course) return <ErrorBanner message={error || 'Course unavailable.'} onRetry={loadCourseAndLessons} />;

  const completedCount = lessons.filter((l) => l.is_completed).length;
  const pct = lessons.length > 0 ? Math.round((completedCount / lessons.length) * 100) : 0;

  return (
    <div className="space-y-6">
      {/* Header & Progress Bar */}
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-[#F97316]">
            Enrolled Course
          </span>
          <h2 className="text-2xl font-extrabold mt-0.5">{course.title}</h2>
          <p className="text-xs text-slate-500 mt-1">
            Instructor: {course.instructor_name || 'Faculty'} • {completedCount} of {lessons.length}{' '}
            lessons completed
          </p>
        </div>
        <div className="w-full md:w-64 space-y-1.5">
          <div className="flex justify-between text-xs font-bold">
            <span>Course Progress</span>
            <span className="text-[#DC2626]">{formatPercentage(pct)}</span>
          </div>
          <div className="w-full h-2.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
            <div className="h-full bg-[#DC2626] rounded-full" style={{ width: formatPercentage(pct) }} />
          </div>
        </div>
      </div>

      <div className="grid lg:grid-cols-12 gap-6">
        {/* Lesson Viewer */}
        <div className="lg:col-span-8 space-y-4">
          {!activeLesson ? (
            <EmptyState title="No lessons published yet" />
          ) : (
            <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
              {activeLesson.video_url && (
                <YouTubePlayer
                  url={activeLesson.video_url}
                  videoId={activeLesson.youtube_video_id}
                  title={activeLesson.title}
                />
              )}

              <div className="p-6 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <h3 className="text-xl font-bold">{activeLesson.title}</h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Duration: {formatDuration(activeLesson.duration)}
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={toggling}
                    onClick={() => handleToggleComplete(activeLesson)}
                    className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold transition-colors ${
                      activeLesson.is_completed
                        ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                        : 'bg-[#DC2626] text-white hover:bg-red-700'
                    }`}
                  >
                    {toggling ? (
                      <Spinner size="sm" />
                    ) : (
                      <CheckCircle2 className="w-4 h-4" />
                    )}
                    {activeLesson.is_completed ? 'Completed' : 'Mark as Completed'}
                  </button>
                </div>

                {activeLesson.description && (
                  <p className="text-sm text-slate-600 dark:text-slate-300">
                    {activeLesson.description}
                  </p>
                )}

                {activeLesson.content && (
                  <div className="pt-4 border-t border-slate-100 dark:border-slate-800 text-sm text-slate-700 dark:text-slate-200 whitespace-pre-line leading-relaxed">
                    {activeLesson.content}
                  </div>
                )}

                {(Array.isArray(activeLesson.materials) && activeLesson.materials.length > 0) ? (
                  <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-2">
                    <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                      {t('course.materials', 'Lesson Materials')}
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {activeLesson.materials.map((mat) => (
                        <a
                          key={mat.id}
                          href={resolveMediaUrl(mat.file_path)}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold hover:border-[#F97316]"
                        >
                          <FileText className="w-4 h-4 text-[#F97316]" />
                          {mat.file_name || t('action.download', 'Download')}
                        </a>
                      ))}
                    </div>
                  </div>
                ) : activeLesson.attachments && (
                  <div className="pt-4 border-t border-slate-100 dark:border-slate-800">
                    <p className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">
                      {t('course.materials', 'Lesson Materials')}
                    </p>
                    <a
                      href={resolveMediaUrl(activeLesson.attachments)}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold hover:border-[#F97316]"
                    >
                      <FileText className="w-4 h-4 text-[#F97316]" />
                      {t('action.download', 'Download Lesson Resource')}
                    </a>
                  </div>
                )}

                {/* Previous / Next Lesson Navigation */}
                {lessons.length > 1 && (() => {
                  const idx = lessons.findIndex((l) => l.id === activeLesson.id);
                  const prevLesson = idx > 0 ? lessons[idx - 1] : null;
                  const nextLesson = idx >= 0 && idx < lessons.length - 1 ? lessons[idx + 1] : null;
                  return (
                    <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3">
                      <button
                        type="button"
                        disabled={!prevLesson}
                        onClick={() => {
                          if (!prevLesson) return;
                          setActiveLesson(prevLesson);
                          setSearchParams({ lesson: prevLesson.id });
                        }}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold disabled:opacity-40 hover:border-[#DC2626]"
                      >
                        <ChevronLeft className="w-4 h-4" />
                        {t('action.previousLesson', 'Previous Lesson')}
                      </button>
                      <button
                        type="button"
                        disabled={!nextLesson}
                        onClick={() => {
                          if (!nextLesson) return;
                          setActiveLesson(nextLesson);
                          setSearchParams({ lesson: nextLesson.id });
                        }}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#DC2626] text-white text-xs font-semibold disabled:opacity-40 hover:bg-red-700"
                      >
                        {t('action.nextLesson', 'Next Lesson')}
                        <ChevronRight className="w-4 h-4" />
                      </button>
                    </div>
                  );
                })()}
              </div>
            </div>
          )}
        </div>

        {/* Lesson List Sidebar */}
        <div className="lg:col-span-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 space-y-2 h-fit">
          <h3 className="text-sm font-bold px-2 py-1">Course Lessons ({lessons.length})</h3>
          <div className="space-y-1 max-h-[540px] overflow-y-auto">
            {lessons.map((lesson, idx) => {
              const isCurrent = activeLesson?.id === lesson.id;
              return (
                <button
                  key={lesson.id || idx}
                  type="button"
                  onClick={() => {
                    setActiveLesson(lesson);
                    setSearchParams({ lesson: lesson.id });
                  }}
                  className={`w-full text-left p-3 rounded-xl flex items-start gap-3 transition-colors ${
                    isCurrent
                      ? 'bg-[#DC2626] text-white'
                      : 'hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  {lesson.is_completed ? (
                    <CheckCircle2
                      className={`w-4 h-4 shrink-0 mt-0.5 ${
                        isCurrent ? 'text-[#FACC15]' : 'text-emerald-600'
                      }`}
                    />
                  ) : isCurrent ? (
                    <PlayCircle className="w-4 h-4 shrink-0 mt-0.5 text-white" />
                  ) : (
                    <Circle className="w-4 h-4 shrink-0 mt-0.5 text-slate-400" />
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-semibold line-clamp-2">
                      {lesson.lesson_order || idx + 1}. {lesson.title}
                    </p>
                    <p
                      className={`text-[11px] mt-0.5 ${
                        isCurrent ? 'text-white/80' : 'text-slate-400'
                      }`}
                    >
                      {formatDuration(lesson.duration)}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
