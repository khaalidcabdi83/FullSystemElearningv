import React from 'react';
import { useDocumentTitle } from '../../../hooks/useDocumentTitle';
import reportService from '../../../services/reportService';
import { formatCurrency, formatDateTime } from '../../../utils/formatters';
import ReportModuleView from './ReportModuleView';

export default function AdminFinancialReportsPage() {
  useDocumentTitle('Financial Reports');
  return (
    <ReportModuleView
      title="Financial Reports"
      subtitle="Payment settlements, pending collections, failed attempts, and net revenue."
      fetcher={reportService.getFinancialReports}
      exportFilename="aqoonlearn-financial-reports"
      columns={[
        { key: 'reference', header: 'Reference' },
        { key: 'student_name', header: 'Student' },
        { key: 'course_title', header: 'Course' },
        { key: 'amount', header: 'Amount', render: (r) => formatCurrency(r.amount) },
        { key: 'payment_method', header: 'Method' },
        { key: 'status', header: 'Status', type: 'status' },
        { key: 'created_at', header: 'Date', render: (r) => formatDateTime(r.created_at) },
      ]}
    />
  );
}
