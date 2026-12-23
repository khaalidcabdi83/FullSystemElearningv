import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import LoadingScreen from '../components/common/LoadingScreen';
import UnauthorizedView from '../components/common/UnauthorizedView';

/**
 * StudentRoute ensures only active authenticated students can access student pages.
 * Administrators cannot enter student-only routes without switching accounts.
 */
export default function StudentRoute({ children }) {
  const { loading, isAuthenticated, isStudent, isAdmin, isSuspended } = useAuth();
  const location = useLocation();

  if (loading) {
    return <LoadingScreen message="Verifying student session..." />;
  }

  if (!isAuthenticated || isSuspended) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (isAdmin && !isStudent) {
    return (
      <UnauthorizedView
        title="Student Portal Only"
        message="You are currently signed in with an Administrator account. Use the Admin Portal or sign in as a student."
        actionLabel="Go to Admin Portal"
        actionTo="/professional/dashboard"
      />
    );
  }

  if (!isStudent) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  return children;
}
