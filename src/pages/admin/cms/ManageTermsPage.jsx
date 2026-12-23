import React from 'react';
import CMSDocumentEditor from '../../../components/cms/CMSDocumentEditor';
import { useDocumentTitle } from '../../../hooks/useDocumentTitle';

export default function ManageTermsPage() {
  useDocumentTitle('Manage Terms & Conditions');
  return (
    <CMSDocumentEditor
      pageKey="terms"
      title="Manage Terms & Conditions"
      subtitle="Edit student usage terms, enrollment rules, and institutional legal policies."
      fields={[
        { name: 'title', label: 'Document Title', required: true, fullWidth: true },
        { name: 'content', label: 'Terms & Conditions Body', type: 'textarea', rows: 14, required: true, fullWidth: true },
      ]}
    />
  );
}
