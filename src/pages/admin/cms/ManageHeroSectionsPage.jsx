import React from 'react';
import CMSCollectionManager from '../../../components/cms/CMSCollectionManager';
import { useDocumentTitle } from '../../../hooks/useDocumentTitle';

export default function ManageHeroSectionsPage() {
  useDocumentTitle('Manage Hero Sections');
  return (
    <CMSCollectionManager
      resource="heroes"
      title="Manage Hero Sections"
      subtitle="Manage hero headings, descriptions, CTAs, and images with preview and publishing."
      columns={[
        { key: 'heading', header: 'Heading' },
        { key: 'badge', header: 'Badge' },
        { key: 'primary_cta_label', header: 'Primary CTA' },
      ]}
      fields={[
        { name: 'badge', label: 'Badge Text', placeholder: 'AQOONLEARN LMS' },
        { name: 'heading', label: 'Hero Heading', required: true, fullWidth: true },
        { name: 'description', label: 'Hero Description', type: 'textarea', rows: 3, required: true, fullWidth: true },
        { name: 'image_url', label: 'Hero Image', type: 'image', fullWidth: true },
        { name: 'primary_cta_label', label: 'Primary Button Text', placeholder: 'Browse Courses' },
        { name: 'primary_cta_url', label: 'Primary Button Route', placeholder: '/courses' },
        { name: 'secondary_cta_label', label: 'Secondary Button Text', placeholder: 'Start Learning' },
        { name: 'secondary_cta_url', label: 'Secondary Button Route', placeholder: '/register' },
      ]}
    />
  );
}
