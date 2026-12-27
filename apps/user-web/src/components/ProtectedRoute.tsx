import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useUserStore } from '../store/useUserStore';

/**
 * Protects account-scoped routes in the Functional Preview.
 * Redirects unauthenticated visitors to /login?returnTo=<originalPath>
 * so they return seamlessly to their intended screen after Demo OTP login.
 */
export function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { isAuthenticated } = useUserStore();
  const location = useLocation();

  if (!isAuthenticated) {
    if (location.pathname === '/' && !location.search) {
      return <Navigate to="/login" replace />;
    }
    const returnTo = encodeURIComponent(`${location.pathname}${location.search}`);
    return <Navigate to={`/login?returnTo=${returnTo}`} replace />;
  }

  return <>{children}</>;
}
