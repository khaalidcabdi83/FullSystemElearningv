import React from 'react';
import { useDocumentTitle } from '../../../hooks/useDocumentTitle';
import reportService from '../../../services/reportService';
import { formatDateTime, formatPercentage } from '../../../utils/formatters';
import ReportModuleView from './ReportModuleView';

export default function AdminProgressReportsPage() {
  useDocumentTitle('Learning Progress Reports');
  return (
    <ReportModuleView
      title="Learning Progress Reports"
      subtitle="Detailed student lesson progress, completion percentages, and activity timestamps."
      fetcher={reportService.getProgressReports}
      exportFilename="aqoonlearn-learning-progress-reports"
      columns={[
        { key: 'student_name', header: 'Student' },
        { key: 'course_title', header: 'Course' },
        { key: 'completed_lessons', header: 'Completed' },
        { key: 'total_lessons', header: 'Total' },
        {
          key: 'progress_percentage',
          header: 'Progress',
          render: (r) => formatPercentage(r.progress_percentage ?? r.progress),
        },
        { key: 'last_activity_at', header: 'Last Activity', render: (r) => formatDateTime(r.last_activity_at) },
      ]}
    />
  );
}
