"""FastAPI routes for the complete HR Management and Employee Self-Service module."""

from __future__ import annotations

from pathlib import Path
from typing import Dict, List, Optional

from fastapi import APIRouter, Depends, File, Form, HTTPException, Query, Request, Response, UploadFile, status
from fastapi.responses import FileResponse
from pymongo.database import Database

from ..auth.dependencies import (
    CurrentUserContext,
    get_current_user,
    get_db_dep,
    require_roles,
)
from ..auth.models import UserRole
from .models import (
    AttendanceCorrectRequest,
    AttendanceCorrectionCreate,
    AttendanceCorrectionDecision,
    AttendanceCorrectionPublic,
    AttendanceMarkRequest,
    AttendanceRecordPublic,
    DepartmentCreate,
    DepartmentPublic,
    DepartmentUpdate,
    EmployeeCreate,
    EmployeeDocumentCategory,
    EmployeeDocumentPublic,
    EmployeeListResponse,
    EmployeePublic,
    EmployeeSelfUpdate,
    EmployeeUpdate,
    EventLogPublic,
    HrAnalyticsResponse,
    HrOverviewResponse,
    HrTaskCommentCreate,
    HrTaskCreate,
    HrTaskPublic,
    HrTaskUpdate,
    LeaveApplyRequest,
    LeaveBalancePublic,
    LeaveDecisionRequest,
    LeavePolicyPublic,
    LeavePolicyUpdate,
    LeaveRequestPublic,
    NotificationPublic,
    OnboardingCasePublic,
    OnboardingCompleteRequest,
    OnboardingCreate,
    OnboardingDocumentPublic,
    OnboardingDocumentRequest,
    OnboardingDocumentVerify,
    OnboardingStageUpdate,
)
from .service import HrService

hr_router = APIRouter(prefix="/api/hr", tags=["HR Management"])

HR_ROLES = require_roles(UserRole.HR_MANAGER, UserRole.ORG_ADMIN)


def get_hr_service(request: Request, db: Database = Depends(get_db_dep)) -> HrService:
    upload_root: Optional[Path] = getattr(request.app.state, "upload_root", None)
    return HrService(db=db, upload_root=upload_root)


# ---------------------------------------------------------------------------
# Module 1 & 8 & 9: Overview, Analytics, Event Logs
# ---------------------------------------------------------------------------


@hr_router.get("/overview", response_model=HrOverviewResponse)
def get_hr_overview(
    current: CurrentUserContext = Depends(HR_ROLES),
    service: HrService = Depends(get_hr_service),
) -> HrOverviewResponse:
    return service.get_overview(current.user.organization_id)


@hr_router.get("/analytics", response_model=HrAnalyticsResponse)
def get_hr_analytics(
    current: CurrentUserContext = Depends(HR_ROLES),
    service: HrService = Depends(get_hr_service),
) -> HrAnalyticsResponse:
    return service.get_analytics(current.user.organization_id)


@hr_router.get("/events", response_model=List[EventLogPublic])
def list_hr_events(
    process_name: Optional[str] = Query(default=None),
    activity: Optional[str] = Query(default=None),
    limit: int = Query(default=100, ge=1, le=500),
    current: CurrentUserContext = Depends(HR_ROLES),
    service: HrService = Depends(get_hr_service),
) -> List[EventLogPublic]:
    return service.list_event_logs(
        current.user.organization_id,
        process_name=process_name,
        activity=activity,
        limit=limit,
    )


# ---------------------------------------------------------------------------
# Module 6: Departments
# ---------------------------------------------------------------------------


@hr_router.get("/departments", response_model=List[DepartmentPublic])
def list_departments(
    current: CurrentUserContext = Depends(HR_ROLES),
    service: HrService = Depends(get_hr_service),
) -> List[DepartmentPublic]:
    return service.list_departments(current.user.organization_id)


