import React from 'react';
import { useDocumentTitle } from '../../../hooks/useDocumentTitle';
import EnrollmentManagementView from './EnrollmentManagementView';

export default function AdminRejectedEnrollmentsPage() {
  useDocumentTitle('Rejected Enrollments');
  return (
    <EnrollmentManagementView
      title="Rejected Enrollments"
      subtitle="Enrollment requests declined by administration."
      statusFilter="Rejected"
    />
  );
}
