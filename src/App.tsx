import type { ReactNode } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ProtectedRoute } from './components/auth/ProtectedRoute';
import { FullPageLoader, ToastContainer } from './components/common/FormControls';
import { CreateOrganizationPage } from './pages/auth/CreateOrganizationPage';
import { SignupLandingPage } from './pages/auth/SignupLandingPage';
import { ForgotPasswordPage } from './pages/auth/ForgotPasswordPage';
import { JoinOrganizationPage } from './pages/auth/JoinOrganizationPage';
import { LoginPage } from './pages/auth/LoginPage';
import { AdminDashboard } from './pages/dashboards/AdminDashboard';
import { EmployeeDashboard } from './pages/dashboards/EmployeeDashboard';
import { HrDashboard } from './pages/dashboards/HrDashboard';
import { ItDashboard } from './pages/dashboards/ItDashboard';
import { ROLE_DASHBOARD_PATHS } from './types/auth';

function PublicOnlyRoute({ children }: { children: ReactNode }) {
  const { user, isAuthenticated, isInitializing } = useAuth();
  if (isInitializing) {
    return <FullPageLoader label="Checking session..." />;
  }
  if (isAuthenticated && user) {
    return <Navigate to={ROLE_DASHBOARD_PATHS[user.role]} replace />;
  }
  return <>{children}</>;
}

function RootRedirect() {
  const { user, isAuthenticated, isInitializing } = useAuth();
  if (isInitializing) {
    return <FullPageLoader label="Loading InnoVedam..." />;
  }
  if (isAuthenticated && user) {
    return <Navigate to={ROLE_DASHBOARD_PATHS[user.role]} replace />;
  }
  return <Navigate to="/login" replace />;
}

export function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <ToastContainer />
        <Routes>
          <Route path="/" element={<RootRedirect />} />

          <Route
            path="/login"
            element={
              <PublicOnlyRoute>
                <LoginPage />
              </PublicOnlyRoute>
            }
          />
          <Route
            path="/signup"
            element={
              <PublicOnlyRoute>
                <SignupLandingPage />
              </PublicOnlyRoute>
            }
          />
          <Route
            path="/signup/create-organization"
            element={
              <PublicOnlyRoute>
                <CreateOrganizationPage />
              </PublicOnlyRoute>
            }
          />
          <Route
            path="/signup/join-organization"
            element={
              <PublicOnlyRoute>
                <JoinOrganizationPage />
              </PublicOnlyRoute>
            }
          />
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />

          <Route
            path="/dashboard/employee"
            element={
              <ProtectedRoute allowedRoles={['employee']}>
                <EmployeeDashboard />
              </ProtectedRoute>
            }
          />
          <Route
            path="/dashboard/hr"
            element={
              <ProtectedRoute allowedRoles={['hr_manager']}>
                <HrDashboard />
              </ProtectedRoute>
            }
          />
          <Route
            path="/dashboard/it"
            element={
              <ProtectedRoute allowedRoles={['it_manager']}>
                <ItDashboard />
              </ProtectedRoute>
            }
          />
          <Route
            path="/dashboard/admin"
            element={
              <ProtectedRoute allowedRoles={['org_admin']}>
                <AdminDashboard />
              </ProtectedRoute>
            }
          />

          <Route path="*" element={<RootRedirect />} />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  );
}

export default App;
