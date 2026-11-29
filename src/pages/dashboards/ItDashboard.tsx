import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  BarChart3,
  CheckCircle2,
  GitMerge,
  Inbox,
  LayoutDashboard,
  Loader2,
  MessageSquare,
  RefreshCw,
  TicketCheck,
  UserCheck,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { ApiError } from '../../services/apiClient';
import { itService } from '../../services/itService';
import { DashboardShell, type NavSectionItem } from '../../components/dashboard/DashboardShell';
import {
  PlaceholderSectionView,
  type PlaceholderSectionData,
} from '../../components/dashboard/PlaceholderWidgets';
import { AlertBanner } from '../../components/common/FormControls';
import type { ItTicket, TicketStatus } from '../../types/it';

const SECTIONS: NavSectionItem[] = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'all-tickets', label: 'All Tickets', icon: Inbox },
  { id: 'assigned-tickets', label: 'Assigned Tickets', icon: TicketCheck },
  { id: 'incidents', label: 'Incident Management', icon: AlertTriangle },
  { id: 'it-analytics', label: 'IT Analytics', icon: BarChart3 },
  { id: 'process-intelligence', label: 'Process Intelligence', icon: GitMerge },
  { id: 'sop-management', label: 'SOP Management', icon: CheckCircle2 },
  { id: 'process-optimization', label: 'Process Optimization', icon: BarChart3 },
];

const MOCK_SECTIONS: Record<string, PlaceholderSectionData> = {
  incidents: {
    title: 'Incident Management',
    description: 'Major incident coordination, blast-radius tracking, and postmortem actions.',
    metrics: [
      { label: 'Active Incidents', value: '2', delta: '0 Sev-1 (Mock)' },
      { label: 'MTTR (30d)', value: '48m', delta: '-14m vs baseline (Mock)' },
      { label: 'Open Postmortems', value: '1', delta: 'Due Friday (Mock)' },
    ],
    tableTitle: 'Incident Register',
    rows: [
      {
        primary: 'INC-2041 • Identity Gateway Latency Spike',
        secondary: 'Mitigation in progress • 0% data loss',
        status: 'Mitigating',
        meta: 'Sev-2',
      },
    ],
  },
  'it-analytics': {
    title: 'IT Analytics',
    description: 'Ticket inflow, handoff friction, and resolution time distribution.',
    metrics: [
      { label: 'First Contact Resolution', value: '68%', delta: '+5% MoM (Mock)' },
      { label: 'Reassignment Hops', value: '1.7', delta: 'Target < 1.5 (Mock)' },
      { label: 'P95 Resolution Time', value: '11.2h', delta: 'Within SLA (Mock)' },
    ],
    tableTitle: 'Category Breakdown',
    rows: [
      {
        primary: 'Identity & Access Management',
        secondary: '41% of monthly ticket volume',
        status: 'High Volume',
        meta: '2.4h avg',
      },
    ],
  },
  'process-intelligence': {
    title: 'IT Process Intelligence',
    description:
      'Placeholder entry point for IT incident reconstruction, ping-pong detection, and dependency blast radius.',
    metrics: [
      { label: 'Rework Loops', value: '9%', delta: 'L1 ↔ L2 bounce (Mock)' },
      { label: 'Avg Triage Wait', value: '42m', delta: 'Target < 30m (Mock)' },
      { label: 'SOP Conformance', value: '86%', delta: 'ITIL Incident Flow (Mock)' },
    ],
    tableTitle: 'Detected IT Process Variants (Mock)',
    rows: [
      {
        primary: 'Variant V4: Bypassed Security Approval on Prod Role',
        secondary: 'Missing mandatory CAB/Security check',
        status: 'Harmful',
        meta: '2 cases',
      },
    ],
  },
};

