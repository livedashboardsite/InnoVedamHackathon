import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Activity,
  BarChart3,
  Bell,
  Building2,
  CalendarCheck2,
  CalendarDays,
  CheckSquare,
  ClipboardList,
  GitMerge,
  LayoutDashboard,
  Users,
} from 'lucide-react';
import { DashboardShell, type NavSectionItem } from '../../components/dashboard/DashboardShell';
import { HrOverviewTab } from '../../components/hr/HrOverviewTab';
import { HrDirectoryTab } from '../../components/hr/HrDirectoryTab';
import { HrOnboardingTab } from '../../components/hr/HrOnboardingTab';
import { HrLeaveTab } from '../../components/hr/HrLeaveTab';
import { HrAttendanceTab } from '../../components/hr/HrAttendanceTab';
import { HrDepartmentsTab } from '../../components/hr/HrDepartmentsTab';
import { HrTasksTab } from '../../components/hr/HrTasksTab';
import { HrAnalyticsTab } from '../../components/hr/HrAnalyticsTab';
import { HrEventsTab } from '../../components/hr/HrEventsTab';
import { HrNotificationsPanel } from '../../components/hr/HrNotificationsPanel';

const SECTIONS: NavSectionItem[] = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'directory', label: 'Employee Directory', icon: Users },
  { id: 'onboarding', label: 'Onboarding Management', icon: ClipboardList },
  { id: 'leave-requests', label: 'Leave Management', icon: CalendarCheck2 },
  { id: 'attendance', label: 'Attendance', icon: CalendarDays },
  { id: 'departments', label: 'Departments', icon: Building2 },
  { id: 'tasks', label: 'HR Tasks', icon: CheckSquare },
  { id: 'hr-analytics', label: 'HR Analytics', icon: BarChart3 },
  { id: 'events', label: 'Event Logs', icon: Activity },
  { id: 'notifications', label: 'Notifications', icon: Bell },
  { id: 'process-intelligence', label: 'Process Intelligence', icon: GitMerge },
  { id: 'sop-management', label: 'SOP Management', icon: ClipboardList },
  { id: 'process-optimization', label: 'Process Optimization', icon: BarChart3 },
];

export function HrDashboard() {
  const navigate = useNavigate();
  const [activeSection, setActiveSection] = useState('overview');

  function handleSelectSection(sectionId: string) {
    if (
      sectionId === 'process-intelligence' ||
      sectionId === 'sop-management' ||
      sectionId === 'process-optimization'
    ) {
      navigate('/process-intelligence');
      return;
    }
    setActiveSection(sectionId);
  }

  return (
    <DashboardShell
      sections={SECTIONS}
      activeSectionId={activeSection}
      onSelectSection={handleSelectSection}
      workspaceBadge="HR Management Workspace"
    >
      {activeSection === 'overview' && <HrOverviewTab onNavigate={setActiveSection} />}
      {activeSection === 'directory' && <HrDirectoryTab />}
      {activeSection === 'onboarding' && <HrOnboardingTab />}
      {activeSection === 'leave-requests' && <HrLeaveTab />}
      {activeSection === 'attendance' && <HrAttendanceTab />}
      {activeSection === 'departments' && <HrDepartmentsTab />}
      {activeSection === 'tasks' && <HrTasksTab />}
      {activeSection === 'hr-analytics' && <HrAnalyticsTab />}
      {activeSection === 'events' && <HrEventsTab />}
      {activeSection === 'notifications' && <HrNotificationsPanel />}
    </DashboardShell>
  );
}
