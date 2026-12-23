import React, { useEffect, useState } from 'react';
import ErrorBanner from '../../../components/common/ErrorBanner';
import DataTable from '../../../components/tables/DataTable';
import { useDocumentTitle } from '../../../hooks/useDocumentTitle';
import reportService from '../../../services/reportService';
import {
  extractApiError,
  formatDateTime,
  formatPercentage,
  normalizeArrayResponse,
} from '../../../utils/formatters';

export default function AdminStudentProgressPage() {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useDocumentTitle('Student Progress');

  const loadProgress = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await reportService.getProgressReports();
      setRows(normalizeArrayResponse(res, ['progress', 'items', 'data']));
    } catch (err) {
      setError(extractApiError(err, 'Failed to load student progress records.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadProgress();
  }, []);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold">Student Learning Progress</h1>
        <p className="text-xs text-slate-500 mt-1">
          Monitor lesson completion rates across enrolled students.
        </p>
      </div>
      {error && <ErrorBanner message={error} onRetry={loadProgress} />}
      <DataTable
        columns={[
          { key: 'student_name', header: 'Student' },
          { key: 'course_title', header: 'Course' },
          { key: 'completed_lessons', header: 'Completed Lessons' },
          { key: 'total_lessons', header: 'Total Lessons' },
          {
            key: 'progress_percentage',
            header: 'Progress',
            render: (r) => (
              <span className="font-bold text-[#DC2626]">
                {formatPercentage(r.progress_percentage ?? r.progress)}
              </span>
            ),
          },
          { key: 'last_activity_at', header: 'Last Activity', render: (r) => formatDateTime(r.last_activity_at) },
        ]}
        data={rows}
        loading={loading}
        exportFilename="student-progress"
      />
    </div>
  );
}
