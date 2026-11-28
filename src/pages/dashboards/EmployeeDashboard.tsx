import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  Activity,
  Bell,
  CalendarClock,
  CalendarDays,
  CheckCircle2,
  CheckSquare,
  ClipboardCheck,
  FileText,
  Headphones,
  KeyRound,
  LayoutDashboard,
  Loader2,
  MessageSquare,
  Plus,
  Send,
  Upload,
  UserCircle2,
  XCircle,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { ApiError } from '../../services/apiClient';
import { authService } from '../../services/authService';
import { hrService } from '../../services/hrService';
import { itService } from '../../services/itService';
import { DashboardShell, type NavSectionItem } from '../../components/dashboard/DashboardShell';
import {
  AlertBanner,
  enterpriseInputClass,
  FormField,
  PasswordInput,
} from '../../components/common/FormControls';
import { HrNotificationsPanel } from '../../components/hr/HrNotificationsPanel';
import { EmployeeDocumentsTab } from '../../components/employee/EmployeeDocumentsTab';
import { EmployeeAttendanceTab } from '../../components/employee/EmployeeAttendanceTab';
import { EmployeeItSupportTab } from '../../components/employee/EmployeeItSupportTab';
import { ROLE_LABELS } from '../../types/auth';
import type {
  Employee,
  HrEventLog,
  HrNotification,
  HrTask,
  LeaveBalance,
  LeaveRequest,
  LeaveType,
  OnboardingCase,
} from '../../types/hr';
import type { ItTicket } from '../../types/it';

const SECTIONS: NavSectionItem[] = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'profile', label: 'My Profile', icon: UserCircle2 },
  { id: 'onboarding', label: 'My Onboarding', icon: ClipboardCheck },
  { id: 'documents', label: 'My Documents', icon: FileText },
  { id: 'leave', label: 'Leave Management', icon: CalendarClock },
  { id: 'attendance', label: 'Attendance', icon: CalendarDays },
  { id: 'tasks', label: 'My Tasks', icon: CheckSquare },
  { id: 'it-support', label: 'IT Support', icon: Headphones },
  { id: 'notifications', label: 'Notifications', icon: Bell },
];

