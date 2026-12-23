import React from 'react';
import CMSDocumentEditor from '../../../components/cms/CMSDocumentEditor';
import { useDocumentTitle } from '../../../hooks/useDocumentTitle';

export default function ManageFooterPage() {
  useDocumentTitle('Manage Footer');
  return (
    <CMSDocumentEditor
      pageKey="footer"
      title="Manage Footer"
      subtitle="Edit footer brand summary, links, social media URLs, contact details, and copyright notice."
      fields={[
        { name: 'description', label: 'Footer Brand Summary', type: 'textarea', rows: 3, fullWidth: true },
        { name: 'contact_email', label: 'Contact Email', type: 'email', required: true },
        { name: 'contact_phone', label: 'Contact Phone', required: true },
        { name: 'address', label: 'Campus / Office Address', fullWidth: true },
        { name: 'copyright', label: 'Copyright Text', fullWidth: true },
        {
          name: 'quick_links_text',
          label: 'Quick Links (one per line: Label | /url)',
          type: 'textarea',
          rows: 4,
          placeholder: 'Explore Courses | /courses\nCategories | /categories',
        },
        {
          name: 'legal_links_text',
          label: 'Support & Legal Links (one per line: Label | /url)',
          type: 'textarea',
          rows: 4,
          placeholder: 'Help & FAQ | /faq\nPrivacy Policy | /privacy-policy',
        },
        { name: 'facebook_url', label: 'Facebook URL', placeholder: 'https://facebook.com/aqoonlearn' },
        { name: 'twitter_url', label: 'X / Twitter URL', placeholder: 'https://x.com/aqoonlearn' },
        { name: 'linkedin_url', label: 'LinkedIn URL', placeholder: 'https://linkedin.com/company/aqoonlearn' },
        { name: 'youtube_url', label: 'YouTube URL', placeholder: 'https://youtube.com/@aqoonlearn' },
      ]}
    />
  );
}
