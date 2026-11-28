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
import { TopNav } from './components/TopNav';
import { EmployeeView } from './components/EmployeeView';
import { OrganisationView } from './components/OrganisationView';
import { SelfTestView } from './components/SelfTestView';

export function App() {
  const [role, setRole] = useState<'employee' | 'organisation' | null>(null);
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

  return (
    <MotionConfig reducedMotion="user">
      {!role ? (
        <LoginScreen
          onSelectRole={(selected) => {
            setRole(selected);
            setShowSelfTest(false);
          }}
          theme={theme}
          onToggleTheme={toggleTheme}
        />
      ) : (
        <div className="min-h-screen flex flex-col">
          <TopNav
            role={role}
            theme={theme}
            showSelfTest={showSelfTest}
            onToggleTheme={toggleTheme}
            onToggleSelfTest={() => setShowSelfTest((s) => !s)}
            onSignOut={() => {
              setRole(null);
              setShowSelfTest(false);
            }}
          />

          <main className="flex-1">
            {showSelfTest ? (
              <SelfTestView />
            ) : role === 'employee' ? (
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
