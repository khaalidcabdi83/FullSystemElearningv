import React, { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { KeyRound, MailCheck } from 'lucide-react';
import BrandLogo from '../../components/common/BrandLogo';
import ErrorBanner from '../../components/common/ErrorBanner';
import { Spinner } from '../../components/common/LoadingScreen';
import { FormInput } from '../../components/forms/FormControls';
import { useToast } from '../../context/ToastContext';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import authService from '../../services/authService';
import { extractApiError } from '../../utils/formatters';
import { isStrongPassword } from '../../utils/validators';

export default function ForgotPasswordPage() {
  const [searchParams] = useSearchParams();
  const tokenFromUrl = searchParams.get('token') || '';

  const [email, setEmail] = useState('');
  const [token, setToken] = useState(tokenFromUrl);
  const [newPassword, setNewPassword] = useState('');
  const [step, setStep] = useState(tokenFromUrl ? 'reset' : 'request');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [sent, setSent] = useState(false);

  const { toast } = useToast();

  useDocumentTitle('Reset Password', 'Recover your AQOONLEARN account password');

  const handleRequest = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await authService.forgotPassword(email.trim());
      setSent(true);
      toast.success('Password reset instructions sent to your email.');
    } catch (err) {
      setError(extractApiError(err, 'Unable to process password reset request.'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleReset = async (e) => {
    e.preventDefault();
    setError('');
    if (!isStrongPassword(newPassword)) {
      return setError(
        'New password must be at least 8 characters with uppercase, lowercase, and a number.'
      );
    }
    setSubmitting(true);
    try {
      await authService.resetPassword({ token, password: newPassword });
      toast.success('Password reset successfully. You can now sign in.');
      setStep('done');
    } catch (err) {
      setError(extractApiError(err, 'Failed to reset password.'));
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
          <h1 className="text-2xl font-extrabold pt-2">
            {step === 'reset' ? 'Set New Password' : 'Forgot Password'}
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {step === 'reset'
              ? 'Enter your reset token and choose a new secure password.'
              : 'Enter your registered email to receive a password reset link.'}
          </p>
        </div>

        {error && <ErrorBanner message={error} />}

        {step === 'done' ? (
          <div className="text-center space-y-4 py-4">
            <MailCheck className="w-12 h-12 mx-auto text-emerald-600" />
            <p className="text-sm font-medium">Your password has been updated.</p>
            <Link
              to="/login"
              className="inline-block px-6 py-2.5 rounded-xl bg-[#DC2626] text-white text-sm font-semibold"
            >
              Return to Login
            </Link>
          </div>
        ) : step === 'reset' ? (
          <form onSubmit={handleReset} className="space-y-4">
            <FormInput
              label="Reset Token"
              required
              value={token}
              onChange={(e) => setToken(e.target.value)}
              placeholder="Paste token from email"
            />
            <FormInput
              label="New Password"
              type="password"
              required
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="Min 8 chars, Aa1"
            />
            <button
              type="submit"
              disabled={submitting}
              className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-[#DC2626] text-white text-sm font-bold disabled:opacity-60"
            >
              {submitting ? <Spinner size="sm" /> : <KeyRound className="w-4 h-4" />}
              Update Password
            </button>
          </form>
        ) : sent ? (
          <div className="text-center space-y-4 py-3">
            <MailCheck className="w-12 h-12 mx-auto text-[#F97316]" />
            <p className="text-sm text-slate-600 dark:text-slate-300">
              If an account exists for <strong>{email}</strong>, reset instructions have been sent.
            </p>
            <button
              type="button"
              onClick={() => setStep('reset')}
              className="text-xs font-bold text-[#DC2626] hover:underline"
            >
              Already have a reset token? Enter it here
            </button>
          </div>
        ) : (
          <form onSubmit={handleRequest} className="space-y-4">
            <FormInput
              label="Email Address"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="student@aqoonlearn.edu"
            />
            <button
              type="submit"
              disabled={submitting}
              className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-[#DC2626] hover:bg-red-700 text-white text-sm font-bold disabled:opacity-60"
            >
              {submitting && <Spinner size="sm" />}
              Send Reset Link
            </button>
          </form>
        )}

        <div className="pt-4 border-t border-slate-100 dark:border-slate-800 text-center text-xs">
          <Link to="/login" className="font-semibold text-slate-500 hover:text-[#DC2626]">
            ← Back to Sign In
          </Link>
        </div>
      </div>
    </div>
  );
}