@hr_router.post(
    "/departments",
    response_model=DepartmentPublic,
    status_code=status.HTTP_201_CREATED,
)
def create_department(
    payload: DepartmentCreate,
    current: CurrentUserContext = Depends(HR_ROLES),
    service: HrService = Depends(get_hr_service),
) -> DepartmentPublic:
    return service.create_department(
        current.user.organization_id, current.user, payload
    )


@hr_router.patch("/departments/{department_id}", response_model=DepartmentPublic)
def update_department(
    department_id: str,
    payload: DepartmentUpdate,
    current: CurrentUserContext = Depends(HR_ROLES),
    service: HrService = Depends(get_hr_service),
) -> DepartmentPublic:
    return service.update_department(
        current.user.organization_id, department_id, current.user, payload
    )


@hr_router.get(
    "/departments/{department_id}/employees",
    response_model=List[EmployeePublic],
)
def list_department_employees(
    department_id: str,
    current: CurrentUserContext = Depends(HR_ROLES),
    service: HrService = Depends(get_hr_service),
) -> List[EmployeePublic]:
    return service.get_department_employees(
        current.user.organization_id, department_id
    )


# ---------------------------------------------------------------------------
# Module 2: Employee Directory
# ---------------------------------------------------------------------------


@hr_router.get("/employees", response_model=EmployeeListResponse)
def list_employees(
    search: Optional[str] = Query(default=None),
    department_id: Optional[str] = Query(default=None),
    status_filter: Optional[str] = Query(default=None, alias="status"),
    employment_type: Optional[str] = Query(default=None),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    current: CurrentUserContext = Depends(HR_ROLES),
    service: HrService = Depends(get_hr_service),
) -> EmployeeListResponse:
    return service.list_employees(
        current.user.organization_id,
        search=search,
        department_id=department_id,
        status_filter=status_filter,
        employment_type=employment_type,
        page=page,
        page_size=page_size,
        include_salary=True,
    )


@hr_router.get("/employees/export")
def export_employees_csv(
    current: CurrentUserContext = Depends(HR_ROLES),
    service: HrService = Depends(get_hr_service),
) -> Response:
    csv_text = service.export_employees_csv(current.user.organization_id)
    return Response(
        content=csv_text,
        media_type="text/csv",
        headers={"Content-Disposition": 'attachment; filename="employees.csv"'},
    )


@hr_router.post(
    "/employees",
    response_model=EmployeePublic,
    status_code=status.HTTP_201_CREATED,
)
def create_employee(
    payload: EmployeeCreate,
    current: CurrentUserContext = Depends(HR_ROLES),
    service: HrService = Depends(get_hr_service),
) -> EmployeePublic:
    return service.create_employee(
        current.user.organization_id, current.user, payload
    )


@hr_router.get("/employees/{employee_id}", response_model=EmployeePublic)
def get_employee(
    employee_id: str,
    current: CurrentUserContext = Depends(HR_ROLES),
    service: HrService = Depends(get_hr_service),
) -> EmployeePublic:
    return service.get_employee(
        current.user.organization_id, employee_id, include_salary=True
    )


@hr_router.patch("/employees/{employee_id}", response_model=EmployeePublic)
def update_employee(
    employee_id: str,
    payload: EmployeeUpdate,
    current: CurrentUserContext = Depends(HR_ROLES),
    service: HrService = Depends(get_hr_service),
) -> EmployeePublic:
    return service.update_employee(
        current.user.organization_id, employee_id, current.user, payload
    )


@hr_router.post("/employees/{employee_id}/deactivate", response_model=EmployeePublic)
def deactivate_employee(
    employee_id: str,
    current: CurrentUserContext = Depends(HR_ROLES),
    service: HrService = Depends(get_hr_service),
) -> EmployeePublic:
    return service.deactivate_employee(
        current.user.organization_id, employee_id, current.user
    )


