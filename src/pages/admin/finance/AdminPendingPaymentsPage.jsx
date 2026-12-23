import React from 'react';
import { useDocumentTitle } from '../../../hooks/useDocumentTitle';
import PaymentManagementView from './PaymentManagementView';

export default function AdminPendingPaymentsPage() {
  useDocumentTitle('Pending Payments');
  return (
    <PaymentManagementView
      title="Pending Payments"
      subtitle="Payments awaiting confirmation or manual settlement."
      statusFilter="Pending"
    />
  );
}
