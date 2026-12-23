import React from 'react';
import { Navigate } from 'react-router-dom';
import ErrorBanner from '../components/common/ErrorBanner';
import LoadingScreen from '../components/common/LoadingScreen';
import UnauthorizedView from '../components/common/UnauthorizedView';
import { useAuth } from '../context/AuthContext';
import { useAdminSetupStatus } from '../hooks/useAdminSetupStatus';

/**
 * AdminSetupRoute protects /professional/setup:
 * - Blocks authenticated students and administrators from accessing the setup page.
 * - Verifies setup availability directly with the backend API.
 * - Redirects to /professional/login if a Super Admin already exists.
 */
export default function AdminSetupRoute({ children }) {
  const { loading: authLoading, isAuthenticated, isStudent, isAdmin } = useAuth();
  const shouldCheckBackend = !authLoading && !isAuthenticated;
  const { checking, needsSetup, error, recheck } = useAdminSetupStatus(shouldCheckBackend);

  if (authLoading) {
    return <LoadingScreen message="Checking session..." />;
  }

  // Requirement 10: Do not allow normal students or administrators to access the setup page.
  if (isAuthenticated && (isStudent || isAdmin)) {
    return (
      <UnauthorizedView
        title="Setup Page Unavailable"
        message={
          isStudent
            ? 'Student accounts are not permitted to access administrator system setup.'
            : 'Signed-in administrators cannot access the initial system setup page.'
        }
        actionLabel={isStudent ? 'Return to Student Dashboard' : 'Go to Admin Dashboard'}
        actionTo={isStudent ? '/student/dashboard' : '/professional/dashboard'}
      />
    );
  }

  if (checking) {
    return <LoadingScreen message="Verifying system initialization status..." />;
  }

  if (error) {
    return (
      <div className="min-h-screen bg-[#111827] flex items-center justify-center p-6">
        <div className="max-w-md w-full rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 space-y-4">
          <h2 className="text-lg font-bold text-[#1E293B] dark:text-white">
            Setup Verification Failed
          </h2>
          <ErrorBanner message={error} onRetry={recheck} />
        </div>
      </div>
    );
  }

  // Requirement 8: If a Super Admin already exists, block setup and redirect to login.
  if (!needsSetup) {
    return (
      <Navigate
        to="/professional/login"
        replace
        state={{ notice: 'Initial Super Admin already exists. Please sign in.' }}
      />
    );
  }

  return children;
}
