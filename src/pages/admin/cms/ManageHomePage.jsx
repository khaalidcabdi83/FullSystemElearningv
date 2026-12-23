import React from 'react';
import CMSDocumentEditor from '../../../components/cms/CMSDocumentEditor';
import { useDocumentTitle } from '../../../hooks/useDocumentTitle';

export default function ManageHomePage() {
  useDocumentTitle('Manage Home Page');
  return (
    <CMSDocumentEditor
      pageKey="home"
      title="Manage Home Page"
      subtitle="Edit hero text, featured headings, newsletter messaging, and SEO metadata for the public homepage."
      fields={[
        { name: 'hero_badge', label: 'Hero Badge Label', placeholder: 'AQOONLEARN LMS Platform' },
        { name: 'hero_heading', label: 'Main Hero Heading', required: true, fullWidth: true },
        { name: 'hero_description', label: 'Hero Description', type: 'textarea', rows: 3, fullWidth: true },
        { name: 'hero_image', label: 'Hero Banner Image', type: 'image', fullWidth: true },
        { name: 'categories_heading', label: 'Categories Section Heading' },
        { name: 'featured_heading', label: 'Featured Courses Heading' },
        { name: 'latest_heading', label: 'Latest Courses Heading' },
        { name: 'why_heading', label: 'Why Choose Us Heading' },
        { name: 'instructors_heading', label: 'Instructors Section Heading' },
        { name: 'testimonials_heading', label: 'Testimonials Section Heading' },
        { name: 'newsletter_heading', label: 'Newsletter Heading', fullWidth: true },
        { name: 'newsletter_description', label: 'Newsletter Description', type: 'textarea', rows: 2, fullWidth: true },
      ]}
    />
  );
}
