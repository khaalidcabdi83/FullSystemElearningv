import React, { useEffect, useState } from 'react';
import ErrorBanner from '../../../components/common/ErrorBanner';
import DataTable from '../../../components/tables/DataTable';
import { useDocumentTitle } from '../../../hooks/useDocumentTitle';
import enrollmentService from '../../../services/enrollmentService';
import { ENROLLMENT_STATUSES } from '../../../utils/constants';
import { extractApiError, formatDate, normalizeArrayResponse } from '../../../utils/formatters';

export default function AdminStudentEnrollmentsPage() {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useDocumentTitle('Student Enrollment History');

  const loadData = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await enrollmentService.getAdminEnrollments();
      setRows(normalizeArrayResponse(res, ['enrollments', 'items', 'data']));
    } catch (err) {
      setError(extractApiError(err, 'Failed to load student enrollment history.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold">Student Enrollment History</h1>
        <p className="text-xs text-slate-500 mt-1">
          Complete history of student course registrations and decisions.
        </p>
      </div>
      {error && <ErrorBanner message={error} onRetry={loadData} />}
      <DataTable
        columns={[
          { key: 'student_name', header: 'Student' },
          { key: 'student_email', header: 'Email' },
          { key: 'course_title', header: 'Course' },
          { key: 'status', header: 'Status', type: 'status' },
          { key: 'created_at', header: 'Enrolled Date', render: (r) => formatDate(r.created_at) },
        ]}
        data={rows}
        loading={loading}
        filters={[{ key: 'status', label: 'Status', options: ENROLLMENT_STATUSES }]}
        exportFilename="student-enrollment-history"
      />
    </div>
  );
}
