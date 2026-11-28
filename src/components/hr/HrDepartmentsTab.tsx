import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Building2, Edit3, Loader2, Plus, Power, Users, X } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { ApiError } from '../../services/apiClient';
import { hrService } from '../../services/hrService';
import { AlertBanner, enterpriseInputClass, FormField } from '../common/FormControls';
import type { Department, Employee } from '../../types/hr';

export function HrDepartmentsTab() {
  const { notifySuccess } = useAuth();
  const [departments, setDepartments] = useState<Department[]>([]);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState<Department | null>(null);
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [description, setDescription] = useState('');
  const [headEmployeeId, setHeadEmployeeId] = useState('');
  const [saving, setSaving] = useState(false);

  const [viewingDept, setViewingDept] = useState<Department | null>(null);
  const [deptMembers, setDeptMembers] = useState<Employee[]>([]);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [depts, emps] = await Promise.all([
        hrService.listDepartments(),
        hrService.listEmployees({ page_size: 100 }),
      ]);
      setDepartments(depts);
      setEmployees(emps.items);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to load departments.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  function openCreate() {
    setEditing(null);
    setName('');
    setCode('');
    setDescription('');
    setHeadEmployeeId('');
    setShowModal(true);
  }

  function openEdit(dept: Department) {
    setEditing(dept);
    setName(dept.name);
    setCode(dept.code);
    setDescription(dept.description || '');
    setHeadEmployeeId(dept.head_employee_id || '');
    setShowModal(true);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      if (editing) {
        await hrService.updateDepartment(editing.id, {
          name: name.trim(),
          code: code.trim() || undefined,
          description: description.trim() || undefined,
          head_employee_id: headEmployeeId || '',
        });
        notifySuccess(`Updated department ${name}.`);
      } else {
        await hrService.createDepartment({
          name: name.trim(),
          code: code.trim() || undefined,
          description: description.trim() || undefined,
          head_employee_id: headEmployeeId || null,
        });
        notifySuccess(`Created department ${name}.`);
      }
      setShowModal(false);
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not save department.');
    } finally {
      setSaving(false);
    }
  }

  async function handleToggleActive(dept: Department) {
    setError(null);
    try {
      await hrService.updateDepartment(dept.id, { is_active: !dept.is_active });
      notifySuccess(`${dept.name} marked ${dept.is_active ? 'inactive' : 'active'}.`);
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not update department status.');
    }
  }

  async function handleViewEmployees(dept: Department) {
    setViewingDept(dept);
    try {
      const members = await hrService.getDepartmentEmployees(dept.id);
      setDeptMembers(members);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not load department employees.');
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="font-display text-xl font-bold text-slate-900">Department Management</h2>
          <p className="text-sm text-slate-600 mt-0.5">
            Organize business units, assign department heads, and protect active employee assignments.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-2 rounded-xl bg-violet-700 px-4 py-2 text-xs font-semibold text-white hover:bg-violet-800 cursor-pointer self-start"
        >
          <Plus className="h-4 w-4" />
          New Department
        </button>
      </div>

      {error && <AlertBanner variant="error" message={error} />}

      {loading ? (
        <div className="flex justify-center py-12">
          <Loader2 className="h-6 w-6 animate-spin text-violet-700" />
        </div>
      ) : departments.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
          No departments created yet. Create your first department to organize employees.
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {departments.map((dept) => (
            <div
              key={dept.id}
              className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs flex flex-col justify-between gap-4"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Building2 className="h-4 w-4 text-violet-700 shrink-0" />
                    <h3 className="font-semibold text-slate-900">{dept.name}</h3>
                  </div>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[11px] font-medium border ${
                      dept.is_active
                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                        : 'bg-slate-100 text-slate-600 border-slate-200'
                    }`}
                  >
                    {dept.is_active ? 'Active' : 'Inactive'}
                  </span>
                </div>
                <div className="mt-1 font-mono-data text-xs text-slate-500">Code: {dept.code}</div>
                {dept.description && (
                  <p className="mt-2 text-xs text-slate-600 line-clamp-2">{dept.description}</p>
                )}
                <div className="mt-3 text-xs text-slate-600">
                  Head: <span className="font-medium text-slate-900">{dept.head_name || 'Unassigned'}</span>
                </div>
                <div className="mt-1 text-xs text-slate-600">
                  Active Employees: <span className="font-semibold text-slate-900">{dept.employee_count}</span>
                </div>
              </div>

              <div className="flex items-center justify-between border-t border-slate-100 pt-3">
                <button
                  type="button"
                  onClick={() => void handleViewEmployees(dept)}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-violet-700 hover:text-violet-800 cursor-pointer"
                >
                  <Users className="h-3.5 w-3.5" />
                  View Team
                </button>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => openEdit(dept)}
                    className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:text-violet-700 cursor-pointer"
                    title="Edit department"
                  >
                    <Edit3 className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleToggleActive(dept)}
                    className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:text-amber-700 cursor-pointer"
                    title={dept.is_active ? 'Deactivate department' : 'Activate department'}
                  >
                    <Power className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl border border-slate-200">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="font-display text-lg font-semibold text-slate-900">
                {editing ? 'Edit Department' : 'Create Department'}
              </h3>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="rounded-lg p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="mt-4 space-y-4">
              <FormField id="dept-name" label="Department Name" required>
                <input
                  id="dept-name"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className={enterpriseInputClass}
                />
              </FormField>
              <FormField id="dept-code" label="Department Code">
                <input
                  id="dept-code"
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  placeholder="ENG, HR, FIN..."
                  className={enterpriseInputClass}
                />
              </FormField>
              <FormField id="dept-head" label="Department Head">
                <select
                  id="dept-head"
                  value={headEmployeeId}
                  onChange={(e) => setHeadEmployeeId(e.target.value)}
                  className={enterpriseInputClass}
                >
                  <option value="">Unassigned</option>
                  {employees.map((emp) => (
                    <option key={emp.id} value={emp.id}>
                      {emp.full_name} ({emp.employee_code})
                    </option>
                  ))}
                </select>
              </FormField>
              <FormField id="dept-desc" label="Description">
                <textarea
                  id="dept-desc"
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className={enterpriseInputClass}
                />
              </FormField>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-2 rounded-xl bg-violet-700 px-4 py-2 text-sm font-semibold text-white hover:bg-violet-800 cursor-pointer"
                >
                  {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                  {editing ? 'Save' : 'Create'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {viewingDept && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
          <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl border border-slate-200">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="font-display text-lg font-semibold text-slate-900">
                {viewingDept.name} — Team Members
              </h3>
              <button
                type="button"
                onClick={() => setViewingDept(null)}
                className="rounded-lg p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="mt-4 divide-y divide-slate-100 max-h-80 overflow-y-auto">
              {deptMembers.length === 0 ? (
                <p className="py-6 text-center text-sm text-slate-500">
                  No employees assigned to this department.
                </p>
              ) : (
                deptMembers.map((m) => (
                  <div key={m.id} className="py-2.5 flex items-center justify-between">
                    <div>
                      <div className="text-sm font-semibold text-slate-900">{m.full_name}</div>
                      <div className="text-xs text-slate-500">{m.designation} &bull; {m.work_email}</div>
                    </div>
                    <span className="font-mono-data text-xs text-slate-600">{m.employee_code}</span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
