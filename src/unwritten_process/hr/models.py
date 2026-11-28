"""Pydantic models for the complete HR Management module."""

from __future__ import annotations

from datetime import datetime
from enum import Enum
from typing import Any, Dict, List, Optional

from pydantic import BaseModel, ConfigDict, EmailStr, Field


class EmploymentType(str, Enum):
    FULL_TIME = "full_time"
    PART_TIME = "part_time"
    CONTRACT = "contract"
    INTERN = "intern"


class EmployeeStatus(str, Enum):
    ACTIVE = "active"
    ONBOARDING = "onboarding"
    ON_LEAVE = "on_leave"
    INACTIVE = "inactive"


class OnboardingStage(str, Enum):
    INITIATED = "initiated"
    DOCUMENTS_REQUESTED = "documents_requested"
    DOCUMENTS_SUBMITTED = "documents_submitted"
    DOCUMENTS_VERIFIED = "documents_verified"
    TASKS_ASSIGNED = "tasks_assigned"
    EQUIPMENT_ALLOCATION = "equipment_allocation"
    TRAINING = "training"
    COMPLETED = "completed"


class DocumentStatus(str, Enum):
    REQUESTED = "requested"
    SUBMITTED = "submitted"
    VERIFIED = "verified"
    REJECTED = "rejected"
    RESUBMISSION_REQUESTED = "resubmission_requested"


class TaskPriority(str, Enum):
    LOW = "low"
    MEDIUM = "medium"
    HIGH = "high"
    URGENT = "urgent"


class TaskStatus(str, Enum):
    TODO = "To Do"
    IN_PROGRESS = "In Progress"
    UNDER_REVIEW = "Under Review"
    COMPLETED = "Completed"
    OVERDUE = "Overdue"


class LeaveType(str, Enum):
    ANNUAL = "annual"
    SICK = "sick"
    CASUAL = "casual"
    PARENTAL = "parental"
    UNPAID = "unpaid"


class LeaveStatus(str, Enum):
    PENDING = "pending"
    INFO_REQUESTED = "info_requested"
    APPROVED = "approved"
    REJECTED = "rejected"
    CANCELLED = "cancelled"


class AttendanceStatus(str, Enum):
    PRESENT = "Present"
    ABSENT = "Absent"
    HALF_DAY = "Half Day"
    ON_LEAVE = "On Leave"
    HOLIDAY = "Holiday"
    WEEK_OFF = "Week Off"


# ---------------------------------------------------------------------------
# Departments
# ---------------------------------------------------------------------------


class DepartmentCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    name: str = Field(..., min_length=2, max_length=100)
    code: Optional[str] = Field(default=None, max_length=20)
    description: Optional[str] = Field(default=None, max_length=500)
    head_employee_id: Optional[str] = None


class DepartmentUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    name: Optional[str] = Field(default=None, min_length=2, max_length=100)
    code: Optional[str] = Field(default=None, max_length=20)
    description: Optional[str] = Field(default=None, max_length=500)
    head_employee_id: Optional[str] = None
    is_active: Optional[bool] = None


class DepartmentPublic(BaseModel):
    id: str
    organization_id: str
    name: str
    code: str
    description: Optional[str] = None
    head_employee_id: Optional[str] = None
    head_name: Optional[str] = None
    is_active: bool
    employee_count: int = 0
    created_at: datetime
    updated_at: datetime


# ---------------------------------------------------------------------------
# Employees
# ---------------------------------------------------------------------------


class EmployeeCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    employee_code: Optional[str] = Field(default=None, min_length=2, max_length=32)
    full_name: str = Field(..., min_length=2, max_length=120)
    personal_email: Optional[EmailStr] = None
    work_email: EmailStr
    phone: Optional[str] = Field(default=None, max_length=32)
    address: Optional[str] = Field(default=None, max_length=300)
    emergency_contact: Optional[str] = Field(default=None, max_length=160)
    department_id: Optional[str] = None
    designation: str = Field(..., min_length=2, max_length=100)
    reporting_manager_id: Optional[str] = None
    joining_date: str = Field(..., pattern=r"^\d{4}-\d{2}-\d{2}$")
    employment_type: EmploymentType = EmploymentType.FULL_TIME
    work_location: str = Field(default="Headquarters", min_length=2, max_length=120)
    status: EmployeeStatus = EmployeeStatus.ACTIVE
    salary: Optional[float] = Field(default=None, ge=0)
    user_id: Optional[str] = None


class EmployeeUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    full_name: Optional[str] = Field(default=None, min_length=2, max_length=120)
    personal_email: Optional[EmailStr] = None
    work_email: Optional[EmailStr] = None
    phone: Optional[str] = Field(default=None, max_length=32)
    address: Optional[str] = Field(default=None, max_length=300)
    emergency_contact: Optional[str] = Field(default=None, max_length=160)
    department_id: Optional[str] = None
    designation: Optional[str] = Field(default=None, min_length=2, max_length=100)
    reporting_manager_id: Optional[str] = None
    joining_date: Optional[str] = Field(default=None, pattern=r"^\d{4}-\d{2}-\d{2}$")
    employment_type: Optional[EmploymentType] = None
    work_location: Optional[str] = Field(default=None, min_length=2, max_length=120)
    status: Optional[EmployeeStatus] = None
    salary: Optional[float] = Field(default=None, ge=0)


class EmployeeSelfUpdate(BaseModel):
    """Permitted personal fields an employee may update on their own profile."""

    model_config = ConfigDict(extra="forbid")

    full_name: Optional[str] = Field(default=None, min_length=2, max_length=120)
    personal_email: Optional[EmailStr] = None
    phone: Optional[str] = Field(default=None, max_length=32)
    address: Optional[str] = Field(default=None, max_length=300)
    emergency_contact: Optional[str] = Field(default=None, max_length=160)


class EmployeePublic(BaseModel):
    id: str
    organization_id: str
    user_id: Optional[str] = None
    employee_code: str
    full_name: str
    personal_email: Optional[str] = None
    work_email: EmailStr
    phone: Optional[str] = None
    address: Optional[str] = None
    emergency_contact: Optional[str] = None
    department_id: Optional[str] = None
    department_name: Optional[str] = None
    designation: str
    reporting_manager_id: Optional[str] = None
    reporting_manager_name: Optional[str] = None
    joining_date: str
    employment_type: EmploymentType
    work_location: str
    status: EmployeeStatus
    salary: Optional[float] = None
    created_at: datetime
    updated_at: datetime


class EmployeeListResponse(BaseModel):
    items: List[EmployeePublic]
    total: int
    page: int
    page_size: int


# ---------------------------------------------------------------------------
# Onboarding & Documents
# ---------------------------------------------------------------------------


class OnboardingCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    employee_id: str
    joining_date: str = Field(..., pattern=r"^\d{4}-\d{2}-\d{2}$")
    coordinator_employee_id: Optional[str] = None
    notes: Optional[str] = Field(default=None, max_length=500)


class OnboardingStageUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    stage: OnboardingStage
    equipment_allocated: Optional[bool] = None
    training_completed: Optional[bool] = None
    notes: Optional[str] = Field(default=None, max_length=500)


class OnboardingDocumentRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    title: str = Field(..., min_length=2, max_length=120)
    doc_type: str = Field(..., min_length=2, max_length=60)
    mandatory: bool = True
    due_date: Optional[str] = Field(default=None, pattern=r"^\d{4}-\d{2}-\d{2}$")
    notes: Optional[str] = Field(default=None, max_length=400)


class OnboardingDocumentVerify(BaseModel):
    model_config = ConfigDict(extra="forbid")

    action: str = Field(..., pattern=r"^(verify|reject|request_resubmission)$")
    reason: Optional[str] = Field(default=None, max_length=400)


class OnboardingCompleteRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    exception_approved: bool = False
    exception_reason: Optional[str] = Field(default=None, max_length=500)


class OnboardingDocumentPublic(BaseModel):
    id: str
    organization_id: str
    case_id: str
    employee_id: str
    title: str
    doc_type: str
    mandatory: bool
    due_date: Optional[str] = None
    status: DocumentStatus
    file_name: Optional[str] = None
    content_type: Optional[str] = None
    file_size: Optional[int] = None
    rejection_reason: Optional[str] = None
    notes: Optional[str] = None
    submitted_at: Optional[datetime] = None
    verified_at: Optional[datetime] = None
    verified_by_name: Optional[str] = None
    created_at: datetime


