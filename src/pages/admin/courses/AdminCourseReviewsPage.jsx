import React, { useEffect, useState } from 'react';
import { Check, Star, X } from 'lucide-react';
import ConfirmDialog from '../../../components/common/ConfirmDialog';
import ErrorBanner from '../../../components/common/ErrorBanner';
import DataTable from '../../../components/tables/DataTable';
import { useToast } from '../../../context/ToastContext';
import { useDocumentTitle } from '../../../hooks/useDocumentTitle';
import courseService from '../../../services/courseService';
import { extractApiError, formatDate, normalizeArrayResponse } from '../../../utils/formatters';

export default function AdminCourseReviewsPage() {
  const [reviews, setReviews] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const { toast } = useToast();
  useDocumentTitle('Course Reviews');

  const loadReviews = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await courseService.getAdminReviews();
      setReviews(normalizeArrayResponse(res, ['reviews', 'items', 'data']));
    } catch (err) {
      setError(extractApiError(err, 'Failed to load course reviews.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadReviews();
  }, []);

  const updateStatus = async (row, status) => {
    try {
      await courseService.updateReviewStatus(row.id, status);
      toast.success(`Review marked ${status}.`);
      loadReviews();
    } catch (err) {
      toast.error(extractApiError(err));
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await courseService.deleteReview(deleteTarget.id);
      toast.success('Review deleted.');
      setDeleteTarget(null);
      loadReviews();
    } catch (err) {
      toast.error(extractApiError(err));
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold">Course Reviews</h1>
        <p className="text-xs text-slate-500 mt-1">Approve, reject, or moderate student course reviews.</p>
      </div>

      {error && <ErrorBanner message={error} onRetry={loadReviews} />}

      <DataTable
        columns={[
          { key: 'course_title', header: 'Course' },
          { key: 'student_name', header: 'Student' },
          {
            key: 'rating',
            header: 'Rating',
            render: (r) => (
              <span className="inline-flex items-center gap-1 font-bold text-amber-500">
                <Star className="w-3.5 h-3.5 fill-[#FACC15]" />
                {r.rating}
              </span>
            ),
          },
          { key: 'comment', header: 'Review' },
          { key: 'status', header: 'Status', type: 'status' },
          { key: 'created_at', header: 'Date', render: (r) => formatDate(r.created_at) },
        ]}
        data={reviews}
        loading={loading}
        filters={[
          { key: 'status', label: 'Status', options: ['Pending', 'Approved', 'Rejected'] },
        ]}
        onDelete={(row) => setDeleteTarget(row)}
        renderActions={(row) => (
          <>
            <button
              type="button"
              onClick={() => updateStatus(row, 'Approved')}
              className="p-1.5 rounded-lg text-emerald-600 hover:bg-emerald-50"
              title="Approve"
            >
              <Check className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => updateStatus(row, 'Rejected')}
              className="p-1.5 rounded-lg text-[#DC2626] hover:bg-red-50"
              title="Reject"
            >
              <X className="w-4 h-4" />
            </button>
          </>
        )}
      />

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        loading={deleting}
        title="Delete Review"
        message="Permanently remove this student review?"
      />
    </div>
  );
}
