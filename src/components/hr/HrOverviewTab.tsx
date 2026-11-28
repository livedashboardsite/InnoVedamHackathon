import { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  CalendarClock,
  ClipboardCheck,
  FileCheck2,
  Loader2,
  RefreshCw,
  UserPlus,
  Users,
} from 'lucide-react';
import { hrService } from '../../services/hrService';
import { ApiError } from '../../services/apiClient';
import { AlertBanner } from '../common/FormControls';
import type { HrOverview } from '../../types/hr';

interface HrOverviewTabProps {
  onNavigate?: (section: string) => void;
}

export function HrOverviewTab({ onNavigate }: HrOverviewTabProps) {
  const [data, setData] = useState<HrOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await hrService.getOverview();
      setData(res);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to load HR overview.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  if (loading && !data) {
    return (
      <div className="flex items-center justify-center py-16">
        <Loader2 className="h-6 w-6 animate-spin text-violet-700" />
      </div>
    );
  }

  if (error) {
    return <AlertBanner variant="error" message={error} />;
  }

  if (!data) return null;

  const cards = [
    { label: 'Total Employees', value: data.total_employees, icon: Users, tone: 'text-slate-900', section: 'directory' },
    { label: 'Active Employees', value: data.active_employees, icon: Users, tone: 'text-emerald-700', section: 'directory' },
    { label: 'New Joiners (30d)', value: data.new_joiners_30d, icon: UserPlus, tone: 'text-violet-700', section: 'directory' },
    { label: 'Ongoing Onboarding', value: data.ongoing_onboarding, icon: ClipboardCheck, tone: 'text-violet-700', section: 'onboarding' },
    { label: 'Pending Doc Verification', value: data.pending_document_verification, icon: FileCheck2, tone: 'text-amber-700', section: 'onboarding' },
    { label: 'Pending Leave Approvals', value: data.pending_leave_approvals, icon: CalendarClock, tone: 'text-amber-700', section: 'leave-requests' },
    { label: 'Overdue HR Tasks', value: data.overdue_hr_tasks, icon: AlertTriangle, tone: data.overdue_hr_tasks > 0 ? 'text-red-600' : 'text-slate-900', section: 'tasks' },
  ];

  const maxDept = Math.max(1, ...data.department_distribution.map((d) => d.count));
  const maxStage = Math.max(1, ...data.onboarding_progress_summary.map((s) => s.count));

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="font-display text-xl font-bold text-slate-900">HR Operations Overview</h2>
          <p className="text-sm text-slate-600 mt-0.5">
            Live workforce, onboarding, leave, and task metrics computed from MongoDB.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void load()}
          className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer self-start"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {cards.map((c) => {
          const Icon = c.icon;
          return (
            <button
              key={c.label}
              type="button"
              onClick={() => onNavigate?.(c.section)}
              className="text-left rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs hover:border-violet-300 transition cursor-pointer"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-500">{c.label}</span>
                <Icon className="h-4 w-4 text-violet-600" />
              </div>
              <div className={`mt-2 font-display text-2xl font-bold ${c.tone}`}>{c.value}</div>
            </button>
          );
        })}
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Department Distribution */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
          <h3 className="text-sm font-semibold text-slate-900">Department Distribution</h3>
          {data.department_distribution.length === 0 ? (
            <p className="mt-4 text-sm text-slate-500">No active employees recorded yet.</p>
          ) : (
            <div className="mt-4 space-y-3">
              {data.department_distribution.map((item) => (
                <div key={item.department}>
                  <div className="flex justify-between text-xs font-medium text-slate-700 mb-1">
                    <span>{item.department}</span>
                    <span>{item.count}</span>
                  </div>
                  <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-violet-600"
                      style={{ width: `${Math.round((item.count / maxDept) * 100)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Onboarding Progress Chart */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
          <h3 className="text-sm font-semibold text-slate-900">Onboarding Pipeline Stages</h3>
          {data.onboarding_progress_summary.length === 0 ? (
            <p className="mt-4 text-sm text-slate-500">No onboarding cases created yet.</p>
          ) : (
            <div className="mt-4 space-y-3">
              {data.onboarding_progress_summary.map((item) => (
                <div key={item.stage}>
                  <div className="flex justify-between text-xs font-medium text-slate-700 mb-1">
                    <span className="capitalize">{item.stage.replace(/_/g, ' ')}</span>
                    <span>{item.count}</span>
                  </div>
                  <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-emerald-600"
                      style={{ width: `${Math.round((item.count / maxStage) * 100)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Pending Leave Approvals */}
        <div className="rounded-2xl border border-slate-200 bg-white shadow-2xs overflow-hidden">
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3.5">
            <h3 className="text-sm font-semibold text-slate-900">Pending Leave Approvals</h3>
            <button
              type="button"
              onClick={() => onNavigate?.('leave-requests')}
              className="text-xs font-semibold text-violet-700 hover:text-violet-800 cursor-pointer"
            >
              View all
            </button>
          </div>
          {data.pending_leave_requests.length === 0 ? (
            <div className="px-5 py-6 text-sm text-slate-500">No pending leave requests.</div>
          ) : (
            <div className="divide-y divide-slate-100">
              {data.pending_leave_requests.map((lr) => (
                <div key={lr.id} className="px-5 py-3 flex items-center justify-between gap-3">
                  <div>
                    <div className="text-sm font-semibold text-slate-900">{lr.employee_name}</div>
                    <div className="text-xs text-slate-500">
                      {lr.start_date} to {lr.end_date} ({lr.days_count}d) &bull; {lr.leave_type}
                    </div>
                  </div>
                  <span className="rounded-full bg-amber-50 border border-amber-200 px-2.5 py-0.5 text-xs font-medium text-amber-800 capitalize">
                    {lr.status.replace('_', ' ')}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Upcoming Joining Dates */}
        <div className="rounded-2xl border border-slate-200 bg-white shadow-2xs overflow-hidden">
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3.5">
            <h3 className="text-sm font-semibold text-slate-900">Upcoming Joining Dates</h3>
          </div>
          {data.upcoming_joiners.length === 0 ? (
            <div className="px-5 py-6 text-sm text-slate-500">No upcoming joiners scheduled.</div>
          ) : (
            <div className="divide-y divide-slate-100">
              {data.upcoming_joiners.map((emp) => (
                <div key={emp.id} className="px-5 py-3 flex items-center justify-between gap-3">
                  <div>
                    <div className="text-sm font-semibold text-slate-900">{emp.full_name}</div>
                    <div className="text-xs text-slate-500">
                      {emp.designation} {emp.department_name ? `• ${emp.department_name}` : ''}
                    </div>
                  </div>
                  <span className="font-mono-data text-xs font-semibold text-violet-700">
                    {emp.joining_date}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Recent HR Activity */}
      <div className="rounded-2xl border border-slate-200 bg-white shadow-2xs overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3.5">
          <div className="flex items-center gap-2">
            <Activity className="h-4 w-4 text-violet-700" />
            <h3 className="text-sm font-semibold text-slate-900">Recent HR Activity (Central Event Log)</h3>
          </div>
          <button
            type="button"
            onClick={() => onNavigate?.('events')}
            className="text-xs font-semibold text-violet-700 hover:text-violet-800 cursor-pointer"
          >
            Inspect event log
          </button>
        </div>
        {data.recent_activity.length === 0 ? (
          <div className="px-5 py-6 text-sm text-slate-500">
            No HR events logged yet. Create a department or employee to start generating process events.
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {data.recent_activity.slice(0, 8).map((ev) => (
              <div key={ev.id} className="px-5 py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1">
                <div>
                  <span className="font-mono-data text-xs font-semibold text-violet-700">
                    {ev.activity}
                  </span>
                  <span className="mx-2 text-slate-300">&bull;</span>
                  <span className="text-xs font-medium text-slate-700">{ev.process_name}</span>
                  <div className="text-xs text-slate-500">Actor: {ev.resource} &bull; Dept: {ev.department}</div>
                </div>
                <div className="text-xs text-slate-400 font-mono-data">
                  {new Date(ev.timestamp).toLocaleString()}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
