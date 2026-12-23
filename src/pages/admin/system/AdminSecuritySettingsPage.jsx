import React from 'react';
import { useDocumentTitle } from '../../../hooks/useDocumentTitle';
import SystemSettingsForm from './SystemSettingsForm';

export default function AdminSecuritySettingsPage() {
  useDocumentTitle('Security Settings');
  return (
    <SystemSettingsForm
      group="security"
      title="Security Settings"
      subtitle="Configure password policies, token lifetimes, and login rate protections."
      fields={[
        { name: 'session_lifetime_minutes', label: 'Session Timeout (Minutes)', type: 'number' },
        { name: 'max_login_attempts', label: 'Max Failed Login Attempts', type: 'number' },
        { name: 'enforce_strong_passwords', label: 'Enforce Strong Password Policy', type: 'checkbox' },
        { name: 'require_email_verification', label: 'Require Email Verification for New Students', type: 'checkbox' },
        { name: 'enable_admin_2fa', label: 'Require 2FA for Administrator Accounts', type: 'checkbox' },
      ]}
    />
  );
}
