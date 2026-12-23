import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  ExternalLink,
  FileText,
  Plus,
  Save,
  Search,
  Upload,
  UserCheck,
  Users,
  UserX,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import CMSDocumentEditor from '../../../components/cms/CMSDocumentEditor';
import ConfirmDialog from '../../../components/common/ConfirmDialog';
import ErrorBanner from '../../../components/common/ErrorBanner';
import { Spinner } from '../../../components/common/LoadingScreen';
import Modal from '../../../components/common/Modal';
import StatCard from '../../../components/common/StatCard';
import { FormInput, FormSelect, FormTextarea } from '../../../components/forms/FormControls';
import DataTable from '../../../components/tables/DataTable';
import { useToast } from '../../../context/ToastContext';
import { useDocumentTitle } from '../../../hooks/useDocumentTitle';
import contentService from '../../../services/contentService';
import courseService from '../../../services/courseService';
import { ACCOUNT_STATUSES } from '../../../utils/constants';
import {
  extractApiError,
  normalizeArrayResponse,
  normalizeObjectResponse,
  resolveMediaUrl,
} from '../../../utils/formatters';

const EMPTY_INSTRUCTOR = {
  full_name: '',
  email: '',
  specialty: '',
  experience: '',
  bio: '',
  avatar: '',
  status: 'Active',
};

