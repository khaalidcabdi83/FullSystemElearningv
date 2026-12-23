import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Archive, Plus, Power, RotateCcw } from 'lucide-react';
import ConfirmDialog from '../../../components/common/ConfirmDialog';
import ErrorBanner from '../../../components/common/ErrorBanner';
import Modal from '../../../components/common/Modal';
import StatusBadge from '../../../components/common/StatusBadge';
import DataTable from '../../../components/tables/DataTable';
import { useToast } from '../../../context/ToastContext';
import { useDocumentTitle } from '../../../hooks/useDocumentTitle';
import courseService from '../../../services/courseService';
import { COURSE_STATUSES, DIFFICULTY_LEVELS } from '../../../utils/constants';
import {
  extractApiError,
  formatCurrency,
  formatDate,
  normalizeArrayResponse,
} from '../../../utils/formatters';

export default function AdminCoursesPage() {
  const [courses, setCourses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [viewCourse, setViewCourse] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const navigate = useNavigate();
  const { toast } = useToast();

  useDocumentTitle('All Courses');

  const loadCourses = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await courseService.getAdminCourses();
      setCourses(normalizeArrayResponse(res, ['courses', 'items', 'data']));
    } catch (err) {
      setError(extractApiError(err, 'Unable to load courses.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadCourses();
  }, []);

  const handleStatusChange = async (course, nextStatus) => {
    try {
      await courseService.updateCourseStatus(course.id, nextStatus);
      toast.success(`Course status updated to ${nextStatus}.`);
      loadCourses();
    } catch (err) {
      toast.error(extractApiError(err, 'Unable to change course status.'));
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await courseService.deleteCourse(deleteTarget.id);
      toast.success('Course deleted successfully.');
      setDeleteTarget(null);
      loadCourses();
    } catch (err) {
      toast.error(extractApiError(err, 'Failed to delete course.'));
    } finally {
      setDeleting(false);
    }
  };

  const columns = [
    { key: 'title', header: 'Course Title' },
    { key: 'category_name', header: 'Category' },
    { key: 'instructor_name', header: 'Instructor' },
    { key: 'difficulty', header: 'Difficulty' },
    {
      key: 'price',
      header: 'Price',
      render: (r) => (Number(r.price) > 0 ? formatCurrency(r.price) : 'Free'),
    },
    { key: 'status', header: 'Status', type: 'status' },
    { key: 'created_at', header: 'Created', render: (r) => formatDate(r.created_at) },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold">All Courses</h1>
          <p className="text-xs text-slate-500 mt-1">
            Manage courses, pricing, instructors, publication status, and curriculum.
          </p>
        </div>
        <Link
          to="/professional/courses/new"
          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#DC2626] hover:bg-red-700 text-white text-xs font-semibold self-start"
        >
          <Plus className="w-4 h-4" />
          Add Course
        </Link>
      </div>

      {error && <ErrorBanner message={error} onRetry={loadCourses} />}

      <DataTable
        columns={columns}
        data={courses}
        loading={loading}
        searchPlaceholder="Search courses, instructors, categories..."
        filters={[
          { key: 'status', label: 'Status', options: COURSE_STATUSES },
          { key: 'difficulty', label: 'Difficulty', options: DIFFICULTY_LEVELS },
        ]}
        exportFilename="aqoonlearn-courses"
        onView={(row) => setViewCourse(row)}
        onEdit={(row) => navigate(`/professional/courses/${row.id}/edit`)}
        onDelete={(row) => setDeleteTarget(row)}
        renderActions={(row) => {
          const st = String(row.status).toLowerCase();
          return (
            <>
              <button
                type="button"
                onClick={() => handleStatusChange(row, st === 'published' ? 'Draft' : 'Published')}
                className="p-1.5 rounded-lg text-slate-500 hover:text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950/40"
                title={st === 'published' ? 'Unpublish' : 'Publish'}
              >
                <Power className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => handleStatusChange(row, st === 'archived' ? 'Draft' : 'Archived')}
                className="p-1.5 rounded-lg text-slate-500 hover:text-[#F97316] hover:bg-orange-50 dark:hover:bg-orange-950/40"
                title={st === 'archived' ? 'Restore Course' : 'Archive Course'}
              >
                {st === 'archived' ? <RotateCcw className="w-4 h-4" /> : <Archive className="w-4 h-4" />}
              </button>
            </>
          );
        }}
      />

      <Modal
        isOpen={Boolean(viewCourse)}
        onClose={() => setViewCourse(null)}
        title={viewCourse?.title || 'Course Details'}
      >
        {viewCourse && (
          <div className="space-y-3 text-xs">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-slate-500">Slug: {viewCourse.slug}</span>
              <StatusBadge status={viewCourse.status} />
            </div>
            <p className="text-sm text-slate-600 dark:text-slate-300">{viewCourse.description}</p>
            <div className="grid grid-cols-2 gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
              <div>Category: <strong>{viewCourse.category_name || '—'}</strong></div>
              <div>Instructor: <strong>{viewCourse.instructor_name || '—'}</strong></div>
              <div>Price: <strong>{formatCurrency(viewCourse.price)}</strong></div>
              <div>Duration: <strong>{viewCourse.duration || '—'}</strong></div>
            </div>
          </div>
        )}
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        loading={deleting}
        title="Delete Course"
        message={`Are you sure you want to delete "${deleteTarget?.title}"? Associated lessons may also be affected.`}
        confirmLabel="Delete Course"
      />
    </div>
  );
}