# ---------------------------------------------------------------------------
# Module 3: Onboarding Management
# ---------------------------------------------------------------------------


@hr_router.get("/onboarding/cases", response_model=List[OnboardingCasePublic])
def list_onboarding_cases(
    current: CurrentUserContext = Depends(HR_ROLES),
    service: HrService = Depends(get_hr_service),
) -> List[OnboardingCasePublic]:
    return service.list_onboarding_cases(current.user.organization_id)


@hr_router.post(
    "/onboarding/cases",
    response_model=OnboardingCasePublic,
    status_code=status.HTTP_201_CREATED,
)
def create_onboarding_case(
    payload: OnboardingCreate,
    current: CurrentUserContext = Depends(HR_ROLES),
    service: HrService = Depends(get_hr_service),
) -> OnboardingCasePublic:
    return service.create_onboarding_case(
        current.user.organization_id, current.user, payload
    )


@hr_router.patch(
    "/onboarding/cases/{case_id}/stage",
    response_model=OnboardingCasePublic,
)
def update_onboarding_stage(
    case_id: str,
    payload: OnboardingStageUpdate,
    current: CurrentUserContext = Depends(HR_ROLES),
    service: HrService = Depends(get_hr_service),
) -> OnboardingCasePublic:
    return service.update_onboarding_stage(
        current.user.organization_id, case_id, current.user, payload
    )


@hr_router.post(
    "/onboarding/cases/{case_id}/documents",
    response_model=OnboardingDocumentPublic,
    status_code=status.HTTP_201_CREATED,
)
def request_onboarding_document(
    case_id: str,
    payload: OnboardingDocumentRequest,
    current: CurrentUserContext = Depends(HR_ROLES),
    service: HrService = Depends(get_hr_service),
) -> OnboardingDocumentPublic:
    return service.request_onboarding_document(
        current.user.organization_id, case_id, current.user, payload
    )


@hr_router.post(
    "/onboarding/documents/{doc_id}/upload",
    response_model=OnboardingDocumentPublic,
)
async def upload_onboarding_document(
    doc_id: str,
    file: UploadFile = File(...),
    current: CurrentUserContext = Depends(get_current_user),
    service: HrService = Depends(get_hr_service),
) -> OnboardingDocumentPublic:
    content = await file.read()
    return service.submit_onboarding_document(
        current.user.organization_id,
        doc_id,
        current.user,
        file.filename or "document.pdf",
        file.content_type or "application/octet-stream",
        content,
    )


@hr_router.post(
    "/onboarding/documents/{doc_id}/verify",
    response_model=OnboardingDocumentPublic,
)
def verify_onboarding_document(
    doc_id: str,
    payload: OnboardingDocumentVerify,
    current: CurrentUserContext = Depends(HR_ROLES),
    service: HrService = Depends(get_hr_service),
) -> OnboardingDocumentPublic:
    return service.verify_onboarding_document(
        current.user.organization_id, doc_id, current.user, payload
    )


@hr_router.get("/onboarding/documents/{doc_id}/download")
def download_onboarding_document(
    doc_id: str,
    current: CurrentUserContext = Depends(get_current_user),
    service: HrService = Depends(get_hr_service),
) -> FileResponse:
    path, filename, content_type = service.get_document_download(
        current.user.organization_id, doc_id, current.user
    )
    return FileResponse(path=str(path), filename=filename, media_type=content_type)


@hr_router.post(
    "/onboarding/cases/{case_id}/complete",
    response_model=OnboardingCasePublic,
)
def complete_onboarding_case(
    case_id: str,
    payload: OnboardingCompleteRequest,
    current: CurrentUserContext = Depends(HR_ROLES),
    service: HrService = Depends(get_hr_service),
) -> OnboardingCasePublic:
    return service.complete_onboarding(
        current.user.organization_id, case_id, current.user, payload
    )


# ---------------------------------------------------------------------------
# Module 7: HR Tasks
# ---------------------------------------------------------------------------


