import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Download, Edit3, Loader2, Plus, X } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { ApiError } from '../../services/apiClient';
import { hrService } from '../../services/hrService';
import { AlertBanner, enterpriseInputClass, FormField } from '../common/FormControls';
import type {
  AttendanceCorrectionRequest,
  AttendanceRecord,
  AttendanceStatus,
  Department,
  Employee,
} from '../../types/hr';

const ATTENDANCE_STATUSES: AttendanceStatus[] = [
  'Present',
  'Absent',
  'Half Day',
  'On Leave',
  'Holiday',
  'Week Off',
];

export function HrAttendanceTab() {
  const { notifySuccess } = useAuth();
  const [records, setRecords] = useState<AttendanceRecord[]>([]);
  const [corrections, setCorrections] = useState<AttendanceCorrectionRequest[]>([]);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);

  const [dateFilter, setDateFilter] = useState('');
  const [empFilter, setEmpFilter] = useState('');
  const [deptFilter, setDeptFilter] = useState('');

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [showMark, setShowMark] = useState(false);
  const [markEmpId, setMarkEmpId] = useState('');
  const [markDate, setMarkDate] = useState(new Date().toISOString().slice(0, 10));
  const [markStatus, setMarkStatus] = useState<AttendanceStatus>('Present');
  const [markNotes, setMarkNotes] = useState('');
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [attList, corrList, empRes, deptList] = await Promise.all([
        hrService.listAttendance({
          date: dateFilter || undefined,
          employee_id: empFilter || undefined,
          department_name: deptFilter || undefined,
        }),
        hrService.listAllAttendanceCorrections(),
        hrService.listEmployees({ page_size: 100 }),
        hrService.listDepartments(),
      ]);
      setRecords(attList);
      setCorrections(corrList);
      setEmployees(empRes.items);
      setDepartments(deptList);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to load attendance.');
    } finally {
      setLoading(false);
    }
  }, [dateFilter, empFilter, deptFilter]);

  useEffect(() => {
    void load();
  }, [load]);

  async function handleMark(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      await hrService.markAttendance({
        employee_id: markEmpId,
        date: markDate,
        status: markStatus,
        notes: markNotes.trim() || undefined,
      });
      notifySuccess('Attendance marked.');
      setShowMark(false);
      setMarkNotes('');
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not mark attendance.');
    } finally {
      setSaving(false);
    }
  }

  async function handleCorrect(rec: AttendanceRecord) {
    const newStatus = window.prompt(
      `Current: ${rec.status}. Enter new status (${ATTENDANCE_STATUSES.join(', ')}):`,
      rec.status
    ) as AttendanceStatus | null;
    if (!newStatus || !ATTENDANCE_STATUSES.includes(newStatus)) return;
    const reason = window.prompt('Enter audit correction reason (required):');
    if (!reason || !reason.trim()) return;
    setError(null);
    try {
      await hrService.correctAttendance(rec.id, {
        status: newStatus,
        correction_reason: reason.trim(),
      });
      notifySuccess('Attendance corrected with audit trail.');
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not correct attendance.');
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="font-display text-xl font-bold text-slate-900">Attendance Management</h2>
          <p className="text-sm text-slate-600 mt-0.5">
            Record manual daily attendance, audit corrections, and export CSV reports.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() =>
              void hrService.exportAttendanceCsv({
                date: dateFilter || undefined,
                employee_id: empFilter || undefined,
                department_name: deptFilter || undefined,
              })
            }
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" />
            Export CSV
          </button>
          <button
            type="button"
            onClick={() => {
              setMarkEmpId(employees[0]?.id || '');
              setShowMark(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-xl bg-violet-700 px-4 py-2 text-xs font-semibold text-white hover:bg-violet-800 cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            Mark Attendance
          </button>
        </div>
      </div>

      {error && <AlertBanner variant="error" message={error} />}

      {corrections.filter((c) => c.status === 'pending').length > 0 && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50/50 p-4 space-y-3">
          <h3 className="text-sm font-semibold text-slate-900">
            Pending Attendance Correction Requests ({corrections.filter((c) => c.status === 'pending').length})
          </h3>
          <div className="divide-y divide-amber-200/70">
            {corrections
              .filter((c) => c.status === 'pending')
              .map((c) => (
                <div key={c.id} className="py-2.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                  <div>
                    <div className="text-sm font-semibold text-slate-900">
                      {c.employee_name} ({c.employee_code}) &bull; {c.date} → {c.requested_status}
                    </div>
                    <div className="text-xs text-slate-600">Reason: {c.reason}</div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        void hrService
                          .decideAttendanceCorrection(c.id, { action: 'approve' })
                          .then(() => {
                            notifySuccess('Attendance correction approved.');
                            void load();
                          })
                      }
                      className="rounded-lg bg-emerald-600 px-3 py-1 text-xs font-semibold text-white hover:bg-emerald-700 cursor-pointer"
                    >
                      Approve
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        void hrService
                          .decideAttendanceCorrection(c.id, { action: 'reject', comment: 'Rejected by HR' })
                          .then(() => {
                            notifySuccess('Attendance correction rejected.');
                            void load();
                          })
                      }
                      className="rounded-lg border border-red-200 bg-red-50 px-3 py-1 text-xs font-semibold text-red-700 hover:bg-red-100 cursor-pointer"
                    >
                      Reject
                    </button>
                  </div>
                </div>
              ))}
          </div>
        </div>
      )}

      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs grid gap-3 sm:grid-cols-3">
        <input
          type="date"
          value={dateFilter}
          onChange={(e) => setDateFilter(e.target.value)}
          className={enterpriseInputClass}
        />
        <select
          value={empFilter}
          onChange={(e) => setEmpFilter(e.target.value)}
          className={enterpriseInputClass}
        >
          <option value="">All Employees</option>
          {employees.map((e) => (
            <option key={e.id} value={e.id}>
              {e.full_name}
            </option>
          ))}
        </select>
        <select
          value={deptFilter}
          onChange={(e) => setDeptFilter(e.target.value)}
          className={enterpriseInputClass}
        >
          <option value="">All Departments</option>
          {departments.map((d) => (
            <option key={d.id} value={d.name}>
              {d.name}
            </option>
          ))}
        </select>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white shadow-2xs overflow-hidden">
        {loading ? (
          <div className="flex justify-center py-12">
            <Loader2 className="h-6 w-6 animate-spin text-violet-700" />
          </div>
        ) : records.length === 0 ? (
          <div className="px-6 py-10 text-center text-sm text-slate-500">
            No attendance records match your filters.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/70 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  <th className="px-5 py-3">Date</th>
                  <th className="px-5 py-3">Employee</th>
                  <th className="px-5 py-3">Department</th>
                  <th className="px-5 py-3">Status</th>
                  <th className="px-5 py-3">Audit</th>
                  <th className="px-5 py-3 text-right">Correct</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {records.map((r) => (
                  <tr key={r.id}>
                    <td className="px-5 py-3 font-mono-data text-xs">{r.date}</td>
                    <td className="px-5 py-3">
                      <div className="font-semibold text-slate-900">{r.employee_name}</div>
                      <div className="text-xs text-slate-500">{r.employee_code}</div>
                    </td>
                    <td className="px-5 py-3 text-xs text-slate-600">{r.department_name || '—'}</td>
                    <td className="px-5 py-3">
                      <span className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-xs font-medium text-slate-800">
                        {r.status}
                      </span>
                    </td>
                    <td className="px-5 py-3 text-xs text-slate-500">
                      {r.correction_reason
                        ? `Corrected (${r.corrected_by_name}): ${r.correction_reason}`
                        : `Marked by ${r.marked_by_name}`}
                    </td>
                    <td className="px-5 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => void handleCorrect(r)}
                        className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:text-violet-700 cursor-pointer"
                        title="Correct attendance with audit reason"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {showMark && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl border border-slate-200">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="font-display text-lg font-semibold text-slate-900">Mark Attendance</h3>
              <button type="button" onClick={() => setShowMark(false)} className="text-slate-400 cursor-pointer">
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleMark} className="mt-4 space-y-4">
              <FormField id="att-emp" label="Employee" required>
                <select
                  id="att-emp"
                  required
                  value={markEmpId}
                  onChange={(e) => setMarkEmpId(e.target.value)}
                  className={enterpriseInputClass}
                >
                  <option value="">Select employee...</option>
                  {employees.map((e) => (
                    <option key={e.id} value={e.id}>
                      {e.full_name} ({e.employee_code})
                    </option>
                  ))}
                </select>
              </FormField>
              <FormField id="att-date" label="Date" required>
                <input
                  id="att-date"
                  type="date"
                  required
                  value={markDate}
                  onChange={(e) => setMarkDate(e.target.value)}
                  className={enterpriseInputClass}
                />
              </FormField>
              <FormField id="att-status" label="Status" required>
                <select
                  id="att-status"
                  value={markStatus}
                  onChange={(e) => setMarkStatus(e.target.value as AttendanceStatus)}
                  className={enterpriseInputClass}
                >
                  {ATTENDANCE_STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </FormField>
              <FormField id="att-notes" label="Notes">
                <input
                  id="att-notes"
                  value={markNotes}
                  onChange={(e) => setMarkNotes(e.target.value)}
                  className={enterpriseInputClass}
                />
              </FormField>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowMark(false)}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-xl bg-violet-700 px-4 py-2 text-sm font-semibold text-white hover:bg-violet-800 cursor-pointer"
                >
                  Save
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
