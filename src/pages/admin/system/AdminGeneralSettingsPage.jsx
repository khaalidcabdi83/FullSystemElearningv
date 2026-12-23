import React from 'react';
import { useDocumentTitle } from '../../../hooks/useDocumentTitle';
import SystemSettingsForm from './SystemSettingsForm';

export default function AdminGeneralSettingsPage() {
  useDocumentTitle('General Settings');
  return (
    <SystemSettingsForm
      group="general"
      title="General Settings"
      subtitle="Configure platform name, timezone, currency, and academic defaults."
      fields={[
        { name: 'platform_name', label: 'Platform Name' },
        { name: 'default_currency', label: 'Default Currency', type: 'select', options: ['USD', 'EUR', 'SOS'] },
        { name: 'timezone', label: 'System Timezone' },
        { name: 'support_email', label: 'System Support Email', type: 'email' },
        { name: 'maintenance_mode', label: 'Maintenance Mode', type: 'checkbox', hint: 'Temporarily restrict public & student portal access.' },
      ]}
    />
  );
}
