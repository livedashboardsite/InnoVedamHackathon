import { ApiError, apiRequest, getStoredToken } from './apiClient';
import type {
  AttendanceCorrectionRequest,
  AttendanceRecord,
  AttendanceStatus,
  Department,
  Employee,
  EmployeeDocument,
  EmployeeDocumentCategory,
  EmployeeListResponse,
  EmployeeStatus,
  EmploymentType,
  HrAnalytics,
  HrEventLog,
  HrNotification,
  HrOverview,
  HrTask,
  LeaveBalance,
  LeavePolicy,
  LeaveRequest,
  LeaveType,
  OnboardingCase,
  OnboardingDocument,
  OnboardingStage,
  TaskPriority,
  TaskStatus,
} from '../types/hr';

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || '/api').replace(/\/$/, '');

async function uploadMultipart<T>(path: string, file: File): Promise<T> {
  const formData = new FormData();
  formData.append('file', file);
  const headers = new Headers();
  const token = getStoredToken();
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }
  const response = await fetch(`${API_BASE_URL}${path}`, {
    method: 'POST',
    headers,
    body: formData,
  });
  const parsed = await response.json().catch(() => null);
  if (!response.ok) {
    const msg =
      (parsed && typeof parsed.detail === 'string' && parsed.detail) ||
      `Upload failed with status ${response.status}`;
    throw new ApiError(msg, response.status);
  }
  return parsed as T;
}

async function downloadAuthenticatedFile(path: string, fallbackName: string): Promise<void> {
  const headers = new Headers();
  const token = getStoredToken();
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }
  const response = await fetch(`${API_BASE_URL}${path}`, { method: 'GET', headers });
  if (!response.ok) {
    throw new ApiError(`Download failed with status ${response.status}`, response.status);
  }
  const blob = await response.blob();
  const url = window.URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fallbackName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.URL.revokeObjectURL(url);
}

