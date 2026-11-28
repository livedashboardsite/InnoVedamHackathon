import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { CheckCircle2, Loader2, Plus, Search, X } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { ApiError } from '../../services/apiClient';
import { hrService } from '../../services/hrService';
import { AlertBanner, enterpriseInputClass, FormField } from '../common/FormControls';
import type { Employee, HrTask, TaskPriority, TaskStatus } from '../../types/hr';

export function HrTasksTab() {
  const { notifySuccess } = useAuth();
  const [tasks, setTasks] = useState<HrTask[]>([]);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [priorityFilter, setPriorityFilter] = useState('');

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [showCreate, setShowCreate] = useState(false);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [assigneeId, setAssigneeId] = useState('');
  const [dueDate, setDueDate] = useState(new Date().toISOString().slice(0, 10));
  const [priority, setPriority] = useState<TaskPriority>('medium');
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [taskList, empRes] = await Promise.all([
        hrService.listTasks({
          search: search || undefined,
          status: statusFilter || undefined,
          priority: priorityFilter || undefined,
        }),
        hrService.listEmployees({ page_size: 100 }),
      ]);
      setTasks(taskList);
      setEmployees(empRes.items);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to load HR tasks.');
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter, priorityFilter]);

  useEffect(() => {
    void load();
  }, [load]);

  async function handleCreate(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      await hrService.createTask({
        title: title.trim(),
        description: description.trim() || undefined,
        assigned_to_employee_id: assigneeId,
        due_date: dueDate,
        priority,
      });
      notifySuccess('HR task created and assigned.');
      setTitle('');
      setDescription('');
      setShowCreate(false);
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not create task.');
    } finally {
      setSaving(false);
    }
  }

  async function handleStatusChange(task: HrTask, newStatus: TaskStatus) {
    setError(null);
    try {
      await hrService.updateTask(task.id, { status: newStatus });
      notifySuccess(`Task "${task.title}" moved to ${newStatus}.`);
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not update task.');
    }
  }

  async function handleReassign(task: HrTask, newEmployeeId: string) {
    setError(null);
    try {
      await hrService.updateTask(task.id, { assigned_to_employee_id: newEmployeeId });
      notifySuccess(`Task "${task.title}" reassigned.`);
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not reassign task.');
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="font-display text-xl font-bold text-slate-900">HR Task Management</h2>
          <p className="text-sm text-slate-600 mt-0.5">
            Assign operational HR tasks, track deadlines, and monitor overdue items automatically.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setAssigneeId(employees[0]?.id || '');
            setShowCreate(true);
          }}
          className="inline-flex items-center gap-2 rounded-xl bg-violet-700 px-4 py-2 text-xs font-semibold text-white hover:bg-violet-800 cursor-pointer self-start"
        >
          <Plus className="h-4 w-4" />
          New HR Task
        </button>
      </div>

      {error && <AlertBanner variant="error" message={error} />}

      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs grid gap-3 sm:grid-cols-4">
        <div className="relative sm:col-span-2">
          <Search className="h-4 w-4 text-slate-400 absolute left-3 top-3" />
          <input
            type="text"
            placeholder="Search tasks..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className={`${enterpriseInputClass} pl-9`}
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className={enterpriseInputClass}
        >
          <option value="">All Statuses</option>
          <option value="To Do">To Do</option>
          <option value="In Progress">In Progress</option>
          <option value="Under Review">Under Review</option>
          <option value="Completed">Completed</option>
          <option value="Overdue">Overdue</option>
        </select>
        <select
          value={priorityFilter}
          onChange={(e) => setPriorityFilter(e.target.value)}
          className={enterpriseInputClass}
        >
          <option value="">All Priorities</option>
          <option value="low">Low</option>
          <option value="medium">Medium</option>
          <option value="high">High</option>
          <option value="urgent">Urgent</option>
        </select>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white shadow-2xs divide-y divide-slate-100">
        {loading ? (
          <div className="flex justify-center py-12">
            <Loader2 className="h-6 w-6 animate-spin text-violet-700" />
          </div>
        ) : tasks.length === 0 ? (
          <div className="px-6 py-10 text-center text-sm text-slate-500">
            No tasks match your filters.
          </div>
        ) : (
          tasks.map((t) => (
            <div key={t.id} className="p-5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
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
                  <span className="rounded-full bg-violet-50 border border-violet-200 px-2 py-0.5 text-[11px] font-medium text-violet-800 capitalize">
                    {t.priority}
                  </span>
                </div>
                {t.description && <p className="text-xs text-slate-600 mt-1">{t.description}</p>}
                <div className="text-xs text-slate-500 mt-1">
                  Assignee: <strong>{t.assigned_to_name}</strong> &bull; Due: <span className="font-mono-data">{t.due_date}</span>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={t.assigned_to_employee_id}
                  onChange={(e) => void handleReassign(t, e.target.value)}
                  className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-700"
                  aria-label="Reassign task"
                >
                  {employees.map((e) => (
                    <option key={e.id} value={e.id}>
                      {e.full_name}
                    </option>
                  ))}
                </select>
                <select
                  value={t.is_overdue ? 'To Do' : t.status}
                  onChange={(e) => void handleStatusChange(t, e.target.value as TaskStatus)}
                  className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-700"
                  aria-label="Task status"
                >
                  <option value="To Do">To Do</option>
                  <option value="In Progress">In Progress</option>
                  <option value="Under Review">Under Review</option>
                  <option value="Completed">Completed</option>
                </select>
                {t.status !== 'Completed' && (
                  <button
                    type="button"
                    onClick={() => void handleStatusChange(t, 'Completed')}
                    className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 cursor-pointer"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Complete
                  </button>
                )}
              </div>
            </div>
          ))
        )}
      </div>

      {showCreate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl border border-slate-200">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="font-display text-lg font-semibold text-slate-900">Create HR Task</h3>
              <button type="button" onClick={() => setShowCreate(false)} className="text-slate-400 cursor-pointer">
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleCreate} className="mt-4 space-y-4">
              <FormField id="tsk-title" label="Title" required>
                <input
                  id="tsk-title"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className={enterpriseInputClass}
                />
              </FormField>
              <FormField id="tsk-desc" label="Description">
                <textarea
                  id="tsk-desc"
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className={enterpriseInputClass}
                />
              </FormField>
              <FormField id="tsk-emp" label="Assign To" required>
                <select
                  id="tsk-emp"
                  required
                  value={assigneeId}
                  onChange={(e) => setAssigneeId(e.target.value)}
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
              <div className="grid gap-3 grid-cols-2">
                <FormField id="tsk-due" label="Due Date" required>
                  <input
                    id="tsk-due"
                    type="date"
                    required
                    value={dueDate}
                    onChange={(e) => setDueDate(e.target.value)}
                    className={enterpriseInputClass}
                  />
                </FormField>
                <FormField id="tsk-prio" label="Priority">
                  <select
                    id="tsk-prio"
                    value={priority}
                    onChange={(e) => setPriority(e.target.value as TaskPriority)}
                    className={enterpriseInputClass}
                  >
                    <option value="low">Low</option>
                    <option value="medium">Medium</option>
                    <option value="high">High</option>
                    <option value="urgent">Urgent</option>
                  </select>
                </FormField>
              </div>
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
                  Create Task
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
