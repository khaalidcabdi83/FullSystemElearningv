import React from 'react';
import { useDocumentTitle } from '../../../hooks/useDocumentTitle';
import PaymentManagementView from './PaymentManagementView';

export default function AdminCompletedPaymentsPage() {
  useDocumentTitle('Completed Payments');
  return (
    <PaymentManagementView
      title="Completed Payments"
      subtitle="Verified and settled tuition transactions."
      statusFilter="Completed"
    />
  );
}
