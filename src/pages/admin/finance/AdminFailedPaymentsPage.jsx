import React from 'react';
import { useDocumentTitle } from '../../../hooks/useDocumentTitle';
import PaymentManagementView from './PaymentManagementView';

export default function AdminFailedPaymentsPage() {
  useDocumentTitle('Failed Payments');
  return (
    <PaymentManagementView
      title="Failed Payments"
      subtitle="Declined or failed payment attempts."
      statusFilter="Failed"
    />
  );
}
