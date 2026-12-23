import React, { useEffect, useState } from 'react';
import { ArrowDown, ArrowUp, Plus, Power, Save } from 'lucide-react';
import ConfirmDialog from '../../../components/common/ConfirmDialog';
import ErrorBanner from '../../../components/common/ErrorBanner';
import { Spinner } from '../../../components/common/LoadingScreen';
import Modal from '../../../components/common/Modal';
import { FormInput, FormSelect, FormTextarea } from '../../../components/forms/FormControls';
import DataTable from '../../../components/tables/DataTable';
import { useToast } from '../../../context/ToastContext';
import { useDocumentTitle } from '../../../hooks/useDocumentTitle';
import courseService from '../../../services/courseService';
import lessonService from '../../../services/lessonService';
import { CONTENT_STATUSES } from '../../../utils/constants';
import { extractApiError, formatDuration, normalizeArrayResponse } from '../../../utils/formatters';

const EMPTY_LESSON = {
  course_id: '',
  title: '',
  description: '',
  video_url: '',
  content: '',
  duration: '',
  lesson_order: 1,
  attachments: '',
  status: 'Published',
};

export default function AdminLessonsPage() {
  const [lessons, setLessons] = useState([]);
  const [courses, setCourses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY_LESSON);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const { toast } = useToast();
  useDocumentTitle('Manage Lessons');

  const loadData = async () => {
    setLoading(true);
    setError('');
    try {
      const [lRes, cRes] = await Promise.all([
        lessonService.getAdminLessons(),
        courseService.getAdminCourses(),
      ]);
      setLessons(normalizeArrayResponse(lRes, ['lessons', 'items', 'data']));
      setCourses(normalizeArrayResponse(cRes, ['courses', 'items', 'data']));
    } catch (err) {
      setError(extractApiError(err, 'Failed to load lessons.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const openCreate = () => {
    setEditing(null);
    setForm(EMPTY_LESSON);
    setModalOpen(true);
  };

  const openEdit = (row) => {
    setEditing(row);
    setForm({ ...EMPTY_LESSON, ...row });
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = { ...form, lesson_order: Number(form.lesson_order || 1) };
      if (editing) {
        await lessonService.updateLesson(editing.id, payload);
        toast.success('Lesson updated.');
      } else {
        await lessonService.createLesson(payload);
        toast.success('Lesson created.');
      }
      setModalOpen(false);
      loadData();
    } catch (err) {
      toast.error(extractApiError(err));
    } finally {
      setSaving(false);
    }
  };

  const handleToggleStatus = async (row) => {
    const nextStatus =
      String(row.status).toLowerCase() === 'published' ? 'Draft' : 'Published';
    try {
      await lessonService.updateLessonStatus(row.id, nextStatus);
      toast.success(`Lesson visibility set to ${nextStatus}.`);
      loadData();
    } catch (err) {
      toast.error(extractApiError(err));
    }
  };

  const handleMove = async (row, direction) => {
    const courseLessons = lessons
      .filter((l) => String(l.course_id) === String(row.course_id))
      .sort((a, b) => Number(a.lesson_order) - Number(b.lesson_order));
    const idx = courseLessons.findIndex((l) => l.id === row.id);
    const swapIdx = direction === 'up' ? idx - 1 : idx + 1;
    if (idx < 0 || swapIdx < 0 || swapIdx >= courseLessons.length) return;
    const reordered = [...courseLessons];
    [reordered[idx], reordered[swapIdx]] = [reordered[swapIdx], reordered[idx]];
    try {
      await lessonService.reorderLessons(
        row.course_id,
        reordered.map((l) => l.id)
      );
      toast.success('Lesson order updated.');
      loadData();
    } catch (err) {
      toast.error(extractApiError(err, 'Unable to reorder lessons.'));
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await lessonService.deleteLesson(deleteTarget.id);
      toast.success('Lesson deleted.');
      setDeleteTarget(null);
      loadData();
    } catch (err) {
      toast.error(extractApiError(err));
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold">Manage Lessons</h1>
          <p className="text-xs text-slate-500 mt-1">
            Create, sequence, and publish course lessons, video links, and attachments.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#DC2626] text-white text-xs font-semibold"
        >
          <Plus className="w-4 h-4" />
          Add Lesson
        </button>
      </div>

      {error && <ErrorBanner message={error} onRetry={loadData} />}

      <DataTable
        columns={[
          { key: 'lesson_order', header: '#' },
          { key: 'title', header: 'Lesson Title' },
          { key: 'course_title', header: 'Course' },
          { key: 'duration', header: 'Duration', render: (r) => formatDuration(r.duration) },
          { key: 'status', header: 'Visibility', type: 'status' },
        ]}
        data={lessons}
        loading={loading}
        filters={[{ key: 'status', label: 'Visibility', options: CONTENT_STATUSES }]}
        onEdit={openEdit}
        onDelete={(row) => setDeleteTarget(row)}
        renderActions={(row) => (
          <>
            <button
              type="button"
              onClick={() => handleMove(row, 'up')}
              className="p-1.5 rounded-lg text-slate-500 hover:text-[#F97316]"
              title="Move Up"
            >
              <ArrowUp className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => handleMove(row, 'down')}
              className="p-1.5 rounded-lg text-slate-500 hover:text-[#F97316]"
              title="Move Down"
            >
              <ArrowDown className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => handleToggleStatus(row)}
              className="p-1.5 rounded-lg text-slate-500 hover:text-emerald-600"
              title="Toggle Publish"
            >
              <Power className="w-4 h-4" />
            </button>
          </>
        )}
      />

      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Lesson' : 'Create Lesson'}
        size="lg"
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid sm:grid-cols-2 gap-4">
            <FormSelect
              label="Course"
              required
              placeholder="Select course"
              value={form.course_id}
              onChange={(e) => setForm({ ...form, course_id: e.target.value })}
              options={courses.map((c) => ({ value: c.id, label: c.title }))}
            />
            <FormInput
              label="Lesson Title"
              required
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
            />
          </div>

          <FormTextarea
            label="Short Description"
            rows={2}
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
          />

          <div className="grid sm:grid-cols-3 gap-4">
            <FormInput
              label="Video URL"
              value={form.video_url}
              onChange={(e) => setForm({ ...form, video_url: e.target.value })}
              placeholder="https://..."
            />
            <FormInput
              label="Duration (mins or label)"
              value={form.duration}
              onChange={(e) => setForm({ ...form, duration: e.target.value })}
              placeholder="25"
            />
            <FormInput
              label="Lesson Order"
              type="number"
              min="1"
              required
              value={form.lesson_order}
              onChange={(e) => setForm({ ...form, lesson_order: e.target.value })}
            />
          </div>

          <FormTextarea
            label="Lesson Body Content"
            rows={5}
            value={form.content}
            onChange={(e) => setForm({ ...form, content: e.target.value })}
          />

          <div className="grid sm:grid-cols-2 gap-4">
            <FormInput
              label="Attachments URL / Path"
              value={form.attachments}
              onChange={(e) => setForm({ ...form, attachments: e.target.value })}
              placeholder="https://.../slides.pdf"
            />
            <FormSelect
              label="Visibility Status"
              value={form.status}
              options={CONTENT_STATUSES}
              onChange={(e) => setForm({ ...form, status: e.target.value })}
            />
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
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
              Save Lesson
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        loading={deleting}
        title="Delete Lesson"
        message={`Delete lesson "${deleteTarget?.title}"?`}
      />
    </div>
  );
}
