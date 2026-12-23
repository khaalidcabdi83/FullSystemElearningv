import React from 'react';
import CMSDocumentEditor from '../../../components/cms/CMSDocumentEditor';
import { useDocumentTitle } from '../../../hooks/useDocumentTitle';

export default function ManagePrivacyPolicyPage() {
  useDocumentTitle('Manage Privacy Policy');
  return (
    <CMSDocumentEditor
      pageKey="privacy"
      title="Manage Privacy Policy"
      subtitle="Update the institutional Privacy Policy document displayed on the public website."
      fields={[
        { name: 'title', label: 'Document Title', required: true, fullWidth: true },
        { name: 'content', label: 'Privacy Policy Body', type: 'textarea', rows: 14, required: true, fullWidth: true },
      ]}
    />
  );
}
