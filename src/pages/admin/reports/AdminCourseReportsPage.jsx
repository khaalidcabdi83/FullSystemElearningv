import React from 'react';
import { useDocumentTitle } from '../../../hooks/useDocumentTitle';
import reportService from '../../../services/reportService';
import { formatCurrency, formatPercentage } from '../../../utils/formatters';
import ReportModuleView from './ReportModuleView';

export default function AdminCourseReportsPage() {
  useDocumentTitle('Course Reports');
  return (
    <ReportModuleView
      title="Course Reports"
      subtitle="Course performance, enrollment demand, completion rates, and revenue."
      fetcher={reportService.getCourseReports}
      exportFilename="aqoonlearn-course-reports"
      columns={[
        { key: 'title', header: 'Course Title' },
        { key: 'category_name', header: 'Category' },
        { key: 'instructor_name', header: 'Instructor' },
        { key: 'enrollments_count', header: 'Enrollments' },
        {
          key: 'completion_rate',
          header: 'Completion Rate',
          render: (r) => formatPercentage(r.completion_rate),
        },
        { key: 'revenue', header: 'Revenue', render: (r) => formatCurrency(r.revenue) },
        { key: 'status', header: 'Status', type: 'status' },
      ]}
    />
  );
}