export function EmployeeDashboard() {
  const { user, organization, notifySuccess } = useAuth();
  const [activeSection, setActiveSection] = useState('overview');

  const [empProfile, setEmpProfile] = useState<Employee | null>(null);
  const [onboardingCases, setOnboardingCases] = useState<OnboardingCase[]>([]);
  const [myTasks, setMyTasks] = useState<HrTask[]>([]);
  const [leaveBalance, setLeaveBalance] = useState<LeaveBalance | null>(null);
  const [leaveRequests, setLeaveRequests] = useState<LeaveRequest[]>([]);
  const [myTickets, setMyTickets] = useState<ItTicket[]>([]);
  const [myActivity, setMyActivity] = useState<HrEventLog[]>([]);
  const [notifications, setNotifications] = useState<HrNotification[]>([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Personal Profile edit state
  const [pFullName, setPFullName] = useState('');
  const [pPersonalEmail, setPPersonalEmail] = useState('');
  const [pPhone, setPPhone] = useState('');
  const [pAddress, setPAddress] = useState('');
  const [pEmergency, setPEmergency] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);

  // Change password state
  const [currPwd, setCurrPwd] = useState('');
  const [newPwd, setNewPwd] = useState('');
  const [confirmPwd, setConfirmPwd] = useState('');
  const [savingPwd, setSavingPwd] = useState(false);

  // Leave application form
  const [leaveType, setLeaveType] = useState<LeaveType>('annual');
  const [startDate, setStartDate] = useState(new Date().toISOString().slice(0, 10));
  const [endDate, setEndDate] = useState(new Date().toISOString().slice(0, 10));
  const [leaveReason, setLeaveReason] = useState('');
  const [leaveFile, setLeaveFile] = useState<File | null>(null);
  const [submittingLeave, setSubmittingLeave] = useState(false);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [profile, cases, tasks, balance, leaves, tickets, activity, notifs] =
        await Promise.all([
          hrService.getMyProfile(),
          hrService.getMyOnboarding(),
          hrService.getMyTasks(),
          hrService.getMyLeaveBalance(),
          hrService.getMyLeaveRequests(),
          itService.listMyTickets(),
          hrService.getMyActivity(15),
          hrService.listNotifications(),
        ]);
      setEmpProfile(profile);
      if (profile) {
        setPFullName(profile.full_name);
        setPPersonalEmail(profile.personal_email || '');
        setPPhone(profile.phone || '');
        setPAddress(profile.address || '');
        setPEmergency(profile.emergency_contact || '');
      }
      setOnboardingCases(cases);
      setMyTasks(tasks);
      setLeaveBalance(balance);
      setLeaveRequests(leaves);
      setMyTickets(tickets);
      setMyActivity(activity);
      setNotifications(notifs);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to load workspace data.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  async function handleSaveProfile(e: FormEvent) {
    e.preventDefault();
    setSavingProfile(true);
    setError(null);
    try {
      const updated = await hrService.updateMyProfile({
        full_name: pFullName.trim(),
        personal_email: pPersonalEmail.trim() || undefined,
        phone: pPhone.trim() || undefined,
        address: pAddress.trim() || undefined,
        emergency_contact: pEmergency.trim() || undefined,
      });
      setEmpProfile(updated);
      notifySuccess('Personal profile updated.');
      await loadAll();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not update profile.');
    } finally {
      setSavingProfile(false);
    }
  }

  async function handleChangePassword(e: FormEvent) {
    e.preventDefault();
    setSavingPwd(true);
    setError(null);
    try {
      const res = await authService.changePassword({
        current_password: currPwd,
        new_password: newPwd,
        confirm_password: confirmPwd,
      });
      notifySuccess(res.message);
      setCurrPwd('');
      setNewPwd('');
      setConfirmPwd('');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not change password.');
    } finally {
      setSavingPwd(false);
    }
  }

  async function handleDocUpload(docId: string, file: File | undefined) {
    if (!file) return;
    setError(null);
    try {
      await hrService.uploadOnboardingDocument(docId, file);
      notifySuccess(`Uploaded ${file.name} for HR verification.`);
      await loadAll();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Document upload failed.');
    }
  }

  async function handleTaskUpdate(
    task: HrTask,
    status: 'In Progress' | 'Under Review' | 'Completed'
  ) {
    setError(null);
    try {
      await hrService.updateTask(task.id, { status });
      notifySuccess(`Task "${task.title}" updated to ${status}.`);
      await loadAll();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not update task.');
    }
  }

  async function handleAddTaskComment(task: HrTask) {
    const comment = window.prompt(`Add comment to "${task.title}":`);
    if (!comment || !comment.trim()) return;
    setError(null);
    try {
      await hrService.addTaskComment(task.id, comment.trim());
      notifySuccess('Task comment added.');
      await loadAll();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not add comment.');
    }
  }

  async function handleApplyLeave(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmittingLeave(true);
    try {
      const created = await hrService.applyMyLeave({
        leave_type: leaveType,
        start_date: startDate,
        end_date: endDate,
        reason: leaveReason.trim(),
      });
      if (leaveFile) {
        await hrService.uploadMyLeaveDocument(created.id, leaveFile);
      }
      notifySuccess('Leave application submitted.');
      setLeaveReason('');
      setLeaveFile(null);
      await loadAll();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not submit leave request.');
    } finally {
      setSubmittingLeave(false);
    }
  }

  async function handleCancelLeave(req: LeaveRequest) {
    setError(null);
    try {
      await hrService.cancelMyLeave(req.id);
      notifySuccess('Leave request cancelled.');
      await loadAll();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not cancel leave request.');
    }
  }

  function handleOpenNotification(category: string) {
    const map: Record<string, string> = {
      onboarding: 'onboarding',
      document: 'onboarding',
      leave: 'leave',
      attendance: 'attendance',
      task: 'tasks',
      it_support: 'it-support',
    };
    setActiveSection(map[category] || 'overview');
  }

  const activeCase = onboardingCases[0] || null;
  const pendingTasks = myTasks.filter((t) => t.status !== 'Completed');
  const completedTasks = myTasks.filter((t) => t.status === 'Completed');
  const activeTickets = myTickets.filter((t) => t.status !== 'Closed');
  const unreadNotifs = notifications.filter((n) => !n.is_read);

  return (
    <DashboardShell
      sections={SECTIONS}
      activeSectionId={activeSection}
      onSelectSection={setActiveSection}
      workspaceBadge="Employee Portal"
    >
      {error && (
        <div className="mb-4">
          <AlertBanner variant="error" message={error} />
        </div>
      )}

      {activeSection === 'overview' && (
        <div className="space-y-6">
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
            <div>
              <h2 className="font-display text-xl font-bold text-slate-900">
                Welcome back, {empProfile?.full_name || user?.full_name}
              </h2>
              {empProfile ? (
                <p className="text-xs text-slate-600 mt-1">
                  <span className="font-mono-data font-semibold text-violet-700">
                    {empProfile.employee_code}
                  </span>{' '}
                  &bull; {empProfile.designation} &bull;{' '}
                  {empProfile.department_name || 'Unassigned Department'}
                  {empProfile.reporting_manager_name
                    ? ` • Reports to ${empProfile.reporting_manager_name}`
                    : ''}
                </p>
              ) : (
                <p className="text-xs text-slate-500 mt-1">
                  Employee directory profile not yet linked.
                </p>
              )}
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setActiveSection('leave')}
                className="inline-flex items-center gap-1.5 rounded-xl bg-violet-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-violet-800 cursor-pointer"
              >
                <CalendarClock className="h-3.5 w-3.5" />
                Apply for Leave
              </button>
              <button
                type="button"
                onClick={() => setActiveSection('it-support')}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                Raise IT Ticket
              </button>
              <button
                type="button"
                onClick={() => setActiveSection('tasks')}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                <CheckSquare className="h-3.5 w-3.5" />
                View My Tasks
              </button>
              <button
                type="button"
                onClick={() => setActiveSection('documents')}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                <Upload className="h-3.5 w-3.5" />
                Upload Documents
              </button>
            </div>
          </div>

          {!empProfile && !loading && (
            <AlertBanner
              variant="info"
              message="Ask your HR Manager to add an employee record with your work email to unlock personal onboarding, leave balances, and attendance."
            />
          )}

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            <button
              type="button"
              onClick={() => setActiveSection('tasks')}
              className="text-left rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs hover:border-violet-300 cursor-pointer"
            >
              <div className="text-xs font-medium text-slate-500">Pending Tasks</div>
              <div className="mt-2 font-display text-2xl font-bold text-slate-900">
                {pendingTasks.length}
              </div>
            </button>
            <button
              type="button"
              onClick={() => setActiveSection('tasks')}
              className="text-left rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs hover:border-violet-300 cursor-pointer"
            >
              <div className="text-xs font-medium text-slate-500">Completed Tasks</div>
              <div className="mt-2 font-display text-2xl font-bold text-emerald-700">
                {completedTasks.length}
              </div>
            </button>
            <button
              type="button"
              onClick={() => setActiveSection('leave')}
              className="text-left rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs hover:border-violet-300 cursor-pointer"
            >
              <div className="text-xs font-medium text-slate-500">Leave Balance</div>
              <div className="mt-2 font-display text-2xl font-bold text-violet-700">
                {leaveBalance ? `${leaveBalance.annual_remaining}d` : '—'}
              </div>
            </button>
            <button
              type="button"
              onClick={() => setActiveSection('it-support')}
              className="text-left rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs hover:border-violet-300 cursor-pointer"
            >
              <div className="text-xs font-medium text-slate-500">Active IT Tickets</div>
              <div className="mt-2 font-display text-2xl font-bold text-amber-700">
                {activeTickets.length}
              </div>
            </button>
            <button
              type="button"
              onClick={() => setActiveSection('onboarding')}
              className="text-left rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs hover:border-violet-300 cursor-pointer"
            >
              <div className="text-xs font-medium text-slate-500">Onboarding Progress</div>
              <div className="mt-2 font-display text-2xl font-bold text-violet-700">
                {activeCase ? `${activeCase.progress_percent}%` : '—'}
              </div>
            </button>
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            {/* Upcoming Deadlines */}
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
              <h3 className="text-sm font-semibold text-slate-900">Upcoming Deadlines</h3>
              {pendingTasks.length === 0 ? (
                <p className="mt-3 text-sm text-slate-500">No pending task deadlines.</p>
              ) : (
                <div className="mt-3 divide-y divide-slate-100">
                  {pendingTasks.slice(0, 5).map((t) => (
                    <div key={t.id} className="py-2.5 flex items-center justify-between gap-2">
                      <div>
                        <div className="text-sm font-medium text-slate-900">{t.title}</div>
                        <div className="text-xs text-slate-500">
                          Due: <span className="font-mono-data">{t.due_date}</span> &bull;{' '}
                          {t.related_process || 'HR Task'}
                        </div>
                      </div>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-xs font-medium border ${
                          t.is_overdue
                            ? 'bg-red-50 text-red-700 border-red-200'
                            : 'bg-slate-50 text-slate-700 border-slate-200'
                        }`}
                      >
                        {t.status}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Recent Notifications */}
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-slate-900">
                  Recent Notifications ({unreadNotifs.length} unread)
                </h3>
                <button
                  type="button"
                  onClick={() => setActiveSection('notifications')}
                  className="text-xs font-semibold text-violet-700 cursor-pointer"
                >
                  View all
                </button>
              </div>
              {notifications.length === 0 ? (
                <p className="mt-3 text-sm text-slate-500">No notifications yet.</p>
              ) : (
                <div className="mt-3 divide-y divide-slate-100">
                  {notifications.slice(0, 4).map((n) => (
                    <div key={n.id} className="py-2.5">
                      <div className="text-xs font-semibold text-slate-900">{n.title}</div>
                      <div className="text-xs text-slate-500">{n.message}</div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Recent Activity */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
            <div className="flex items-center gap-2">
              <Activity className="h-4 w-4 text-violet-700" />
              <h3 className="text-sm font-semibold text-slate-900">My Recent Activity</h3>
            </div>
            {myActivity.length === 0 ? (
              <p className="mt-3 text-sm text-slate-500">No recent activity recorded yet.</p>
            ) : (
              <div className="mt-3 divide-y divide-slate-100">
                {myActivity.slice(0, 6).map((ev) => (
                  <div key={ev.id} className="py-2 flex items-center justify-between text-xs">
                    <div>
                      <span className="font-mono-data font-semibold text-violet-700">
                        {ev.activity}
                      </span>{' '}
                      <span className="text-slate-600">• {ev.process_name}</span>
                    </div>
                    <span className="font-mono-data text-slate-400">
                      {new Date(ev.timestamp).toLocaleString()}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {activeSection === 'profile' && user && organization && (
        <div className="space-y-6">
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-2xs space-y-5">
            <div>
              <h2 className="font-display text-lg font-semibold text-slate-900">
                Employment Information (HR Managed)
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Read-only employment record synchronized with HR Directory.
              </p>
            </div>
            <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
                <dt className="text-xs text-slate-500">Employee ID</dt>
                <dd className="mt-1 font-mono-data text-sm font-semibold text-slate-900">
                  {empProfile?.employee_code || 'Not Linked'}
                </dd>
              </div>
              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
                <dt className="text-xs text-slate-500">Work Email</dt>
                <dd className="mt-1 text-sm font-semibold text-slate-900">{user.email}</dd>
              </div>
              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
                <dt className="text-xs text-slate-500">Department</dt>
                <dd className="mt-1 text-sm font-semibold text-slate-900">
                  {empProfile?.department_name || 'Unassigned'}
                </dd>
              </div>
              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
                <dt className="text-xs text-slate-500">Designation</dt>
                <dd className="mt-1 text-sm font-semibold text-slate-900">
                  {empProfile?.designation || ROLE_LABELS[user.role]}
                </dd>
              </div>
              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
                <dt className="text-xs text-slate-500">Joining Date</dt>
                <dd className="mt-1 font-mono-data text-sm font-semibold text-slate-900">
                  {empProfile?.joining_date || '—'}
                </dd>
              </div>
              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
                <dt className="text-xs text-slate-500">Employment Type</dt>
                <dd className="mt-1 text-sm font-semibold text-slate-900 capitalize">
                  {empProfile ? empProfile.employment_type.replace('_', ' ') : '—'}
                </dd>
              </div>
              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
                <dt className="text-xs text-slate-500">Reporting Manager</dt>
                <dd className="mt-1 text-sm font-semibold text-slate-900">
                  {empProfile?.reporting_manager_name || '—'}
                </dd>
              </div>
              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
                <dt className="text-xs text-slate-500">Work Location</dt>
                <dd className="mt-1 text-sm font-semibold text-slate-900">
                  {empProfile?.work_location || organization.name}
                </dd>
              </div>
            </dl>
          </div>

          {empProfile && (
            <form
              onSubmit={handleSaveProfile}
              className="rounded-2xl border border-slate-200 bg-white p-6 shadow-2xs space-y-4"
            >
              <h3 className="font-display text-lg font-semibold text-slate-900">
                Personal Information (Editable)
              </h3>
              <div className="grid gap-4 sm:grid-cols-2">
                <FormField id="p-name" label="Full Name" required>
                  <input
                    id="p-name"
                    required
                    value={pFullName}
                    onChange={(e) => setPFullName(e.target.value)}
                    className={enterpriseInputClass}
                  />
                </FormField>
                <FormField id="p-email" label="Personal Email">
                  <input
                    id="p-email"
                    type="email"
                    value={pPersonalEmail}
                    onChange={(e) => setPPersonalEmail(e.target.value)}
                    className={enterpriseInputClass}
                  />
                </FormField>
                <FormField id="p-phone" label="Phone Number">
                  <input
                    id="p-phone"
                    value={pPhone}
                    onChange={(e) => setPPhone(e.target.value)}
                    className={enterpriseInputClass}
                  />
                </FormField>
                <FormField id="p-emerg" label="Emergency Contact">
                  <input
                    id="p-emerg"
                    placeholder="Name & phone number"
                    value={pEmergency}
                    onChange={(e) => setPEmergency(e.target.value)}
                    className={enterpriseInputClass}
                  />
                </FormField>
                <div className="sm:col-span-2">
                  <FormField id="p-addr" label="Address">
                    <input
                      id="p-addr"
                      value={pAddress}
                      onChange={(e) => setPAddress(e.target.value)}
                      className={enterpriseInputClass}
                    />
                  </FormField>
                </div>
              </div>
              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={savingProfile}
                  className="rounded-xl bg-violet-700 px-5 py-2 text-sm font-semibold text-white hover:bg-violet-800 disabled:opacity-60 cursor-pointer"
                >
                  {savingProfile ? 'Saving...' : 'Save Personal Info'}
                </button>
              </div>
            </form>
          )}

          <form
            onSubmit={handleChangePassword}
            className="rounded-2xl border border-slate-200 bg-white p-6 shadow-2xs space-y-4"
          >
            <div className="flex items-center gap-2">
              <KeyRound className="h-5 w-5 text-violet-700" />
              <h3 className="font-display text-lg font-semibold text-slate-900">Change Password</h3>
            </div>
            <div className="grid gap-4 sm:grid-cols-3">
              <FormField id="cp-curr" label="Current Password" required>
                <PasswordInput
                  id="cp-curr"
                  required
                  value={currPwd}
                  onChange={(e) => setCurrPwd(e.target.value)}
                />
              </FormField>
              <FormField id="cp-new" label="New Password" required>
                <PasswordInput
                  id="cp-new"
                  required
                  value={newPwd}
                  onChange={(e) => setNewPwd(e.target.value)}
                />
              </FormField>
              <FormField id="cp-conf" label="Confirm New Password" required>
                <PasswordInput
                  id="cp-conf"
                  required
                  value={confirmPwd}
                  onChange={(e) => setConfirmPwd(e.target.value)}
                />
              </FormField>
            </div>
            <div className="flex justify-end">
              <button
                type="submit"
                disabled={savingPwd}
                className="rounded-xl border border-slate-200 bg-white px-5 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-50 cursor-pointer"
              >
                {savingPwd ? 'Updating...' : 'Update Password'}
              </button>
            </div>
          </form>
        </div>
      )}

      {activeSection === 'onboarding' && (
        <div className="space-y-6">
          <div>
            <h2 className="font-display text-xl font-bold text-slate-900">My Onboarding</h2>
            <p className="text-sm text-slate-600 mt-0.5">
              Upload requested documents, complete assigned onboarding tasks, and track HR verification.
            </p>
          </div>
          {!activeCase ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
              No active onboarding case found for your account.
            </div>
          ) : (
            <div className="space-y-5">
              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-sm font-semibold text-slate-900">
                      Stage:{' '}
                      <span className="capitalize">{activeCase.stage.replace(/_/g, ' ')}</span>
                    </div>
                    <div className="text-xs text-slate-500">
                      Joining Date: {activeCase.joining_date}
                      {activeCase.coordinator_name
                        ? ` • Coordinator: ${activeCase.coordinator_name}`
                        : ''}
                    </div>
                    {activeCase.notes && (
                      <div className="text-xs text-slate-600 mt-1">HR Notes: {activeCase.notes}</div>
                    )}
                  </div>
                  <span className="font-display text-xl font-bold text-violet-700">
                    {activeCase.progress_percent}%
                  </span>
                </div>
                <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-violet-600"
                    style={{ width: `${activeCase.progress_percent}%` }}
                  />
                </div>
                <div className="flex flex-wrap gap-4 text-xs text-slate-600 pt-1">
                  <span>
                    Equipment:{' '}
                    <strong>{activeCase.equipment_allocated ? 'Allocated' : 'Pending'}</strong>
                  </span>
                  <span>
                    Training:{' '}
                    <strong>{activeCase.training_completed ? 'Completed' : 'Pending'}</strong>
                  </span>
                </div>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white shadow-2xs overflow-hidden">
                <div className="border-b border-slate-100 px-5 py-3.5 text-sm font-semibold text-slate-900">
                  Required Documents
                </div>
                {activeCase.documents.length === 0 ? (
                  <div className="px-5 py-6 text-sm text-slate-500">No documents requested yet.</div>
                ) : (
                  <div className="divide-y divide-slate-100">
                    {activeCase.documents.map((doc) => (
                      <div
                        key={doc.id}
                        className="p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
                      >
                        <div>
                          <div className="text-sm font-semibold text-slate-900">{doc.title}</div>
                          <div className="text-xs text-slate-500 mt-0.5">
                            Status:{' '}
                            <span className="font-medium capitalize">
                              {doc.status.replace(/_/g, ' ')}
                            </span>
                            {doc.due_date ? ` • Due: ${doc.due_date}` : ''}
                            {doc.file_name ? ` • File: ${doc.file_name}` : ''}
                            {doc.rejection_reason ? ` • HR Comment: ${doc.rejection_reason}` : ''}
                          </div>
                        </div>
                        {doc.status !== 'verified' && (
                          <label className="inline-flex items-center gap-1.5 rounded-xl bg-violet-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-violet-800 cursor-pointer self-start">
                            <Upload className="h-3.5 w-3.5" />
                            {doc.file_name ? 'Replace Document' : 'Upload Document'}
                            <input
                              type="file"
                              accept=".pdf,.png,.jpg,.jpeg,.doc,.docx"
                              className="hidden"
                              onChange={(e) => void handleDocUpload(doc.id, e.target.files?.[0])}
                            />
                          </label>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {activeSection === 'documents' && <EmployeeDocumentsTab />}

      {activeSection === 'leave' && (
        <div className="space-y-6">
          <div>
            <h2 className="font-display text-xl font-bold text-slate-900">Leave Management</h2>
            <p className="text-sm text-slate-600 mt-0.5">
              View live leave balances, submit requests, and track HR approval status.
            </p>
          </div>

          {leaveBalance && (
            <div className="grid gap-4 sm:grid-cols-4">
              <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
                <div className="text-xs text-slate-500">Annual Remaining</div>
                <div className="mt-1 font-display text-xl font-bold text-slate-900">
                  {leaveBalance.annual_remaining} / {leaveBalance.annual_total}d
                </div>
              </div>
              <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
                <div className="text-xs text-slate-500">Sick Remaining</div>
                <div className="mt-1 font-display text-xl font-bold text-slate-900">
                  {leaveBalance.sick_remaining} / {leaveBalance.sick_total}d
                </div>
              </div>
              <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
                <div className="text-xs text-slate-500">Casual Remaining</div>
                <div className="mt-1 font-display text-xl font-bold text-slate-900">
                  {leaveBalance.casual_remaining} / {leaveBalance.casual_total}d
                </div>
              </div>
              <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
                <div className="text-xs text-slate-500">Parental Remaining</div>
                <div className="mt-1 font-display text-xl font-bold text-slate-900">
                  {leaveBalance.parental_remaining} / {leaveBalance.parental_total}d
                </div>
              </div>
            </div>
          )}

          {empProfile && (
            <form
              onSubmit={handleApplyLeave}
              className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs grid gap-4 sm:grid-cols-4 items-end"
            >
              <FormField id="lv-type" label="Leave Type">
                <select
                  id="lv-type"
                  value={leaveType}
                  onChange={(e) => setLeaveType(e.target.value as LeaveType)}
                  className={enterpriseInputClass}
                >
                  <option value="annual">Annual Leave</option>
                  <option value="sick">Sick Leave</option>
                  <option value="casual">Casual Leave</option>
                  <option value="parental">Parental Leave</option>
                  <option value="unpaid">Unpaid Leave</option>
                </select>
              </FormField>
              <FormField id="lv-start" label="Start Date" required>
                <input
                  id="lv-start"
                  type="date"
                  required
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className={enterpriseInputClass}
                />
              </FormField>
              <FormField id="lv-end" label="End Date" required>
                <input
                  id="lv-end"
                  type="date"
                  required
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className={enterpriseInputClass}
                />
              </FormField>
              <FormField id="lv-doc" label="Supporting Doc (optional)">
                <input
                  id="lv-doc"
                  type="file"
                  accept=".pdf,.png,.jpg,.jpeg,.doc,.docx"
                  onChange={(e) => setLeaveFile(e.target.files?.[0] || null)}
                  className="text-xs text-slate-600"
                />
              </FormField>
              <div className="sm:col-span-3">
                <FormField id="lv-reason" label="Reason" required>
                  <input
                    id="lv-reason"
                    required
                    minLength={3}
                    placeholder="Reason for time off..."
                    value={leaveReason}
                    onChange={(e) => setLeaveReason(e.target.value)}
                    className={enterpriseInputClass}
                  />
                </FormField>
              </div>
              <button
                type="submit"
                disabled={submittingLeave}
                className="rounded-xl bg-violet-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-violet-800 disabled:opacity-60 cursor-pointer"
              >
                {submittingLeave ? 'Submitting...' : 'Apply Leave'}
              </button>
            </form>
          )}

          <div className="rounded-2xl border border-slate-200 bg-white shadow-2xs overflow-hidden">
            <div className="border-b border-slate-100 px-5 py-3.5 text-sm font-semibold text-slate-900">
              Leave History ({leaveRequests.length})
            </div>
            {leaveRequests.length === 0 ? (
              <div className="px-5 py-8 text-center text-sm text-slate-500">
                No leave applications submitted yet.
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {leaveRequests.map((req) => (
                  <div
                    key={req.id}
                    className="p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
                  >
                    <div>
                      <div className="text-sm font-semibold text-slate-900 capitalize">
                        {req.leave_type} Leave &bull; {req.start_date} to {req.end_date} (
                        {req.days_count}d)
                      </div>
                      <div className="text-xs text-slate-500 mt-0.5">{req.reason}</div>
                      {req.hr_comment && (
                        <div className="text-xs text-violet-700 mt-0.5">
                          HR Comment: {req.hr_comment}
                        </div>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-xs font-medium capitalize text-slate-700">
                        {req.status.replace('_', ' ')}
                      </span>
                      {(req.status === 'pending' || req.status === 'info_requested') && (
                        <button
                          type="button"
                          onClick={() => void handleCancelLeave(req)}
                          className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-2.5 py-1 text-xs font-semibold text-red-700 hover:bg-red-100 cursor-pointer"
                        >
                          <XCircle className="h-3.5 w-3.5" />
                          Cancel
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {activeSection === 'attendance' && <EmployeeAttendanceTab />}

      {activeSection === 'tasks' && (
        <div className="space-y-6">
          <div>
            <h2 className="font-display text-xl font-bold text-slate-900">My Tasks</h2>
            <p className="text-sm text-slate-600 mt-0.5">
              Centralized tasks assigned to you by HR, IT, and managers.
            </p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white shadow-2xs divide-y divide-slate-100">
            {loading ? (
              <div className="flex justify-center py-10">
                <Loader2 className="h-6 w-6 animate-spin text-violet-700" />
              </div>
            ) : myTasks.length === 0 ? (
              <div className="px-6 py-10 text-center text-sm text-slate-500">
                No tasks assigned to you.
              </div>
            ) : (
              myTasks.map((t) => (
                <div key={t.id} className="p-5 space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-semibold text-slate-900">{t.title}</span>
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-xs font-medium border ${
                            t.status === 'Completed'
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                              : t.is_overdue
                              ? 'bg-red-50 text-red-700 border-red-200'
                              : 'bg-slate-100 text-slate-700 border-slate-200'
                          }`}
                        >
                          {t.status}
                        </span>
                        <span className="rounded-full bg-violet-50 border border-violet-200 px-2 py-0.5 text-[11px] font-medium text-violet-800">
                          {t.related_process || 'HR Task'}
                        </span>
                      </div>
                      {t.description && (
                        <p className="text-xs text-slate-600 mt-1">{t.description}</p>
                      )}
                      <div className="text-xs text-slate-500 mt-1">
                        Assigned by: {t.assigned_by_name} &bull; Due:{' '}
                        <span className="font-mono-data">{t.due_date}</span> &bull; Priority:{' '}
                        {t.priority}
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => void handleAddTaskComment(t)}
                        className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                      >
                        <MessageSquare className="h-3.5 w-3.5" />
                        Comment ({t.comments?.length || 0})
                      </button>
                      {t.status !== 'Completed' && (
                        <>
                          {t.status !== 'In Progress' && t.status !== 'Under Review' && (
                            <button
                              type="button"
                              onClick={() => void handleTaskUpdate(t, 'In Progress')}
                              className="rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                            >
                              Start Task
                            </button>
                          )}
                          {t.status !== 'Under Review' && (
                            <button
                              type="button"
                              onClick={() => void handleTaskUpdate(t, 'Under Review')}
                              className="inline-flex items-center gap-1 rounded-xl bg-violet-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-violet-800 cursor-pointer"
                            >
                              <Send className="h-3.5 w-3.5" />
                              Submit for Review
                            </button>
                          )}
                          {!t.requires_hr_review && (
                            <button
                              type="button"
                              onClick={() => void handleTaskUpdate(t, 'Completed')}
                              className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 cursor-pointer"
                            >
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              Complete
                            </button>
                          )}
                        </>
                      )}
                    </div>
                  </div>
                  {t.comments && t.comments.length > 0 && (
                    <div className="rounded-xl bg-slate-50 p-3 space-y-1">
                      {t.comments.map((c) => (
                        <div key={c.id} className="text-xs text-slate-700">
                          <span className="font-semibold">{c.author_name}:</span> {c.comment}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {activeSection === 'it-support' && <EmployeeItSupportTab />}
      {activeSection === 'notifications' && (
        <HrNotificationsPanel onOpenRelated={handleOpenNotification} />
      )}
    </DashboardShell>
  );
}