@hr_router.get("/tasks", response_model=List[HrTaskPublic])
def list_hr_tasks(
    status_filter: Optional[str] = Query(default=None, alias="status"),
    priority: Optional[str] = Query(default=None),
    search: Optional[str] = Query(default=None),
    current: CurrentUserContext = Depends(HR_ROLES),
    service: HrService = Depends(get_hr_service),
) -> List[HrTaskPublic]:
    return service.list_tasks(
        current.user.organization_id,
        status_filter=status_filter,
        priority_filter=priority,
        search=search,
    )


@hr_router.post(
    "/tasks",
    response_model=HrTaskPublic,
    status_code=status.HTTP_201_CREATED,
)
def create_hr_task(
    payload: HrTaskCreate,
    current: CurrentUserContext = Depends(HR_ROLES),
    service: HrService = Depends(get_hr_service),
) -> HrTaskPublic:
    return service.create_task(
        current.user.organization_id, current.user, payload
    )


@hr_router.patch("/tasks/{task_id}", response_model=HrTaskPublic)
def update_hr_task(
    task_id: str,
    payload: HrTaskUpdate,
    current: CurrentUserContext = Depends(get_current_user),
    service: HrService = Depends(get_hr_service),
) -> HrTaskPublic:
    return service.update_task(
        current.user.organization_id, task_id, current.user, payload
    )


@hr_router.post("/tasks/{task_id}/comments", response_model=HrTaskPublic)
def add_hr_task_comment(
    task_id: str,
    payload: HrTaskCommentCreate,
    current: CurrentUserContext = Depends(get_current_user),
    service: HrService = Depends(get_hr_service),
) -> HrTaskPublic:
    return service.add_task_comment(
        current.user.organization_id, task_id, current.user, payload
    )


# ---------------------------------------------------------------------------
# Module 4: Leave Management (HR)
# ---------------------------------------------------------------------------


@hr_router.get("/leave/policy", response_model=LeavePolicyPublic)
def get_leave_policy(
    current: CurrentUserContext = Depends(get_current_user),
    service: HrService = Depends(get_hr_service),
) -> LeavePolicyPublic:
    return service.get_leave_policy(current.user.organization_id)


@hr_router.put("/leave/policy", response_model=LeavePolicyPublic)
def update_leave_policy(
    payload: LeavePolicyUpdate,
    current: CurrentUserContext = Depends(HR_ROLES),
    service: HrService = Depends(get_hr_service),
) -> LeavePolicyPublic:
    return service.update_leave_policy(
        current.user.organization_id, current.user, payload
    )


@hr_router.get("/leave/requests", response_model=List[LeaveRequestPublic])
def list_all_leave_requests(
    status_filter: Optional[str] = Query(default=None, alias="status"),
    leave_type: Optional[str] = Query(default=None),
    current: CurrentUserContext = Depends(HR_ROLES),
    service: HrService = Depends(get_hr_service),
) -> List[LeaveRequestPublic]:
    return service.list_leave_requests(
        current.user.organization_id,
        status_filter=status_filter,
        leave_type=leave_type,
        include_overlaps=True,
    )


@hr_router.post(
    "/leave/requests/{request_id}/decision",
    response_model=LeaveRequestPublic,
)
def decide_leave_request(
    request_id: str,
    payload: LeaveDecisionRequest,
    current: CurrentUserContext = Depends(HR_ROLES),
    service: HrService = Depends(get_hr_service),
) -> LeaveRequestPublic:
    return service.decide_leave_request(
        current.user.organization_id, request_id, current.user, payload
    )


# ---------------------------------------------------------------------------
# Module 5: Attendance Management
# ---------------------------------------------------------------------------


