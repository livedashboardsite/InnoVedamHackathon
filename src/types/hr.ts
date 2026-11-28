export type EmploymentType = 'full_time' | 'part_time' | 'contract' | 'intern';
export type EmployeeStatus = 'active' | 'onboarding' | 'on_leave' | 'inactive';

export type OnboardingStage =
  | 'initiated'
  | 'documents_requested'
  | 'documents_submitted'
  | 'documents_verified'
  | 'tasks_assigned'
  | 'equipment_allocation'
  | 'training'
  | 'completed';

export type DocumentStatus =
  | 'requested'
  | 'submitted'
  | 'verified'
  | 'rejected'
  | 'resubmission_requested';

export type TaskPriority = 'low' | 'medium' | 'high' | 'urgent';
export type TaskStatus = 'To Do' | 'In Progress' | 'Under Review' | 'Completed' | 'Overdue';

export type LeaveType = 'annual' | 'sick' | 'casual' | 'parental' | 'unpaid';
export type LeaveStatus = 'pending' | 'info_requested' | 'approved' | 'rejected' | 'cancelled';

export type AttendanceStatus =
  | 'Present'
  | 'Absent'
  | 'Half Day'
  | 'On Leave'
  | 'Holiday'
  | 'Week Off';

export interface Department {
  id: string;
  organization_id: string;
  name: string;
  code: string;
  description?: string | null;
  head_employee_id?: string | null;
  head_name?: string | null;
  is_active: boolean;
  employee_count: number;
  created_at: string;
  updated_at: string;
}

export interface Employee {
  id: string;
  organization_id: string;
  user_id?: string | null;
  employee_code: string;
  full_name: string;
  personal_email?: string | null;
  work_email: string;
  phone?: string | null;
  address?: string | null;
  emergency_contact?: string | null;
  department_id?: string | null;
  department_name?: string | null;
  designation: string;
  reporting_manager_id?: string | null;
  reporting_manager_name?: string | null;
  joining_date: string;
  employment_type: EmploymentType;
  work_location: string;
  status: EmployeeStatus;
  salary?: number | null;
  created_at: string;
  updated_at: string;
}

export interface EmployeeListResponse {
  items: Employee[];
  total: number;
  page: number;
  page_size: number;
}

export interface OnboardingDocument {
  id: string;
  organization_id: string;
  case_id: string;
  employee_id: string;
  title: string;
  doc_type: string;
  mandatory: boolean;
  due_date?: string | null;
  status: DocumentStatus;
  file_name?: string | null;
  content_type?: string | null;
  file_size?: number | null;
  rejection_reason?: string | null;
  notes?: string | null;
  submitted_at?: string | null;
  verified_at?: string | null;
  verified_by_name?: string | null;
  created_at: string;
}

export interface OnboardingCase {
  id: string;
  organization_id: string;
  employee_id: string;
  employee_name: string;
  employee_code: string;
  department_name?: string | null;
  joining_date: string;
  coordinator_employee_id?: string | null;
  coordinator_name?: string | null;
  stage: OnboardingStage;
  equipment_allocated: boolean;
  training_completed: boolean;
  progress_percent: number;
  mandatory_docs_total: number;
  mandatory_docs_verified: number;
  tasks_total: number;
  tasks_completed: number;
  exception_approved: boolean;
  exception_reason?: string | null;
  notes?: string | null;
  documents: OnboardingDocument[];
  created_at: string;
  updated_at: string;
  completed_at?: string | null;
}

export interface HrTaskComment {
  id: string;
  author_user_id: string;
  author_name: string;
  comment: string;
  created_at: string;
}

export interface HrTask {
  id: string;
  organization_id: string;
  title: string;
  description?: string | null;
  assigned_to_employee_id: string;
  assigned_to_name: string;
  assigned_by_user_id: string;
  assigned_by_name: string;
  due_date: string;
  priority: TaskPriority;
  status: TaskStatus;
  is_overdue: boolean;
  related_case_id?: string | null;
  related_process?: string;
  requires_hr_review?: boolean;
  review_notes?: string | null;
  comments?: HrTaskComment[];
  created_at: string;
  updated_at: string;
  completed_at?: string | null;
}

