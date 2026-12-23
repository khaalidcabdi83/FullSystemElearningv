import React from 'react';
import { useDocumentTitle } from '../../../hooks/useDocumentTitle';
import SystemSettingsForm from './SystemSettingsForm';

export default function AdminWebsiteSettingsPage() {
  useDocumentTitle('Website Settings');
  return (
    <SystemSettingsForm
      group="website"
      title="Website Settings"
      subtitle="Control public registration, course reviews visibility, and branding metadata."
      fields={[
        { name: 'site_title', label: 'Public Site Title' },
        { name: 'tagline', label: 'Brand Tagline' },
        { name: 'allow_student_registration', label: 'Allow Public Student Registration', type: 'checkbox' },
        { name: 'auto_approve_enrollments', label: 'Auto-Approve Free Course Enrollments', type: 'checkbox' },
        { name: 'moderate_reviews', label: 'Require Admin Approval for Course Reviews', type: 'checkbox' },
      ]}
    />
  );
}
