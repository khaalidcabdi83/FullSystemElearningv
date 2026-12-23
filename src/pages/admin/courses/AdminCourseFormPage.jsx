import React, { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Save, Upload } from 'lucide-react';
import ErrorBanner from '../../../components/common/ErrorBanner';
import LoadingScreen, { Spinner } from '../../../components/common/LoadingScreen';
import { FormInput, FormSelect, FormTextarea } from '../../../components/forms/FormControls';
import { useToast } from '../../../context/ToastContext';
import { useDocumentTitle } from '../../../hooks/useDocumentTitle';
import courseService from '../../../services/courseService';
import { COURSE_STATUSES, DIFFICULTY_LEVELS } from '../../../utils/constants';
import {
  extractApiError,
  normalizeArrayResponse,
  normalizeObjectResponse,
  resolveMediaUrl,
  slugify,
} from '../../../utils/formatters';

export default function AdminCourseFormPage() {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const navigate = useNavigate();
  const { toast } = useToast();

  const [categories, setCategories] = useState([]);
  const [instructors, setInstructors] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');

  const [form, setForm] = useState({
    title: '',
    slug: '',
    description: '',
    thumbnail: '',
    category_id: '',
    instructor_id: '',
    price: '0',
    duration: '',
    difficulty: 'Beginner',
    requirements: '',
    learning_outcomes: '',
    status: 'Draft',
    created_at: new Date().toISOString().slice(0, 10),
  });

  useDocumentTitle(isEdit ? 'Edit Course' : 'Add Course');

  useEffect(() => {
    const loadDependencies = async () => {
      setLoading(true);
      setError('');
      try {
        const [catRes, instRes] = await Promise.all([
          courseService.getAdminCategories(),
          courseService.getAdminInstructors(),
        ]);
        setCategories(normalizeArrayResponse(catRes, ['categories', 'items', 'data']));
        setInstructors(normalizeArrayResponse(instRes, ['instructors', 'items', 'data']));

        if (isEdit) {
          const cRes = await courseService.getAdminCourseById(id);
          const c = normalizeObjectResponse(cRes);
          setForm({
            title: c.title || '',
            slug: c.slug || '',
            description: c.description || '',
            thumbnail: c.thumbnail || '',
            category_id: c.category_id || '',
            instructor_id: c.instructor_id || '',
            price: String(c.price ?? '0'),
            duration: c.duration || '',
            difficulty: c.difficulty || 'Beginner',
            requirements: Array.isArray(c.requirements)
              ? c.requirements.join('\n')
              : c.requirements || '',
            learning_outcomes: Array.isArray(c.learning_outcomes)
              ? c.learning_outcomes.join('\n')
              : c.learning_outcomes || '',
            status: c.status || 'Draft',
            created_at: c.created_at ? String(c.created_at).slice(0, 10) : '',
          });
        }
      } catch (err) {
        setError(extractApiError(err, 'Failed to load course form data.'));
      } finally {
        setLoading(false);
      }
    };
    loadDependencies();
  }, [id, isEdit]);

  const handleTitleChange = (val) => {
    setForm((prev) => ({
      ...prev,
      title: val,
      slug: !isEdit || !prev.slug ? slugify(val) : prev.slug,
    }));
  };

  const handleThumbnailUpload = async (file) => {
    if (!file) return;
    const fd = new FormData();
    fd.append('thumbnail', file);
    setUploading(true);
    try {
      const res = await courseService.uploadCourseThumbnail(fd);
      const d = normalizeObjectResponse(res);
      setForm((prev) => ({ ...prev, thumbnail: d.url || d.path }));
      toast.success('Thumbnail uploaded.');
    } catch (err) {
      toast.error(extractApiError(err, 'Thumbnail upload failed.'));
    } finally {
      setUploading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      const payload = {
        ...form,
        price: Number(form.price || 0),
      };
      if (isEdit) {
        await courseService.updateCourse(id, payload);
        toast.success('Course updated successfully.');
      } else {
        await courseService.createCourse(payload);
        toast.success('Course created successfully.');
      }
      navigate('/professional/courses');
    } catch (err) {
      setError(extractApiError(err, 'Failed to save course.'));
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <LoadingScreen message="Loading course editor..." />;

  return (
    <div className="max-w-4xl space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-extrabold">{isEdit ? 'Edit Course' : 'Add New Course'}</h1>
          <p className="text-xs text-slate-500 mt-1">
            Configure course metadata, curriculum outcomes, pricing, and publication status.
          </p>
        </div>
        <button
          type="button"
          onClick={() => navigate('/professional/courses')}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold"
        >
          <ArrowLeft className="w-4 h-4" />
          Back
        </button>
      </div>

      {error && <ErrorBanner message={error} />}

      <form
        onSubmit={handleSubmit}
        className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 space-y-5"
      >
        <div className="grid sm:grid-cols-2 gap-4">
          <FormInput
            label="Course Title"
            required
            value={form.title}
            onChange={(e) => handleTitleChange(e.target.value)}
            placeholder="Enterprise Software Engineering"
          />
          <FormInput
            label="Slug"
            required
            value={form.slug}
            onChange={(e) => setForm({ ...form, slug: slugify(e.target.value) })}
            placeholder="enterprise-software-engineering"
          />
        </div>

        <FormTextarea
          label="Course Description"
          required
          rows={4}
          value={form.description}
          onChange={(e) => setForm({ ...form, description: e.target.value })}
        />

        <div className="grid sm:grid-cols-2 gap-4">
          <FormSelect
            label="Category"
            required
            placeholder="Select category"
            value={form.category_id}
            onChange={(e) => setForm({ ...form, category_id: e.target.value })}
            options={categories.map((c) => ({ value: c.id, label: c.name }))}
          />
          <FormSelect
            label="Instructor"
            required
            placeholder="Select instructor"
            value={form.instructor_id}
            onChange={(e) => setForm({ ...form, instructor_id: e.target.value })}
            options={instructors.map((i) => ({
              value: i.id,
              label: i.full_name || i.name,
            }))}
          />
        </div>

        <div className="grid sm:grid-cols-4 gap-4">
          <FormInput
            label="Price (USD)"
            type="number"
            min="0"
            step="0.01"
            required
            value={form.price}
            onChange={(e) => setForm({ ...form, price: e.target.value })}
          />
          <FormInput
            label="Duration"
            required
            value={form.duration}
            onChange={(e) => setForm({ ...form, duration: e.target.value })}
            placeholder="e.g. 12 Weeks"
          />
          <FormSelect
            label="Difficulty"
            required
            value={form.difficulty}
            onChange={(e) => setForm({ ...form, difficulty: e.target.value })}
            options={DIFFICULTY_LEVELS}
          />
          <FormSelect
            label="Course Status"
            required
            value={form.status}
            onChange={(e) => setForm({ ...form, status: e.target.value })}
            options={COURSE_STATUSES}
          />
        </div>

        <div className="grid sm:grid-cols-2 gap-4">
          <div className="space-y-2">
            <FormInput
              label="Thumbnail URL"
              value={form.thumbnail}
              onChange={(e) => setForm({ ...form, thumbnail: e.target.value })}
              placeholder="https://..."
            />
            <div className="flex items-center gap-3">
              <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold cursor-pointer">
                {uploading ? <Spinner size="sm" /> : <Upload className="w-3.5 h-3.5" />}
                Upload Thumbnail
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => handleThumbnailUpload(e.target.files?.[0])}
                />
              </label>
              {form.thumbnail && (
                <img
                  src={resolveMediaUrl(form.thumbnail)}
                  alt="Thumbnail preview"
                  className="h-10 w-16 rounded-lg object-cover border border-slate-200"
                />
              )}
            </div>
          </div>

          <FormInput
            label="Created Date"
            type="date"
            value={form.created_at}
            onChange={(e) => setForm({ ...form, created_at: e.target.value })}
          />
        </div>

        <div className="grid sm:grid-cols-2 gap-4">
          <FormTextarea
            label="Requirements (one per line)"
            rows={4}
            value={form.requirements}
            onChange={(e) => setForm({ ...form, requirements: e.target.value })}
            placeholder="Basic programming fundamentals"
          />
          <FormTextarea
            label="Learning Outcomes (one per line)"
            rows={4}
            value={form.learning_outcomes}
            onChange={(e) => setForm({ ...form, learning_outcomes: e.target.value })}
            placeholder="Design scalable REST APIs"
          />
        </div>

        <div className="pt-2 flex justify-end gap-3">
          <button
            type="button"
            onClick={() => navigate('/professional/courses')}
            className="px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#DC2626] hover:bg-red-700 text-white text-xs font-semibold disabled:opacity-60"
          >
            {saving ? <Spinner size="sm" /> : <Save className="w-4 h-4" />}
            {isEdit ? 'Update Course' : 'Create Course'}
          </button>
        </div>
      </form>
    </div>
  );
}