export type EmployeeDocumentCategory =
  | 'Identity Proof'
  | 'Address Proof'
  | 'Educational Certificates'
  | 'Resume'
  | 'Offer Letter'
  | 'Other Documents';

export interface EmployeeDocument {
  id: string;
  organization_id: string;
  employee_id: string;
  category: EmployeeDocumentCategory;
  title: string;
  status: DocumentStatus;
  file_name: string;
  content_type: string;
  file_size: number;
  hr_comment?: string | null;
  submitted_at: string;
  verified_at?: string | null;
  verified_by_name?: string | null;
}

export interface AttendanceCorrectionRequest {
  id: string;
  organization_id: string;
  employee_id: string;
  employee_name: string;
  employee_code: string;
  date: string;
  requested_status: AttendanceStatus;
  reason: string;
  status: 'pending' | 'approved' | 'rejected';
  hr_comment?: string | null;
  reviewed_by_name?: string | null;
  reviewed_at?: string | null;
  created_at: string;
}

export interface LeavePolicy {
  organization_id: string;
  annual_days: number;
  sick_days: number;
  casual_days: number;
  parental_days: number;
  require_document_above_days: number;
  updated_at: string;
}

export interface LeaveBalance {
  organization_id: string;
  employee_id: string;
  year: number;
  annual_total: number;
  annual_used: number;
  annual_remaining: number;
  sick_total: number;
  sick_used: number;
  sick_remaining: number;
  casual_total: number;
  casual_used: number;
  casual_remaining: number;
  parental_total: number;
  parental_used: number;
  parental_remaining: number;
}

export interface LeaveRequest {
  id: string;
  organization_id: string;
  employee_id: string;
  employee_name: string;
  department_name?: string | null;
  leave_type: LeaveType;
  start_date: string;
  end_date: string;
  days_count: number;
  reason: string;
  status: LeaveStatus;
  supporting_file_name?: string | null;
  hr_comment?: string | null;
  reviewed_by_name?: string | null;
  reviewed_at?: string | null;
  overlapping_count: number;
  overlapping_employees: string[];
  created_at: string;
  updated_at: string;
}

export interface AttendanceRecord {
  id: string;
  organization_id: string;
  employee_id: string;
  employee_name: string;
  employee_code: string;
  department_name?: string | null;
  date: string;
  status: AttendanceStatus;
  notes?: string | null;
  marked_by_name: string;
  correction_reason?: string | null;
  corrected_by_name?: string | null;
  corrected_at?: string | null;
  created_at: string;
  updated_at: string;
}

export interface HrEventLog {
  id: string;
  organization_id: string;
  case_id: string;
  process_id: string;
  process_name: string;
  activity: string;
  timestamp: string;
  resource: string;
  actor_user_id: string;
  department: string;
  previous_status?: string | null;
  new_status?: string | null;
  metadata: Record<string, unknown>;
}

export interface HrNotification {
  id: string;
  organization_id: string;
  recipient_user_id?: string | null;
  recipient_role?: string | null;
  title: string;
  message: string;
  category: string;
  related_entity_type?: string | null;
  related_entity_id?: string | null;
  is_read: boolean;
  created_at: string;
}

export interface HrOverview {
  total_employees: number;
  active_employees: number;
  new_joiners_30d: number;
  ongoing_onboarding: number;
  pending_document_verification: number;
  pending_leave_approvals: number;
  overdue_hr_tasks: number;
  recent_activity: HrEventLog[];
  upcoming_joiners: Employee[];
  pending_leave_requests: LeaveRequest[];
  department_distribution: { department: string; count: number }[];
  onboarding_progress_summary: { stage: string; count: number }[];
}

export interface HrAnalytics {
  employee_distribution: { status: string; count: number }[];
  joining_trends: { month: string; count: number }[];
  onboarding_completion_rate: number;
  avg_onboarding_duration_days: number;
  pending_document_verification: number;
  leave_statistics: { leave_type: string; status: string; count: number }[];
  department_statistics: { department: string; employees: number; active: number }[];
  task_completion_rate: number;
  overdue_task_trends: { priority: string; count: number }[];
}
