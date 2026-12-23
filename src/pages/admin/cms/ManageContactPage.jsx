import React from 'react';
import CMSDocumentEditor from '../../../components/cms/CMSDocumentEditor';
import { useDocumentTitle } from '../../../hooks/useDocumentTitle';

export default function ManageContactPage() {
  useDocumentTitle('Manage Contact Page');
  return (
    <CMSDocumentEditor
      pageKey="contact"
      title="Manage Contact Page"
      subtitle="Update official contact email, phone number, campus address, and support hours."
      fields={[
        { name: 'heading', label: 'Page Heading', required: true, fullWidth: true },
        { name: 'description', label: 'Introductory Message', type: 'textarea', rows: 3, fullWidth: true },
        { name: 'email', label: 'Support Email', type: 'email', required: true },
        { name: 'phone', label: 'Support Phone', required: true },
        { name: 'address', label: 'Campus / Office Address', fullWidth: true },
        { name: 'hours', label: 'Support Operating Hours', fullWidth: true },
      ]}
    />
  );
}
