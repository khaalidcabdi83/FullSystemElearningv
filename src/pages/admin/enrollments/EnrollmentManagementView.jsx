import React, { useCallback, useEffect, useState } from 'react';
import { Check, X } from 'lucide-react';
import ConfirmDialog from '../../../components/common/ConfirmDialog';
import ErrorBanner from '../../../components/common/ErrorBanner';
import Modal from '../../../components/common/Modal';
import StatusBadge from '../../../components/common/StatusBadge';
import { FormTextarea } from '../../../components/forms/FormControls';
import DataTable from '../../../components/tables/DataTable';
import { useToast } from '../../../context/ToastContext';
import enrollmentService from '../../../services/enrollmentService';
import { ENROLLMENT_STATUSES } from '../../../utils/constants';
import { extractApiError, formatDateTime, normalizeArrayResponse } from '../../../utils/formatters';

export default function EnrollmentManagementView({
  title,
  subtitle,
  statusFilter = '',
}) {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [viewRow, setViewRow] = useState(null);
  const [rejectTarget, setRejectTarget] = useState(null);
  const [rejectReason, setRejectReason] = useState('');
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [processing, setProcessing] = useState(false);

  const { toast } = useToast();

  const loadEnrollments = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await enrollmentService.getAdminEnrollments(
        statusFilter ? { status: statusFilter } : {}
      );
      let list = normalizeArrayResponse(res, ['enrollments', 'items', 'data']);
      if (statusFilter) {
        list = list.filter(
          (item) => String(item.status).toLowerCase() === statusFilter.toLowerCase()
        );
      }
      setRows(list);
    } catch (err) {
      setError(extractApiError(err, 'Failed to load enrollments.'));
    } finally {
      setLoading(false);
    }
  }, [statusFilter]);

  useEffect(() => {
    loadEnrollments();
  }, [loadEnrollments]);

  const handleApprove = async (row) => {
    try {
      await enrollmentService.approveEnrollment(row.id);
      toast.success(`Approved enrollment for ${row.student_name}.`);
      loadEnrollments();
    } catch (err) {
      toast.error(extractApiError(err));
    }
  };

  const handleReject = async (e) => {
    e.preventDefault();
    if (!rejectTarget) return;
    setProcessing(true);
    try {
      const st = String(rejectTarget.status || '').toLowerCase();
      if (st === 'approved' || st === 'completed') {
        await enrollmentService.revokeEnrollment(rejectTarget.id, rejectReason);
        toast.success('Enrollment access revoked.');
      } else {
        await enrollmentService.rejectEnrollment(rejectTarget.id, rejectReason);
        toast.success('Enrollment rejected.');
      }
      setRejectTarget(null);
      setRejectReason('');
      loadEnrollments();
    } catch (err) {
      toast.error(extractApiError(err));
    } finally {
      setProcessing(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setProcessing(true);
    try {
      await enrollmentService.deleteEnrollment(deleteTarget.id);
      toast.success('Enrollment record deleted.');
      setDeleteTarget(null);
      loadEnrollments();
    } catch (err) {
      toast.error(extractApiError(err));
    } finally {
      setProcessing(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold">{title}</h1>
        {subtitle && <p className="text-xs text-slate-500 mt-1">{subtitle}</p>}
      </div>

      {error && <ErrorBanner message={error} onRetry={loadEnrollments} />}

      <DataTable
        columns={[
          { key: 'student_name', header: 'Student' },
          { key: 'student_email', header: 'Email' },
          { key: 'course_title', header: 'Course' },
          { key: 'status', header: 'Status', type: 'status' },
          { key: 'created_at', header: 'Requested Date', render: (r) => formatDateTime(r.created_at) },
        ]}
        data={rows}
        loading={loading}
        filters={
          !statusFilter ? [{ key: 'status', label: 'Status', options: ENROLLMENT_STATUSES }] : []
        }
        exportFilename={`enrollments-${statusFilter || 'all'}`}
        onView={(row) => setViewRow(row)}
        onDelete={(row) => setDeleteTarget(row)}
        renderActions={(row) => {
          const st = String(row.status || '').toLowerCase();
          return (
            <>
              {st !== 'approved' && (
                <button
                  type="button"
                  onClick={() => handleApprove(row)}
                  className="p-1.5 rounded-lg text-emerald-600 hover:bg-emerald-50"
                  title="Approve Enrollment"
                >
                  <Check className="w-4 h-4" />
                </button>
              )}
              {st !== 'rejected' && (
                <button
                  type="button"
                  onClick={() => setRejectTarget(row)}
                  className="p-1.5 rounded-lg text-[#DC2626] hover:bg-red-50"
                  title="Reject Enrollment"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </>
          );
        }}
      />

      <Modal
        isOpen={Boolean(viewRow)}
        onClose={() => setViewRow(null)}
        title="Enrollment Request Details"
        size="sm"
      >
        {viewRow && (
          <div className="space-y-2 text-xs">
            <div className="flex justify-between">
              <span className="text-slate-500">Student</span>
              <strong>{viewRow.student_name}</strong>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Email</span>
              <span>{viewRow.student_email}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Course</span>
              <strong>{viewRow.course_title}</strong>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Status</span>
              <StatusBadge status={viewRow.status} />
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Requested</span>
              <span>{formatDateTime(viewRow.created_at)}</span>
            </div>
            {viewRow.note && (
              <div className="pt-2 border-t border-slate-100 dark:border-slate-800">
                <p className="text-slate-500">Notes:</p>
                <p className="mt-1">{viewRow.note}</p>
              </div>
            )}
          </div>
        )}
      </Modal>

      <Modal
        isOpen={Boolean(rejectTarget)}
        onClose={() => setRejectTarget(null)}
        title="Reject Enrollment Request"
        size="sm"
      >
        <form onSubmit={handleReject} className="space-y-4">
          <FormTextarea
            label="Rejection Reason"
            required
            rows={3}
            value={rejectReason}
            onChange={(e) => setRejectReason(e.target.value)}
            placeholder="Explain why the enrollment request was declined..."
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setRejectTarget(null)}
              className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={processing}
              className="px-4 py-2 rounded-xl bg-[#DC2626] text-white text-xs font-semibold"
            >
              Confirm Reject
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        loading={processing}
        title="Delete Enrollment Record"
        message="Remove this enrollment record permanently?"
      />
    </div>
  );
}
