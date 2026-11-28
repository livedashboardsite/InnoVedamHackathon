import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  Calendar,
  Check,
  Loader2,
  MessageSquarePlus,
  Settings2,
  X,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { ApiError } from '../../services/apiClient';
import { hrService } from '../../services/hrService';
import { AlertBanner, enterpriseInputClass, FormField } from '../common/FormControls';
import type { LeavePolicy, LeaveRequest } from '../../types/hr';

export function HrLeaveTab() {
  const { notifySuccess } = useAuth();
  const [requests, setRequests] = useState<LeaveRequest[]>([]);
  const [policy, setPolicy] = useState<LeavePolicy | null>(null);
  const [statusFilter, setStatusFilter] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [viewMode, setViewMode] = useState<'list' | 'calendar'>('list');

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showPolicyModal, setShowPolicyModal] = useState(false);

  const [annualDays, setAnnualDays] = useState(18);
  const [sickDays, setSickDays] = useState(10);
  const [casualDays, setCasualDays] = useState(6);
  const [parentalDays, setParentalDays] = useState(90);
  const [docThreshold, setDocThreshold] = useState(3);
  const [savingPolicy, setSavingPolicy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [reqs, pol] = await Promise.all([
        hrService.listAllLeaveRequests({
          status: statusFilter || undefined,
          leave_type: typeFilter || undefined,
        }),
        hrService.getLeavePolicy(),
      ]);
      setRequests(reqs);
      setPolicy(pol);
      setAnnualDays(pol.annual_days);
      setSickDays(pol.sick_days);
      setCasualDays(pol.casual_days);
      setParentalDays(pol.parental_days);
      setDocThreshold(pol.require_document_above_days);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to load leave requests.');
    } finally {
      setLoading(false);
    }
  }, [statusFilter, typeFilter]);

  useEffect(() => {
    void load();
  }, [load]);

  async function handleDecision(
    req: LeaveRequest,
    action: 'approve' | 'reject' | 'request_info'
  ) {
    let comment: string | undefined;
    if (action === 'reject' || action === 'request_info') {
      const promptText =
        action === 'reject'
          ? 'Enter rejection reason (required):'
          : 'Enter additional information requested:';
      const val = window.prompt(promptText);
      if (!val || !val.trim()) return;
      comment = val.trim();
    } else {
      const val = window.prompt('Optional approval comment:') || undefined;
      comment = val?.trim() || undefined;
    }

    setError(null);
    try {
      await hrService.decideLeaveRequest(req.id, { action, comment });
      notifySuccess(`Leave request ${action.replace('_', ' ')}d.`);
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to update leave request.');
    }
  }

  async function handleSavePolicy(e: FormEvent) {
    e.preventDefault();
    setSavingPolicy(true);
    setError(null);
    try {
      const updated = await hrService.updateLeavePolicy({
        annual_days: annualDays,
        sick_days: sickDays,
        casual_days: casualDays,
        parental_days: parentalDays,
        require_document_above_days: docThreshold,
      });
      setPolicy(updated);
      notifySuccess('Organization leave policy updated.');
      setShowPolicyModal(false);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to update leave policy.');
    } finally {
      setSavingPolicy(false);
    }
  }

  const approvedLeaves = requests.filter((r) => r.status === 'approved');

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="font-display text-xl font-bold text-slate-900">Leave Management</h2>
          <p className="text-sm text-slate-600 mt-0.5">
            Review employee leave requests, spot overlapping team absences, and configure org leave policy.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setViewMode(viewMode === 'list' ? 'calendar' : 'list')}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            <Calendar className="h-3.5 w-3.5" />
            {viewMode === 'list' ? 'Team Leave Calendar' : 'Request Queue'}
          </button>
          <button
            type="button"
            onClick={() => setShowPolicyModal(true)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-violet-200 bg-violet-50 px-3.5 py-2 text-xs font-semibold text-violet-800 hover:bg-violet-100 cursor-pointer"
          >
            <Settings2 className="h-3.5 w-3.5" />
            Leave Policy
          </button>
        </div>
      </div>

      {policy && (
        <div className="rounded-2xl border border-slate-200 bg-white px-5 py-3 text-xs text-slate-600 flex flex-wrap gap-4">
          <span>Annual: <strong>{policy.annual_days}d</strong></span>
          <span>Sick: <strong>{policy.sick_days}d</strong></span>
          <span>Casual: <strong>{policy.casual_days}d</strong></span>
          <span>Parental: <strong>{policy.parental_days}d</strong></span>
        </div>
      )}

      {error && <AlertBanner variant="error" message={error} />}

      {/* Filters */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs grid gap-3 sm:grid-cols-2">
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className={enterpriseInputClass}
        >
          <option value="">All Statuses</option>
          <option value="pending">Pending</option>
          <option value="info_requested">Info Requested</option>
          <option value="approved">Approved</option>
          <option value="rejected">Rejected</option>
          <option value="cancelled">Cancelled</option>
        </select>
        <select
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value)}
          className={enterpriseInputClass}
        >
          <option value="">All Leave Types</option>
          <option value="annual">Annual</option>
          <option value="sick">Sick</option>
          <option value="casual">Casual</option>
          <option value="parental">Parental</option>
          <option value="unpaid">Unpaid</option>
        </select>
      </div>

      {loading ? (
        <div className="flex justify-center py-12">
          <Loader2 className="h-6 w-6 animate-spin text-violet-700" />
        </div>
      ) : viewMode === 'calendar' ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs space-y-3">
          <h3 className="text-sm font-semibold text-slate-900">
            Approved Team Leave Calendar ({approvedLeaves.length})
          </h3>
          {approvedLeaves.length === 0 ? (
            <p className="text-sm text-slate-500">No approved leaves scheduled.</p>
          ) : (
            <div className="divide-y divide-slate-100">
              {approvedLeaves.map((l) => (
                <div key={l.id} className="py-3 flex items-center justify-between">
                  <div>
                    <div className="text-sm font-semibold text-slate-900">{l.employee_name}</div>
                    <div className="text-xs text-slate-500">
                      {l.department_name || 'Unassigned'} &bull; {l.leave_type} ({l.days_count}d)
                    </div>
                  </div>
                  <div className="font-mono-data text-xs font-semibold text-violet-700">
                    {l.start_date} → {l.end_date}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : requests.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
          No leave requests found.
        </div>
      ) : (
        <div className="rounded-2xl border border-slate-200 bg-white shadow-2xs divide-y divide-slate-100">
          {requests.map((req) => (
            <div key={req.id} className="p-5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-semibold text-slate-900">{req.employee_name}</span>
                  <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700 capitalize">
                    {req.leave_type} ({req.days_count}d)
                  </span>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-xs font-medium capitalize border ${
                      req.status === 'approved'
                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                        : req.status === 'rejected'
                        ? 'bg-red-50 text-red-700 border-red-200'
                        : req.status === 'cancelled'
                        ? 'bg-slate-100 text-slate-600 border-slate-200'
                        : 'bg-amber-50 text-amber-800 border-amber-200'
                    }`}
                  >
                    {req.status.replace('_', ' ')}
                  </span>
                </div>
                <div className="text-xs text-slate-600 font-mono-data">
                  {req.start_date} to {req.end_date}
                  {req.department_name ? ` • ${req.department_name}` : ''}
                </div>
                <p className="text-xs text-slate-600">{req.reason}</p>
                {req.hr_comment && (
                  <p className="text-xs text-violet-700">HR Note: {req.hr_comment}</p>
                )}
                {req.overlapping_count > 0 && (
                  <div className="inline-flex items-center gap-1.5 rounded-lg bg-amber-50 border border-amber-200 px-2.5 py-1 text-xs text-amber-800">
                    <AlertTriangle className="h-3.5 w-3.5" />
                    Overlaps with {req.overlapping_count} other request(s): {req.overlapping_employees.join(', ')}
                  </div>
                )}
              </div>

              {(req.status === 'pending' || req.status === 'info_requested') && (
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void handleDecision(req, 'approve')}
                    className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 cursor-pointer"
                  >
                    <Check className="h-3.5 w-3.5" />
                    Approve
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleDecision(req, 'request_info')}
                    className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                  >
                    <MessageSquarePlus className="h-3.5 w-3.5" />
                    Request Info
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleDecision(req, 'reject')}
                    className="inline-flex items-center gap-1 rounded-xl border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-100 cursor-pointer"
                  >
                    <X className="h-3.5 w-3.5" />
                    Reject
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {showPolicyModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl border border-slate-200">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="font-display text-lg font-semibold text-slate-900">
                Organization Leave Policy
              </h3>
              <button type="button" onClick={() => setShowPolicyModal(false)} className="text-slate-400 cursor-pointer">
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleSavePolicy} className="mt-4 space-y-3.5">
              <FormField id="pol-annual" label="Annual Leave Quota (days/year)">
                <input
                  id="pol-annual"
                  type="number"
                  min={0}
                  max={60}
                  value={annualDays}
                  onChange={(e) => setAnnualDays(Number(e.target.value))}
                  className={enterpriseInputClass}
                />
              </FormField>
              <FormField id="pol-sick" label="Sick Leave Quota (days/year)">
                <input
                  id="pol-sick"
                  type="number"
                  min={0}
                  max={60}
                  value={sickDays}
                  onChange={(e) => setSickDays(Number(e.target.value))}
                  className={enterpriseInputClass}
                />
              </FormField>
              <FormField id="pol-casual" label="Casual Leave Quota (days/year)">
                <input
                  id="pol-casual"
                  type="number"
                  min={0}
                  max={60}
                  value={casualDays}
                  onChange={(e) => setCasualDays(Number(e.target.value))}
                  className={enterpriseInputClass}
                />
              </FormField>
              <FormField id="pol-parental" label="Parental Leave Quota (days/year)">
                <input
                  id="pol-parental"
                  type="number"
                  min={0}
                  max={365}
                  value={parentalDays}
                  onChange={(e) => setParentalDays(Number(e.target.value))}
                  className={enterpriseInputClass}
                />
              </FormField>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowPolicyModal(false)}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingPolicy}
                  className="rounded-xl bg-violet-700 px-4 py-2 text-sm font-semibold text-white hover:bg-violet-800 cursor-pointer"
                >
                  Save Policy
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
