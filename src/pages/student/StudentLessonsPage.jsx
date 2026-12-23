import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, Clock, PlayCircle } from 'lucide-react';
import ErrorBanner from '../../components/common/ErrorBanner';
import LoadingScreen from '../../components/common/LoadingScreen';
import DataTable from '../../components/tables/DataTable';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import lessonService from '../../services/lessonService';
import { extractApiError, formatDuration, normalizeArrayResponse } from '../../utils/formatters';

export default function StudentLessonsPage() {
  const [lessons, setLessons] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useDocumentTitle('My Lessons');

  const loadLessons = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await lessonService.getMyLessons();
      setLessons(
        normalizeArrayResponse(res, ['lessons', 'items', 'data']).map((l) => ({
          ...l,
          completion_status: l.is_completed ? 'Completed' : 'Incomplete',
        }))
      );
    } catch (err) {
      setError(extractApiError(err, 'Unable to load your lessons.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadLessons();
  }, []);

  if (loading) return <LoadingScreen message="Loading lessons..." />;

  const columns = [
    { key: 'title', header: 'Lesson Title' },
    { key: 'course_title', header: 'Course' },
    {
      key: 'duration',
      header: 'Duration',
      render: (row) => (
        <span className="inline-flex items-center gap-1 text-xs">
          <Clock className="w-3.5 h-3.5 text-slate-400" />
          {formatDuration(row.duration)}
        </span>
      ),
    },
    { key: 'completion_status', header: 'Status', type: 'status' },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-extrabold">My Lessons</h2>
        <p className="text-xs text-slate-500 mt-1">
          Quick access to all lessons across your enrolled courses.
        </p>
      </div>

      {error && <ErrorBanner message={error} onRetry={loadLessons} />}

      <DataTable
        columns={columns}
        data={lessons}
        searchPlaceholder="Search lessons or courses..."
        filters={[
          {
            key: 'completion_status',
            label: 'Status',
            options: ['Completed', 'Incomplete'],
          },
        ]}
        renderActions={(row) => (
          <Link
            to={`/student/courses/${row.course_id}?lesson=${row.id}`}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#DC2626] text-white text-xs font-semibold hover:bg-red-700"
          >
            {row.is_completed ? <CheckCircle2 className="w-3.5 h-3.5" /> : <PlayCircle className="w-3.5 h-3.5" />}
            Open
          </Link>
        )}
      />
    </div>
  );
}
