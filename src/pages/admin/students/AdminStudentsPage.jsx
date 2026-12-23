import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Ban, CheckCircle, Plus, Save } from 'lucide-react';
import ConfirmDialog from '../../../components/common/ConfirmDialog';
import ErrorBanner from '../../../components/common/ErrorBanner';
import { Spinner } from '../../../components/common/LoadingScreen';
import Modal from '../../../components/common/Modal';
import { FormInput, FormSelect } from '../../../components/forms/FormControls';
import DataTable from '../../../components/tables/DataTable';
import { useToast } from '../../../context/ToastContext';
import { useDocumentTitle } from '../../../hooks/useDocumentTitle';
import userService from '../../../services/userService';
import { ACCOUNT_STATUSES } from '../../../utils/constants';
import { extractApiError, formatDate, normalizeArrayResponse } from '../../../utils/formatters';

export default function AdminStudentsPage() {
  const [students, setStudents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [editStudent, setEditStudent] = useState(null);
  const [editForm, setEditForm] = useState({});
  const [saving, setSaving] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const navigate = useNavigate();
  const { toast } = useToast();

  useDocumentTitle('All Students');

  const loadStudents = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await userService.getStudents();
      setStudents(normalizeArrayResponse(res, ['students', 'items', 'data']));
    } catch (err) {
      setError(extractApiError(err, 'Unable to load students.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadStudents();
  }, []);

  const handleToggleSuspend = async (student) => {
    const isSuspended = String(student.status).toLowerCase() === 'suspended';
    const nextStatus = isSuspended ? 'Active' : 'Suspended';
    try {
      await userService.updateStudentStatus(student.id, nextStatus);
      toast.success(`Student account status changed to ${nextStatus}.`);
      loadStudents();
    } catch (err) {
      toast.error(extractApiError(err, 'Unable to update student status.'));
    }
  };

  const openEdit = (row) => {
    setEditStudent(row);
    setEditForm({
      full_name: row.full_name || '',
      username: row.username || '',
      email: row.email || '',
      phone: row.phone || '',
      status: row.status || 'Active',
    });
  };

  const handleSaveEdit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await userService.updateStudent(editStudent.id, editForm);
      toast.success('Student record updated.');
      setEditStudent(null);
      loadStudents();
    } catch (err) {
      toast.error(extractApiError(err));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await userService.deleteStudent(deleteTarget.id);
      toast.success('Student account deleted.');
      setDeleteTarget(null);
      loadStudents();
    } catch (err) {
      toast.error(extractApiError(err));
    } finally {
      setDeleting(false);
    }
  };

  const columns = [
    { key: 'student_code', header: 'Student ID', render: (r) => r.student_code || r.id },
    { key: 'full_name', header: 'Full Name' },
    { key: 'username', header: 'Username' },
    { key: 'email', header: 'Email' },
    { key: 'phone', header: 'Phone' },
    { key: 'status', header: 'Status', type: 'status' },
    { key: 'created_at', header: 'Registered', render: (r) => formatDate(r.created_at) },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold">All Students</h1>
          <p className="text-xs text-slate-500 mt-1">
            View student accounts, inspect academic progress, or manage account status.
          </p>
        </div>
        <Link
          to="/professional/students/new"
          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#DC2626] hover:bg-red-700 text-white text-xs font-semibold self-start"
        >
          <Plus className="w-4 h-4" />
          Add Student
        </Link>
      </div>

      {error && <ErrorBanner message={error} onRetry={loadStudents} />}

      <DataTable
        columns={columns}
        data={students}
        loading={loading}
        searchPlaceholder="Search student name, email, username, ID..."
        filters={[{ key: 'status', label: 'Status', options: ACCOUNT_STATUSES }]}
        exportFilename="aqoonlearn-students"
        onView={(row) => navigate(`/professional/students/${row.id}`)}
        onEdit={openEdit}
        onDelete={(row) => setDeleteTarget(row)}
        renderActions={(row) => {
          const isSuspended = String(row.status).toLowerCase() === 'suspended';
          return (
            <button
              type="button"
              onClick={() => handleToggleSuspend(row)}
              className={`p-1.5 rounded-lg transition-colors ${
                isSuspended
                  ? 'text-emerald-600 hover:bg-emerald-50'
                  : 'text-[#F97316] hover:bg-orange-50'
              }`}
              title={isSuspended ? 'Reactivate Student' : 'Suspend Student'}
            >
              {isSuspended ? <CheckCircle className="w-4 h-4" /> : <Ban className="w-4 h-4" />}
            </button>
          );
        }}
      />

      <Modal
        isOpen={Boolean(editStudent)}
        onClose={() => setEditStudent(null)}
        title="Edit Student Account"
      >
        <form onSubmit={handleSaveEdit} className="space-y-4">
          <FormInput
            label="Full Name"
            required
            value={editForm.full_name || ''}
            onChange={(e) => setEditForm({ ...editForm, full_name: e.target.value })}
          />
          <FormInput
            label="Username"
            required
            value={editForm.username || ''}
            onChange={(e) => setEditForm({ ...editForm, username: e.target.value })}
          />
          <FormInput
            label="Email"
            type="email"
            required
            value={editForm.email || ''}
            onChange={(e) => setEditForm({ ...editForm, email: e.target.value })}
          />
          <FormInput
            label="Phone"
            value={editForm.phone || ''}
            onChange={(e) => setEditForm({ ...editForm, phone: e.target.value })}
          />
          <FormSelect
            label="Account Status"
            value={editForm.status || 'Active'}
            options={ACCOUNT_STATUSES}
            onChange={(e) => setEditForm({ ...editForm, status: e.target.value })}
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setEditStudent(null)}
              className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#DC2626] text-white text-xs font-semibold"
            >
              {saving ? <Spinner size="sm" /> : <Save className="w-3.5 h-3.5" />}
              Save Changes
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        loading={deleting}
        title="Delete Student"
        message={`Permanently delete student "${deleteTarget?.full_name}"?`}
      />
    </div>
  );
}
