import { useCallback, useEffect, useState } from 'react';
import { Activity, Loader2, RefreshCw } from 'lucide-react';
import { hrService } from '../../services/hrService';
import { ApiError } from '../../services/apiClient';
import { AlertBanner, enterpriseInputClass } from '../common/FormControls';
import type { HrEventLog } from '../../types/hr';

export function HrEventsTab() {
  const [events, setEvents] = useState<HrEventLog[]>([]);
  const [processFilter, setProcessFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const list = await hrService.listEvents({
        process_name: processFilter || undefined,
        limit: 100,
      });
      setEvents(list);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to load central event logs.');
    } finally {
      setLoading(false);
    }
  }, [processFilter]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="font-display text-xl font-bold text-slate-900">
            Central Process Event Log (PM4Py Ready)
          </h2>
          <p className="text-sm text-slate-600 mt-0.5">
            Immutable, server-timestamped audit trail in MongoDB `event_logs` across all HR workflows.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <select
            value={processFilter}
            onChange={(e) => setProcessFilter(e.target.value)}
            className={enterpriseInputClass}
          >
            <option value="">All HR Processes</option>
            <option value="Employee Directory">Employee Directory</option>
            <option value="Employee Onboarding">Employee Onboarding</option>
            <option value="Leave Management">Leave Management</option>
            <option value="Attendance Management">Attendance Management</option>
            <option value="Department Management">Department Management</option>
            <option value="HR Task Management">HR Task Management</option>
          </select>
          <button
            type="button"
            onClick={() => void load()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer shrink-0"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>
      </div>

      {error && <AlertBanner variant="error" message={error} />}

      <div className="rounded-2xl border border-slate-200 bg-white shadow-2xs overflow-hidden">
        {loading ? (
          <div className="flex justify-center py-12">
            <Loader2 className="h-6 w-6 animate-spin text-violet-700" />
          </div>
        ) : events.length === 0 ? (
          <div className="px-6 py-10 text-center text-sm text-slate-500">
            No events recorded yet.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/70 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  <th className="px-4 py-3">Timestamp</th>
                  <th className="px-4 py-3">Activity</th>
                  <th className="px-4 py-3">Process</th>
                  <th className="px-4 py-3">Case ID</th>
                  <th className="px-4 py-3">Actor (Resource)</th>
                  <th className="px-4 py-3">Transition</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {events.map((ev) => (
                  <tr key={ev.id} className="hover:bg-slate-50/60">
                    <td className="px-4 py-3 font-mono-data text-slate-500 whitespace-nowrap">
                      {new Date(ev.timestamp).toLocaleString()}
                    </td>
                    <td className="px-4 py-3">
                      <span className="inline-flex items-center gap-1.5 font-mono-data font-semibold text-violet-700">
                        <Activity className="h-3 w-3" />
                        {ev.activity}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-slate-800">{ev.process_name}</td>
                    <td className="px-4 py-3 font-mono-data text-slate-500">
                      {ev.case_id.slice(0, 10)}…
                    </td>
                    <td className="px-4 py-3 text-slate-700">{ev.resource}</td>
                    <td className="px-4 py-3 font-mono-data text-slate-600">
                      {ev.previous_status || '∅'} → {ev.new_status || '∅'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