@hr_router.get("/attendance", response_model=List[AttendanceRecordPublic])
def list_attendance(
    date_filter: Optional[str] = Query(default=None, alias="date"),
    employee_id: Optional[str] = Query(default=None),
    department_name: Optional[str] = Query(default=None),
    current: CurrentUserContext = Depends(HR_ROLES),
    service: HrService = Depends(get_hr_service),
) -> List[AttendanceRecordPublic]:
    return service.list_attendance(
        current.user.organization_id,
        date_filter=date_filter,
        employee_id=employee_id,
        department_name=department_name,
    )


@hr_router.post(
    "/attendance",
    response_model=AttendanceRecordPublic,
    status_code=status.HTTP_201_CREATED,
)
def mark_attendance(
    payload: AttendanceMarkRequest,
    current: CurrentUserContext = Depends(HR_ROLES),
    service: HrService = Depends(get_hr_service),
) -> AttendanceRecordPublic:
    return service.mark_attendance(
        current.user.organization_id, current.user, payload
    )


@hr_router.patch("/attendance/{record_id}/correct", response_model=AttendanceRecordPublic)
def correct_attendance(
    record_id: str,
    payload: AttendanceCorrectRequest,
    current: CurrentUserContext = Depends(HR_ROLES),
    service: HrService = Depends(get_hr_service),
) -> AttendanceRecordPublic:
    return service.correct_attendance(
        current.user.organization_id, record_id, current.user, payload
    )


@hr_router.get("/attendance/export")
def export_attendance_csv(
    date_filter: Optional[str] = Query(default=None, alias="date"),
    employee_id: Optional[str] = Query(default=None),
    department_name: Optional[str] = Query(default=None),
    current: CurrentUserContext = Depends(HR_ROLES),
    service: HrService = Depends(get_hr_service),
) -> Response:
    csv_text = service.export_attendance_csv(
        current.user.organization_id,
        date_filter=date_filter,
        employee_id=employee_id,
        department_name=department_name,
    )
    return Response(
        content=csv_text,
        media_type="text/csv",
        headers={"Content-Disposition": 'attachment; filename="attendance.csv"'},
    )


# ---------------------------------------------------------------------------
# Employee Self-Service Endpoints (/api/hr/me/...)
# ---------------------------------------------------------------------------


@hr_router.get("/me/profile", response_model=Optional[EmployeePublic])
def get_my_employee_profile(
    current: CurrentUserContext = Depends(get_current_user),
    service: HrService = Depends(get_hr_service),
) -> Optional[EmployeePublic]:
    emp = service.resolve_employee_for_user(current.user.organization_id, current.user)
    if not emp:
        return None
    include_salary = current.user.role in {UserRole.HR_MANAGER, UserRole.ORG_ADMIN}
    return service._to_employee_public(emp, include_salary=include_salary)


@hr_router.patch("/me/profile", response_model=EmployeePublic)
def update_my_employee_profile(
    payload: EmployeeSelfUpdate,
    current: CurrentUserContext = Depends(get_current_user),
    service: HrService = Depends(get_hr_service),
) -> EmployeePublic:
    return service.update_my_profile(
        current.user.organization_id, current.user, payload
    )


@hr_router.get("/me/activity", response_model=List[EventLogPublic])
def get_my_activity(
    limit: int = Query(default=20, ge=1, le=100),
    current: CurrentUserContext = Depends(get_current_user),
    service: HrService = Depends(get_hr_service),
) -> List[EventLogPublic]:
    return service.list_my_activity(
        current.user.organization_id, current.user, limit=limit
    )


@hr_router.get("/me/documents", response_model=List[EmployeeDocumentPublic])
def list_my_documents(
    current: CurrentUserContext = Depends(get_current_user),
    service: HrService = Depends(get_hr_service),
) -> List[EmployeeDocumentPublic]:
    emp = service.resolve_employee_for_user(current.user.organization_id, current.user)
    if not emp:
        return []
    return service.list_employee_documents(current.user.organization_id, emp["_id"])


