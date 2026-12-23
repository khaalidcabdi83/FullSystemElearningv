import React, { useEffect, useState } from 'react';
import ErrorBanner from '../../../components/common/ErrorBanner';
import DataTable from '../../../components/tables/DataTable';
import { useDocumentTitle } from '../../../hooks/useDocumentTitle';
import reportService from '../../../services/reportService';
import { extractApiError, formatDate, normalizeArrayResponse } from '../../../utils/formatters';

export default function AdminStudentCertificatesPage() {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useDocumentTitle('Student Certificates');

  const loadCertificates = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await reportService.getStudentReports({ type: 'certificates' });
      setRows(normalizeArrayResponse(res, ['certificates', 'items', 'data']));
    } catch (err) {
      setError(extractApiError(err, 'Unable to load issued student certificates.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadCertificates();
  }, []);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold">Student Certificates</h1>
        <p className="text-xs text-slate-500 mt-1">
          Verified certificates awarded to students upon course completion.
        </p>
      </div>
      {error && <ErrorBanner message={error} onRetry={loadCertificates} />}
      <DataTable
        columns={[
          { key: 'certificate_code', header: 'Certificate Serial' },
          { key: 'student_name', header: 'Student' },
          { key: 'student_email', header: 'Email' },
          { key: 'course_title', header: 'Course' },
          { key: 'issued_at', header: 'Issued Date', render: (r) => formatDate(r.issued_at || r.created_at) },
        ]}
        data={rows}
        loading={loading}
        exportFilename="student-certificates"
      />
    </div>
  );
}
