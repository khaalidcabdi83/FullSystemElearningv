import React from 'react';
import { useDocumentTitle } from '../../../hooks/useDocumentTitle';
import reportService from '../../../services/reportService';
import { formatDateTime } from '../../../utils/formatters';
import ReportModuleView from './ReportModuleView';

export default function AdminEnrollmentReportsPage() {
  useDocumentTitle('Enrollment Reports');
  return (
    <ReportModuleView
      title="Enrollment Reports"
      subtitle="Approved, pending, and rejected enrollment volume across date ranges."
      fetcher={reportService.getEnrollmentReports}
      exportFilename="aqoonlearn-enrollment-reports"
      columns={[
        { key: 'student_name', header: 'Student' },
        { key: 'course_title', header: 'Course' },
        { key: 'status', header: 'Status', type: 'status' },
        { key: 'created_at', header: 'Requested Date', render: (r) => formatDateTime(r.created_at) },
      ]}
    />
  );
}
