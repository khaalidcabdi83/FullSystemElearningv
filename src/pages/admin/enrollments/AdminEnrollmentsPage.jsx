import React from 'react';
import { useDocumentTitle } from '../../../hooks/useDocumentTitle';
import EnrollmentManagementView from './EnrollmentManagementView';

export default function AdminEnrollmentsPage() {
  useDocumentTitle('All Enrollments');
  return (
    <EnrollmentManagementView
      title="All Enrollments"
      subtitle="Review, approve, reject, and audit all course enrollment requests."
    />
  );
}
