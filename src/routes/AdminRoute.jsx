import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import ErrorBanner from '../components/common/ErrorBanner';
import LoadingScreen from '../components/common/LoadingScreen';
import UnauthorizedView from '../components/common/UnauthorizedView';
import { useAuth } from '../context/AuthContext';
import { useAdminSetupStatus } from '../hooks/useAdminSetupStatus';

/**
 * AdminRoute strictly protects /professional/* routes.
 * - Checks backend setup status when unauthenticated and redirects to /professional/setup if no Super Admin exists.
 * - Blocks students explicitly and never allows them to enter admin pages.
 */
export default function AdminRoute({ children }) {
  const { loading, isAuthenticated, isAdmin, isStudent, isSuspended } = useAuth();
  const location = useLocation();
  const shouldCheckSetup = !loading && (!isAuthenticated || isSuspended) && !isStudent;
  const { checking, needsSetup, error, recheck } = useAdminSetupStatus(shouldCheckSetup);

  if (loading || (shouldCheckSetup && checking)) {
    return <LoadingScreen message="Verifying administrator portal status..." />;
  }

  if (isStudent) {
    return (
      <UnauthorizedView
        title="Administrator Access Required"
        message="Your account does not have administrator privileges to access the AQOONLEARN Admin Portal."
        actionLabel="Return to Student Dashboard"
        actionTo="/student/dashboard"
      />
    );
  }

  if (!isAuthenticated || isSuspended) {
    if (needsSetup) {
      return <Navigate to="/professional/setup" replace />;
    }
    if (error) {
      return (
        <div className="min-h-screen bg-[#111827] flex items-center justify-center p-6">
          <div className="max-w-md w-full rounded-2xl bg-white dark:bg-slate-900 p-6 space-y-4">
            <ErrorBanner message={error} onRetry={recheck} />
          </div>
        </div>
      );
    }
    return <Navigate to="/professional/login" state={{ from: location }} replace />;
  }

  if (!isAdmin) {
    return (
      <UnauthorizedView
        title="Administrator Access Required"
        message="Your account does not have administrator privileges to access the AQOONLEARN Admin Portal."
        actionLabel="Return Home"
        actionTo="/"
      />
    );
  }

  return children;
}
