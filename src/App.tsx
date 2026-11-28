import { useEffect, useMemo, useState } from 'react';
import { MotionConfig } from 'framer-motion';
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
import { AuthScreen } from './components/AuthScreen';
import { RoleSelectScreen } from './components/RoleSelectScreen';
import type { AppRole } from './components/RoleSelectScreen';
import { TopNav } from './components/TopNav';
import { EmployeeView } from './components/EmployeeView';
import { OrganisationView } from './components/OrganisationView';
import { SelfTestView } from './components/SelfTestView';

/*
  App state machine:
    'landing'       → SaaS marketing page (LoginScreen)
    'auth'          → Sign In / Create Org / Join Org (AuthScreen)
    'role-select'   → Choose role: Employee, HR, IT, Admin (RoleSelectScreen)
    'dashboard'     → Main app (TopNav + EmployeeView / OrganisationView)
*/
type AppScreen = 'landing' | 'auth' | 'role-select' | 'dashboard';

interface AuthUser {
  name: string;
  email: string;
  orgName: string;
  role?: string;
}

export function App() {
  const [screen, setScreen] = useState<AppScreen>('landing');
  const [user, setUser] = useState<AuthUser | null>(null);
  const [dashRole, setDashRole] = useState<'employee' | 'organisation'>('employee');
  const [theme, setTheme] = useState<'dark' | 'light'>('dark');
  const [showSelfTest, setShowSelfTest] = useState(false);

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
  }, [theme]);

  const analyses = useMemo(
    () => ({
      onboarding: analyzePS03Workbook(ps03Workbooks.onboarding),
      incident: analyzePS03Workbook(ps03Workbooks.incident),
      procure: analyzePS03Workbook(ps03Workbooks.procure),
    }),
    [ps03Workbooks]
  );

  const toggleTheme = () => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));

  const handleUpdatePs03 = (
    dept: Exclude<DepartmentKey, 'before'>,
    data: PS03WorkbookData
  ) => {
    setPs03Workbooks((prev) => ({ ...prev, [dept]: data }));
  };

  /* ── Landing page role selection → go to auth ── */
  const handleLandingRole = (_role: 'employee' | 'organisation') => {
    setScreen('auth');
  };

  /* ── Auth completed → go to role select ── */
  const handleAuthenticated = (u: AuthUser) => {
    setUser(u);
    setScreen('role-select');
  };

  /* ── Role selected → go to dashboard ── */
  const handleRoleSelected = (role: AppRole) => {
    // Map 4 roles to 2 dashboard views
    if (role === 'employee') {
      setDashRole('employee');
    } else {
      // hr, it, admin → organisation view
      setDashRole('organisation');
    }
    setShowSelfTest(false);
    setScreen('dashboard');
  };

  /* ── Sign out → back to landing ── */
  const handleSignOut = () => {
    setUser(null);
    setScreen('landing');
    setShowSelfTest(false);
  };

  return (
    <MotionConfig reducedMotion="user">
      {screen === 'landing' && (
        <LoginScreen
          onSelectRole={handleLandingRole}
          theme={theme}
          onToggleTheme={toggleTheme}
        />
      )}

      {screen === 'auth' && (
        <AuthScreen
          onAuthenticated={handleAuthenticated}
          theme={theme}
          onToggleTheme={toggleTheme}
        />
      )}

      {screen === 'role-select' && user && (
        <RoleSelectScreen
          userName={user.name}
          orgName={user.orgName}
          onSelectRole={handleRoleSelected}
          onBack={() => setScreen('auth')}
        />
      )}

      {screen === 'dashboard' && (
        <div className="min-h-screen flex flex-col">
          <TopNav
            role={dashRole}
            theme={theme}
            showSelfTest={showSelfTest}
            onToggleTheme={toggleTheme}
            onToggleSelfTest={() => setShowSelfTest((s) => !s)}
            onSignOut={handleSignOut}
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
      )}
    </MotionConfig>
  );
}

export default App;
