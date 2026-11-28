import { useEffect, useMemo, useState } from 'react';
import { MotionConfig } from 'framer-motion';
import {
  Activity,
  Briefcase,
  GitFork,
  LayoutDashboard,
  PlusCircle,
  ServerCrash,
  Users,
} from 'lucide-react';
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
import { LoginScreen, type DemoSession } from './components/LoginScreen';
import { AppShell, type SidebarNavItem } from './components/AppShell';
import { EmployeeView, type EmployeeSection } from './components/EmployeeView';
import { OrganisationView, type OrgSectionKey } from './components/OrganisationView';
import { SelfTestView } from './components/SelfTestView';

export function App() {
  const [session, setSession] = useState<DemoSession | null>(null);
  const [theme, setTheme] = useState<'dark' | 'light'>('dark');

  const [orgNav, setOrgNav] = useState<OrgSectionKey | 'selftest'>('overview');
  const [empNav, setEmpNav] = useState<EmployeeSection | 'selftest'>('tracker');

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
    document.documentElement.classList.toggle('dark', theme === 'dark');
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

  const handleCreateSyntheticCase = (
    dept: Exclude<DepartmentKey, 'before'>,
    _title: string,
    priority: string,
    site: string
  ): string => {
    const wb = ps03Workbooks[dept];
    const prefix = dept === 'onboarding' ? 'ONB' : dept === 'incident' ? 'INC' : 'P2P';
    const newCaseId = `${prefix}-${1100 + wb.cases.length + 1}`;
    const now = Date.now();
    const openedMs = now - 25 * 60000;
    const firstAct = analyses[dept].standardActivities[0] || 'Intake';
    const secondAct = analyses[dept].standardActivities[1] || 'Review';
    const deptName =
      wb.events.find((e) => e.activity === firstAct)?.department || 'Operations';
    const secondDept =
      wb.events.find((e) => e.activity === secondAct)?.department || 'Operations';

    const updated: PS03WorkbookData = {
      ...wb,
      cases: [
        {
          case_id: newCaseId,
          priority,
          complexity: 'Standard',
          opened_at: openedMs,
          opened_at_iso: new Date(openedMs).toISOString(),
          status: 'In Progress',
          route_authorization: 'Standard',
          channel: 'Self-Service',
          site,
        },
        ...wb.cases,
      ],
      events: [
        ...wb.events,
        {
          event_id: `EVT-${wb.events.length + 1}`,
          case_id: newCaseId,
          activity: firstAct,
          lifecycle: 'Start',
          timestamp: openedMs + 5 * 60000,
          timestamp_iso: new Date(openedMs + 5 * 60000).toISOString(),
          actor_id: 'EMP-DEMO',
          department: deptName,
          system: 'Portal',
          step_instance: `${newCaseId}-S1`,
        },
        {
          event_id: `EVT-${wb.events.length + 2}`,
          case_id: newCaseId,
          activity: firstAct,
          lifecycle: 'Complete',
          timestamp: openedMs + 14 * 60000,
          timestamp_iso: new Date(openedMs + 14 * 60000).toISOString(),
          actor_id: 'EMP-DEMO',
          department: deptName,
          system: 'Portal',
          step_instance: `${newCaseId}-S1`,
        },
        {
          event_id: `EVT-${wb.events.length + 3}`,
          case_id: newCaseId,
          activity: secondAct,
          lifecycle: 'Start',
          timestamp: openedMs + 20 * 60000,
          timestamp_iso: new Date(openedMs + 20 * 60000).toISOString(),
          actor_id: 'TEAM-AUTO',
          department: secondDept,
          system: 'Core',
          step_instance: `${newCaseId}-S2`,
        },
      ],
    };

    handleUpdatePs03(dept, updated);
    return newCaseId;
  };

  if (!session) {
    return (
      <MotionConfig reducedMotion="user">
        <LoginScreen
          onLogin={(nextSession) => {
            setSession(nextSession);
            setOrgNav('overview');
            setEmpNav('tracker');
          }}
          theme={theme}
          onToggleTheme={toggleTheme}
        />
      </MotionConfig>
    );
  }

  const orgSidebarItems: SidebarNavItem[] = [
    { id: 'overview', label: 'Overview', icon: <LayoutDashboard className="h-4 w-4" /> },
    {
      id: 'onboarding',
      label: 'Employee Onboarding',
      icon: <Users className="h-4 w-4" />,
      badge: `${analyses.onboarding.cases.length}`,
    },
    {
      id: 'incident',
      label: 'IT Incident',
      icon: <ServerCrash className="h-4 w-4" />,
      badge: `${analyses.incident.cases.length}`,
    },
    {
      id: 'procure',
      label: 'Procure to Pay',
      icon: <Briefcase className="h-4 w-4" />,
      badge: `${analyses.procure.cases.length}`,
    },
    {
      id: 'before',
      label: 'Before It Breaks',
      icon: <GitFork className="h-4 w-4" />,
      badge: `${beforeWorkbook.components.length}`,
    },
  ];

  const empSidebarItems: SidebarNavItem[] = [
    { id: 'tracker', label: 'My Case Stepper', icon: <Activity className="h-4 w-4" /> },
    { id: 'raise', label: 'Raise Request', icon: <PlusCircle className="h-4 w-4" /> },
  ];

  const isOrg = session.role === 'organisation';
  const activeNavId = isOrg ? orgNav : empNav;

  return (
    <MotionConfig reducedMotion="user">
      <AppShell
        session={session}
        navItems={isOrg ? orgSidebarItems : empSidebarItems}
        activeNavId={activeNavId}
        onSelectNav={(id) => {
          if (isOrg) setOrgNav(id as OrgSectionKey | 'selftest');
          else setEmpNav(id as EmployeeSection | 'selftest');
        }}
        theme={theme}
        onToggleTheme={toggleTheme}
        onSwitchRole={(nextRole) => {
          setSession((prev) =>
            prev
              ? {
                  ...prev,
                  role: nextRole,
                  subRoleLabel: nextRole === 'employee' ? 'Employee' : 'Admin / Operations',
                }
              : null
          );
          setOrgNav('overview');
          setEmpNav('tracker');
        }}
        onSignOut={() => setSession(null)}
      >
        {activeNavId === 'selftest' ? (
          <SelfTestView />
        ) : isOrg ? (
          <OrganisationView
            activeSection={orgNav === 'selftest' ? 'overview' : orgNav}
            onChangeSection={(sec) => setOrgNav(sec)}
            analyses={analyses}
            beforeWorkbook={beforeWorkbook}
            onUpdatePs03Workbook={handleUpdatePs03}
            onUpdateBeforeWorkbook={setBeforeWorkbook}
          />
        ) : (
          <EmployeeView
            activeSection={empNav === 'selftest' ? 'tracker' : empNav}
            onChangeSection={(sec) => setEmpNav(sec)}
            analyses={analyses}
            onCreateSyntheticCase={handleCreateSyntheticCase}
          />
        )}
      </AppShell>
    </MotionConfig>
  );
}

export default App;
