import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Eye, EyeOff, LogIn } from 'lucide-react';
import BrandLogo from '../../components/common/BrandLogo';
import ErrorBanner from '../../components/common/ErrorBanner';
import { Spinner } from '../../components/common/LoadingScreen';
import { FormInput } from '../../components/forms/FormControls';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import { extractApiError } from '../../utils/formatters';
import { ROLES } from '../../utils/constants';

export default function LoginPage() {
  const [form, setForm] = useState({ identifier: '', password: '' });
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const { login, authNotice, clearAuthNotice } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();
  const location = useLocation();

  useDocumentTitle('Student Login', 'Sign in to your AQOONLEARN student account');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    clearAuthNotice();
    setSubmitting(true);
    try {
      const user = await login({
        email: form.identifier.trim(),
        username: form.identifier.trim(),
        password: form.password,
      });
      toast.success(`Welcome back, ${user.full_name || user.username}!`);
      const redirectTo =
        location.state?.from?.pathname ||
        (user.role === ROLES.ADMIN || user.role === ROLES.SUPER_ADMIN
          ? '/professional/dashboard'
          : '/student/dashboard');
      navigate(redirectTo, { replace: true });
    } catch (err) {
      setError(extractApiError(err, 'Invalid login credentials.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-[80vh] flex items-center justify-center px-4 py-12">
      <div className="w-full max-w-md rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-8 shadow-xl space-y-6">
        <div className="text-center space-y-2">
          <div className="flex justify-center">
            <BrandLogo size="md" />
          </div>
          <h1 className="text-2xl font-extrabold pt-2">Sign In to AQOONLEARN</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Access your enrolled courses, lessons, progress, and certificates.
          </p>
        </div>

        {(authNotice || error) && <ErrorBanner message={error || authNotice} />}

        <form onSubmit={handleSubmit} className="space-y-4">
          <FormInput
            label="Email or Username"
            required
            value={form.identifier}
            onChange={(e) => setForm({ ...form, identifier: e.target.value })}
            placeholder="student@aqoonlearn.edu"
            autoComplete="username"
          />

          <div className="relative">
            <FormInput
              label="Password"
              type={showPassword ? 'text' : 'password'}
              required
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
              placeholder="Enter your password"
              autoComplete="current-password"
            />
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              className="absolute right-3 top-[34px] text-slate-400 hover:text-slate-600"
              aria-label="Toggle password visibility"
            >
              {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>

          <div className="flex items-center justify-between text-xs">
            <Link to="/forgot-password" className="font-semibold text-[#F97316] hover:underline">
              Forgot password?
            </Link>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-[#DC2626] hover:bg-red-700 text-white text-sm font-bold transition-colors disabled:opacity-60"
          >
            {submitting ? <Spinner size="sm" /> : <LogIn className="w-4 h-4" />}
            Sign In
          </button>
        </form>

        <div className="pt-4 border-t border-slate-100 dark:border-slate-800 text-center text-xs text-slate-500">
          Don&apos;t have a student account?{' '}
          <Link to="/register" className="font-bold text-[#DC2626] hover:underline">
            Create Account
          </Link>
        </div>
      </div>
    </div>
  );
}
