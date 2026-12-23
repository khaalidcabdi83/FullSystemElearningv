import React from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import LoadingScreen from '../components/common/LoadingScreen';

/**
 * PublicRoute wraps public pages and auth pages.
 * When redirectIfAuthenticated is true (e.g. Login / Register), authenticated users
 * are redirected to their respective dashboard.
 */
export default function PublicRoute({ children, redirectIfAuthenticated = false }) {
  const { loading, isAuthenticated, isAdmin, isStudent } = useAuth();

  if (loading) {
    return <LoadingScreen message="Checking session..." />;
  }

  if (redirectIfAuthenticated && isAuthenticated) {
    if (isAdmin) return <Navigate to="/professional/dashboard" replace />;
    if (isStudent) return <Navigate to="/student/dashboard" replace />;
  }

  return children;
}
