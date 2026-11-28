import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  Download,
  Edit3,
  Eye,
  Loader2,
  Plus,
  Search,
  UserMinus,
  X,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { ApiError } from '../../services/apiClient';
import { hrService } from '../../services/hrService';
import { AlertBanner, enterpriseInputClass, FormField } from '../common/FormControls';
import type {
  Department,
  Employee,
  EmployeeStatus,
  EmploymentType,
} from '../../types/hr';

export function HrDirectoryTab() {
  const { notifySuccess } = useAuth();
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const pageSize = 10;

  const [departments, setDepartments] = useState<Department[]>([]);
  const [search, setSearch] = useState('');
  const [deptFilter, setDeptFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [showForm, setShowForm] = useState(false);
  const [editingEmployee, setEditingEmployee] = useState<Employee | null>(null);
  const [selectedProfile, setSelectedProfile] = useState<Employee | null>(null);
  const [saving, setSaving] = useState(false);

  // Form fields
  const [employeeCode, setEmployeeCode] = useState('');
  const [fullName, setFullName] = useState('');
  const [workEmail, setWorkEmail] = useState('');
  const [personalEmail, setPersonalEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [departmentId, setDepartmentId] = useState('');
  const [designation, setDesignation] = useState('');
  const [reportingManagerId, setReportingManagerId] = useState('');
  const [joiningDate, setJoiningDate] = useState(new Date().toISOString().slice(0, 10));
  const [employmentType, setEmploymentType] = useState<EmploymentType>('full_time');
  const [workLocation, setWorkLocation] = useState('Headquarters');
  const [empStatus, setEmpStatus] = useState<EmployeeStatus>('active');
  const [salary, setSalary] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [empRes, deptRes] = await Promise.all([
        hrService.listEmployees({
          search: search || undefined,
          department_id: deptFilter || undefined,
          status: statusFilter || undefined,
          page,
          page_size: pageSize,
        }),
        hrService.listDepartments(),
      ]);
      setEmployees(empRes.items);
      setTotal(empRes.total);
      setDepartments(deptRes);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to load employees.');
    } finally {
      setLoading(false);
    }
  }, [search, deptFilter, statusFilter, page]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  function openCreate() {
    setEditingEmployee(null);
    setEmployeeCode('');
    setFullName('');
    setWorkEmail('');
    setPersonalEmail('');
    setPhone('');
    setDepartmentId('');
    setDesignation('');
    setReportingManagerId('');
    setJoiningDate(new Date().toISOString().slice(0, 10));
    setEmploymentType('full_time');
    setWorkLocation('Headquarters');
    setEmpStatus('active');
    setSalary('');
    setShowForm(true);
  }

  function openEdit(emp: Employee) {
    setEditingEmployee(emp);
    setEmployeeCode(emp.employee_code);
    setFullName(emp.full_name);
    setWorkEmail(emp.work_email);
    setPersonalEmail(emp.personal_email || '');
    setPhone(emp.phone || '');
    setDepartmentId(emp.department_id || '');
    setDesignation(emp.designation);
    setReportingManagerId(emp.reporting_manager_id || '');
    setJoiningDate(emp.joining_date);
    setEmploymentType(emp.employment_type);
    setWorkLocation(emp.work_location);
    setEmpStatus(emp.status);
    setSalary(emp.salary != null ? String(emp.salary) : '');
    setShowForm(true);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      if (editingEmployee) {
        const updated = await hrService.updateEmployee(editingEmployee.id, {
          full_name: fullName.trim(),
          work_email: workEmail.trim(),
          personal_email: personalEmail.trim() || null,
          phone: phone.trim() || null,
          department_id: departmentId || '',
          designation: designation.trim(),
          reporting_manager_id: reportingManagerId || '',
          joining_date: joiningDate,
          employment_type: employmentType,
          work_location: workLocation.trim(),
          status: empStatus,
          salary: salary ? Number(salary) : null,
        });
        notifySuccess(`Updated employee ${updated.full_name}.`);
      } else {
        const created = await hrService.createEmployee({
          employee_code: employeeCode.trim() || undefined,
          full_name: fullName.trim(),
          work_email: workEmail.trim(),
          personal_email: personalEmail.trim() || null,
          phone: phone.trim() || null,
          department_id: departmentId || null,
          designation: designation.trim(),
          reporting_manager_id: reportingManagerId || null,
          joining_date: joiningDate,
          employment_type: employmentType,
          work_location: workLocation.trim(),
          status: empStatus,
          salary: salary ? Number(salary) : null,
        });
        notifySuccess(`Created employee ${created.full_name} (${created.employee_code}).`);
      }
      setShowForm(false);
      await loadData();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to save employee.');
    } finally {
      setSaving(false);
    }
  }

  async function handleDeactivate(emp: Employee) {
    setError(null);
    try {
      await hrService.deactivateEmployee(emp.id);
      notifySuccess(`Deactivated ${emp.full_name}.`);
      await loadData();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not deactivate employee.');
    }
  }

  async function handleExport() {
    try {
      await hrService.exportEmployeesCsv();
      notifySuccess('Exported employee directory CSV.');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'CSV export failed.');
    }
  }

  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="font-display text-xl font-bold text-slate-900">Employee Directory</h2>
          <p className="text-sm text-slate-600 mt-0.5">
            Manage organization employees, reporting lines, and restricted compensation records.
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => void handleExport()}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" />
            Export CSV
          </button>
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-2 rounded-xl bg-violet-700 px-4 py-2 text-xs font-semibold text-white hover:bg-violet-800 cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            Add Employee
          </button>
        </div>
      </div>

      {error && <AlertBanner variant="error" message={error} />}

      {/* Search & Filters */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs grid gap-3 sm:grid-cols-4">
        <div className="relative sm:col-span-2">
          <Search className="h-4 w-4 text-slate-400 absolute left-3 top-3" />
          <input
            type="text"
            placeholder="Search by name, email, code, designation..."
            value={search}
            onChange={(e) => {
              setPage(1);
              setSearch(e.target.value);
            }}
            className={`${enterpriseInputClass} pl-9`}
          />
        </div>
        <select
          value={deptFilter}
          onChange={(e) => {
            setPage(1);
            setDeptFilter(e.target.value);
          }}
          className={enterpriseInputClass}
        >
          <option value="">All Departments</option>
          {departments.map((d) => (
            <option key={d.id} value={d.id}>
              {d.name}
            </option>
          ))}
        </select>
        <select
          value={statusFilter}
          onChange={(e) => {
            setPage(1);
            setStatusFilter(e.target.value);
          }}
          className={enterpriseInputClass}
        >
          <option value="">All Statuses</option>
          <option value="active">Active</option>
          <option value="onboarding">Onboarding</option>
          <option value="on_leave">On Leave</option>
          <option value="inactive">Inactive</option>
        </select>
      </div>

      {/* Employee Table */}
      <div className="rounded-2xl border border-slate-200 bg-white shadow-2xs overflow-hidden">
        {loading ? (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="h-6 w-6 animate-spin text-violet-700" />
          </div>
        ) : employees.length === 0 ? (
          <div className="px-6 py-10 text-center text-sm text-slate-500">
            No employees match your filter. Click &ldquo;Add Employee&rdquo; to create one.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/70 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  <th className="px-5 py-3">Employee</th>
                  <th className="px-5 py-3">Code</th>
                  <th className="px-5 py-3">Department &amp; Role</th>
                  <th className="px-5 py-3">Joined</th>
                  <th className="px-5 py-3">Status</th>
                  <th className="px-5 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {employees.map((emp) => (
                  <tr key={emp.id} className="hover:bg-slate-50/60">
                    <td className="px-5 py-3.5">
                      <div className="font-semibold text-slate-900">{emp.full_name}</div>
                      <div className="text-xs text-slate-500">{emp.work_email}</div>
                    </td>
                    <td className="px-5 py-3.5 font-mono-data text-xs font-semibold text-slate-700">
                      {emp.employee_code}
                    </td>
                    <td className="px-5 py-3.5">
                      <div className="text-slate-900">{emp.designation}</div>
                      <div className="text-xs text-slate-500">
                        {emp.department_name || 'Unassigned'}
                      </div>
                    </td>
                    <td className="px-5 py-3.5 font-mono-data text-xs text-slate-600">
                      {emp.joining_date}
                    </td>
                    <td className="px-5 py-3.5">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-xs font-medium capitalize border ${
                          emp.status === 'active'
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                            : emp.status === 'onboarding'
                            ? 'bg-violet-50 text-violet-800 border-violet-200'
                            : emp.status === 'inactive'
                            ? 'bg-slate-100 text-slate-600 border-slate-200'
                            : 'bg-amber-50 text-amber-800 border-amber-200'
                        }`}
                      >
                        {emp.status.replace('_', ' ')}
                      </span>
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setSelectedProfile(emp)}
                          title="View Profile"
                          className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:text-violet-700 cursor-pointer"
                        >
                          <Eye className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => openEdit(emp)}
                          title="Edit Employee"
                          className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:text-violet-700 cursor-pointer"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                        </button>
                        {emp.status !== 'inactive' && (
                          <button
                            type="button"
                            onClick={() => void handleDeactivate(emp)}
                            title="Deactivate Employee"
                            className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:text-red-600 cursor-pointer"
                          >
                            <UserMinus className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {total > pageSize && (
          <div className="flex items-center justify-between border-t border-slate-100 px-5 py-3 text-xs text-slate-600">
            <span>
              Page {page} of {totalPages} ({total} total)
            </span>
            <div className="flex gap-2">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="rounded-lg border border-slate-200 px-3 py-1 disabled:opacity-50 cursor-pointer"
              >
                Previous
              </button>
              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => p + 1)}
                className="rounded-lg border border-slate-200 px-3 py-1 disabled:opacity-50 cursor-pointer"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Add/Edit Employee Modal */}
      {showForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
          <div className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl bg-white p-6 shadow-xl border border-slate-200">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="font-display text-lg font-semibold text-slate-900">
                {editingEmployee ? `Edit ${editingEmployee.full_name}` : 'Add New Employee'}
              </h3>
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="rounded-lg p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="mt-4 grid gap-4 sm:grid-cols-2">
              {!editingEmployee && (
                <FormField id="emp-code" label="Employee ID (auto if blank)">
                  <input
                    id="emp-code"
                    value={employeeCode}
                    onChange={(e) => setEmployeeCode(e.target.value)}
                    placeholder="EMP-0001"
                    className={enterpriseInputClass}
                  />
                </FormField>
              )}
              <FormField id="emp-name" label="Full Name" required>
                <input
                  id="emp-name"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className={enterpriseInputClass}
                />
              </FormField>
              <FormField id="emp-work-email" label="Work Email" required>
                <input
                  id="emp-work-email"
                  type="email"
                  required
                  value={workEmail}
                  onChange={(e) => setWorkEmail(e.target.value)}
                  className={enterpriseInputClass}
                />
              </FormField>
              <FormField id="emp-personal-email" label="Personal Email">
                <input
                  id="emp-personal-email"
                  type="email"
                  value={personalEmail}
                  onChange={(e) => setPersonalEmail(e.target.value)}
                  className={enterpriseInputClass}
                />
              </FormField>
              <FormField id="emp-phone" label="Phone">
                <input
                  id="emp-phone"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className={enterpriseInputClass}
                />
              </FormField>
              <FormField id="emp-dept" label="Department">
                <select
                  id="emp-dept"
                  value={departmentId}
                  onChange={(e) => setDepartmentId(e.target.value)}
                  className={enterpriseInputClass}
                >
                  <option value="">Unassigned</option>
                  {departments
                    .filter((d) => d.is_active)
                    .map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.name}
                      </option>
                    ))}
                </select>
              </FormField>
              <FormField id="emp-designation" label="Designation" required>
                <input
                  id="emp-designation"
                  required
                  value={designation}
                  onChange={(e) => setDesignation(e.target.value)}
                  className={enterpriseInputClass}
                />
              </FormField>
              <FormField id="emp-mgr" label="Reporting Manager">
                <select
                  id="emp-mgr"
                  value={reportingManagerId}
                  onChange={(e) => setReportingManagerId(e.target.value)}
                  className={enterpriseInputClass}
                >
                  <option value="">None</option>
                  {employees
                    .filter((m) => !editingEmployee || m.id !== editingEmployee.id)
                    .map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.full_name} ({m.employee_code})
                      </option>
                    ))}
                </select>
              </FormField>
              <FormField id="emp-join" label="Joining Date" required>
                <input
                  id="emp-join"
                  type="date"
                  required
                  value={joiningDate}
                  onChange={(e) => setJoiningDate(e.target.value)}
                  className={enterpriseInputClass}
                />
              </FormField>
              <FormField id="emp-type" label="Employment Type">
                <select
                  id="emp-type"
                  value={employmentType}
                  onChange={(e) => setEmploymentType(e.target.value as EmploymentType)}
                  className={enterpriseInputClass}
                >
                  <option value="full_time">Full Time</option>
                  <option value="part_time">Part Time</option>
                  <option value="contract">Contract</option>
                  <option value="intern">Intern</option>
                </select>
              </FormField>
              <FormField id="emp-loc" label="Work Location" required>
                <input
                  id="emp-loc"
                  required
                  value={workLocation}
                  onChange={(e) => setWorkLocation(e.target.value)}
                  className={enterpriseInputClass}
                />
              </FormField>
              <FormField id="emp-status" label="Status">
                <select
                  id="emp-status"
                  value={empStatus}
                  onChange={(e) => setEmpStatus(e.target.value as EmployeeStatus)}
                  className={enterpriseInputClass}
                >
                  <option value="active">Active</option>
                  <option value="onboarding">Onboarding</option>
                  <option value="on_leave">On Leave</option>
                  <option value="inactive">Inactive</option>
                </select>
              </FormField>
              <FormField id="emp-salary" label="Annual Compensation (HR Restricted)">
                <input
                  id="emp-salary"
                  type="number"
                  min={0}
                  step="100"
                  value={salary}
                  onChange={(e) => setSalary(e.target.value)}
                  placeholder="Optional"
                  className={enterpriseInputClass}
                />
              </FormField>

              <div className="sm:col-span-2 flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowForm(false)}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-2 rounded-xl bg-violet-700 px-5 py-2 text-sm font-semibold text-white hover:bg-violet-800 disabled:opacity-60 cursor-pointer"
                >
                  {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                  {editingEmployee ? 'Save Changes' : 'Create Employee'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Employee Profile Modal */}
      {selectedProfile && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
          <div className="w-full max-w-xl rounded-2xl bg-white p-6 shadow-xl border border-slate-200 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="font-display text-lg font-semibold text-slate-900">
                  {selectedProfile.full_name}
                </h3>
                <p className="text-xs text-slate-500">
                  {selectedProfile.employee_code} &bull; {selectedProfile.designation}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedProfile(null)}
                className="rounded-lg p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <dl className="grid gap-3 sm:grid-cols-2 text-sm">
              <div className="rounded-xl bg-slate-50 p-3">
                <dt className="text-xs text-slate-500">Work Email</dt>
                <dd className="font-medium text-slate-900">{selectedProfile.work_email}</dd>
              </div>
              <div className="rounded-xl bg-slate-50 p-3">
                <dt className="text-xs text-slate-500">Personal Email</dt>
                <dd className="font-medium text-slate-900">{selectedProfile.personal_email || '—'}</dd>
              </div>
              <div className="rounded-xl bg-slate-50 p-3">
                <dt className="text-xs text-slate-500">Phone</dt>
                <dd className="font-medium text-slate-900">{selectedProfile.phone || '—'}</dd>
              </div>
              <div className="rounded-xl bg-slate-50 p-3">
                <dt className="text-xs text-slate-500">Department</dt>
                <dd className="font-medium text-slate-900">{selectedProfile.department_name || 'Unassigned'}</dd>
              </div>
              <div className="rounded-xl bg-slate-50 p-3">
                <dt className="text-xs text-slate-500">Reporting Manager</dt>
                <dd className="font-medium text-slate-900">{selectedProfile.reporting_manager_name || '—'}</dd>
              </div>
              <div className="rounded-xl bg-slate-50 p-3">
                <dt className="text-xs text-slate-500">Joining Date</dt>
                <dd className="font-medium text-slate-900">{selectedProfile.joining_date}</dd>
              </div>
              <div className="rounded-xl bg-slate-50 p-3">
                <dt className="text-xs text-slate-500">Employment Type</dt>
                <dd className="font-medium text-slate-900 capitalize">
                  {selectedProfile.employment_type.replace('_', ' ')}
                </dd>
              </div>
              <div className="rounded-xl bg-slate-50 p-3">
                <dt className="text-xs text-slate-500">Work Location</dt>
                <dd className="font-medium text-slate-900">{selectedProfile.work_location}</dd>
              </div>
              <div className="rounded-xl bg-violet-50 border border-violet-100 p-3 sm:col-span-2">
                <dt className="text-xs text-violet-700 font-medium">Annual Compensation (HR Authorized)</dt>
                <dd className="font-semibold text-violet-950">
                  {selectedProfile.salary != null
                    ? `$${selectedProfile.salary.toLocaleString()}`
                    : 'Not set'}
                </dd>
              </div>
            </dl>
          </div>
        </div>
      )}
    </div>
  );
}