class OnboardingCasePublic(BaseModel):
    id: str
    organization_id: str
    employee_id: str
    employee_name: str
    employee_code: str
    department_name: Optional[str] = None
    joining_date: str
    coordinator_employee_id: Optional[str] = None
    coordinator_name: Optional[str] = None
    stage: OnboardingStage
    equipment_allocated: bool = False
    training_completed: bool = False
    progress_percent: int = 0
    mandatory_docs_total: int = 0
    mandatory_docs_verified: int = 0
    tasks_total: int = 0
    tasks_completed: int = 0
    exception_approved: bool = False
    exception_reason: Optional[str] = None
    notes: Optional[str] = None
    documents: List[OnboardingDocumentPublic] = Field(default_factory=list)
    created_at: datetime
    updated_at: datetime
    completed_at: Optional[datetime] = None


# ---------------------------------------------------------------------------
# HR Tasks
# ---------------------------------------------------------------------------


class HrTaskCommentCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    comment: str = Field(..., min_length=1, max_length=600)


class HrTaskCommentPublic(BaseModel):
    id: str
    author_user_id: str
    author_name: str
    comment: str
    created_at: datetime


class HrTaskCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    title: str = Field(..., min_length=2, max_length=160)
    description: Optional[str] = Field(default=None, max_length=1000)
    assigned_to_employee_id: str
    due_date: str = Field(..., pattern=r"^\d{4}-\d{2}-\d{2}$")
    priority: TaskPriority = TaskPriority.MEDIUM
    related_case_id: Optional[str] = None
    requires_hr_review: bool = False


class HrTaskUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    title: Optional[str] = Field(default=None, min_length=2, max_length=160)
    description: Optional[str] = Field(default=None, max_length=1000)
    assigned_to_employee_id: Optional[str] = None
    due_date: Optional[str] = Field(default=None, pattern=r"^\d{4}-\d{2}-\d{2}$")
    priority: Optional[TaskPriority] = None
    status: Optional[TaskStatus] = None
    review_notes: Optional[str] = Field(default=None, max_length=500)


class HrTaskPublic(BaseModel):
    id: str
    organization_id: str
    title: str
    description: Optional[str] = None
    assigned_to_employee_id: str
    assigned_to_name: str
    assigned_by_user_id: str
    assigned_by_name: str
    due_date: str
    priority: TaskPriority
    status: TaskStatus
    is_overdue: bool = False
    related_case_id: Optional[str] = None
    related_process: str = "HR Task Management"
    requires_hr_review: bool = False
    review_notes: Optional[str] = None
    comments: List[HrTaskCommentPublic] = Field(default_factory=list)
    created_at: datetime
    updated_at: datetime
    completed_at: Optional[datetime] = None


# ---------------------------------------------------------------------------
# Leave Management
# ---------------------------------------------------------------------------


class LeavePolicyUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    annual_days: int = Field(..., ge=0, le=60)
    sick_days: int = Field(..., ge=0, le=60)
    casual_days: int = Field(..., ge=0, le=60)
    parental_days: int = Field(..., ge=0, le=365)
    require_document_above_days: int = Field(default=3, ge=1, le=30)


class LeavePolicyPublic(BaseModel):
    organization_id: str
    annual_days: int
    sick_days: int
    casual_days: int
    parental_days: int
    require_document_above_days: int
    updated_at: datetime


class LeaveBalancePublic(BaseModel):
    organization_id: str
    employee_id: str
    year: int
    annual_total: int
    annual_used: int
    annual_remaining: int
    sick_total: int
    sick_used: int
    sick_remaining: int
    casual_total: int
    casual_used: int
    casual_remaining: int
    parental_total: int
    parental_used: int
    parental_remaining: int


class LeaveApplyRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    leave_type: LeaveType
    start_date: str = Field(..., pattern=r"^\d{4}-\d{2}-\d{2}$")
    end_date: str = Field(..., pattern=r"^\d{4}-\d{2}-\d{2}$")
    reason: str = Field(..., min_length=3, max_length=600)


class LeaveDecisionRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    action: str = Field(..., pattern=r"^(approve|reject|request_info)$")
    comment: Optional[str] = Field(default=None, max_length=500)


class LeaveRequestPublic(BaseModel):
    id: str
    organization_id: str
    employee_id: str
    employee_name: str
    department_name: Optional[str] = None
    leave_type: LeaveType
    start_date: str
    end_date: str
    days_count: int
    reason: str
    status: LeaveStatus
    supporting_file_name: Optional[str] = None
    hr_comment: Optional[str] = None
    reviewed_by_name: Optional[str] = None
    reviewed_at: Optional[datetime] = None
    overlapping_count: int = 0
    overlapping_employees: List[str] = Field(default_factory=list)
    created_at: datetime
    updated_at: datetime


