import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { XCircle } from 'lucide-react';
import ErrorBanner from '../../components/common/ErrorBanner';
import DataTable from '../../components/tables/DataTable';
import { useToast } from '../../context/ToastContext';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import enrollmentService from '../../services/enrollmentService';
import { extractApiError, formatDateTime, normalizeArrayResponse } from '../../utils/formatters';

export default function StudentEnrollmentHistoryPage() {
  const [enrollments, setEnrollments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const { toast } = useToast();

  useDocumentTitle('Enrollment History');

  const loadHistory = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await enrollmentService.getMyEnrollments();
      setEnrollments(normalizeArrayResponse(res, ['enrollments', 'items', 'data']));
    } catch (err) {
      setError(extractApiError(err, 'Unable to load enrollment history.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadHistory();
  }, []);

  const handleCancel = async (row) => {
    try {
      await enrollmentService.cancelEnrollment(row.id);
      toast.success('Pending enrollment request cancelled.');
      loadHistory();
    } catch (err) {
      toast.error(extractApiError(err, 'Unable to cancel enrollment request.'));
    }
  };

  const columns = [
    { key: 'course_title', header: 'Course' },
    { key: 'instructor_name', header: 'Instructor' },
    { key: 'status', header: 'Status', type: 'status' },
    {
      key: 'created_at',
      header: 'Requested Date',
      render: (r) => formatDateTime(r.created_at || r.enrollment_date),
    },
    { key: 'note', header: 'Remarks' },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-extrabold">Enrollment History</h2>
        <p className="text-xs text-slate-500 mt-1">
          Track your course enrollment requests and approval statuses.
        </p>
      </div>

      {error && <ErrorBanner message={error} onRetry={loadHistory} />}

      <DataTable
        columns={columns}
        data={enrollments}
        loading={loading}
        searchPlaceholder="Search enrollment history..."
        filters={[
          {
            key: 'status',
            label: 'Status',
            options: ['Pending', 'Approved', 'Rejected', 'Revoked', 'Completed'],
          },
        ]}
        renderActions={(row) => {
          const st = String(row.status).toLowerCase();
          if (st === 'approved' || st === 'completed') {
            return (
              <Link
                to={`/student/courses/${row.course_id}`}
                className="px-3 py-1 rounded-lg bg-[#DC2626] text-white text-xs font-semibold"
              >
                Open Course
              </Link>
            );
          }
          if (st === 'pending') {
            return (
              <button
                type="button"
                onClick={() => handleCancel(row)}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-red-200 text-[#DC2626] text-xs font-semibold hover:bg-red-50"
              >
                <XCircle className="w-3.5 h-3.5" />
                Cancel
              </button>
            );
          }
          return null;
        }}
      />
    </div>
  );
}
