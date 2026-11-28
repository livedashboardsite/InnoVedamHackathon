import { useEffect, useState, type ReactNode } from 'react';
import { Navigate, Link, useLocation } from 'react-router-dom';
import { ShieldAlert, ArrowLeft } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { authService } from '../../services/authService';
import {
  ROLE_DASHBOARD_PATHS,
  ROLE_LABELS,
  type UserRole,
} from '../../types/auth';
import { FullPageLoader } from '../common/FormControls';

interface ProtectedRouteProps {
  allowedRoles: UserRole[];
  children: ReactNode;
}

export function ProtectedRoute({ allowedRoles, children }: ProtectedRouteProps) {
  const { user, isAuthenticated, isInitializing, logout } = useAuth();
  const location = useLocation();
  const [backendAuthorized, setBackendAuthorized] = useState<'checking' | 'ok' | 'denied'>('checking');

  const hasFrontendRoleMatch = Boolean(user && allowedRoles.includes(user.role));
  const roleToVerify = user?.role ?? allowedRoles[0];

  useEffect(() => {
    let active = true;

    if (isInitializing || !isAuthenticated || !user || !hasFrontendRoleMatch) {
      return;
    }

    setBackendAuthorized('checking');
    authService
      .verifyRoleDashboard(roleToVerify)
      .then(() => {
        if (active) setBackendAuthorized('ok');
      })
      .catch((err: { status?: number }) => {
        if (!active) return;
        if (err?.status === 401) {
          logout();
        } else {
          setBackendAuthorized('denied');
        }
      });

    return () => {
      active = false;
    };
  }, [roleToVerify, hasFrontendRoleMatch, isAuthenticated, isInitializing, logout, user]);

  if (isInitializing) {
    return <FullPageLoader label="Verifying your enterprise session..." />;
  }

  if (!isAuthenticated || !user) {
    return <Navigate to="/login" replace state={{ from: location }} />;
  }

  if (!hasFrontendRoleMatch || backendAuthorized === 'denied') {
    const homePath = ROLE_DASHBOARD_PATHS[user.role];
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center px-4">
        <div className="max-w-md w-full rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-red-50 border border-red-200 text-red-600">
            <ShieldAlert className="h-6 w-6" />
          </div>
          <h1 className="mt-4 font-display text-xl font-bold text-slate-900">
            Access Restricted
          </h1>
          <p className="mt-2 text-sm text-slate-600">
            Your current role is{' '}
            <span className="font-semibold text-slate-900">
              {ROLE_LABELS[user.role]}
            </span>
            . You do not have permission to open this workspace.
          </p>
          <div className="mt-6 flex flex-col gap-2.5">
            <Link
              to={homePath}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-violet-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-violet-800 transition"
            >
              <ArrowLeft className="h-4 w-4" />
              Go to {ROLE_LABELS[user.role]} Dashboard
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (backendAuthorized === 'checking') {
    return <FullPageLoader label="Confirming role permissions..." />;
  }

  return <>{children}</>;
}
