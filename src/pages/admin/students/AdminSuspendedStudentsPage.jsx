import React, { useEffect, useState } from 'react';
import { CheckCircle } from 'lucide-react';
import ErrorBanner from '../../../components/common/ErrorBanner';
import DataTable from '../../../components/tables/DataTable';
import { useToast } from '../../../context/ToastContext';
import { useDocumentTitle } from '../../../hooks/useDocumentTitle';
import userService from '../../../services/userService';
import { extractApiError, formatDate, normalizeArrayResponse } from '../../../utils/formatters';

export default function AdminSuspendedStudentsPage() {
  const [students, setStudents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const { toast } = useToast();

  useDocumentTitle('Suspended Students');

  const loadSuspended = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await userService.getStudents({ status: 'Suspended' });
      const list = normalizeArrayResponse(res, ['students', 'items', 'data']).filter(
        (s) => String(s.status).toLowerCase() === 'suspended'
      );
      setStudents(list);
    } catch (err) {
      setError(extractApiError(err, 'Unable to load suspended students.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadSuspended();
  }, []);

  const handleReactivate = async (student) => {
    try {
      await userService.updateStudentStatus(student.id, 'Active');
      toast.success(`${student.full_name} has been reactivated.`);
      loadSuspended();
    } catch (err) {
      toast.error(extractApiError(err));
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold">Suspended Students</h1>
        <p className="text-xs text-slate-500 mt-1">
          Students currently restricted from accessing courses and dashboard services.
        </p>
      </div>
      {error && <ErrorBanner message={error} onRetry={loadSuspended} />}
      <DataTable
        columns={[
          { key: 'student_code', header: 'Student ID', render: (r) => r.student_code || r.id },
          { key: 'full_name', header: 'Full Name' },
          { key: 'email', header: 'Email' },
          { key: 'status', header: 'Status', type: 'status' },
          { key: 'updated_at', header: 'Updated', render: (r) => formatDate(r.updated_at) },
        ]}
        data={students}
        loading={loading}
        renderActions={(row) => (
          <button
            type="button"
            onClick={() => handleReactivate(row)}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700"
          >
            <CheckCircle className="w-3.5 h-3.5" />
            Reactivate
          </button>
        )}
      />
    </div>
  );
}