export const hrService = {
  // Overview, Analytics, Events
  getOverview(): Promise<HrOverview> {
    return apiRequest<HrOverview>('/hr/overview', { method: 'GET', authenticated: true });
  },

  getAnalytics(): Promise<HrAnalytics> {
    return apiRequest<HrAnalytics>('/hr/analytics', { method: 'GET', authenticated: true });
  },

  listEvents(params?: { process_name?: string; activity?: string; limit?: number }): Promise<HrEventLog[]> {
    const qs = new URLSearchParams();
    if (params?.process_name) qs.set('process_name', params.process_name);
    if (params?.activity) qs.set('activity', params.activity);
    if (params?.limit) qs.set('limit', String(params.limit));
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return apiRequest<HrEventLog[]>(`/hr/events${suffix}`, { method: 'GET', authenticated: true });
  },

  // Departments
  listDepartments(): Promise<Department[]> {
    return apiRequest<Department[]>('/hr/departments', { method: 'GET', authenticated: true });
  },

  createDepartment(payload: {
    name: string;
    code?: string;
    description?: string;
    head_employee_id?: string | null;
  }): Promise<Department> {
    return apiRequest<Department>('/hr/departments', {
      method: 'POST',
      authenticated: true,
      body: JSON.stringify(payload),
    });
  },

  updateDepartment(
    id: string,
    payload: Partial<{
      name: string;
      code: string;
      description: string;
      head_employee_id: string | null;
      is_active: boolean;
    }>
  ): Promise<Department> {
    return apiRequest<Department>(`/hr/departments/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      authenticated: true,
      body: JSON.stringify(payload),
    });
  },

  getDepartmentEmployees(id: string): Promise<Employee[]> {
    return apiRequest<Employee[]>(`/hr/departments/${encodeURIComponent(id)}/employees`, {
      method: 'GET',
      authenticated: true,
    });
  },

  // Employees
  listEmployees(params?: {
    search?: string;
    department_id?: string;
    status?: string;
    employment_type?: string;
    page?: number;
    page_size?: number;
  }): Promise<EmployeeListResponse> {
    const qs = new URLSearchParams();
    if (params?.search) qs.set('search', params.search);
    if (params?.department_id) qs.set('department_id', params.department_id);
    if (params?.status) qs.set('status', params.status);
    if (params?.employment_type) qs.set('employment_type', params.employment_type);
    if (params?.page) qs.set('page', String(params.page));
    if (params?.page_size) qs.set('page_size', String(params.page_size));
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return apiRequest<EmployeeListResponse>(`/hr/employees${suffix}`, {
      method: 'GET',
      authenticated: true,
    });
  },

  createEmployee(payload: {
    employee_code?: string;
    full_name: string;
    personal_email?: string | null;
    work_email: string;
    phone?: string | null;
    department_id?: string | null;
    designation: string;
    reporting_manager_id?: string | null;
    joining_date: string;
    employment_type: EmploymentType;
    work_location: string;
    status: EmployeeStatus;
    salary?: number | null;
  }): Promise<Employee> {
    return apiRequest<Employee>('/hr/employees', {
      method: 'POST',
      authenticated: true,
      body: JSON.stringify(payload),
    });
  },

  updateEmployee(
    id: string,
    payload: Partial<{
      full_name: string;
      personal_email: string | null;
      work_email: string;
      phone: string | null;
      department_id: string | null;
      designation: string;
      reporting_manager_id: string | null;
      joining_date: string;
      employment_type: EmploymentType;
      work_location: string;
      status: EmployeeStatus;
      salary: number | null;
    }>
  ): Promise<Employee> {
    return apiRequest<Employee>(`/hr/employees/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      authenticated: true,
      body: JSON.stringify(payload),
    });
  },

  deactivateEmployee(id: string): Promise<Employee> {
    return apiRequest<Employee>(`/hr/employees/${encodeURIComponent(id)}/deactivate`, {
      method: 'POST',
      authenticated: true,
    });
  },

  exportEmployeesCsv(): Promise<void> {
    return downloadAuthenticatedFile('/hr/employees/export', 'employees.csv');
  },

  // Onboarding
  listOnboardingCases(): Promise<OnboardingCase[]> {
    return apiRequest<OnboardingCase[]>('/hr/onboarding/cases', {
      method: 'GET',
      authenticated: true,
    });
  },

  createOnboardingCase(payload: {
    employee_id: string;
    joining_date: string;
    coordinator_employee_id?: string | null;
    notes?: string;
  }): Promise<OnboardingCase> {
    return apiRequest<OnboardingCase>('/hr/onboarding/cases', {
      method: 'POST',
      authenticated: true,
      body: JSON.stringify(payload),
    });
  },

  updateOnboardingStage(
    caseId: string,
    payload: {
      stage: OnboardingStage;
      equipment_allocated?: boolean;
      training_completed?: boolean;
      notes?: string;
    }
  ): Promise<OnboardingCase> {
    return apiRequest<OnboardingCase>(`/hr/onboarding/cases/${encodeURIComponent(caseId)}/stage`, {
      method: 'PATCH',
      authenticated: true,
      body: JSON.stringify(payload),
    });
  },

  requestOnboardingDocument(
    caseId: string,
    payload: {
      title: string;
      doc_type: string;
      mandatory: boolean;
      due_date?: string | null;
      notes?: string;
    }
  ): Promise<OnboardingDocument> {
    return apiRequest<OnboardingDocument>(
      `/hr/onboarding/cases/${encodeURIComponent(caseId)}/documents`,
      {
        method: 'POST',
        authenticated: true,
        body: JSON.stringify(payload),
      }
    );
  },

  uploadOnboardingDocument(docId: string, file: File): Promise<OnboardingDocument> {
    return uploadMultipart<OnboardingDocument>(
      `/hr/onboarding/documents/${encodeURIComponent(docId)}/upload`,
      file
    );
  },

  verifyOnboardingDocument(
    docId: string,
    payload: { action: 'verify' | 'reject' | 'request_resubmission'; reason?: string }
  ): Promise<OnboardingDocument> {
    return apiRequest<OnboardingDocument>(
      `/hr/onboarding/documents/${encodeURIComponent(docId)}/verify`,
      {
        method: 'POST',
        authenticated: true,
        body: JSON.stringify(payload),
      }
    );
  },

  downloadOnboardingDocument(docId: string, filename: string): Promise<void> {
    return downloadAuthenticatedFile(
      `/hr/onboarding/documents/${encodeURIComponent(docId)}/download`,
      filename
    );
  },

  completeOnboardingCase(
    caseId: string,
    payload: { exception_approved?: boolean; exception_reason?: string }
  ): Promise<OnboardingCase> {
    return apiRequest<OnboardingCase>(
      `/hr/onboarding/cases/${encodeURIComponent(caseId)}/complete`,
      {
        method: 'POST',
        authenticated: true,
        body: JSON.stringify(payload),
      }
    );
  },

  // Tasks
  listTasks(params?: { status?: string; priority?: string; search?: string }): Promise<HrTask[]> {
    const qs = new URLSearchParams();
    if (params?.status) qs.set('status', params.status);
    if (params?.priority) qs.set('priority', params.priority);
    if (params?.search) qs.set('search', params.search);
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return apiRequest<HrTask[]>(`/hr/tasks${suffix}`, { method: 'GET', authenticated: true });
  },

  createTask(payload: {
    title: string;
    description?: string;
    assigned_to_employee_id: string;
    due_date: string;
    priority: TaskPriority;
    related_case_id?: string | null;
  }): Promise<HrTask> {
    return apiRequest<HrTask>('/hr/tasks', {
      method: 'POST',
      authenticated: true,
      body: JSON.stringify(payload),
    });
  },

  updateTask(
    taskId: string,
    payload: Partial<{
      title: string;
      description: string;
      assigned_to_employee_id: string;
      due_date: string;
      priority: TaskPriority;
      status: TaskStatus;
      review_notes: string;
    }>
  ): Promise<HrTask> {
    return apiRequest<HrTask>(`/hr/tasks/${encodeURIComponent(taskId)}`, {
      method: 'PATCH',
      authenticated: true,
      body: JSON.stringify(payload),
    });
  },

  // Leave (HR)
  getLeavePolicy(): Promise<LeavePolicy> {
    return apiRequest<LeavePolicy>('/hr/leave/policy', { method: 'GET', authenticated: true });
  },

  updateLeavePolicy(payload: {
    annual_days: number;
    sick_days: number;
    casual_days: number;
    parental_days: number;
    require_document_above_days: number;
  }): Promise<LeavePolicy> {
    return apiRequest<LeavePolicy>('/hr/leave/policy', {
      method: 'PUT',
      authenticated: true,
      body: JSON.stringify(payload),
    });
  },

  listAllLeaveRequests(params?: { status?: string; leave_type?: string }): Promise<LeaveRequest[]> {
    const qs = new URLSearchParams();
    if (params?.status) qs.set('status', params.status);
    if (params?.leave_type) qs.set('leave_type', params.leave_type);
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return apiRequest<LeaveRequest[]>(`/hr/leave/requests${suffix}`, {
      method: 'GET',
      authenticated: true,
    });
  },

  decideLeaveRequest(
    requestId: string,
    payload: { action: 'approve' | 'reject' | 'request_info'; comment?: string }
  ): Promise<LeaveRequest> {
    return apiRequest<LeaveRequest>(
      `/hr/leave/requests/${encodeURIComponent(requestId)}/decision`,
      {
        method: 'POST',
        authenticated: true,
        body: JSON.stringify(payload),
      }
    );
  },

  // Attendance
  listAttendance(params?: {
    date?: string;
    employee_id?: string;
    department_name?: string;
  }): Promise<AttendanceRecord[]> {
    const qs = new URLSearchParams();
    if (params?.date) qs.set('date', params.date);
    if (params?.employee_id) qs.set('employee_id', params.employee_id);
    if (params?.department_name) qs.set('department_name', params.department_name);
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return apiRequest<AttendanceRecord[]>(`/hr/attendance${suffix}`, {
      method: 'GET',
      authenticated: true,
    });
  },

  markAttendance(payload: {
    employee_id: string;
    date: string;
    status: AttendanceStatus;
    notes?: string;
  }): Promise<AttendanceRecord> {
    return apiRequest<AttendanceRecord>('/hr/attendance', {
      method: 'POST',
      authenticated: true,
      body: JSON.stringify(payload),
    });
  },

  correctAttendance(
    recordId: string,
    payload: { status: AttendanceStatus; correction_reason: string }
  ): Promise<AttendanceRecord> {
    return apiRequest<AttendanceRecord>(
      `/hr/attendance/${encodeURIComponent(recordId)}/correct`,
      {
        method: 'PATCH',
        authenticated: true,
        body: JSON.stringify(payload),
      }
    );
  },

  exportAttendanceCsv(params?: {
    date?: string;
    employee_id?: string;
    department_name?: string;
  }): Promise<void> {
    const qs = new URLSearchParams();
    if (params?.date) qs.set('date', params.date);
    if (params?.employee_id) qs.set('employee_id', params.employee_id);
    if (params?.department_name) qs.set('department_name', params.department_name);
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return downloadAuthenticatedFile(`/hr/attendance/export${suffix}`, 'attendance.csv');
  },

  // Employee Self-Service
  getMyProfile(): Promise<Employee | null> {
    return apiRequest<Employee | null>('/hr/me/profile', { method: 'GET', authenticated: true });
  },

  updateMyProfile(payload: {
    full_name?: string;
    personal_email?: string;
    phone?: string;
    address?: string;
    emergency_contact?: string;
  }): Promise<Employee> {
    return apiRequest<Employee>('/hr/me/profile', {
      method: 'PATCH',
      authenticated: true,
      body: JSON.stringify(payload),
    });
  },

  getMyActivity(limit = 20): Promise<HrEventLog[]> {
    return apiRequest<HrEventLog[]>(`/hr/me/activity?limit=${limit}`, {
      method: 'GET',
      authenticated: true,
    });
  },

  listMyDocuments(): Promise<EmployeeDocument[]> {
    return apiRequest<EmployeeDocument[]>('/hr/me/documents', {
      method: 'GET',
      authenticated: true,
    });
  },

  async uploadMyDocument(payload: {
    category: EmployeeDocumentCategory;
    title: string;
    file: File;
    replaceDocId?: string;
  }): Promise<EmployeeDocument> {
    const formData = new FormData();
    formData.append('category', payload.category);
    formData.append('title', payload.title);
    if (payload.replaceDocId) {
      formData.append('replace_doc_id', payload.replaceDocId);
    }
    formData.append('file', payload.file);
    const headers = new Headers();
    const token = getStoredToken();
    if (token) headers.set('Authorization', `Bearer ${token}`);
    const response = await fetch(`${API_BASE_URL}/hr/me/documents/upload`, {
      method: 'POST',
      headers,
      body: formData,
    });
    const parsed = await response.json().catch(() => null);
    if (!response.ok) {
      const msg =
        (parsed && typeof parsed.detail === 'string' && parsed.detail) ||
        `Upload failed with status ${response.status}`;
      throw new ApiError(msg, response.status);
    }
    return parsed as EmployeeDocument;
  },

  downloadMyDocument(docId: string, filename: string): Promise<void> {
    return downloadAuthenticatedFile(
      `/hr/me/documents/${encodeURIComponent(docId)}/download`,
      filename
    );
  },

  getMyAttendance(month?: string): Promise<AttendanceRecord[]> {
    const suffix = month ? `?month=${encodeURIComponent(month)}` : '';
    return apiRequest<AttendanceRecord[]>(`/hr/me/attendance${suffix}`, {
      method: 'GET',
      authenticated: true,
    });
  },

  listMyAttendanceCorrections(): Promise<AttendanceCorrectionRequest[]> {
    return apiRequest<AttendanceCorrectionRequest[]>('/hr/me/attendance/corrections', {
      method: 'GET',
      authenticated: true,
    });
  },

  requestAttendanceCorrection(payload: {
    date: string;
    requested_status: AttendanceStatus;
    reason: string;
  }): Promise<AttendanceCorrectionRequest> {
    return apiRequest<AttendanceCorrectionRequest>('/hr/me/attendance/corrections', {
      method: 'POST',
      authenticated: true,
      body: JSON.stringify(payload),
    });
  },

  listAllAttendanceCorrections(): Promise<AttendanceCorrectionRequest[]> {
    return apiRequest<AttendanceCorrectionRequest[]>('/hr/attendance/corrections', {
      method: 'GET',
      authenticated: true,
    });
  },

  decideAttendanceCorrection(
    correctionId: string,
    payload: { action: 'approve' | 'reject'; comment?: string }
  ): Promise<AttendanceCorrectionRequest> {
    return apiRequest<AttendanceCorrectionRequest>(
      `/hr/attendance/corrections/${encodeURIComponent(correctionId)}/decision`,
      {
        method: 'POST',
        authenticated: true,
        body: JSON.stringify(payload),
      }
    );
  },

  addTaskComment(taskId: string, comment: string): Promise<HrTask> {
    return apiRequest<HrTask>(`/hr/tasks/${encodeURIComponent(taskId)}/comments`, {
      method: 'POST',
      authenticated: true,
      body: JSON.stringify({ comment }),
    });
  },

  markAllNotificationsRead(): Promise<{ marked: number }> {
    return apiRequest<{ marked: number }>('/hr/notifications/read-all', {
      method: 'POST',
      authenticated: true,
    });
  },

  getMyOnboarding(): Promise<OnboardingCase[]> {
    return apiRequest<OnboardingCase[]>('/hr/me/onboarding', {
      method: 'GET',
      authenticated: true,
    });
  },

  getMyTasks(): Promise<HrTask[]> {
    return apiRequest<HrTask[]>('/hr/me/tasks', { method: 'GET', authenticated: true });
  },

  getMyLeaveBalance(): Promise<LeaveBalance | null> {
    return apiRequest<LeaveBalance | null>('/hr/me/leave/balance', {
      method: 'GET',
      authenticated: true,
    });
  },

  getMyLeaveRequests(): Promise<LeaveRequest[]> {
    return apiRequest<LeaveRequest[]>('/hr/me/leave/requests', {
      method: 'GET',
      authenticated: true,
    });
  },

  applyMyLeave(payload: {
    leave_type: LeaveType;
    start_date: string;
    end_date: string;
    reason: string;
  }): Promise<LeaveRequest> {
    return apiRequest<LeaveRequest>('/hr/me/leave/requests', {
      method: 'POST',
      authenticated: true,
      body: JSON.stringify(payload),
    });
  },

  uploadMyLeaveDocument(requestId: string, file: File): Promise<LeaveRequest> {
    return uploadMultipart<LeaveRequest>(
      `/hr/me/leave/requests/${encodeURIComponent(requestId)}/upload`,
      file
    );
  },

  cancelMyLeave(requestId: string): Promise<LeaveRequest> {
    return apiRequest<LeaveRequest>(
      `/hr/me/leave/requests/${encodeURIComponent(requestId)}/cancel`,
      {
        method: 'POST',
        authenticated: true,
      }
    );
  },

  // Notifications
  listNotifications(): Promise<HrNotification[]> {
    return apiRequest<HrNotification[]>('/hr/notifications', {
      method: 'GET',
      authenticated: true,
    });
  },

  markNotificationRead(id: string): Promise<{ status: string }> {
    return apiRequest<{ status: string }>(`/hr/notifications/${encodeURIComponent(id)}/read`, {
      method: 'POST',
      authenticated: true,
    });
  },
};