export default function ManageInstructorsPage() {
  const [activeTab, setActiveTab] = useState('directory');
  const [instructors, setInstructors] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY_INSTRUCTOR);
  const [saving, setSaving] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const { toast } = useToast();
  useDocumentTitle('Manage Instructors Page');

  const loadInstructors = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await courseService.getAdminInstructors();
      setInstructors(normalizeArrayResponse(res, ['instructors', 'items', 'data']));
    } catch (err) {
      setError(extractApiError(err, 'Failed to load instructors.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadInstructors();
  }, [loadInstructors]);

  const stats = useMemo(() => {
    const total = instructors.length;
    const active = instructors.filter((i) => i.status === 'Active').length;
    const inactive = total - active;
    const totalCourses = instructors.reduce(
      (sum, i) => sum + Number(i.courses_count || 0),
      0
    );
    return { total, active, inactive, totalCourses };
  }, [instructors]);

  const filteredInstructors = useMemo(() => {
    const q = search.trim().toLowerCase();
    return instructors.filter((i) => {
      if (statusFilter && i.status !== statusFilter) return false;
      if (!q) return true;
      return `${i.full_name || ''} ${i.email || ''} ${i.specialty || ''} ${i.experience || ''} ${i.bio || ''}`
        .toLowerCase()
        .includes(q);
    });
  }, [instructors, search, statusFilter]);

  const openCreate = () => {
    setEditing(null);
    setForm(EMPTY_INSTRUCTOR);
    setModalOpen(true);
  };

  const openEdit = (row) => {
    setEditing(row);
    setForm({
      full_name: row.full_name || row.name || '',
      email: row.email || '',
      specialty: row.specialty || row.title || '',
      experience: row.experience || '',
      bio: row.bio || '',
      avatar: row.avatar || row.photo || '',
      status: row.status || 'Active',
    });
    setModalOpen(true);
  };

  const handleAvatarUpload = async (file) => {
    if (!file) return;
    const fd = new FormData();
    fd.append('file', file);
    setUploadingAvatar(true);
    try {
      const res = await contentService.uploadMediaAsset(fd);
      const data = normalizeObjectResponse(res);
      const uploadedUrl = data.url || data.path || '';
      if (!uploadedUrl) throw new Error('No image URL returned.');
      setForm((prev) => ({ ...prev, avatar: uploadedUrl }));
      toast.success('Instructor photo uploaded.');
    } catch (err) {
      toast.error(extractApiError(err, 'Failed to upload photo.'));
    } finally {
      setUploadingAvatar(false);
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (editing) {
        await courseService.updateInstructor(editing.id, form);
        toast.success('Instructor updated successfully.');
      } else {
        await courseService.createInstructor(form);
        toast.success('Instructor added successfully.');
      }
      setModalOpen(false);
      loadInstructors();
    } catch (err) {
      toast.error(extractApiError(err, 'Failed to save instructor.'));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await courseService.deleteInstructor(deleteTarget.id);
      toast.success('Instructor deleted.');
      setDeleteTarget(null);
      loadInstructors();
    } catch (err) {
      toast.error(extractApiError(err, 'Failed to delete instructor.'));
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="text-[11px] font-bold uppercase tracking-wider text-[#F97316]">
            Website Management
          </span>
          <h1 className="text-2xl font-extrabold mt-0.5">Manage Instructors Page</h1>
          <p className="text-xs text-slate-500 mt-1">
            Control the public Instructors page statement, SEO metadata, and full faculty CRUD directory.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            to="/instructors"
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold hover:border-[#F97316] transition-colors"
          >
            <ExternalLink className="w-3.5 h-3.5 text-[#F97316]" />
            View Live Page
          </Link>
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#DC2626] hover:bg-red-700 text-white text-xs font-semibold transition-colors"
          >
            <Plus className="w-4 h-4" />
            Add Instructor
          </button>
        </div>
      </div>

      {/* KPI Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label="Total Instructors" value={stats.total} icon={Users} color="red" />
        <StatCard label="Active on Website" value={stats.active} icon={UserCheck} color="orange" />
        <StatCard label="Inactive / Suspended" value={stats.inactive} icon={UserX} color="slate" />
        <StatCard label="Assigned Courses" value={stats.totalCourses} icon={BookOpen} color="yellow" />
      </div>

      {/* Mode Tabs */}
      <div className="inline-flex p-1 rounded-2xl bg-slate-100 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700">
        <button
          type="button"
          onClick={() => setActiveTab('directory')}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold transition-all ${
            activeTab === 'directory'
              ? 'bg-[#DC2626] text-white shadow-xs'
              : 'text-slate-600 dark:text-slate-300 hover:text-[#DC2626]'
          }`}
        >
          <Users className="w-3.5 h-3.5" />
          Instructors CRUD ({instructors.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('statement')}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold transition-all ${
            activeTab === 'statement'
              ? 'bg-[#DC2626] text-white shadow-xs'
              : 'text-slate-600 dark:text-slate-300 hover:text-[#DC2626]'
          }`}
        >
          <FileText className="w-3.5 h-3.5" />
          Page Statement &amp; SEO
        </button>
      </div>

      {activeTab === 'statement' ? (
        <CMSDocumentEditor
          pageKey="instructors"
          title="Instructors Page Statement"
          subtitle="Edit the heading, faculty introduction statement, labels, and SEO metadata shown on /instructors."
          fields={[
            {
              name: 'subtitle',
              label: 'Section Eyebrow / Label',
              placeholder: 'Academic Faculty',
              required: true,
            },
            {
              name: 'heading',
              label: 'Page Heading',
              placeholder: 'Our Instructors',
              required: true,
            },
            {
              name: 'description',
              label: 'Faculty Statement / Description',
              type: 'textarea',
              rows: 4,
              placeholder:
                'Meet our experienced faculty and industry specialists dedicated to guiding your learning journey.',
              fullWidth: true,
            },
            {
              name: 'search_placeholder',
              label: 'Search Input Placeholder',
              placeholder: 'Search instructors...',
            },
            {
              name: 'cta_label',
              label: 'Card Action Label',
              placeholder: 'View Profile',
            },
            {
              name: 'empty_message',
              label: 'Empty State Message',
              placeholder: 'No instructors found',
              fullWidth: true,
            },
          ]}
          renderPreview={(doc) => (
            <div className="space-y-6">
              <div className="space-y-2 border-b border-slate-200 dark:border-slate-700 pb-4">
                <span className="text-xs font-bold uppercase tracking-wider text-[#F97316]">
                  {doc.subtitle || 'Academic Faculty'}
                </span>
                <h2 className="text-3xl font-extrabold">{doc.heading || 'Our Instructors'}</h2>
                {doc.description && (
                  <p className="text-sm text-slate-600 dark:text-slate-300 max-w-2xl">
                    {doc.description}
                  </p>
                )}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {instructors.filter((i) => i.status === 'Active').slice(0, 2).map((inst) => (
                  <div
                    key={inst.id}
                    className="rounded-2xl border border-slate-200 dark:border-slate-700 p-4 space-y-2"
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-11 h-11 rounded-xl overflow-hidden bg-slate-100 dark:bg-slate-800 flex items-center justify-center shrink-0">
                        {inst.avatar ? (
                          <img
                            src={resolveMediaUrl(inst.avatar)}
                            alt={inst.full_name}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <Users className="w-5 h-5 text-[#DC2626]" />
                        )}
                      </div>
                      <div>
                        <p className="text-sm font-bold">{inst.full_name}</p>
                        <p className="text-[11px] font-semibold text-[#F97316]">
                          {inst.specialty || 'Course Instructor'}
                        </p>
                      </div>
                    </div>
                    <p className="text-xs text-slate-500 line-clamp-2">{inst.bio}</p>
                    <div className="text-[11px] font-semibold text-[#DC2626] text-right">
                      {doc.cta_label || 'View Profile'} →
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        />
      ) : (
        <div className="space-y-4">
          {error && <ErrorBanner message={error} onRetry={loadInstructors} />}

          {/* Filters Bar */}
          <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search by name, email, specialty, or bio..."
                className="w-full pl-9 pr-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 text-xs focus:outline-none focus:border-[#DC2626]"
              />
            </div>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 text-xs font-medium focus:outline-none focus:border-[#DC2626]"
            >
              <option value="">All Statuses</option>
              {ACCOUNT_STATUSES.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
          </div>

          <DataTable
            columns={[
              {
                key: 'full_name',
                header: 'Instructor',
                render: (row) => (
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl overflow-hidden bg-slate-100 dark:bg-slate-800 flex items-center justify-center shrink-0">
                      {row.avatar ? (
                        <img
                          src={resolveMediaUrl(row.avatar)}
                          alt={row.full_name}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <Users className="w-4 h-4 text-[#DC2626]" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <p className="font-semibold text-sm truncate">{row.full_name || row.name}</p>
                      <p className="text-[11px] text-slate-500 truncate">{row.email}</p>
                    </div>
                  </div>
                ),
              },
              {
                key: 'specialty',
                header: 'Specialty / Title',
                render: (row) => (
                  <span className="text-xs font-medium text-[#F97316]">
                    {row.specialty || '—'}
                  </span>
                ),
              },
              {
                key: 'experience',
                header: 'Experience',
                render: (row) => (
                  <span className="text-xs text-slate-600 dark:text-slate-300">
                    {row.experience || '—'}
                  </span>
                ),
              },
              {
                key: 'courses_count',
                header: 'Courses',
                render: (row) => (
                  <span className="inline-flex items-center gap-1 text-xs font-semibold">
                    <BookOpen className="w-3.5 h-3.5 text-[#DC2626]" />
                    {row.courses_count ?? 0}
                  </span>
                ),
              },
              { key: 'status', header: 'Status', type: 'status' },
            ]}
            data={filteredInstructors}
            loading={loading}
            onEdit={openEdit}
            onDelete={(row) => setDeleteTarget(row)}
          />
        </div>
      )}

      {/* Add / Edit Instructor Modal */}
      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Instructor' : 'Add Instructor'}
        subtitle="Changes are reflected immediately on the public Instructors page."
        size="lg"
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid sm:grid-cols-2 gap-4">
            <FormInput
              label="Full Name"
              required
              placeholder="e.g. Dr. Hassan Warsame"
              value={form.full_name}
              onChange={(e) => setForm({ ...form, full_name: e.target.value })}
            />
            <FormInput
              label="Email Address"
              type="email"
              required
              placeholder="instructor@aqoonlearn.edu"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
            />
            <FormInput
              label="Specialty / Title"
              required
              placeholder="e.g. Enterprise Software Architecture"
              value={form.specialty}
              onChange={(e) => setForm({ ...form, specialty: e.target.value })}
            />
            <FormInput
              label="Experience"
              placeholder="e.g. 10+ Years Teaching"
              value={form.experience}
              onChange={(e) => setForm({ ...form, experience: e.target.value })}
            />
          </div>

          <div className="space-y-2">
            <FormInput
              label="Avatar Photo URL"
              placeholder="https://... or upload photo below"
              value={form.avatar}
              onChange={(e) => setForm({ ...form, avatar: e.target.value })}
            />
            <div className="flex items-center gap-3">
              <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold cursor-pointer hover:border-[#F97316]">
                {uploadingAvatar ? <Spinner size="sm" /> : <Upload className="w-3.5 h-3.5" />}
                Upload Photo
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => handleAvatarUpload(e.target.files?.[0])}
                />
              </label>
              {form.avatar && (
                <>
                  <img
                    src={resolveMediaUrl(form.avatar)}
                    alt="Preview"
                    className="w-10 h-10 rounded-xl object-cover border border-slate-200 dark:border-slate-700"
                  />
                  <button
                    type="button"
                    onClick={() => setForm({ ...form, avatar: '' })}
                    className="text-[11px] font-semibold text-red-600 hover:underline"
                  >
                    Remove
                  </button>
                </>
              )}
            </div>
          </div>

          <FormTextarea
            label="Biography / Statement"
            rows={4}
            placeholder="Short academic bio displayed on the instructor card and profile page..."
            value={form.bio}
            onChange={(e) => setForm({ ...form, bio: e.target.value })}
          />

          <FormSelect
            label="Status"
            value={form.status}
            options={ACCOUNT_STATUSES}
            onChange={(e) => setForm({ ...form, status: e.target.value })}
          />

          <div className="flex justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving || uploadingAvatar}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#DC2626] hover:bg-red-700 text-white text-xs font-semibold disabled:opacity-60"
            >
              {saving ? <Spinner size="sm" /> : <Save className="w-3.5 h-3.5" />}
              {editing ? 'Update Instructor' : 'Create Instructor'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        loading={deleting}
        title="Delete Instructor"
        message={`Permanently delete instructor "${deleteTarget?.full_name || deleteTarget?.name}"? Courses assigned to them will remain preserved.`}
      />
    </div>
  );
}
