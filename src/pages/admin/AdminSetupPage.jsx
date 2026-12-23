import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Eye, EyeOff, ShieldCheck, Sparkles, UserCheck } from 'lucide-react';
import BrandLogo from '../../components/common/BrandLogo';
import ErrorBanner from '../../components/common/ErrorBanner';
import { Spinner } from '../../components/common/LoadingScreen';
import { FormInput } from '../../components/forms/FormControls';
import { useToast } from '../../context/ToastContext';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import authService from '../../services/authService';
import { extractApiError } from '../../utils/formatters';
import { isStrongPassword, isValidEmail } from '../../utils/validators';

export default function AdminSetupPage() {
  const [form, setForm] = useState({
    full_name: '',
    username: '',
    email: '',
    password: '',
    confirm_password: '',
  });
  const [fieldErrors, setFieldErrors] = useState({});
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const { toast } = useToast();
  const navigate = useNavigate();

  useDocumentTitle(
    'First-Time Super Admin Setup',
    'Initialize the first AQOONLEARN Super Administrator account'
  );

  const validate = () => {
    const errs = {};
    if (form.full_name.trim().length < 3) {
      errs.full_name = 'Full name must be at least 3 characters.';
    }
    if (!/^[a-zA-Z0-9_.-]{3,32}$/.test(form.username.trim())) {
      errs.username = 'Username must be 3-32 characters (letters, numbers, _, ., -).';
    }
    if (!isValidEmail(form.email)) {
      errs.email = 'Please enter a valid email address.';
    }
    if (!isStrongPassword(form.password)) {
      errs.password =
        'Password must be at least 8 characters and include uppercase, lowercase, and a number.';
    }
    if (form.password !== form.confirm_password) {
      errs.confirm_password = 'Passwords do not match.';
    }
    setFieldErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (!validate()) return;

    setSubmitting(true);
    try {
      await authService.createInitialSuperAdmin({
        full_name: form.full_name.trim(),
        username: form.username.trim(),
        email: form.email.trim(),
        password: form.password,
        password_confirmation: form.confirm_password,
      });

      toast.success('Initial Super Admin account created successfully.');
      navigate('/professional/login', {
        replace: true,
        state: {
          setupSuccess:
            'Your initial Super Admin account has been created. Please sign in to continue.',
        },
      });
    } catch (err) {
      const status = err.response?.status;
      const msg = extractApiError(err, 'Failed to complete Super Admin setup.');
      if (status === 403 || status === 409) {
        toast.warning('Initial Super Admin already exists. Redirecting to login.');
        navigate('/professional/login', {
          replace: true,
          state: { notice: msg },
        });
        return;
      }
      setError(msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#111827] flex items-center justify-center px-4 py-12">
      <div className="w-full max-w-lg rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-8 sm:p-10 shadow-2xl space-y-6">
        <div className="text-center space-y-2.5">
          <div className="flex justify-center">
            <BrandLogo size="md" showTagline />
          </div>
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-yellow-100 dark:bg-yellow-950/60 text-amber-900 dark:text-[#FACC15] text-[11px] font-bold uppercase tracking-wider mt-2">
            <Sparkles className="w-3.5 h-3.5" />
            One-Time System Initialization
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-[#1E293B] dark:text-white">
            Create Initial Super Admin
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto leading-relaxed">
            No administrator accounts exist yet. Complete this one-time setup to establish the
            primary Super Administrator for AQOONLEARN.
          </p>
        </div>

        <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 flex items-start gap-2.5 text-xs text-slate-600 dark:text-slate-300">
          <ShieldCheck className="w-4 h-4 text-[#DC2626] shrink-0 mt-0.5" />
          <span>
            Once the initial Super Admin is created, this setup page is permanently locked and
            unavailable.
          </span>
        </div>

        {error && <ErrorBanner message={error} />}

        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <FormInput
            label="Full Name"
            required
            value={form.full_name}
            error={fieldErrors.full_name}
            onChange={(e) => setForm({ ...form, full_name: e.target.value })}
            placeholder="Dr. Ahmed Mohamed"
            autoComplete="name"
          />

          <div className="grid sm:grid-cols-2 gap-4">
            <FormInput
              label="Username"
              required
              value={form.username}
              error={fieldErrors.username}
              onChange={(e) => setForm({ ...form, username: e.target.value })}
              placeholder="superadmin"
              autoComplete="username"
            />
            <FormInput
              label="Email Address"
              type="email"
              required
              value={form.email}
              error={fieldErrors.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              placeholder="admin@aqoonlearn.edu"
              autoComplete="email"
            />
          </div>

          <div className="relative">
            <FormInput
              label="Password"
              type={showPassword ? 'text' : 'password'}
              required
              value={form.password}
              error={fieldErrors.password}
              hint="Minimum 8 characters with uppercase, lowercase, and a number."
              onChange={(e) => setForm({ ...form, password: e.target.value })}
              placeholder="Create a strong password"
              autoComplete="new-password"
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

          <FormInput
            label="Confirm Password"
            type={showPassword ? 'text' : 'password'}
            required
            value={form.confirm_password}
            error={fieldErrors.confirm_password}
            onChange={(e) => setForm({ ...form, confirm_password: e.target.value })}
            placeholder="Re-enter your password"
            autoComplete="new-password"
          />

          <button
            type="submit"
            disabled={submitting}
            className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-[#DC2626] hover:bg-red-700 text-white text-sm font-bold transition-colors disabled:opacity-60"
          >
            {submitting ? (
              <>
                <Spinner size="sm" />
                Creating Super Admin...
              </>
            ) : (
              <>
                <UserCheck className="w-4 h-4" />
                Complete Setup &amp; Create Super Admin
              </>
            )}
          </button>
        </form>

        <div className="pt-4 border-t border-slate-100 dark:border-slate-800 text-center text-xs text-slate-500">
          <Link to="/" className="hover:text-[#DC2626]">
            ← Return to AQOONLEARN Public Website
          </Link>
        </div>
      </div>
    </div>
  );
}
