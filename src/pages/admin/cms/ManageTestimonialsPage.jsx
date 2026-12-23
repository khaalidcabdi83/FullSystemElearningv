import React from 'react';
import CMSCollectionManager from '../../../components/cms/CMSCollectionManager';
import { useDocumentTitle } from '../../../hooks/useDocumentTitle';

export default function ManageTestimonialsPage() {
  useDocumentTitle('Manage Testimonials');
  return (
    <CMSCollectionManager
      resource="testimonials"
      title="Manage Testimonials"
      subtitle="Curate and publish verified student testimonials on the homepage."
      columns={[
        { key: 'student_name', header: 'Student Name' },
        { key: 'program', header: 'Program / Role' },
        { key: 'rating', header: 'Rating' },
        { key: 'quote', header: 'Testimonial Quote' },
      ]}
      fields={[
        { name: 'student_name', label: 'Student Name', required: true },
        { name: 'program', label: 'Program / Course', required: true },
        { name: 'rating', label: 'Rating (1-5)', type: 'number', required: true },
        { name: 'quote', label: 'Testimonial Quote', type: 'textarea', rows: 4, required: true, fullWidth: true },
      ]}
      defaultItem={{ rating: 5 }}
    />
  );
}
