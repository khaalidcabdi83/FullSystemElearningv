import React from 'react';
import CMSDocumentEditor from '../../../components/cms/CMSDocumentEditor';
import { useDocumentTitle } from '../../../hooks/useDocumentTitle';

export default function ManageAboutPage() {
  useDocumentTitle('Manage About Page');
  return (
    <CMSDocumentEditor
      pageKey="about"
      title="Manage About Page"
      subtitle="Control mission, vision, institutional story, and featured imagery."
      fields={[
        { name: 'heading', label: 'Page Heading', required: true, fullWidth: true },
        { name: 'description', label: 'Institutional Story / Overview', type: 'textarea', rows: 5, fullWidth: true },
        { name: 'hero_image', label: 'About Featured Image', type: 'image', fullWidth: true },
        { name: 'mission', label: 'Mission Statement', type: 'textarea', rows: 4 },
        { name: 'vision', label: 'Vision Statement', type: 'textarea', rows: 4 },
      ]}
    />
  );
}
