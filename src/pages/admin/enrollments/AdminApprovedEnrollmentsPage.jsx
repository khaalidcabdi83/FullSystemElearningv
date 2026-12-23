import React from 'react';
import { useDocumentTitle } from '../../../hooks/useDocumentTitle';
import EnrollmentManagementView from './EnrollmentManagementView';

export default function AdminApprovedEnrollmentsPage() {
  useDocumentTitle('Approved Enrollments');
  return (
    <EnrollmentManagementView
      title="Approved Enrollments"
      subtitle="Active student enrollments authorized to access course lessons."
      statusFilter="Approved"
    />
  );
}