@hr_router.post(
    "/me/documents/upload",
    response_model=EmployeeDocumentPublic,
    status_code=status.HTTP_201_CREATED,
)
async def upload_my_document(
    category: EmployeeDocumentCategory = Form(...),
    title: str = Form(...),
    replace_doc_id: Optional[str] = Form(default=None),
    file: UploadFile = File(...),
    current: CurrentUserContext = Depends(get_current_user),
    service: HrService = Depends(get_hr_service),
) -> EmployeeDocumentPublic:
    content = await file.read()
    return service.upload_employee_document(
        current.user.organization_id,
        current.user,
        category,
        title,
        file.filename or "document.pdf",
        file.content_type or "application/octet-stream",
        content,
        replace_doc_id=replace_doc_id,
    )


@hr_router.get("/me/documents/{doc_id}/download")
def download_my_document(
    doc_id: str,
    current: CurrentUserContext = Depends(get_current_user),
    service: HrService = Depends(get_hr_service),
) -> FileResponse:
    path, filename, content_type = service.download_employee_document(
        current.user.organization_id, doc_id, current.user
    )
    return FileResponse(path=str(path), filename=filename, media_type=content_type)


@hr_router.get("/me/attendance", response_model=List[AttendanceRecordPublic])
def get_my_attendance(
    month: Optional[str] = Query(default=None, pattern=r"^\d{4}-\d{2}$"),
    current: CurrentUserContext = Depends(get_current_user),
    service: HrService = Depends(get_hr_service),
) -> List[AttendanceRecordPublic]:
    return service.list_my_attendance(
        current.user.organization_id, current.user, month=month
    )


@hr_router.get("/me/attendance/corrections", response_model=List[AttendanceCorrectionPublic])
def list_my_attendance_corrections(
    current: CurrentUserContext = Depends(get_current_user),
    service: HrService = Depends(get_hr_service),
) -> List[AttendanceCorrectionPublic]:
    emp = service.resolve_employee_for_user(current.user.organization_id, current.user)
    if not emp:
        return []
    return service.list_attendance_corrections(
        current.user.organization_id, employee_id=emp["_id"]
    )


@hr_router.post(
    "/me/attendance/corrections",
    response_model=AttendanceCorrectionPublic,
    status_code=status.HTTP_201_CREATED,
)
def request_my_attendance_correction(
    payload: AttendanceCorrectionCreate,
    current: CurrentUserContext = Depends(get_current_user),
    service: HrService = Depends(get_hr_service),
) -> AttendanceCorrectionPublic:
    return service.request_attendance_correction(
        current.user.organization_id, current.user, payload
    )


@hr_router.get("/attendance/corrections", response_model=List[AttendanceCorrectionPublic])
def list_all_attendance_corrections(
    current: CurrentUserContext = Depends(HR_ROLES),
    service: HrService = Depends(get_hr_service),
) -> List[AttendanceCorrectionPublic]:
    return service.list_attendance_corrections(current.user.organization_id)


@hr_router.post(
    "/attendance/corrections/{correction_id}/decision",
    response_model=AttendanceCorrectionPublic,
)
def decide_attendance_correction(
    correction_id: str,
    payload: AttendanceCorrectionDecision,
    current: CurrentUserContext = Depends(HR_ROLES),
    service: HrService = Depends(get_hr_service),
) -> AttendanceCorrectionPublic:
    return service.decide_attendance_correction(
        current.user.organization_id, correction_id, current.user, payload
    )


@hr_router.get("/me/onboarding", response_model=List[OnboardingCasePublic])
def get_my_onboarding(
    current: CurrentUserContext = Depends(get_current_user),
    service: HrService = Depends(get_hr_service),
) -> List[OnboardingCasePublic]:
    emp = service.resolve_employee_for_user(current.user.organization_id, current.user)
    if not emp:
        return []
    return service.list_onboarding_cases(
        current.user.organization_id, employee_id=emp["_id"]
    )


