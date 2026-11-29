import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Building,
  Check,
  Copy,
  Cpu,
  GitMerge,
  KeyRound,
  LayoutDashboard,
  Loader2,
  Plus,
  Settings,
  Shield,
  Trash2,
  Users,
  UsersRound,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { ApiError } from '../../services/apiClient';
import { authService } from '../../services/authService';
import { userService } from '../../services/userService';
import { DashboardShell, type NavSectionItem } from '../../components/dashboard/DashboardShell';
import {
  MockDataNotice,
  PlaceholderSectionView,
  type PlaceholderSectionData,
} from '../../components/dashboard/PlaceholderWidgets';
import {
  AlertBanner,
  enterpriseInputClass,
  FormField,
} from '../../components/common/FormControls';
import {
  ROLE_LABELS,
  type Invitation,
  type User,
  type UserRole,
} from '../../types/auth';

const SECTIONS: NavSectionItem[] = [
  { id: 'overview', label: 'Organization Overview', icon: LayoutDashboard },
  { id: 'employees', label: 'Employees', icon: Users },
  { id: 'departments', label: 'Departments', icon: Building },
  { id: 'roles', label: 'User Roles', icon: Shield },
  { id: 'hr-processes', label: 'HR Processes', icon: UsersRound },
  { id: 'it-processes', label: 'IT Processes', icon: Cpu },
  { id: 'process-intelligence', label: 'Process Intelligence', icon: GitMerge },
  { id: 'sop-management', label: 'SOP Management', icon: Shield },
  { id: 'process-optimization', label: 'Process Optimization', icon: Cpu },
  { id: 'settings', label: 'Settings', icon: Settings },
];

const MOCK_SECTIONS: Record<string, PlaceholderSectionData> = {
  overview: {
    title: 'Organization Command Overview',
    description:
      'Executive health summary across departments, operational workflows, and governance.',
    metrics: [
      { label: 'Active Workflows Tracked', value: '12', delta: 'HR, IT & Finance (Mock)' },
      { label: 'Overall Conformance', value: '84.6%', delta: '+3.1% this quarter (Mock)' },
      { label: 'Estimated Monthly Savings', value: '190h', delta: 'From bottleneck fixes (Mock)' },
    ],
    tableTitle: 'Cross-Department Process Snapshot',
    rows: [
      {
        primary: 'Employee Onboarding Pipeline',
        secondary: 'HR + IT cross-functional handoff',
        status: '82% Conformant',
        meta: '4.1d avg',
      },
      {
        primary: 'IT Incident & Access Management',
        secondary: 'Service Desk + Security Review',
        status: '79% Conformant',
        meta: '6.4h avg',
      },
      {
        primary: 'Procure to Pay',
        secondary: 'Finance + Procurement',
        status: '91% Conformant',
        meta: '2.8d avg',
      },
    ],
  },
  departments: {
    title: 'Departments',
    description: 'Organizational units participating in process discovery.',
    metrics: [
      { label: 'Departments', value: '6', delta: 'Engineering, HR, IT, Finance, Ops, Sales (Mock)' },
      { label: 'Process Owners', value: '9', delta: 'Assigned leads (Mock)' },
      { label: 'SOP Coverage', value: '100%', delta: 'Documented baselines (Mock)' },
    ],
    tableTitle: 'Department Directory (Mock)',
    rows: [
      {
        primary: 'People Operations (HR)',
        secondary: 'Owns Onboarding, Offboarding, Leave Approvals',
        status: 'Active',
        meta: '3 SOPs',
      },
      {
        primary: 'Information Technology (IT)',
        secondary: 'Owns Incident Management, Access Provisioning',
        status: 'Active',
        meta: '4 SOPs',
      },
    ],
  },
  'hr-processes': {
    title: 'HR Processes',
    description: 'Enterprise view of HR workflow blueprints and compliance.',
    metrics: [
      { label: 'HR SOPs', value: '4', delta: 'Onboarding, Leave, Review, Exit (Mock)' },
      { label: 'Avg Onboarding Cycle', value: '4.1d', delta: 'Target 3.5d (Mock)' },
      { label: 'Open Deviations', value: '3', delta: '2 queue delays (Mock)' },
    ],
    tableTitle: 'HR Process Catalog (Mock)',
    rows: [
      {
        primary: 'Employee Onboarding',
        secondary: '8 SOP stages • 2 authorized fast paths',
        status: 'Monitored',
        meta: '82% SLA',
      },
      {
        primary: 'Leave Approval Workflow',
        secondary: '3 SOP stages • Manager + HR sync',
        status: 'Monitored',
        meta: '95% SLA',
      },
    ],
  },
  'it-processes': {
    title: 'IT Processes',
    description: 'Enterprise view of IT service delivery, incident triage, and change controls.',
    metrics: [
      { label: 'IT SOPs', value: '5', delta: 'Incident, Access, Change, Asset, Audit (Mock)' },
      { label: 'P95 Triage Wait', value: '95m', delta: 'Queue bottleneck (Mock)' },
      { label: 'Control Compliance', value: '91%', delta: 'CAB & Dual-Auth (Mock)' },
    ],
    tableTitle: 'IT Process Catalog (Mock)',
    rows: [
      {
        primary: 'IT Incident Management',
        secondary: 'Triage → Diagnosis → Mitigation → Postmortem',
        status: 'Monitored',
        meta: '79% SLA',
      },
      {
        primary: 'Production Access Provisioning',
        secondary: 'Mandatory security approval gate',
        status: 'Monitored',
        meta: '96% SLA',
      },
    ],
  },
  'process-intelligence': {
    title: 'Enterprise Process Intelligence',
    description:
      'Placeholder hub for cross-organization workflow mining, conformance audits, and change blast-radius analysis.',
    metrics: [
      { label: 'Events Analyzed', value: '18,420', delta: 'Last 30 days (Mock)' },
      { label: 'Harmful Deviations', value: '11', delta: 'Missing control / rework (Mock)' },
      { label: 'Beneficial Fast Paths', value: '4', delta: 'Candidate SOP promotions (Mock)' },
    ],
    tableTitle: 'Organization-Wide Recommendations (Mock)',
    rows: [
      {
        primary: 'Parallelize IT Provisioning & HR Orientation',
        secondary: 'Projected -26% onboarding cycle time',
        status: 'High Impact',
        meta: '~110h/mo saved',
      },
      {
        primary: 'Automate L1 IT Access Triage Rules',
        secondary: 'Eliminates L1 ↔ L2 bounce loops',
        status: 'Recommended',
        meta: '~80h/mo saved',
      },
    ],
  },
};

