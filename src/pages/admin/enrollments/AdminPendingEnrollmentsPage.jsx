import React from 'react';
import { useDocumentTitle } from '../../../hooks/useDocumentTitle';
import EnrollmentManagementView from './EnrollmentManagementView';

export default function AdminPendingEnrollmentsPage() {
  useDocumentTitle('Pending Enrollment Requests');
  return (
    <EnrollmentManagementView
      title="Pending Enrollment Requests"
      subtitle="Requests awaiting administrative approval."
      statusFilter="Pending"
    />
  );
}
