import { useCallback, useEffect, useState } from 'react';
import { Loader2, RefreshCw } from 'lucide-react';
import { hrService } from '../../services/hrService';
import { ApiError } from '../../services/apiClient';
import { AlertBanner } from '../common/FormControls';
import type { HrAnalytics } from '../../types/hr';

export function HrAnalyticsTab() {
  const [data, setData] = useState<HrAnalytics | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await hrService.getAnalytics();
      setData(res);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to load HR analytics.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  if (loading && !data) {
    return (
      <div className="flex justify-center py-16">
        <Loader2 className="h-6 w-6 animate-spin text-violet-700" />
      </div>
    );
  }

  if (error) return <AlertBanner variant="error" message={error} />;
  if (!data) return null;

  const maxJoin = Math.max(1, ...data.joining_trends.map((m) => m.count));

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="font-display text-xl font-bold text-slate-900">HR Analytics</h2>
          <p className="text-sm text-slate-600 mt-0.5">
            Real-time workforce, onboarding velocity, leave, and task completion analytics.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void load()}
          className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
          <div className="text-xs font-medium text-slate-500">Onboarding Completion Rate</div>
          <div className="mt-2 font-display text-2xl font-bold text-violet-700">
            {data.onboarding_completion_rate}%
          </div>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
          <div className="text-xs font-medium text-slate-500">Avg Onboarding Duration</div>
          <div className="mt-2 font-display text-2xl font-bold text-slate-900">
            {data.avg_onboarding_duration_days}d
          </div>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
          <div className="text-xs font-medium text-slate-500">Pending Doc Verification</div>
          <div className="mt-2 font-display text-2xl font-bold text-amber-700">
            {data.pending_document_verification}
          </div>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
          <div className="text-xs font-medium text-slate-500">HR Task Completion Rate</div>
          <div className="mt-2 font-display text-2xl font-bold text-emerald-700">
            {data.task_completion_rate}%
          </div>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
          <h3 className="text-sm font-semibold text-slate-900">Employee Status Distribution</h3>
          {data.employee_distribution.length === 0 ? (
            <p className="mt-4 text-sm text-slate-500">No employee data available.</p>
          ) : (
            <div className="mt-4 space-y-2.5">
              {data.employee_distribution.map((row) => (
                <div key={row.status} className="flex items-center justify-between text-sm">
                  <span className="capitalize text-slate-700">{row.status.replace('_', ' ')}</span>
                  <span className="font-mono-data font-semibold text-slate-900">{row.count}</span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
          <h3 className="text-sm font-semibold text-slate-900">Monthly Joining Trends</h3>
          {data.joining_trends.length === 0 ? (
            <p className="mt-4 text-sm text-slate-500">No joining trend data available.</p>
          ) : (
            <div className="mt-4 space-y-2.5">
              {data.joining_trends.map((m) => (
                <div key={m.month}>
                  <div className="flex justify-between text-xs text-slate-700 mb-1">
                    <span className="font-mono-data">{m.month}</span>
                    <span className="font-semibold">{m.count}</span>
                  </div>
                  <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-violet-600"
                      style={{ width: `${Math.round((m.count / maxJoin) * 100)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
          <h3 className="text-sm font-semibold text-slate-900">Department Headcount</h3>
          {data.department_statistics.length === 0 ? (
            <p className="mt-4 text-sm text-slate-500">No department data available.</p>
          ) : (
            <div className="mt-4 space-y-2 text-sm">
              {data.department_statistics.map((d) => (
                <div key={d.department} className="flex items-center justify-between">
                  <span className="text-slate-700">{d.department}</span>
                  <span className="font-mono-data text-xs text-slate-600">
                    {d.active} active / {d.employees} total
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
          <h3 className="text-sm font-semibold text-slate-900">Leave &amp; Overdue Task Breakdown</h3>
          {data.leave_statistics.length === 0 && data.overdue_task_trends.length === 0 ? (
            <p className="mt-4 text-sm text-slate-500">No leave or overdue task data yet.</p>
          ) : (
            <div className="mt-4 space-y-2 text-xs">
              {data.leave_statistics.map((l, idx) => (
                <div key={idx} className="flex items-center justify-between text-slate-700">
                  <span className="capitalize">
                    Leave • {l.leave_type} ({l.status})
                  </span>
                  <span className="font-mono-data font-semibold">{l.count}</span>
                </div>
              ))}
              {data.overdue_task_trends.map((o) => (
                <div key={o.priority} className="flex items-center justify-between text-red-700">
                  <span className="capitalize">Overdue Tasks ({o.priority})</span>
                  <span className="font-mono-data font-semibold">{o.count}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