# ---------------------------------------------------------------------------
# Attendance
# ---------------------------------------------------------------------------


class AttendanceMarkRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    employee_id: str
    date: str = Field(..., pattern=r"^\d{4}-\d{2}-\d{2}$")
    status: AttendanceStatus
    notes: Optional[str] = Field(default=None, max_length=300)


class AttendanceCorrectRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    status: AttendanceStatus
    correction_reason: str = Field(..., min_length=3, max_length=400)


class AttendanceRecordPublic(BaseModel):
    id: str
    organization_id: str
    employee_id: str
    employee_name: str
    employee_code: str
    department_name: Optional[str] = None
    date: str
    status: AttendanceStatus
    notes: Optional[str] = None
    marked_by_name: str
    correction_reason: Optional[str] = None
    corrected_by_name: Optional[str] = None
    corrected_at: Optional[datetime] = None
    created_at: datetime
    updated_at: datetime


class AttendanceCorrectionCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    date: str = Field(..., pattern=r"^\d{4}-\d{2}-\d{2}$")
    requested_status: AttendanceStatus
    reason: str = Field(..., min_length=3, max_length=400)


class AttendanceCorrectionDecision(BaseModel):
    model_config = ConfigDict(extra="forbid")

    action: str = Field(..., pattern=r"^(approve|reject)$")
    comment: Optional[str] = Field(default=None, max_length=400)


class AttendanceCorrectionPublic(BaseModel):
    id: str
    organization_id: str
    employee_id: str
    employee_name: str
    employee_code: str
    date: str
    requested_status: AttendanceStatus
    reason: str
    status: str
    hr_comment: Optional[str] = None
    reviewed_by_name: Optional[str] = None
    reviewed_at: Optional[datetime] = None
    created_at: datetime


class EmployeeDocumentCategory(str, Enum):
    IDENTITY_PROOF = "Identity Proof"
    ADDRESS_PROOF = "Address Proof"
    EDUCATIONAL_CERTIFICATES = "Educational Certificates"
    RESUME = "Resume"
    OFFER_LETTER = "Offer Letter"
    OTHER_DOCUMENTS = "Other Documents"


class EmployeeDocumentPublic(BaseModel):
    id: str
    organization_id: str
    employee_id: str
    category: EmployeeDocumentCategory
    title: str
    status: DocumentStatus
    file_name: str
    content_type: str
    file_size: int
    hr_comment: Optional[str] = None
    submitted_at: datetime
    verified_at: Optional[datetime] = None
    verified_by_name: Optional[str] = None


# ---------------------------------------------------------------------------
# Overview, Analytics, Events, Notifications
# ---------------------------------------------------------------------------


class EventLogPublic(BaseModel):
    id: str
    organization_id: str
    case_id: str
    process_id: str
    process_name: str
    activity: str
    timestamp: datetime
    resource: str
    actor_user_id: str
    department: str
    previous_status: Optional[str] = None
    new_status: Optional[str] = None
    metadata: Dict[str, Any] = Field(default_factory=dict)


class NotificationPublic(BaseModel):
    id: str
    organization_id: str
    recipient_user_id: Optional[str] = None
    recipient_role: Optional[str] = None
    title: str
    message: str
    category: str
    related_entity_type: Optional[str] = None
    related_entity_id: Optional[str] = None
    is_read: bool
    created_at: datetime


class HrOverviewResponse(BaseModel):
    total_employees: int
    active_employees: int
    new_joiners_30d: int
    ongoing_onboarding: int
    pending_document_verification: int
    pending_leave_approvals: int
    overdue_hr_tasks: int
    recent_activity: List[EventLogPublic]
    upcoming_joiners: List[EmployeePublic]
    pending_leave_requests: List[LeaveRequestPublic]
    department_distribution: List[Dict[str, Any]]
    onboarding_progress_summary: List[Dict[str, Any]]


class HrAnalyticsResponse(BaseModel):
    employee_distribution: List[Dict[str, Any]]
    joining_trends: List[Dict[str, Any]]
    onboarding_completion_rate: float
    avg_onboarding_duration_days: float
    pending_document_verification: int
    leave_statistics: List[Dict[str, Any]]
    department_statistics: List[Dict[str, Any]]
    task_completion_rate: float
    overdue_task_trends: List[Dict[str, Any]]
