import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Ban, CheckCircle } from 'lucide-react';
import ErrorBanner from '../../../components/common/ErrorBanner';
import LoadingScreen from '../../../components/common/LoadingScreen';
import StatusBadge from '../../../components/common/StatusBadge';
import DataTable from '../../../components/tables/DataTable';
import { useToast } from '../../../context/ToastContext';
import { useDocumentTitle } from '../../../hooks/useDocumentTitle';
import userService from '../../../services/userService';
import {
  extractApiError,
  formatCurrency,
  formatDate,
  formatPercentage,
  getInitials,
  normalizeArrayResponse,
  normalizeObjectResponse,
} from '../../../utils/formatters';

export default function AdminStudentDetailsPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { toast } = useToast();

  const [student, setStudent] = useState(null);
  const [enrollments, setEnrollments] = useState([]);
  const [progress, setProgress] = useState([]);
  const [payments, setPayments] = useState([]);
  const [certificates, setCertificates] = useState([]);
  const [tab, setTab] = useState('enrollments');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useDocumentTitle(student?.full_name || 'Student Details');

  const loadStudentDetails = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [sRes, eRes, prRes, pyRes, cRes] = await Promise.allSettled([
        userService.getStudentById(id),
        userService.getStudentEnrollments(id),
        userService.getStudentProgress(id),
        userService.getStudentPayments(id),
        userService.getStudentCertificates(id),
      ]);
      if (sRes.status === 'fulfilled') setStudent(normalizeObjectResponse(sRes.value));
      else setError(extractApiError(sRes.reason, 'Student record not found.'));
      if (eRes.status === 'fulfilled') setEnrollments(normalizeArrayResponse(eRes.value));
      if (prRes.status === 'fulfilled') setProgress(normalizeArrayResponse(prRes.value));
      if (pyRes.status === 'fulfilled') setPayments(normalizeArrayResponse(pyRes.value));
      if (cRes.status === 'fulfilled') setCertificates(normalizeArrayResponse(cRes.value));
    } catch (err) {
      setError(extractApiError(err));
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadStudentDetails();
  }, [loadStudentDetails]);

  const handleToggleStatus = async () => {
    if (!student) return;
    const isSuspended = String(student.status).toLowerCase() === 'suspended';
    const nextStatus = isSuspended ? 'Active' : 'Suspended';
    try {
      await userService.updateStudentStatus(student.id, nextStatus);
      toast.success(`Student status updated to ${nextStatus}.`);
      loadStudentDetails();
    } catch (err) {
      toast.error(extractApiError(err));
    }
  };

  if (loading) return <LoadingScreen message="Loading student dossier..." />;
  if (error && !student) return <ErrorBanner message={error} onRetry={loadStudentDetails} />;

  const isSuspended = String(student?.status).toLowerCase() === 'suspended';

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <button
          type="button"
          onClick={() => navigate('/professional/students')}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold"
        >
          <ArrowLeft className="w-4 h-4" />
          All Students
        </button>
        <button
          type="button"
          onClick={handleToggleStatus}
          className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold text-white ${
            isSuspended ? 'bg-emerald-600 hover:bg-emerald-700' : 'bg-[#DC2626] hover:bg-red-700'
          }`}
        >
          {isSuspended ? <CheckCircle className="w-4 h-4" /> : <Ban className="w-4 h-4" />}
          {isSuspended ? 'Reactivate Account' : 'Suspend Account'}
        </button>
      </div>

      {student && (
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 flex flex-col sm:flex-row sm:items-center gap-5">
          <div className="w-16 h-16 rounded-2xl bg-[#DC2626] text-white text-xl font-bold flex items-center justify-center shrink-0">
            {getInitials(student.full_name)}
          </div>
          <div className="space-y-1">
            <div className="flex items-center gap-2.5">
              <h1 className="text-xl font-extrabold">{student.full_name}</h1>
              <StatusBadge status={student.status} />
            </div>
            <p className="text-xs text-slate-500">
              ID: {student.student_code || student.id} • @{student.username} • {student.email} •{' '}
              {student.phone || 'No phone'} • Joined {formatDate(student.created_at)}
            </p>
          </div>
        </div>
      )}

      {/* Sub-resource Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 dark:border-slate-800 pb-3">
        {[
          { key: 'enrollments', label: `Enrollments (${enrollments.length})` },
          { key: 'progress', label: `Progress (${progress.length})` },
          { key: 'payments', label: `Payments (${payments.length})` },
          { key: 'certificates', label: `Certificates (${certificates.length})` },
        ].map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setTab(t.key)}
            className={`px-4 py-2 rounded-xl text-xs font-semibold transition-colors ${
              tab === t.key
                ? 'bg-[#DC2626] text-white'
                : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'enrollments' && (
        <DataTable
          columns={[
            { key: 'course_title', header: 'Course' },
            { key: 'status', header: 'Status', type: 'status' },
            { key: 'created_at', header: 'Date', render: (r) => formatDate(r.created_at) },
          ]}
          data={enrollments}
        />
      )}

      {tab === 'progress' && (
        <DataTable
          columns={[
            { key: 'course_title', header: 'Course' },
            { key: 'completed_lessons', header: 'Completed Lessons' },
            { key: 'total_lessons', header: 'Total Lessons' },
            {
              key: 'progress_percentage',
              header: 'Completion',
              render: (r) => formatPercentage(r.progress_percentage ?? r.progress),
            },
          ]}
          data={progress}
        />
      )}

      {tab === 'payments' && (
        <DataTable
          columns={[
            { key: 'reference', header: 'Reference' },
            { key: 'course_title', header: 'Course' },
            { key: 'amount', header: 'Amount', render: (r) => formatCurrency(r.amount) },
            { key: 'status', header: 'Status', type: 'status' },
            { key: 'created_at', header: 'Date', render: (r) => formatDate(r.created_at) },
          ]}
          data={payments}
        />
      )}

      {tab === 'certificates' && (
        <DataTable
          columns={[
            { key: 'certificate_code', header: 'Certificate ID' },
            { key: 'course_title', header: 'Course' },
            { key: 'issued_at', header: 'Issued Date', render: (r) => formatDate(r.issued_at) },
          ]}
          data={certificates}
        />
      )}
    </div>
  );
}
