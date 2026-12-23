import React from 'react';
import { useDocumentTitle } from '../../../hooks/useDocumentTitle';
import PaymentManagementView from './PaymentManagementView';

export default function AdminPaymentsPage() {
  useDocumentTitle('All Payments');
  return (
    <PaymentManagementView
      title="All Payments"
      subtitle="Manage all tuition payments, verification statuses, and manual records."
    />
  );
}
