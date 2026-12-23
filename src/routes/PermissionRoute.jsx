import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import LoadingScreen from '../components/common/LoadingScreen';
import UnauthorizedView from '../components/common/UnauthorizedView';

/**
 * PermissionRoute enforces module-level permissions on admin sub-routes.
 * Backend API checks remain authoritative on every protected request.
 */
export default function PermissionRoute({ permission, children }) {
  const { loading, isAuthenticated, isAdmin, hasPermission } = useAuth();
  const location = useLocation();

  if (loading) {
    return <LoadingScreen message="Checking module permissions..." />;
  }

  if (!isAuthenticated || !isAdmin) {
    return <Navigate to="/professional/login" state={{ from: location }} replace />;
  }

  if (permission && !hasPermission(permission)) {
    return (
      <UnauthorizedView
        title="Permission Denied"
        message={`You do not have the required permission (${permission}) to view this module.`}
        actionLabel="Back to Dashboard"
        actionTo="/professional/dashboard"
      />
    );
  }

  return children;
}
