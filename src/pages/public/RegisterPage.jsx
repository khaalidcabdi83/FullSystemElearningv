import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { UserPlus } from 'lucide-react';
import BrandLogo from '../../components/common/BrandLogo';
import ErrorBanner from '../../components/common/ErrorBanner';
import { Spinner } from '../../components/common/LoadingScreen';
import { FormInput } from '../../components/forms/FormControls';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import { extractApiError } from '../../utils/formatters';
import { isStrongPassword, isValidEmail, isValidPhone } from '../../utils/validators';

export default function RegisterPage() {
  const [form, setForm] = useState({
    full_name: '',
    username: '',
    email: '',
    phone: '',
    password: '',
    confirm_password: '',
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const { register } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();

  useDocumentTitle('Create Student Account', 'Register on AQOONLEARN');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!isValidEmail(form.email)) {
      return setError('Please enter a valid email address.');
    }
    if (!isValidPhone(form.phone)) {
      return setError('Please enter a valid phone number.');
    }
    if (!isStrongPassword(form.password)) {
      return setError(
        'Password must be at least 8 characters and include uppercase, lowercase, and a number.'
      );
    }
    if (form.password !== form.confirm_password) {
      return setError('Passwords do not match.');
    }

    setSubmitting(true);
    try {
      const result = await register({
        full_name: form.full_name.trim(),
        username: form.username.trim(),
        email: form.email.trim(),
        phone: form.phone.trim(),
        password: form.password,
      });
      toast.success('Registration successful! Welcome to AQOONLEARN.');
      if (result?.token) {
        navigate('/student/dashboard', { replace: true });
      } else {
        navigate('/login', { replace: true });
      }
    } catch (err) {
      setError(extractApiError(err, 'Unable to create your account.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-[85vh] flex items-center justify-center px-4 py-12">
      <div className="w-full max-w-lg rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-8 shadow-xl space-y-6">
        <div className="text-center space-y-2">
          <div className="flex justify-center">
            <BrandLogo size="md" />
          </div>
          <h1 className="text-2xl font-extrabold pt-2">Create Student Account</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Join AQOONLEARN to enroll in courses and track your learning journey.
          </p>
        </div>

        {error && <ErrorBanner message={error} />}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid sm:grid-cols-2 gap-4">
            <FormInput
              label="Full Name"
              required
              value={form.full_name}
              onChange={(e) => setForm({ ...form, full_name: e.target.value })}
              placeholder="Amina Hassan"
            />
            <FormInput
              label="Username"
              required
              value={form.username}
              onChange={(e) => setForm({ ...form, username: e.target.value })}
              placeholder="aminahassan"
            />
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <FormInput
              label="Email Address"
              type="email"
              required
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              placeholder="amina@example.com"
            />
            <FormInput
              label="Phone Number"
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
              placeholder="+252 61 000 0000"
            />
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <FormInput
              label="Password"
              type="password"
              required
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
              placeholder="Min 8 chars, Aa1"
            />
            <FormInput
              label="Confirm Password"
              type="password"
              required
              value={form.confirm_password}
              onChange={(e) => setForm({ ...form, confirm_password: e.target.value })}
              placeholder="Repeat password"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-[#DC2626] hover:bg-red-700 text-white text-sm font-bold transition-colors disabled:opacity-60"
          >
            {submitting ? <Spinner size="sm" /> : <UserPlus className="w-4 h-4" />}
            Create Student Account
          </button>
        </form>

        <div className="pt-4 border-t border-slate-100 dark:border-slate-800 text-center text-xs text-slate-500">
          Already registered?{' '}
          <Link to="/login" className="font-bold text-[#DC2626] hover:underline">
            Sign In
          </Link>
        </div>
      </div>
    </div>
  );
}
