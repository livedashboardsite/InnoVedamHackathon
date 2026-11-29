import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useNavigate } from 'react-router-dom';
import { MotionConfig } from 'framer-motion';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ProtectedRoute } from './components/auth/ProtectedRoute';
import { FullPageLoader, ToastContainer } from './components/common/FormControls';
import { CreateOrganizationPage } from './pages/auth/CreateOrganizationPage';
import { SignupLandingPage } from './pages/auth/SignupLandingPage';
import { ForgotPasswordPage } from './pages/auth/ForgotPasswordPage';
import { JoinOrganizationPage } from './pages/auth/JoinOrganizationPage';
import { LoginPage } from './pages/auth/LoginPage';
import { LandingPage } from './pages/LandingPage';
import { AdminDashboard } from './pages/dashboards/AdminDashboard';
import { EmployeeDashboard } from './pages/dashboards/EmployeeDashboard';
import { HrDashboard } from './pages/dashboards/HrDashboard';
import { ItDashboard } from './pages/dashboards/ItDashboard';
import { ROLE_DASHBOARD_PATHS } from './types/auth';
import { analyzePS03Workbook } from './engine';
import type {
  BeforeItBreaksWorkbookData,
  DepartmentKey,
  PS03WorkbookData,
} from './engine/types';
import {
  createSyntheticBeforeItBreaks,
  createSyntheticIncident,
  createSyntheticOnboarding,
  createSyntheticProcure,
} from './data/syntheticDatasets';
import { LoginScreen } from './components/LoginScreen';
import { TopNav } from './components/TopNav';
import { EmployeeView } from './components/EmployeeView';
import { OrganisationView } from './components/OrganisationView';
import { SelfTestView } from './components/SelfTestView';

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

function ProcessIntelligenceWorkspace({ initialSelfTest = false }: { initialSelfTest?: boolean }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [theme, setTheme] = useState<'dark' | 'light'>('light');
  const [showSelfTest, setShowSelfTest] = useState(initialSelfTest);

  const [ps03Workbooks, setPs03Workbooks] = useState<
    Record<Exclude<DepartmentKey, 'before'>, PS03WorkbookData>
  >(() => ({
    onboarding: createSyntheticOnboarding(),
    incident: createSyntheticIncident(),
    procure: createSyntheticProcure(),
  }));

  const [beforeWorkbook, setBeforeWorkbook] = useState<BeforeItBreaksWorkbookData>(() =>
    createSyntheticBeforeItBreaks()
  );

  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('dark', theme === 'dark');
    return () => {
      root.classList.remove('dark');
    };
  }, [theme]);

  const analyses = useMemo(
    () => ({
      onboarding: analyzePS03Workbook(ps03Workbooks.onboarding),
      incident: analyzePS03Workbook(ps03Workbooks.incident),
      procure: analyzePS03Workbook(ps03Workbooks.procure),
    }),
    [ps03Workbooks]
  );

  const dashRole: 'employee' | 'organisation' =
    user?.role === 'employee' ? 'employee' : 'organisation';

  const handleUpdatePs03 = (
    dept: Exclude<DepartmentKey, 'before'>,
    data: PS03WorkbookData
  ) => {
    setPs03Workbooks((prev) => ({ ...prev, [dept]: data }));
  };

  return (
    <div className="min-h-screen flex flex-col">
      <TopNav
        role={dashRole}
        theme={theme}
        showSelfTest={showSelfTest}
        onToggleTheme={() => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))}
        onToggleSelfTest={() => setShowSelfTest((s) => !s)}
        onBackToDashboard={
          user ? () => navigate(ROLE_DASHBOARD_PATHS[user.role]) : undefined
        }
        onSignOut={() => {
          logout();
          navigate('/login', { replace: true });
        }}
      />

      <main className="flex-1">
        {showSelfTest ? (
          <SelfTestView />
        ) : dashRole === 'employee' ? (
          <EmployeeView analyses={analyses} />
        ) : (
          <OrganisationView
            analyses={analyses}
            beforeWorkbook={beforeWorkbook}
            onUpdatePs03Workbook={handleUpdatePs03}
            onUpdateBeforeWorkbook={setBeforeWorkbook}
          />
        )}
      </main>
    </div>
  );
}

function ProcessIntelligenceSandboxLanding() {
  const navigate = useNavigate();
  const [theme, setTheme] = useState<'dark' | 'light'>('dark');

  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('dark', theme === 'dark');
    return () => {
      root.classList.remove('dark');
    };
  }, [theme]);

  return (
    <LoginScreen
      onSelectRole={() => navigate('/login')}
      theme={theme}
      onToggleTheme={() => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))}
    />
  );
}

export function App() {
  return (
    <MotionConfig reducedMotion="user">
      <BrowserRouter>
        <AuthProvider>
          <ToastContainer />
          <Routes>
            <Route path="/" element={<LandingPage />} />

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

            {/* Process Intelligence Workspace & Sandbox */}
            <Route
              path="/process-intelligence"
              element={
                <ProtectedRoute
                  allowedRoles={['employee', 'hr_manager', 'it_manager', 'org_admin']}
                >
                  <ProcessIntelligenceWorkspace />
                </ProtectedRoute>
              }
            />
            <Route
              path="/process-intelligence/self-test"
              element={
                <ProtectedRoute
                  allowedRoles={['employee', 'hr_manager', 'it_manager', 'org_admin']}
                >
                  <ProcessIntelligenceWorkspace initialSelfTest />
                </ProtectedRoute>
              }
            />
            <Route
              path="/process-intelligence/landing"
              element={<ProcessIntelligenceSandboxLanding />}
            />

            <Route path="*" element={<RootRedirect />} />
          </Routes>
        </AuthProvider>
      </BrowserRouter>
    </MotionConfig>
  );
}

export default App;
