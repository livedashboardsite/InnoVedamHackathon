import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  CheckCircle2,
  ClipboardCheck,
  Download,
  FilePlus2,
  Loader2,
  Plus,
  ShieldCheck,
  X,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { ApiError } from '../../services/apiClient';
import { hrService } from '../../services/hrService';
import { AlertBanner, enterpriseInputClass, FormField } from '../common/FormControls';
import type {
  Employee,
  HrTask,
  OnboardingCase,
  OnboardingDocument,
  OnboardingStage,
} from '../../types/hr';

const STAGES: { value: OnboardingStage; label: string }[] = [
  { value: 'initiated', label: '1. Initiated' },
  { value: 'documents_requested', label: '2. Docs Requested' },
  { value: 'documents_submitted', label: '3. Docs Submitted' },
  { value: 'documents_verified', label: '4. Docs Verified' },
  { value: 'tasks_assigned', label: '5. Tasks Assigned' },
  { value: 'equipment_allocation', label: '6. Equipment Allocation' },
  { value: 'training', label: '7. Training' },
  { value: 'completed', label: '8. Completed' },
];

export function HrOnboardingTab() {
  const { notifySuccess } = useAuth();
  const [cases, setCases] = useState<OnboardingCase[]>([]);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [tasks, setTasks] = useState<HrTask[]>([]);
  const [selectedCase, setSelectedCase] = useState<OnboardingCase | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Create case modal
  const [showCreate, setShowCreate] = useState(false);
  const [employeeId, setEmployeeId] = useState('');
  const [joiningDate, setJoiningDate] = useState(new Date().toISOString().slice(0, 10));
  const [coordinatorId, setCoordinatorId] = useState('');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  // Request document modal
  const [showDocModal, setShowDocModal] = useState(false);
  const [docTitle, setDocTitle] = useState('');
  const [docType, setDocType] = useState('government_id');
  const [docMandatory, setDocMandatory] = useState(true);
  const [docDueDate, setDocDueDate] = useState('');

  // Complete onboarding modal
  const [showCompleteModal, setShowCompleteModal] = useState(false);
  const [exceptionApproved, setExceptionApproved] = useState(false);
  const [exceptionReason, setExceptionReason] = useState('');

  // Task creation quick form inside selected case
  const [showTaskModal, setShowTaskModal] = useState(false);
  const [taskTitle, setTaskTitle] = useState('');
  const [taskDue, setTaskDue] = useState(new Date().toISOString().slice(0, 10));
  const [taskAssigneeId, setTaskAssigneeId] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [caseList, empRes, taskList] = await Promise.all([
        hrService.listOnboardingCases(),
        hrService.listEmployees({ page_size: 100 }),
        hrService.listTasks(),
      ]);
      setCases(caseList);
      setEmployees(empRes.items);
      setTasks(taskList);
      setSelectedCase((prev) =>
        prev ? caseList.find((c) => c.id === prev.id) || caseList[0] || null : caseList[0] || null
      );
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to load onboarding cases.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function handleCreateCase(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      const created = await hrService.createOnboardingCase({
        employee_id: employeeId,
        joining_date: joiningDate,
        coordinator_employee_id: coordinatorId || null,
        notes: notes.trim() || undefined,
      });
      notifySuccess(`Onboarding initiated for ${created.employee_name}.`);
      setShowCreate(false);
      setNotes('');
      await load();
      setSelectedCase(created);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not create onboarding case.');
    } finally {
      setSaving(false);
    }
  }

  async function handleRequestDoc(e: FormEvent) {
    e.preventDefault();
    if (!selectedCase) return;
    setError(null);
    setSaving(true);
    try {
      await hrService.requestOnboardingDocument(selectedCase.id, {
        title: docTitle.trim(),
        doc_type: docType,
        mandatory: docMandatory,
        due_date: docDueDate || null,
      });
      notifySuccess(`Requested document "${docTitle}".`);
      setDocTitle('');
      setDocDueDate('');
      setShowDocModal(false);
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to request document.');
    } finally {
      setSaving(false);
    }
  }

  async function handleDocAction(
    doc: OnboardingDocument,
    action: 'verify' | 'reject' | 'request_resubmission'
  ) {
    let reason: string | undefined;
    if (action !== 'verify') {
      const input = window.prompt(
        action === 'reject' ? 'Enter rejection reason:' : 'Enter resubmission instructions:'
      );
      if (!input || !input.trim()) return;
      reason = input.trim();
    }
    setError(null);
    try {
      await hrService.verifyOnboardingDocument(doc.id, { action, reason });
      notifySuccess(`Document marked as ${action.replace('_', ' ')}.`);
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not update document status.');
    }
  }

  async function handleStageToggle(
    c: OnboardingCase,
    updates: { stage?: OnboardingStage; equipment_allocated?: boolean; training_completed?: boolean }
  ) {
    setError(null);
    try {
      await hrService.updateOnboardingStage(c.id, {
        stage: updates.stage || c.stage,
        equipment_allocated: updates.equipment_allocated,
        training_completed: updates.training_completed,
      });
      notifySuccess('Onboarding progress updated.');
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not update onboarding stage.');
    }
  }

  async function handleCreateOnboardingTask(e: FormEvent) {
    e.preventDefault();
    if (!selectedCase) return;
    setError(null);
    setSaving(true);
    try {
      await hrService.createTask({
        title: taskTitle.trim(),
        assigned_to_employee_id: taskAssigneeId || selectedCase.employee_id,
        due_date: taskDue,
        priority: 'medium',
        related_case_id: selectedCase.id,
      });
      notifySuccess('Onboarding task created and assigned.');
      setTaskTitle('');
      setShowTaskModal(false);
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to create onboarding task.');
    } finally {
      setSaving(false);
    }
  }

  async function handleCompleteCase(e: FormEvent) {
    e.preventDefault();
    if (!selectedCase) return;
    setError(null);
    setSaving(true);
    try {
      await hrService.completeOnboardingCase(selectedCase.id, {
        exception_approved: exceptionApproved,
        exception_reason: exceptionReason.trim() || undefined,
      });
      notifySuccess(`Onboarding completed for ${selectedCase.employee_name}.`);
      setShowCompleteModal(false);
      setExceptionApproved(false);
      setExceptionReason('');
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Cannot complete onboarding.');
    } finally {
      setSaving(false);
    }
  }

  const caseTasks = selectedCase
    ? tasks.filter((t) => t.related_case_id === selectedCase.id)
    : [];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="font-display text-xl font-bold text-slate-900">Onboarding Management</h2>
          <p className="text-sm text-slate-600 mt-0.5">
            Track new-hire document verification, equipment allocation, training, and task completion.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setEmployeeId(employees[0]?.id || '');
            setShowCreate(true);
          }}
          className="inline-flex items-center gap-2 rounded-xl bg-violet-700 px-4 py-2 text-xs font-semibold text-white hover:bg-violet-800 cursor-pointer self-start"
        >
          <Plus className="h-4 w-4" />
          New Onboarding Case
        </button>
      </div>

      {error && <AlertBanner variant="error" message={error} />}

      {loading ? (
        <div className="flex justify-center py-12">
          <Loader2 className="h-6 w-6 animate-spin text-violet-700" />
        </div>
      ) : cases.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
          No onboarding cases yet. Add an employee first, then click &ldquo;New Onboarding Case&rdquo;.
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-3">
          {/* Case List */}
          <div className="rounded-2xl border border-slate-200 bg-white shadow-2xs overflow-hidden divide-y divide-slate-100 h-fit">
            {cases.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setSelectedCase(c)}
                className={`w-full text-left px-4 py-3.5 transition cursor-pointer ${
                  selectedCase?.id === c.id ? 'bg-violet-50/70' : 'hover:bg-slate-50'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-slate-900">{c.employee_name}</span>
                  <span className="font-mono-data text-xs font-semibold text-violet-700">
                    {c.progress_percent}%
                  </span>
                </div>
                <div className="text-xs text-slate-500 mt-0.5">
                  {c.employee_code} &bull; Join: {c.joining_date}
                </div>
                <div className="mt-2 h-1.5 rounded-full bg-slate-100 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-violet-600"
                    style={{ width: `${c.progress_percent}%` }}
                  />
                </div>
              </button>
            ))}
          </div>

          {/* Selected Case Details */}
          {selectedCase && (
            <div className="lg:col-span-2 space-y-5">
              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <ClipboardCheck className="h-5 w-5 text-violet-700" />
                      <h3 className="font-display text-lg font-semibold text-slate-900">
                        {selectedCase.employee_name} ({selectedCase.employee_code})
                      </h3>
                    </div>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Stage: <span className="font-semibold capitalize">{selectedCase.stage.replace(/_/g, ' ')}</span>
                      {selectedCase.coordinator_name ? ` • Coordinator: ${selectedCase.coordinator_name}` : ''}
                    </p>
                  </div>
                  {selectedCase.stage !== 'completed' && (
                    <button
                      type="button"
                      onClick={() => setShowCompleteModal(true)}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-700 cursor-pointer self-start"
                    >
                      <ShieldCheck className="h-4 w-4" />
                      Complete Onboarding
                    </button>
                  )}
                </div>

                {/* Stage + Checkpoints */}
                <div className="grid gap-3 sm:grid-cols-3 pt-2 border-t border-slate-100">
                  <div>
                    <label className="block text-[11px] font-medium text-slate-500 mb-1">
                      Workflow Stage
                    </label>
                    <select
                      disabled={selectedCase.stage === 'completed'}
                      value={selectedCase.stage}
                      onChange={(e) =>
                        void handleStageToggle(selectedCase, {
                          stage: e.target.value as OnboardingStage,
                        })
                      }
                      className={enterpriseInputClass}
                    >
                      {STAGES.filter((s) => s.value !== 'completed' || selectedCase.stage === 'completed').map((s) => (
                        <option key={s.value} value={s.value}>
                          {s.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <label className="flex items-center gap-2.5 rounded-xl border border-slate-200 px-3 py-2 text-xs font-medium text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      disabled={selectedCase.stage === 'completed'}
                      checked={selectedCase.equipment_allocated}
                      onChange={(e) =>
                        void handleStageToggle(selectedCase, {
                          stage: e.target.checked ? 'equipment_allocation' : selectedCase.stage,
                          equipment_allocated: e.target.checked,
                        })
                      }
                    />
                    Equipment Allocated
                  </label>
                  <label className="flex items-center gap-2.5 rounded-xl border border-slate-200 px-3 py-2 text-xs font-medium text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      disabled={selectedCase.stage === 'completed'}
                      checked={selectedCase.training_completed}
                      onChange={(e) =>
                        void handleStageToggle(selectedCase, {
                          stage: e.target.checked ? 'training' : selectedCase.stage,
                          training_completed: e.target.checked,
                        })
                      }
                    />
                    Training Completed
                  </label>
                </div>
              </div>

              {/* Documents */}
              <div className="rounded-2xl border border-slate-200 bg-white shadow-2xs overflow-hidden">
                <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3.5">
                  <h4 className="text-sm font-semibold text-slate-900">
                    Requested Documents ({selectedCase.mandatory_docs_verified}/{selectedCase.mandatory_docs_total} mandatory verified)
                  </h4>
                  {selectedCase.stage !== 'completed' && (
                    <button
                      type="button"
                      onClick={() => setShowDocModal(true)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-violet-200 bg-violet-50 px-3 py-1.5 text-xs font-semibold text-violet-800 hover:bg-violet-100 cursor-pointer"
                    >
                      <FilePlus2 className="h-3.5 w-3.5" />
                      Request Document
                    </button>
                  )}
                </div>
                {selectedCase.documents.length === 0 ? (
                  <div className="px-5 py-6 text-sm text-slate-500">
                    No documents requested yet.
                  </div>
                ) : (
                  <div className="divide-y divide-slate-100">
                    {selectedCase.documents.map((doc) => (
                      <div key={doc.id} className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-semibold text-slate-900">{doc.title}</span>
                            {doc.mandatory && (
                              <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600">
                                Mandatory
                              </span>
                            )}
                          </div>
                          <div className="text-xs text-slate-500 mt-0.5">
                            Status: <span className="font-medium capitalize">{doc.status.replace(/_/g, ' ')}</span>
                            {doc.file_name ? ` • File: ${doc.file_name}` : ''}
                            {doc.rejection_reason ? ` • Note: ${doc.rejection_reason}` : ''}
                          </div>
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          {doc.file_name && (
                            <button
                              type="button"
                              onClick={() => void hrService.downloadOnboardingDocument(doc.id, doc.file_name!)}
                              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                            >
                              <Download className="h-3 w-3" />
                              Download
                            </button>
                          )}
                          {doc.status === 'submitted' && (
                            <>
                              <button
                                type="button"
                                onClick={() => void handleDocAction(doc, 'verify')}
                                className="rounded-lg bg-emerald-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-emerald-700 cursor-pointer"
                              >
                                Verify
                              </button>
                              <button
                                type="button"
                                onClick={() => void handleDocAction(doc, 'request_resubmission')}
                                className="rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-800 cursor-pointer"
                              >
                                Resubmit
                              </button>
                              <button
                                type="button"
                                onClick={() => void handleDocAction(doc, 'reject')}
                                className="rounded-lg border border-red-200 bg-red-50 px-2.5 py-1 text-xs font-semibold text-red-700 cursor-pointer"
                              >
                                Reject
                              </button>
                            </>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Onboarding Tasks */}
              <div className="rounded-2xl border border-slate-200 bg-white shadow-2xs overflow-hidden">
                <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3.5">
                  <h4 className="text-sm font-semibold text-slate-900">
                    Onboarding Tasks ({selectedCase.tasks_completed}/{selectedCase.tasks_total} completed)
                  </h4>
                  {selectedCase.stage !== 'completed' && (
                    <button
                      type="button"
                      onClick={() => {
                        setTaskAssigneeId(selectedCase.employee_id);
                        setShowTaskModal(true);
                      }}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-violet-200 bg-violet-50 px-3 py-1.5 text-xs font-semibold text-violet-800 hover:bg-violet-100 cursor-pointer"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Assign Task
                    </button>
                  )}
                </div>
                {caseTasks.length === 0 ? (
                  <div className="px-5 py-6 text-sm text-slate-500">No tasks assigned to this case yet.</div>
                ) : (
                  <div className="divide-y divide-slate-100">
                    {caseTasks.map((t) => (
                      <div key={t.id} className="px-5 py-3 flex items-center justify-between gap-2">
                        <div>
                          <div className="text-sm font-semibold text-slate-900">{t.title}</div>
                          <div className="text-xs text-slate-500">
                            Assigned to: {t.assigned_to_name} &bull; Due: {t.due_date}
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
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
                          {t.status !== 'Completed' && (
                            <button
                              type="button"
                              onClick={() =>
                                void hrService.updateTask(t.id, { status: 'Completed' }).then(() => load())
                              }
                              className="rounded-lg border border-slate-200 p-1 text-emerald-700 hover:bg-emerald-50 cursor-pointer"
                              title="Mark complete"
                            >
                              <CheckCircle2 className="h-4 w-4" />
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
        </div>
      )}

      {/* Create Onboarding Case Modal */}
      {showCreate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl border border-slate-200">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="font-display text-lg font-semibold text-slate-900">Create Onboarding Case</h3>
              <button type="button" onClick={() => setShowCreate(false)} className="text-slate-400 cursor-pointer">
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleCreateCase} className="mt-4 space-y-4">
              <FormField id="onb-emp" label="Employee" required>
                <select
                  id="onb-emp"
                  required
                  value={employeeId}
                  onChange={(e) => setEmployeeId(e.target.value)}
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
              <FormField id="onb-join" label="Joining Date" required>
                <input
                  id="onb-join"
                  type="date"
                  required
                  value={joiningDate}
                  onChange={(e) => setJoiningDate(e.target.value)}
                  className={enterpriseInputClass}
                />
              </FormField>
              <FormField id="onb-coord" label="Onboarding Coordinator">
                <select
                  id="onb-coord"
                  value={coordinatorId}
                  onChange={(e) => setCoordinatorId(e.target.value)}
                  className={enterpriseInputClass}
                >
                  <option value="">None</option>
                  {employees.map((e) => (
                    <option key={e.id} value={e.id}>
                      {e.full_name}
                    </option>
                  ))}
                </select>
              </FormField>
              <FormField id="onb-notes" label="Notes">
                <textarea
                  id="onb-notes"
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className={enterpriseInputClass}
                />
              </FormField>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowCreate(false)}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-xl bg-violet-700 px-4 py-2 text-sm font-semibold text-white hover:bg-violet-800 cursor-pointer"
                >
                  Create Case
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Request Document Modal */}
      {showDocModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl border border-slate-200">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="font-display text-lg font-semibold text-slate-900">Request Document</h3>
              <button type="button" onClick={() => setShowDocModal(false)} className="text-slate-400 cursor-pointer">
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleRequestDoc} className="mt-4 space-y-4">
              <FormField id="doc-title" label="Document Title" required>
                <input
                  id="doc-title"
                  required
                  placeholder="e.g. Government Photo ID"
                  value={docTitle}
                  onChange={(e) => setDocTitle(e.target.value)}
                  className={enterpriseInputClass}
                />
              </FormField>
              <FormField id="doc-type" label="Document Category">
                <select
                  id="doc-type"
                  value={docType}
                  onChange={(e) => setDocType(e.target.value)}
                  className={enterpriseInputClass}
                >
                  <option value="government_id">Government ID</option>
                  <option value="tax_form">Tax / Payroll Form</option>
                  <option value="education">Education Certificate</option>
                  <option value="signed_offer">Signed Offer Letter</option>
                  <option value="other">Other</option>
                </select>
              </FormField>
              <FormField id="doc-due" label="Due Date">
                <input
                  id="doc-due"
                  type="date"
                  value={docDueDate}
                  onChange={(e) => setDocDueDate(e.target.value)}
                  className={enterpriseInputClass}
                />
              </FormField>
              <label className="flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={docMandatory}
                  onChange={(e) => setDocMandatory(e.target.checked)}
                />
                Mandatory for onboarding completion
              </label>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowDocModal(false)}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-xl bg-violet-700 px-4 py-2 text-sm font-semibold text-white hover:bg-violet-800 cursor-pointer"
                >
                  Send Request
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Assign Onboarding Task Modal */}
      {showTaskModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl border border-slate-200">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="font-display text-lg font-semibold text-slate-900">Assign Onboarding Task</h3>
              <button type="button" onClick={() => setShowTaskModal(false)} className="text-slate-400 cursor-pointer">
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleCreateOnboardingTask} className="mt-4 space-y-4">
              <FormField id="ot-title" label="Task Title" required>
                <input
                  id="ot-title"
                  required
                  value={taskTitle}
                  onChange={(e) => setTaskTitle(e.target.value)}
                  placeholder="e.g. Complete Security Compliance Briefing"
                  className={enterpriseInputClass}
                />
              </FormField>
              <FormField id="ot-assignee" label="Assignee" required>
                <select
                  id="ot-assignee"
                  required
                  value={taskAssigneeId}
                  onChange={(e) => setTaskAssigneeId(e.target.value)}
                  className={enterpriseInputClass}
                >
                  {employees.map((e) => (
                    <option key={e.id} value={e.id}>
                      {e.full_name} ({e.employee_code})
                    </option>
                  ))}
                </select>
              </FormField>
              <FormField id="ot-due" label="Due Date" required>
                <input
                  id="ot-due"
                  type="date"
                  required
                  value={taskDue}
                  onChange={(e) => setTaskDue(e.target.value)}
                  className={enterpriseInputClass}
                />
              </FormField>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowTaskModal(false)}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-xl bg-violet-700 px-4 py-2 text-sm font-semibold text-white hover:bg-violet-800 cursor-pointer"
                >
                  Assign Task
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Complete Onboarding Modal */}
      {showCompleteModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl border border-slate-200">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="font-display text-lg font-semibold text-slate-900">Complete Onboarding</h3>
              <button type="button" onClick={() => setShowCompleteModal(false)} className="text-slate-400 cursor-pointer">
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleCompleteCase} className="mt-4 space-y-4">
              <p className="text-sm text-slate-600">
                Mandatory documents must be verified and onboarding tasks completed unless an authorized exception is recorded.
              </p>
              <label className="flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={exceptionApproved}
                  onChange={(e) => setExceptionApproved(e.target.checked)}
                />
                Approve completion with authorized exception
              </label>
              {exceptionApproved && (
                <FormField id="exc-reason" label="Exception Reason" required>
                  <textarea
                    id="exc-reason"
                    required
                    rows={2}
                    value={exceptionReason}
                    onChange={(e) => setExceptionReason(e.target.value)}
                    className={enterpriseInputClass}
                  />
                </FormField>
              )}
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowCompleteModal(false)}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700 cursor-pointer"
                >
                  Confirm Completion
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
