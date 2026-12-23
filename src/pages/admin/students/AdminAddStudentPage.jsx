import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, UserPlus } from 'lucide-react';
import ErrorBanner from '../../../components/common/ErrorBanner';
import { Spinner } from '../../../components/common/LoadingScreen';
import { FormInput, FormSelect } from '../../../components/forms/FormControls';
import { useToast } from '../../../context/ToastContext';
import { useDocumentTitle } from '../../../hooks/useDocumentTitle';
import userService from '../../../services/userService';
import { ACCOUNT_STATUSES } from '../../../utils/constants';
import { extractApiError } from '../../../utils/formatters';
import { isStrongPassword, isValidEmail } from '../../../utils/validators';

export default function AdminAddStudentPage() {
  const [form, setForm] = useState({
    full_name: '',
    username: '',
    email: '',
    phone: '',
    password: '',
    status: 'Active',
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const navigate = useNavigate();
  const { toast } = useToast();
  useDocumentTitle('Add Student');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (!isValidEmail(form.email)) return setError('Invalid email address.');
    if (!isStrongPassword(form.password)) {
      return setError('Password must be 8+ characters with uppercase, lowercase, and a number.');
    }
    setSaving(true);
    try {
      await userService.createStudent(form);
      toast.success('Student account created successfully.');
      navigate('/professional/students');
    } catch (err) {
      setError(extractApiError(err, 'Unable to create student.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-2xl space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-extrabold">Add Student</h1>
          <p className="text-xs text-slate-500 mt-1">Create a new student account directly.</p>
        </div>
        <button
          type="button"
          onClick={() => navigate('/professional/students')}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold"
        >
          <ArrowLeft className="w-4 h-4" />
          Back
        </button>
      </div>

      {error && <ErrorBanner message={error} />}

      <form
        onSubmit={handleSubmit}
        className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 space-y-4"
      >
        <div className="grid sm:grid-cols-2 gap-4">
          <FormInput
            label="Full Name"
            required
            value={form.full_name}
            onChange={(e) => setForm({ ...form, full_name: e.target.value })}
          />
          <FormInput
            label="Username"
            required
            value={form.username}
            onChange={(e) => setForm({ ...form, username: e.target.value })}
          />
        </div>
        <div className="grid sm:grid-cols-2 gap-4">
          <FormInput
            label="Email"
            type="email"
            required
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
          />
          <FormInput
            label="Phone"
            value={form.phone}
            onChange={(e) => setForm({ ...form, phone: e.target.value })}
          />
        </div>
        <div className="grid sm:grid-cols-2 gap-4">
          <FormInput
            label="Initial Password"
            type="password"
            required
            value={form.password}
            onChange={(e) => setForm({ ...form, password: e.target.value })}
          />
          <FormSelect
            label="Account Status"
            value={form.status}
            options={ACCOUNT_STATUSES}
            onChange={(e) => setForm({ ...form, status: e.target.value })}
          />
        </div>

        <div className="pt-2 flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#DC2626] hover:bg-red-700 text-white text-xs font-semibold disabled:opacity-60"
          >
            {saving ? <Spinner size="sm" /> : <UserPlus className="w-4 h-4" />}
            Create Student
          </button>
        </div>
      </form>
    </div>
  );
}
