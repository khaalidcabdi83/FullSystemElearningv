import React from 'react';
import CMSCollectionManager from '../../../components/cms/CMSCollectionManager';
import { useDocumentTitle } from '../../../hooks/useDocumentTitle';

export default function ManageNavigationPage() {
  useDocumentTitle('Manage Navigation Menu');
  return (
    <CMSCollectionManager
      resource="navigation"
      title="Manage Navigation Menu"
      subtitle="Configure public header links, labels, order, and visibility."
      columns={[
        { key: 'label', header: 'Label' },
        { key: 'url', header: 'Route / URL' },
        { key: 'sort_order', header: 'Order' },
      ]}
      fields={[
        { name: 'label', label: 'Menu Label', required: true },
        { name: 'url', label: 'Target URL or Route', required: true, placeholder: '/courses' },
        { name: 'sort_order', label: 'Display Order', type: 'number' },
      ]}
      defaultItem={{ sort_order: 1 }}
    />
  );
}
