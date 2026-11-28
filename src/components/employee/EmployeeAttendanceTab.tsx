import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { CalendarDays, Loader2, Send } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { ApiError } from '../../services/apiClient';
import { hrService } from '../../services/hrService';
import { AlertBanner, enterpriseInputClass, FormField } from '../common/FormControls';
import type {
  AttendanceCorrectionRequest,
  AttendanceRecord,
  AttendanceStatus,
} from '../../types/hr';

const STATUSES: AttendanceStatus[] = [
  'Present',
  'Absent',
  'Half Day',
  'On Leave',
  'Holiday',
  'Week Off',
];

export function EmployeeAttendanceTab() {
  const { notifySuccess } = useAuth();
  const [month, setMonth] = useState(new Date().toISOString().slice(0, 7));
  const [records, setRecords] = useState<AttendanceRecord[]>([]);
  const [corrections, setCorrections] = useState<AttendanceCorrectionRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [corrDate, setCorrDate] = useState(new Date().toISOString().slice(0, 10));
  const [corrStatus, setCorrStatus] = useState<AttendanceStatus>('Present');
  const [corrReason, setCorrReason] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [att, corrs] = await Promise.all([
        hrService.getMyAttendance(month),
        hrService.listMyAttendanceCorrections(),
      ]);
      setRecords(att);
      setCorrections(corrs);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to load attendance.');
    } finally {
      setLoading(false);
    }
  }, [month]);

  useEffect(() => {
    void load();
  }, [load]);

  async function handleRequestCorrection(e: FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      await hrService.requestAttendanceCorrection({
        date: corrDate,
        requested_status: corrStatus,
        reason: corrReason.trim(),
      });
      notifySuccess('Attendance correction request submitted to HR.');
      setCorrReason('');
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not submit correction request.');
    } finally {
      setSubmitting(false);
    }
  }

  const counts = STATUSES.reduce(
    (acc, s) => ({ ...acc, [s]: records.filter((r) => r.status === s).length }),
    {} as Record<AttendanceStatus, number>
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="font-display text-xl font-bold text-slate-900">My Attendance</h2>
          <p className="text-sm text-slate-600 mt-0.5">
            Monthly attendance summary, daily logs, and HR-reviewed correction requests.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <CalendarDays className="h-4 w-4 text-violet-700" />
          <input
            type="month"
            value={month}
            onChange={(e) => setMonth(e.target.value)}
            className={enterpriseInputClass}
          />
        </div>
      </div>

      {error && <AlertBanner variant="error" message={error} />}

      <div className="grid gap-3 grid-cols-2 sm:grid-cols-3 lg:grid-cols-6">
        {STATUSES.map((s) => (
          <div key={s} className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-2xs">
            <div className="text-[11px] font-medium text-slate-500">{s}</div>
            <div className="mt-1 font-display text-xl font-bold text-slate-900">{counts[s]}</div>
          </div>
        ))}
      </div>

      <form
        onSubmit={handleRequestCorrection}
        className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs grid gap-4 sm:grid-cols-4 items-end"
      >
        <FormField id="corr-date" label="Date" required>
          <input
            id="corr-date"
            type="date"
            required
            value={corrDate}
            onChange={(e) => setCorrDate(e.target.value)}
            className={enterpriseInputClass}
          />
        </FormField>
        <FormField id="corr-status" label="Requested Status" required>
          <select
            id="corr-status"
            value={corrStatus}
            onChange={(e) => setCorrStatus(e.target.value as AttendanceStatus)}
            className={enterpriseInputClass}
          >
            {STATUSES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </FormField>
        <FormField id="corr-reason" label="Correction Reason" required>
          <input
            id="corr-reason"
            required
            minLength={3}
            placeholder="Explain attendance discrepancy..."
            value={corrReason}
            onChange={(e) => setCorrReason(e.target.value)}
            className={enterpriseInputClass}
          />
        </FormField>
        <button
          type="submit"
          disabled={submitting}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-violet-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-violet-800 disabled:opacity-60 cursor-pointer"
        >
          <Send className="h-4 w-4" />
          Request Correction
        </button>
      </form>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white shadow-2xs overflow-hidden">
          <div className="border-b border-slate-100 px-5 py-3.5 text-sm font-semibold text-slate-900">
            Daily Attendance ({month})
          </div>
          {loading ? (
            <div className="flex justify-center py-10">
              <Loader2 className="h-6 w-6 animate-spin text-violet-700" />
            </div>
          ) : records.length === 0 ? (
            <div className="px-5 py-8 text-center text-sm text-slate-500">
              No attendance records for {month}.
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {records.map((r) => (
                <div key={r.id} className="px-5 py-3 flex items-center justify-between">
                  <div>
                    <div className="font-mono-data text-xs font-semibold text-slate-900">{r.date}</div>
                    {r.correction_reason && (
                      <div className="text-xs text-slate-500">Corrected: {r.correction_reason}</div>
                    )}
                  </div>
                  <span className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-xs font-medium text-slate-800">
                    {r.status}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white shadow-2xs overflow-hidden">
          <div className="border-b border-slate-100 px-5 py-3.5 text-sm font-semibold text-slate-900">
            Correction Requests ({corrections.length})
          </div>
          {corrections.length === 0 ? (
            <div className="px-5 py-8 text-center text-sm text-slate-500">
              No correction requests submitted.
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {corrections.map((c) => (
                <div key={c.id} className="px-5 py-3 flex items-center justify-between gap-2">
                  <div>
                    <div className="text-xs font-semibold text-slate-900">
                      {c.date} → {c.requested_status}
                    </div>
                    <div className="text-xs text-slate-500">{c.reason}</div>
                  </div>
                  <span className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-xs font-medium capitalize text-slate-700">
                    {c.status}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
