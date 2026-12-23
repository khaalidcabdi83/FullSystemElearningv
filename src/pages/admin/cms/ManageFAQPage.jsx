import React from 'react';
import CMSCollectionManager from '../../../components/cms/CMSCollectionManager';
import { useDocumentTitle } from '../../../hooks/useDocumentTitle';

export default function ManageFAQPage() {
  useDocumentTitle('Manage FAQ Page');
  return (
    <CMSCollectionManager
      resource="faqs"
      title="Manage FAQ Page"
      subtitle="Create, edit, publish, and organize frequently asked questions."
      columns={[
        { key: 'question', header: 'Question' },
        { key: 'category', header: 'Category' },
        { key: 'sort_order', header: 'Order' },
      ]}
      fields={[
        { name: 'question', label: 'Question', required: true, fullWidth: true },
        { name: 'answer', label: 'Answer', type: 'textarea', rows: 4, required: true, fullWidth: true },
        { name: 'category', label: 'Category', placeholder: 'General / Admissions / Billing' },
        { name: 'sort_order', label: 'Display Order', type: 'number' },
      ]}
      defaultItem={{ category: 'General', sort_order: 1 }}
    />
  );
}
