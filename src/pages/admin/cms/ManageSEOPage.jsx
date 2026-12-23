import React from 'react';
import CMSCollectionManager from '../../../components/cms/CMSCollectionManager';
import { useDocumentTitle } from '../../../hooks/useDocumentTitle';

export default function ManageSEOPage() {
  useDocumentTitle('Manage SEO Metadata');
  return (
    <CMSCollectionManager
      resource="seo"
      title="Manage SEO Metadata"
      subtitle="Control search engine titles, meta descriptions, and keywords for each public route."
      columns={[
        { key: 'page_key', header: 'Page Key / Route' },
        { key: 'seo_title', header: 'SEO Title' },
        { key: 'seo_description', header: 'Meta Description' },
      ]}
      fields={[
        { name: 'page_key', label: 'Page Key (e.g. home, courses, about)', required: true },
        { name: 'seo_title', label: 'SEO Title', required: true },
        { name: 'seo_keywords', label: 'Keywords', fullWidth: true },
        { name: 'seo_description', label: 'Meta Description', type: 'textarea', rows: 3, required: true, fullWidth: true },
      ]}
    />
  );
}