export function ItDashboard() {
  const { user, notifySuccess } = useAuth();
  const navigate = useNavigate();
  const [activeSection, setActiveSection] = useState('overview');
  const [tickets, setTickets] = useState<ItTicket[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadTickets = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const list = await itService.listOrgTickets();
      setTickets(list);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to load IT tickets.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadTickets();
  }, [loadTickets]);

  async function handleAssignToMe(ticket: ItTicket) {
    setError(null);
    try {
      await itService.assignTicket(ticket.id);
      notifySuccess(`Ticket ${ticket.ticket_code} assigned to you.`);
      await loadTickets();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not assign ticket.');
    }
  }

  async function handleStatusChange(ticket: ItTicket, newStatus: TicketStatus) {
    let resolutionNotes: string | undefined;
    if (newStatus === 'Resolved') {
      const input = window.prompt('Enter resolution notes:');
      if (input === null) return;
      resolutionNotes = input.trim() || undefined;
    }
    setError(null);
    try {
      await itService.updateTicket(ticket.id, {
        status: newStatus,
        resolution_notes: resolutionNotes,
      });
      notifySuccess(`Ticket ${ticket.ticket_code} updated to ${newStatus}.`);
      await loadTickets();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not update ticket.');
    }
  }

  async function handleAddComment(ticket: ItTicket) {
    const text = window.prompt(`Add IT comment to ${ticket.ticket_code}:`);
    if (!text || !text.trim()) return;
    setError(null);
    try {
      await itService.addComment(ticket.id, text.trim());
      notifySuccess('Comment added.');
      await loadTickets();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not add comment.');
    }
  }

  const openCount = tickets.filter((t) => t.status === 'Open').length;
  const inProgressCount = tickets.filter(
    (t) => t.status === 'Assigned' || t.status === 'In Progress'
  ).length;
  const resolvedCount = tickets.filter(
    (t) => t.status === 'Resolved' || t.status === 'Closed'
  ).length;
  const assignedToMe = tickets.filter((t) => t.assigned_to_user_id === user?.id);

  function renderTicketList(list: ItTicket[], emptyText: string) {
    if (loading) {
      return (
        <div className="flex justify-center py-12">
          <Loader2 className="h-6 w-6 animate-spin text-violet-700" />
        </div>
      );
    }
    if (list.length === 0) {
      return (
        <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
          {emptyText}
        </div>
      );
    }
    return (
      <div className="rounded-2xl border border-slate-200 bg-white shadow-2xs divide-y divide-slate-100">
        {list.map((t) => (
          <div key={t.id} className="p-5 space-y-3">
            <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono-data text-xs font-semibold text-violet-700">
                    {t.ticket_code}
                  </span>
                  <span className="text-sm font-semibold text-slate-900">{t.title}</span>
                  <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-medium text-slate-700">
                    {t.category}
                  </span>
                  <span className="rounded-full bg-violet-50 border border-violet-200 px-2.5 py-0.5 text-[11px] font-medium text-violet-800">
                    {t.status}
                  </span>
                </div>
                <p className="text-xs text-slate-600 mt-1">{t.description}</p>
                <div className="text-xs text-slate-500 mt-1">
                  Requester: <strong>{t.created_by_name}</strong> ({t.created_by_email}) &bull;
                  Priority: <strong className="capitalize">{t.priority}</strong>
                  {t.assigned_to_name ? ` • Assigned to: ${t.assigned_to_name}` : ''}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {!t.assigned_to_user_id && (
                  <button
                    type="button"
                    onClick={() => void handleAssignToMe(t)}
                    className="inline-flex items-center gap-1 rounded-xl border border-violet-200 bg-violet-50 px-3 py-1.5 text-xs font-semibold text-violet-800 hover:bg-violet-100 cursor-pointer"
                  >
                    <UserCheck className="h-3.5 w-3.5" />
                    Assign to Me
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => void handleAddComment(t)}
                  className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  <MessageSquare className="h-3.5 w-3.5" />
                  Comment ({t.comments.length})
                </button>
                <select
                  value={t.status}
                  onChange={(e) => void handleStatusChange(t, e.target.value as TicketStatus)}
                  className="rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-700"
                  aria-label="Ticket status"
                >
                  <option value="Open">Open</option>
                  <option value="Assigned">Assigned</option>
                  <option value="In Progress">In Progress</option>
                  <option value="Resolved">Resolved</option>
                  <option value="Closed">Closed</option>
                </select>
                {t.status !== 'Resolved' && t.status !== 'Closed' && (
                  <button
                    type="button"
                    onClick={() => void handleStatusChange(t, 'Resolved')}
                    className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 cursor-pointer"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Resolve
                  </button>
                )}
              </div>
            </div>
            {t.comments.length > 0 && (
              <div className="rounded-xl bg-slate-50 p-3 space-y-1">
                {t.comments.map((c) => (
                  <div key={c.id} className="text-xs text-slate-700">
                    <span className="font-semibold">{c.author_name}:</span> {c.comment}
                  </div>
                ))}
              </div>
            )}
          </div>
        ))}
      </div>
    );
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
      workspaceBadge="IT Operations Workspace"
    >
      {error && (
        <div className="mb-4">
          <AlertBanner variant="error" message={error} />
        </div>
      )}

      {activeSection === 'overview' && (
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-display text-xl font-bold text-slate-900">
                IT Operations Overview
              </h2>
              <p className="text-sm text-slate-600 mt-0.5">
                Live organization IT ticket queue synchronized with the Employee Portal.
              </p>
            </div>
            <button
              type="button"
              onClick={() => void loadTickets()}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </button>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
              <div className="text-xs text-slate-500">Open Tickets</div>
              <div className="mt-2 font-display text-2xl font-bold text-amber-700">{openCount}</div>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
              <div className="text-xs text-slate-500">Assigned / In Progress</div>
              <div className="mt-2 font-display text-2xl font-bold text-violet-700">
                {inProgressCount}
              </div>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
              <div className="text-xs text-slate-500">Resolved / Closed</div>
              <div className="mt-2 font-display text-2xl font-bold text-emerald-700">
                {resolvedCount}
              </div>
            </div>
          </div>

          {renderTicketList(tickets.slice(0, 8), 'No IT tickets submitted yet.')}
        </div>
      )}

      {activeSection === 'all-tickets' && (
        <div className="space-y-6">
          <div>
            <h2 className="font-display text-xl font-bold text-slate-900">
              All Organization Tickets ({tickets.length})
            </h2>
          </div>
          {renderTicketList(tickets, 'No IT tickets in your organization.')}
        </div>
      )}

      {activeSection === 'assigned-tickets' && (
        <div className="space-y-6">
          <div>
            <h2 className="font-display text-xl font-bold text-slate-900">
              Assigned to Me ({assignedToMe.length})
            </h2>
          </div>
          {renderTicketList(assignedToMe, 'No tickets assigned to you yet.')}
        </div>
      )}

      {activeSection !== 'overview' &&
        activeSection !== 'all-tickets' &&
        activeSection !== 'assigned-tickets' && (
          <PlaceholderSectionView
            data={MOCK_SECTIONS[activeSection] || MOCK_SECTIONS.incidents}
          />
        )}
    </DashboardShell>
  );
}
