import React from 'react';
import CMSCollectionManager from '../../../components/cms/CMSCollectionManager';
import { useDocumentTitle } from '../../../hooks/useDocumentTitle';

export default function ManageBannersPage() {
  useDocumentTitle('Manage Banners');
  return (
    <CMSCollectionManager
      resource="banners"
      title="Manage Banners"
      subtitle="Publish or schedule top announcement banners across the public website."
      columns={[
        { key: 'badge', header: 'Badge' },
        { key: 'title', header: 'Banner Text' },
        { key: 'link_url', header: 'Link' },
      ]}
      fields={[
        { name: 'badge', label: 'Badge Label', placeholder: 'Announcement' },
        { name: 'title', label: 'Banner Message', required: true, fullWidth: true },
        { name: 'link_label', label: 'Action Link Label', placeholder: 'View Details' },
        { name: 'link_url', label: 'Action Link URL', placeholder: '/courses' },
        { name: 'image_url', label: 'Optional Banner Image', type: 'image', fullWidth: true },
      ]}
    />
  );
}
