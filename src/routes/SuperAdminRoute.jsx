import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import LoadingScreen from '../components/common/LoadingScreen';
import UnauthorizedView from '../components/common/UnauthorizedView';

/**
 * SuperAdminRoute restricts sensitive administrator management pages
 * exclusively to Super Administrators.
 */
export default function SuperAdminRoute({ children }) {
  const { loading, isAuthenticated, isSuperAdmin } = useAuth();
  const location = useLocation();

  if (loading) {
    return <LoadingScreen message="Checking Super Admin privileges..." />;
  }

  if (!isAuthenticated) {
    return <Navigate to="/professional/login" state={{ from: location }} replace />;
  }

  if (!isSuperAdmin) {
    return (
      <UnauthorizedView
        title="Super Administrator Access Required"
        message="Only a Super Administrator is authorized to manage administrator accounts, roles, and global permissions."
        actionLabel="Back to Admin Overview"
        actionTo="/professional/dashboard"
      />
    );
  }

  return children;
}