@hr_router.get("/me/tasks", response_model=List[HrTaskPublic])
def get_my_tasks(
    current: CurrentUserContext = Depends(get_current_user),
    service: HrService = Depends(get_hr_service),
) -> List[HrTaskPublic]:
    emp = service.resolve_employee_for_user(current.user.organization_id, current.user)
    if not emp:
        return []
    return service.list_tasks(
        current.user.organization_id, assigned_to_employee_id=emp["_id"]
    )


@hr_router.get("/me/leave/balance", response_model=Optional[LeaveBalancePublic])
def get_my_leave_balance(
    current: CurrentUserContext = Depends(get_current_user),
    service: HrService = Depends(get_hr_service),
) -> Optional[LeaveBalancePublic]:
    emp = service.resolve_employee_for_user(current.user.organization_id, current.user)
    if not emp:
        return None
    return service.get_leave_balance(current.user.organization_id, emp["_id"])


@hr_router.get("/me/leave/requests", response_model=List[LeaveRequestPublic])
def get_my_leave_requests(
    current: CurrentUserContext = Depends(get_current_user),
    service: HrService = Depends(get_hr_service),
) -> List[LeaveRequestPublic]:
    emp = service.resolve_employee_for_user(current.user.organization_id, current.user)
    if not emp:
        return []
    return service.list_leave_requests(
        current.user.organization_id, employee_id=emp["_id"], include_overlaps=False
    )


@hr_router.post(
    "/me/leave/requests",
    response_model=LeaveRequestPublic,
    status_code=status.HTTP_201_CREATED,
)
def apply_my_leave(
    payload: LeaveApplyRequest,
    current: CurrentUserContext = Depends(get_current_user),
    service: HrService = Depends(get_hr_service),
) -> LeaveRequestPublic:
    return service.apply_leave(
        current.user.organization_id, current.user, payload
    )


@hr_router.post(
    "/me/leave/requests/{request_id}/upload",
    response_model=LeaveRequestPublic,
)
async def upload_my_leave_document(
    request_id: str,
    file: UploadFile = File(...),
    current: CurrentUserContext = Depends(get_current_user),
    service: HrService = Depends(get_hr_service),
) -> LeaveRequestPublic:
    content = await file.read()
    return service.upload_leave_document(
        current.user.organization_id,
        request_id,
        current.user,
        file.filename or "supporting.pdf",
        content,
    )


@hr_router.post(
    "/me/leave/requests/{request_id}/cancel",
    response_model=LeaveRequestPublic,
)
def cancel_my_leave_request(
    request_id: str,
    current: CurrentUserContext = Depends(get_current_user),
    service: HrService = Depends(get_hr_service),
) -> LeaveRequestPublic:
    return service.cancel_leave_request(
        current.user.organization_id, request_id, current.user
    )


# ---------------------------------------------------------------------------
# Module 10: Notifications
# ---------------------------------------------------------------------------


@hr_router.get("/notifications", response_model=List[NotificationPublic])
def list_notifications(
    current: CurrentUserContext = Depends(get_current_user),
    service: HrService = Depends(get_hr_service),
) -> List[NotificationPublic]:
    return service.list_notifications(current.user.organization_id, current.user)


@hr_router.post("/notifications/{notification_id}/read")
def mark_notification_read(
    notification_id: str,
    current: CurrentUserContext = Depends(get_current_user),
    service: HrService = Depends(get_hr_service),
) -> Dict[str, str]:
    return service.mark_notification_read(
        current.user.organization_id, notification_id, current.user
    )


@hr_router.post("/notifications/read-all")
def mark_all_notifications_read(
    current: CurrentUserContext = Depends(get_current_user),
    service: HrService = Depends(get_hr_service),
) -> Dict[str, int]:
    return service.mark_all_notifications_read(
        current.user.organization_id, current.user
    )
