import React from 'react';
import CMSCollectionManager from '../../../components/cms/CMSCollectionManager';
import { useDocumentTitle } from '../../../hooks/useDocumentTitle';

export default function ManageWebsiteImagesPage() {
  useDocumentTitle('Manage Website Images');
  return (
    <CMSCollectionManager
      resource="images"
      title="Manage Website Images"
      subtitle="Upload, preview, and manage media assets used across public website sections."
      columns={[
        { key: 'title', header: 'Asset Title' },
        { key: 'section', header: 'Placement / Section' },
        { key: 'image_url', header: 'URL' },
      ]}
      fields={[
        { name: 'title', label: 'Asset Title', required: true },
        { name: 'section', label: 'Placement Section', placeholder: 'hero / about / banner' },
        { name: 'image_url', label: 'Image File or URL', type: 'image', required: true, fullWidth: true },
        { name: 'alt_text', label: 'Alt Text', fullWidth: true },
      ]}
    />
  );
}