export function AdminDashboard() {
  const { organization, notifySuccess } = useAuth();
  const navigate = useNavigate();
  const [activeSection, setActiveSection] = useState('overview');

  // Real invitation & member management for Organization Admin
  const [invitations, setInvitations] = useState<Invitation[]>([]);
  const [members, setMembers] = useState<User[]>([]);
  const [isLoadingAdminData, setIsLoadingAdminData] = useState(false);
  const [adminError, setAdminError] = useState<string | null>(null);

  const [inviteRole, setInviteRole] = useState<UserRole>('employee');
  const [invitedEmail, setInvitedEmail] = useState('');
  const [maxUses, setMaxUses] = useState(1);
  const [isCreatingInvite, setIsCreatingInvite] = useState(false);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  const loadAdminResources = useCallback(async () => {
    setIsLoadingAdminData(true);
    setAdminError(null);
    try {
      const [invList, memberList] = await Promise.all([
        authService.listInvitations(),
        authService.listOrganizationMembers(),
      ]);
      setInvitations(invList);
      setMembers(memberList);
    } catch (err) {
      setAdminError(
        err instanceof ApiError
          ? err.message
          : 'Failed to load organization roles and members.'
      );
    } finally {
      setIsLoadingAdminData(false);
    }
  }, []);

  useEffect(() => {
    if (activeSection === 'roles' || activeSection === 'employees') {
      void loadAdminResources();
    }
  }, [activeSection, loadAdminResources]);

  async function handleCreateInvite(event: FormEvent) {
    event.preventDefault();
    setAdminError(null);
    setIsCreatingInvite(true);
    try {
      const created = await authService.createInvitation({
        role: inviteRole,
        invited_email: invitedEmail.trim() || null,
        max_uses: maxUses,
        expires_in_days: 7,
      });
      setInvitations((prev) => [created, ...prev]);
      setInvitedEmail('');
      notifySuccess(`Invitation ${created.code} created for ${ROLE_LABELS[created.role]}.`);
    } catch (err) {
      setAdminError(
        err instanceof ApiError ? err.message : 'Could not create invitation.'
      );
    } finally {
      setIsCreatingInvite(false);
    }
  }

  async function handleRevokeInvite(invitationId: string) {
    setAdminError(null);
    try {
      await authService.revokeInvitation(invitationId);
      setInvitations((prev) =>
        prev.map((inv) =>
          inv.id === invitationId ? { ...inv, status: 'revoked' } : inv
        )
      );
      notifySuccess('Invitation revoked.');
    } catch (err) {
      setAdminError(
        err instanceof ApiError ? err.message : 'Could not revoke invitation.'
      );
    }
  }

  function handleCopyCode(code: string) {
    void navigator.clipboard?.writeText(code);
    setCopiedCode(code);
    window.setTimeout(() => setCopiedCode(null), 2000);
  }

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
      workspaceBadge="Organization Admin Console"
    >
      {activeSection === 'roles' ? (
        <div className="space-y-6">
          {adminError && <AlertBanner variant="error" message={adminError} />}

          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-2xs">
            <div className="flex items-center gap-2.5">
              <KeyRound className="h-5 w-5 text-violet-700" />
              <h2 className="font-display text-lg font-semibold text-slate-900">
                User Roles &amp; Invitation Codes
              </h2>
            </div>
            <p className="mt-1 text-sm text-slate-600">
              Generate organization-scoped invitation codes to onboard Employees, HR
              Managers, or IT Managers. Roles are enforced server-side from the invitation.
            </p>

            <form
              onSubmit={handleCreateInvite}
              className="mt-5 grid gap-4 sm:grid-cols-4 items-end"
            >
              <FormField id="inv-role" label="Assigned role">
                <select
                  id="inv-role"
                  value={inviteRole}
                  onChange={(e) => setInviteRole(e.target.value as UserRole)}
                  className={enterpriseInputClass}
                >
                  <option value="employee">Employee</option>
                  <option value="hr_manager">HR Manager</option>
                  <option value="it_manager">IT Manager</option>
                  <option value="org_admin">Organization Admin</option>
                </select>
              </FormField>

              <FormField id="inv-email" label="Restrict to email (optional)">
                <input
                  id="inv-email"
                  type="email"
                  placeholder="anyone@company.com"
                  value={invitedEmail}
                  onChange={(e) => setInvitedEmail(e.target.value)}
                  className={enterpriseInputClass}
                />
              </FormField>

              <FormField id="inv-uses" label="Max uses">
                <input
                  id="inv-uses"
                  type="number"
                  min={1}
                  max={50}
                  value={maxUses}
                  onChange={(e) => setMaxUses(Number(e.target.value) || 1)}
                  className={enterpriseInputClass}
                />
              </FormField>

              <button
                type="submit"
                disabled={isCreatingInvite}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-violet-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-violet-800 disabled:opacity-60 transition cursor-pointer"
              >
                {isCreatingInvite ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Plus className="h-4 w-4" />
                )}
                Generate Code
              </button>
            </form>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white shadow-2xs overflow-hidden">
            <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
              <h3 className="text-sm font-semibold text-slate-900">
                Organization Invitations ({invitations.length})
              </h3>
              {isLoadingAdminData && (
                <Loader2 className="h-4 w-4 animate-spin text-violet-700" />
              )}
            </div>

            {invitations.length === 0 ? (
              <div className="px-6 py-8 text-center text-sm text-slate-500">
                No invitation codes created yet. Generate one above to invite team members.
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {invitations.map((inv) => (
                  <div
                    key={inv.id}
                    className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 px-6 py-3.5"
                  >
                    <div>
                      <div className="flex items-center gap-2.5">
                        <span className="font-mono-data text-sm font-semibold text-slate-900">
                          {inv.code}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleCopyCode(inv.code)}
                          className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-medium text-slate-700 hover:bg-slate-100 cursor-pointer"
                        >
                          {copiedCode === inv.code ? (
                            <>
                              <Check className="h-3 w-3 text-emerald-600" />
                              Copied
                            </>
                          ) : (
                            <>
                              <Copy className="h-3 w-3" />
                              Copy
                            </>
                          )}
                        </button>
                        <span className="rounded-full bg-violet-50 border border-violet-200 px-2.5 py-0.5 text-xs font-medium text-violet-800">
                          {ROLE_LABELS[inv.role]}
                        </span>
                      </div>
                      <div className="mt-1 text-xs text-slate-500">
                        Uses: {inv.uses_count}/{inv.max_uses} &bull;{' '}
                        {inv.invited_email ? `Restricted to ${inv.invited_email}` : 'Open to any work email'}
                      </div>
                    </div>

                    <div className="flex items-center gap-2.5">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-xs font-medium capitalize ${
                          inv.status === 'active'
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                            : 'bg-slate-100 text-slate-600 border border-slate-200'
                        }`}
                      >
                        {inv.status}
                      </span>
                      {inv.status === 'active' && (
                        <button
                          type="button"
                          onClick={() => handleRevokeInvite(inv.id)}
                          aria-label={`Revoke invitation ${inv.code}`}
                          className="rounded-lg border border-slate-200 p-1.5 text-slate-500 hover:text-red-600 hover:border-red-200 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      ) : activeSection === 'employees' ? (
        <div className="space-y-6">
          {adminError && <AlertBanner variant="error" message={adminError} />}
          <div className="rounded-2xl border border-slate-200 bg-white shadow-2xs overflow-hidden">
            <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
              <div>
                <h2 className="font-display text-lg font-semibold text-slate-900">
                  Organization Members ({members.length})
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Scoped strictly to {organization?.name} via organization ID isolation.
                </p>
              </div>
              {isLoadingAdminData && (
                <Loader2 className="h-4 w-4 animate-spin text-violet-700" />
              )}
            </div>
            <div className="divide-y divide-slate-100">
              {members.map((member) => (
                <div
                  key={member.id}
                  className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 px-6 py-3.5"
                >
                  <div>
                    <div className="text-sm font-semibold text-slate-900">
                      {member.full_name}
                    </div>
                    <div className="text-xs text-slate-500">{member.email}</div>
                  </div>
                  <div className="flex items-center gap-2.5">
                    <span className="rounded-full border border-violet-200 bg-violet-50 px-2.5 py-0.5 text-xs font-medium text-violet-800">
                      {ROLE_LABELS[member.role]}
                    </span>
                    <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-700">
                      {member.is_active ? 'Active' : 'Inactive'}
                    </span>
                    {/* Role change dropdown */}
                    <select
                      value={member.role}
                      onChange={async (e) => {
                        const newRole = e.target.value as UserRole;
                        try {
                          await userService.updateMember(member.id, { role: newRole });
                          setMembers((prev) =>
                            prev.map((m) => (m.id === member.id ? { ...m, role: newRole } : m))
                          );
                          notifySuccess(`Updated role for ${member.full_name}`);
                        } catch (err) {
                          setAdminError(err instanceof ApiError ? err.message : 'Failed to update role');
                        }
                      }}
                      className={enterpriseInputClass}
                    >
                      <option value="employee">Employee</option>
                      <option value="hr_manager">HR Manager</option>
                      <option value="it_manager">IT Manager</option>
                      <option value="org_admin">Org Admin</option>
                    </select>
                    {/* Active toggle button */}
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          const newActive = !member.is_active;
                          await userService.updateMember(member.id, { is_active: newActive });
                          setMembers((prev) =>
                            prev.map((m) => (m.id === member.id ? { ...m, is_active: newActive } : m))
                          );
                          notifySuccess(`Set ${member.full_name} ${newActive ? 'active' : 'inactive'}`);
                        } catch (err) {
                          setAdminError(err instanceof ApiError ? err.message : 'Failed to update status');
                        }
                      }}
                      className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-xs text-slate-700 hover:bg-slate-100"
                    >
                      {member.is_active ? 'Deactivate' : 'Activate'}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      ) : activeSection === 'settings' && organization ? (
        <div className="space-y-6">
          <MockDataNotice text="Organization metadata below reflects your registered tenant; configuration toggles are Phase 1 placeholders." />
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-2xs space-y-5">
            <h2 className="font-display text-lg font-semibold text-slate-900">
              Organization Settings
            </h2>
            <dl className="grid gap-4 sm:grid-cols-2">
              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
                <dt className="text-xs font-medium text-slate-500">Organization Name</dt>
                <dd className="mt-1 text-sm font-semibold text-slate-900">
                  {organization.name}
                </dd>
              </div>
              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
                <dt className="text-xs font-medium text-slate-500">Tenant Slug</dt>
                <dd className="mt-1 font-mono-data text-sm font-semibold text-slate-900">
                  {organization.slug}
                </dd>
              </div>
              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
                <dt className="text-xs font-medium text-slate-500">Industry</dt>
                <dd className="mt-1 text-sm font-semibold text-slate-900">
                  {organization.industry}
                </dd>
              </div>
              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
                <dt className="text-xs font-medium text-slate-500">Organization Size</dt>
                <dd className="mt-1 text-sm font-semibold text-slate-900">
                  {organization.size} employees
                </dd>
              </div>
            </dl>
          </div>
        </div>
      ) : (
        <PlaceholderSectionView
          data={MOCK_SECTIONS[activeSection] || MOCK_SECTIONS.overview}
        />
      )}
    </DashboardShell>
  );
}
