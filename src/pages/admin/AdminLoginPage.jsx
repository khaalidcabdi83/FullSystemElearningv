import React, { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { CheckCircle2, Eye, EyeOff, Lock, ShieldCheck } from 'lucide-react';
import BrandLogo from '../../components/common/BrandLogo';
import ErrorBanner from '../../components/common/ErrorBanner';
import LoadingScreen, { Spinner } from '../../components/common/LoadingScreen';
import { FormInput } from '../../components/forms/FormControls';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { useAdminSetupStatus } from '../../hooks/useAdminSetupStatus';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import { extractApiError } from '../../utils/formatters';

export default function AdminLoginPage() {
  const [form, setForm] = useState({ identifier: '', password: '' });
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const { adminLogin, isAuthenticated, isAdmin, authNotice, clearAuthNotice } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();
  const location = useLocation();

  const shouldCheckSetup = !(isAuthenticated && isAdmin);
  const { checking: checkingSetup, needsSetup, error: setupCheckError, recheck } =
    useAdminSetupStatus(shouldCheckSetup);

  useDocumentTitle('Administrator Login', 'AQOONLEARN Administrative Portal');

  if (isAuthenticated && isAdmin) {
    return <Navigate to="/professional/dashboard" replace />;
  }

  if (checkingSetup) {
    return <LoadingScreen message="Checking administrator portal status..." />;
  }

  // If no Super Admin exists yet, redirect directly to /professional/setup
  if (needsSetup) {
    return <Navigate to="/professional/setup" replace />;
  }

  const setupBanner = location.state?.setupSuccess || location.state?.notice || '';

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    clearAuthNotice();
    setSubmitting(true);
    try {
      const adminUser = await adminLogin({
        email: form.identifier.trim(),
        username: form.identifier.trim(),
        password: form.password,
      });
      toast.success(`Authenticated as ${adminUser.full_name || adminUser.username}`);
      const target = location.state?.from?.pathname || '/professional/dashboard';
      navigate(target, { replace: true });
    } catch (err) {
      setError(extractApiError(err, 'Invalid administrator credentials.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#111827] flex items-center justify-center px-4 py-12">
      <div className="w-full max-w-md rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-8 shadow-2xl space-y-6">
        <div className="text-center space-y-2">
          <div className="flex justify-center">
            <BrandLogo size="md" showTagline />
          </div>
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-red-50 dark:bg-red-950/60 text-[#DC2626] text-[11px] font-bold uppercase tracking-wider mt-2">
            <ShieldCheck className="w-3.5 h-3.5" />
            Restricted Admin Portal
          </div>
          <h1 className="text-2xl font-extrabold text-[#1E293B] dark:text-white">
            Administrator Sign In
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Authorized academic &amp; system administrators only.
          </p>
        </div>

        {setupBanner && (
          <div className="flex items-start gap-2.5 p-3.5 rounded-xl border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-200 text-xs font-medium">
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-600" />
            <span>{setupBanner}</span>
          </div>
        )}

        {setupCheckError && <ErrorBanner message={setupCheckError} onRetry={recheck} />}
        {(authNotice || error) && <ErrorBanner message={error || authNotice} />}

        <form onSubmit={handleSubmit} className="space-y-4">
          <FormInput
            label="Admin Email or Username"
            required
            value={form.identifier}
            onChange={(e) => setForm({ ...form, identifier: e.target.value })}
            placeholder="admin@aqoonlearn.edu"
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

          <button
            type="submit"
            disabled={submitting}
            className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-[#DC2626] hover:bg-red-700 text-white text-sm font-bold transition-colors disabled:opacity-60"
          >
            {submitting ? <Spinner size="sm" /> : <Lock className="w-4 h-4" />}
            Access Admin Portal
          </button>
        </form>

        <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs text-slate-500">
          <Link to="/" className="hover:text-[#DC2626]">
            ← Public Website
          </Link>
          <Link to="/login" className="text-[#F97316] font-semibold hover:underline">
            Student Login
          </Link>
        </div>
      </div>
    </div>
  );
}
