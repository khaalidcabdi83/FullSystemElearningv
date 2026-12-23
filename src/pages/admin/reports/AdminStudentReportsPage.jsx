import React from 'react';
import { useDocumentTitle } from '../../../hooks/useDocumentTitle';
import reportService from '../../../services/reportService';
import { formatDate } from '../../../utils/formatters';
import ReportModuleView from './ReportModuleView';

export default function AdminStudentReportsPage() {
  useDocumentTitle('Student Reports');
  return (
    <ReportModuleView
      title="Student Reports"
      subtitle="Registration cohorts, active vs suspended metrics, and student enrollment counts."
      fetcher={reportService.getStudentReports}
      exportFilename="aqoonlearn-student-reports"
      columns={[
        { key: 'student_code', header: 'Student ID', render: (r) => r.student_code || r.id },
        { key: 'full_name', header: 'Full Name' },
        { key: 'email', header: 'Email' },
        { key: 'enrolled_courses', header: 'Enrolled Courses' },
        { key: 'status', header: 'Status', type: 'status' },
        { key: 'created_at', header: 'Joined', render: (r) => formatDate(r.created_at) },
      ]}
    />
  );
}
