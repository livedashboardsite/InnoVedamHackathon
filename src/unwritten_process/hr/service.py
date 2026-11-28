"""Business logic for the complete HR Management module with central event logging."""

from __future__ import annotations

import csv
import io
import re
import uuid
from datetime import date, datetime, timedelta, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

from fastapi import HTTPException, status
from pymongo import ASCENDING, DESCENDING
from pymongo.database import Database
from pymongo.errors import DuplicateKeyError

from ..auth.models import UserPublic, UserRole
from ..events import EventLogger
from ..notifications import NotificationService
from .models import (
    AttendanceCorrectRequest,
    AttendanceCorrectionCreate,
    AttendanceCorrectionDecision,
    AttendanceCorrectionPublic,
    AttendanceMarkRequest,
    AttendanceRecordPublic,
    AttendanceStatus,
    DepartmentCreate,
    DepartmentPublic,
    DepartmentUpdate,
    DocumentStatus,
    EmployeeCreate,
    EmployeeDocumentCategory,
    EmployeeDocumentPublic,
    EmployeeListResponse,
    EmployeePublic,
    EmployeeSelfUpdate,
    EmployeeStatus,
    EmployeeUpdate,
    EmploymentType,
    EventLogPublic,
    HrAnalyticsResponse,
    HrOverviewResponse,
    HrTaskCommentCreate,
    HrTaskCommentPublic,
    HrTaskCreate,
    HrTaskPublic,
    HrTaskUpdate,
    LeaveApplyRequest,
    LeaveBalancePublic,
    LeaveDecisionRequest,
    LeavePolicyPublic,
    LeavePolicyUpdate,
    LeaveRequestPublic,
    LeaveStatus,
    LeaveType,
    NotificationPublic,
    OnboardingCasePublic,
    OnboardingCompleteRequest,
    OnboardingCreate,
    OnboardingDocumentPublic,
    OnboardingDocumentRequest,
    OnboardingDocumentVerify,
    OnboardingStage,
    OnboardingStageUpdate,
    TaskPriority,
    TaskStatus,
)

ALLOWED_DOC_EXTENSIONS = {".pdf", ".png", ".jpg", ".jpeg", ".doc", ".docx"}
MAX_UPLOAD_BYTES = 5 * 1024 * 1024  # 5 MB

DEFAULT_LEAVE_POLICY = {
    "annual_days": 18,
    "sick_days": 10,
    "casual_days": 6,
    "parental_days": 90,
    "require_document_above_days": 3,
}


def _as_utc(dt: Optional[datetime]) -> datetime:
    if dt is None:
        return datetime.now(timezone.utc)
    if dt.tzinfo is None:
        return dt.replace(tzinfo=timezone.utc)
    return dt.astimezone(timezone.utc)


def _as_utc_opt(dt: Optional[datetime]) -> Optional[datetime]:
    if dt is None:
        return None
    return _as_utc(dt)


def _parse_iso_date(value: str, field_name: str = "date") -> date:
    try:
        return date.fromisoformat(value)
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Invalid {field_name} format. Expected YYYY-MM-DD.",
        ) from exc


def _sanitize_filename(filename: str) -> str:
    base = Path(filename or "document.pdf").name
    cleaned = re.sub(r"[^A-Za-z0-9._-]+", "_", base).strip("._")
    return cleaned or "document.pdf"


class HrService:
    """Encapsulates all HR operations, tenant isolation, event logging, and notifications."""

    def __init__(
        self,
        db: Database,
        upload_root: Optional[Path] = None,
    ) -> None:
        self._db = db
        self._events = EventLogger(db)
        self._notifications = NotificationService(db)
        self._upload_root = upload_root or Path("data/private_uploads")

    # ------------------------------------------------------------------
    # Internal helpers
    # ------------------------------------------------------------------

    def _actor_label(self, actor: UserPublic) -> str:
        return f"{actor.full_name} ({actor.email})"

    def _get_department_doc(
        self, organization_id: str, department_id: Optional[str]
    ) -> Optional[Dict[str, Any]]:
        if not department_id:
            return None
        doc = self._db["departments"].find_one(
            {"_id": department_id, "organization_id": organization_id}
        )
        if not doc:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Department not found in your organization.",
            )
        return doc

    def _get_employee_doc(
        self, organization_id: str, employee_id: str
    ) -> Dict[str, Any]:
        doc = self._db["employees"].find_one(
            {"_id": employee_id, "organization_id": organization_id}
        )
        if not doc:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Employee record not found in your organization.",
            )
        return doc

    def resolve_employee_for_user(
        self, organization_id: str, user: UserPublic
    ) -> Optional[Dict[str, Any]]:
        """Find the employee record linked to `user` by user_id or work_email."""
        doc = self._db["employees"].find_one(
            {"organization_id": organization_id, "user_id": user.id}
        )
        if doc:
            return doc
        doc = self._db["employees"].find_one(
            {"organization_id": organization_id, "work_email": user.email.lower()}
        )
        if doc and not doc.get("user_id"):
            self._db["employees"].update_one(
                {"_id": doc["_id"]}, {"$set": {"user_id": user.id}}
            )
            doc["user_id"] = user.id
        return doc

    def _to_employee_public(
        self, doc: Dict[str, Any], include_salary: bool = True
    ) -> EmployeePublic:
        return EmployeePublic(
            id=doc["_id"],
            organization_id=doc["organization_id"],
            user_id=doc.get("user_id"),
            employee_code=doc["employee_code"],
            full_name=doc["full_name"],
            personal_email=doc.get("personal_email"),
            work_email=doc["work_email"],
            phone=doc.get("phone"),
            address=doc.get("address"),
            emergency_contact=doc.get("emergency_contact"),
            department_id=doc.get("department_id"),
            department_name=doc.get("department_name"),
            designation=doc["designation"],
            reporting_manager_id=doc.get("reporting_manager_id"),
            reporting_manager_name=doc.get("reporting_manager_name"),
            joining_date=doc["joining_date"],
            employment_type=EmploymentType(doc["employment_type"]),
            work_location=doc["work_location"],
            status=EmployeeStatus(doc["status"]),
            salary=doc.get("salary") if include_salary else None,
            created_at=_as_utc(doc.get("created_at")),
            updated_at=_as_utc(doc.get("updated_at")),
        )

    def _to_department_public(self, doc: Dict[str, Any]) -> DepartmentPublic:
        emp_count = self._db["employees"].count_documents(
            {
                "organization_id": doc["organization_id"],
                "department_id": doc["_id"],
                "status": {"$ne": EmployeeStatus.INACTIVE.value},
            }
        )
        return DepartmentPublic(
            id=doc["_id"],
            organization_id=doc["organization_id"],
            name=doc["name"],
            code=doc["code"],
            description=doc.get("description"),
            head_employee_id=doc.get("head_employee_id"),
            head_name=doc.get("head_name"),
            is_active=doc.get("is_active", True),
            employee_count=emp_count,
            created_at=_as_utc(doc.get("created_at")),
            updated_at=_as_utc(doc.get("updated_at")),
        )

    def _to_doc_public(self, doc: Dict[str, Any]) -> OnboardingDocumentPublic:
        return OnboardingDocumentPublic(
            id=doc["_id"],
            organization_id=doc["organization_id"],
            case_id=doc["case_id"],
            employee_id=doc["employee_id"],
            title=doc["title"],
            doc_type=doc["doc_type"],
            mandatory=doc.get("mandatory", True),
            due_date=doc.get("due_date"),
            status=DocumentStatus(doc["status"]),
            file_name=doc.get("file_name"),
            content_type=doc.get("content_type"),
            file_size=doc.get("file_size"),
            rejection_reason=doc.get("rejection_reason"),
            notes=doc.get("notes"),
            submitted_at=_as_utc_opt(doc.get("submitted_at")),
            verified_at=_as_utc_opt(doc.get("verified_at")),
            verified_by_name=doc.get("verified_by_name"),
            created_at=_as_utc(doc.get("created_at")),
        )

    def _to_task_public(self, doc: Dict[str, Any]) -> HrTaskPublic:
        today_str = date.today().isoformat()
        stored_status = doc["status"]
        is_overdue = stored_status != TaskStatus.COMPLETED.value and doc["due_date"] < today_str
        effective_status = TaskStatus.OVERDUE if is_overdue else TaskStatus(stored_status)
        return HrTaskPublic(
            id=doc["_id"],
            organization_id=doc["organization_id"],
            title=doc["title"],
            description=doc.get("description"),
            assigned_to_employee_id=doc["assigned_to_employee_id"],
            assigned_to_name=doc["assigned_to_name"],
            assigned_by_user_id=doc["assigned_by_user_id"],
            assigned_by_name=doc["assigned_by_name"],
            due_date=doc["due_date"],
            priority=TaskPriority(doc["priority"]),
            status=effective_status,
            is_overdue=is_overdue,
            related_case_id=doc.get("related_case_id"),
            related_process="Employee Onboarding" if doc.get("related_case_id") else "HR Task Management",
            requires_hr_review=doc.get("requires_hr_review", False),
            review_notes=doc.get("review_notes"),
            comments=[
                HrTaskCommentPublic(
                    id=c["id"],
                    author_user_id=c["author_user_id"],
                    author_name=c["author_name"],
                    comment=c["comment"],
                    created_at=_as_utc(c.get("created_at")),
                )
                for c in (doc.get("comments") or [])
            ],
            created_at=_as_utc(doc.get("created_at")),
            updated_at=_as_utc(doc.get("updated_at")),
            completed_at=_as_utc_opt(doc.get("completed_at")),
        )

    def _to_onboarding_public(self, doc: Dict[str, Any]) -> OnboardingCasePublic:
        docs_cursor = (
            self._db["onboarding_documents"]
            .find({"organization_id": doc["organization_id"], "case_id": doc["_id"]})
            .sort("created_at", ASCENDING)
        )
        doc_items = [self._to_doc_public(d) for d in docs_cursor]
        mandatory_docs = [d for d in doc_items if d.mandatory]
        mandatory_verified = sum(1 for d in mandatory_docs if d.status == DocumentStatus.VERIFIED)

        tasks = list(
            self._db["hr_tasks"].find(
                {"organization_id": doc["organization_id"], "related_case_id": doc["_id"]}
            )
        )
        tasks_total = len(tasks)
        tasks_completed = sum(1 for t in tasks if t["status"] == TaskStatus.COMPLETED.value)

        stage = OnboardingStage(doc["stage"])
        if stage == OnboardingStage.COMPLETED:
            progress = 100
        else:
            checkpoints = 0
            total_checkpoints = 4 + len(mandatory_docs) + tasks_total
            if stage != OnboardingStage.INITIATED:
                checkpoints += 1
            if doc.get("equipment_allocated"):
                checkpoints += 1
            if doc.get("training_completed"):
                checkpoints += 1
            if mandatory_docs and mandatory_verified == len(mandatory_docs):
                checkpoints += 1
            checkpoints += mandatory_verified + tasks_completed
            progress = min(95, int((checkpoints / max(1, total_checkpoints)) * 100))

        return OnboardingCasePublic(
            id=doc["_id"],
            organization_id=doc["organization_id"],
            employee_id=doc["employee_id"],
            employee_name=doc["employee_name"],
            employee_code=doc["employee_code"],
            department_name=doc.get("department_name"),
            joining_date=doc["joining_date"],
            coordinator_employee_id=doc.get("coordinator_employee_id"),
            coordinator_name=doc.get("coordinator_name"),
            stage=stage,
            equipment_allocated=doc.get("equipment_allocated", False),
            training_completed=doc.get("training_completed", False),
            progress_percent=progress,
            mandatory_docs_total=len(mandatory_docs),
            mandatory_docs_verified=mandatory_verified,
            tasks_total=tasks_total,
            tasks_completed=tasks_completed,
            exception_approved=doc.get("exception_approved", False),
            exception_reason=doc.get("exception_reason"),
            notes=doc.get("notes"),
            documents=doc_items,
            created_at=_as_utc(doc.get("created_at")),
            updated_at=_as_utc(doc.get("updated_at")),
            completed_at=_as_utc_opt(doc.get("completed_at")),
        )

    def _to_event_public(self, doc: Dict[str, Any]) -> EventLogPublic:
        return EventLogPublic(
            id=doc["_id"],
            organization_id=doc["organization_id"],
            case_id=doc["case_id"],
            process_id=doc["process_id"],
            process_name=doc["process_name"],
            activity=doc["activity"],
            timestamp=_as_utc(doc.get("timestamp")),
            resource=doc["resource"],
            actor_user_id=doc.get("actor_user_id", ""),
            department=doc.get("department", "Human Resources"),
            previous_status=doc.get("previous_status"),
            new_status=doc.get("new_status"),
            metadata=doc.get("metadata") or {},
        )

    def _to_notification_public(self, doc: Dict[str, Any]) -> NotificationPublic:
        return NotificationPublic(
            id=doc["_id"],
            organization_id=doc["organization_id"],
            recipient_user_id=doc.get("recipient_user_id"),
            recipient_role=doc.get("recipient_role"),
            title=doc["title"],
            message=doc["message"],
            category=doc["category"],
            related_entity_type=doc.get("related_entity_type"),
            related_entity_id=doc.get("related_entity_id"),
            is_read=doc.get("is_read", False),
            created_at=_as_utc(doc.get("created_at")),
        )

    # ------------------------------------------------------------------
    # MODULE 6: Department Management
    # ------------------------------------------------------------------

    def list_departments(self, organization_id: str) -> List[DepartmentPublic]:
        docs = (
            self._db["departments"]
            .find({"organization_id": organization_id})
            .sort("name", ASCENDING)
        )
        return [self._to_department_public(d) for d in docs]

    def create_department(
        self, organization_id: str, actor: UserPublic, payload: DepartmentCreate
    ) -> DepartmentPublic:
        name = payload.name.strip()
        code = (payload.code or re.sub(r"[^A-Z0-9]+", "", name.upper())[:6] or "DEPT").strip()
        head_name = None
        if payload.head_employee_id:
            head_emp = self._get_employee_doc(organization_id, payload.head_employee_id)
            head_name = head_emp["full_name"]

        now = datetime.now(timezone.utc)
        doc = {
            "_id": uuid.uuid4().hex,
            "organization_id": organization_id,
            "name": name,
            "code": code,
            "description": payload.description.strip() if payload.description else None,
            "head_employee_id": payload.head_employee_id,
            "head_name": head_name,
            "is_active": True,
            "created_at": now,
            "updated_at": now,
        }
        try:
            self._db["departments"].insert_one(doc)
        except DuplicateKeyError as exc:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="A department with this name already exists in your organization.",
            ) from exc

        self._events.log_event(
            organization_id=organization_id,
            case_id=doc["_id"],
            process_id="department_management",
            process_name="Department Management",
            activity="DEPARTMENT_CREATED",
            resource=self._actor_label(actor),
            actor_user_id=actor.id,
            department=name,
            previous_status=None,
            new_status="active",
            metadata={"department_code": code, "head_employee_id": payload.head_employee_id},
        )
        return self._to_department_public(doc)

    def update_department(
        self,
        organization_id: str,
        department_id: str,
        actor: UserPublic,
        payload: DepartmentUpdate,
    ) -> DepartmentPublic:
        doc = self._get_department_doc(organization_id, department_id)
        assert doc is not None
        updates: Dict[str, Any] = {}
        if payload.name is not None:
            updates["name"] = payload.name.strip()
        if payload.code is not None:
            updates["code"] = payload.code.strip().upper()
        if payload.description is not None:
            updates["description"] = payload.description.strip()
        if payload.head_employee_id is not None:
            if payload.head_employee_id == "":
                updates["head_employee_id"] = None
                updates["head_name"] = None
            else:
                head_emp = self._get_employee_doc(organization_id, payload.head_employee_id)
                updates["head_employee_id"] = head_emp["_id"]
                updates["head_name"] = head_emp["full_name"]
        if payload.is_active is not None:
            if payload.is_active is False:
                active_emps = self._db["employees"].count_documents(
                    {
                        "organization_id": organization_id,
                        "department_id": department_id,
                        "status": {"$ne": EmployeeStatus.INACTIVE.value},
                    }
                )
                if active_emps > 0:
                    raise HTTPException(
                        status_code=status.HTTP_400_BAD_REQUEST,
                        detail=f"Cannot deactivate department while {active_emps} active employee(s) remain assigned. Reassign them first.",
                    )
            updates["is_active"] = payload.is_active

        if not updates:
            return self._to_department_public(doc)

        updates["updated_at"] = datetime.now(timezone.utc)
        try:
            self._db["departments"].update_one(
                {"_id": department_id, "organization_id": organization_id},
                {"$set": updates},
            )
        except DuplicateKeyError as exc:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Another department already uses this name.",
            ) from exc

        if "name" in updates:
            self._db["employees"].update_many(
                {"organization_id": organization_id, "department_id": department_id},
                {"$set": {"department_name": updates["name"]}},
            )

        updated = self._get_department_doc(organization_id, department_id)
        assert updated is not None
        activity = (
            "DEPARTMENT_DEACTIVATED"
            if payload.is_active is False
            else "DEPARTMENT_UPDATED"
        )
        self._events.log_event(
            organization_id=organization_id,
            case_id=department_id,
            process_id="department_management",
            process_name="Department Management",
            activity=activity,
            resource=self._actor_label(actor),
            actor_user_id=actor.id,
            department=updated["name"],
            previous_status="active" if doc.get("is_active", True) else "inactive",
            new_status="active" if updated.get("is_active", True) else "inactive",
            metadata={"updated_fields": list(updates.keys())},
        )
        return self._to_department_public(updated)

    def get_department_employees(
        self, organization_id: str, department_id: str
    ) -> List[EmployeePublic]:
        self._get_department_doc(organization_id, department_id)
        docs = (
            self._db["employees"]
            .find({"organization_id": organization_id, "department_id": department_id})
            .sort("full_name", ASCENDING)
        )
        return [self._to_employee_public(d, include_salary=True) for d in docs]

    # ------------------------------------------------------------------
    # MODULE 2: Employee Directory
    # ------------------------------------------------------------------

    def _next_employee_code(self, organization_id: str) -> str:
        count = self._db["employees"].count_documents({"organization_id": organization_id})
        for offset in range(1, 100):
            candidate = f"EMP-{count + offset:04d}"
            if not self._db["employees"].find_one(
                {"organization_id": organization_id, "employee_code": candidate}
            ):
                return candidate
        return f"EMP-{uuid.uuid4().hex[:6].upper()}"

    def list_employees(
        self,
        organization_id: str,
        *,
        search: Optional[str] = None,
        department_id: Optional[str] = None,
        status_filter: Optional[str] = None,
        employment_type: Optional[str] = None,
        page: int = 1,
        page_size: int = 20,
        include_salary: bool = True,
    ) -> EmployeeListResponse:
        query: Dict[str, Any] = {"organization_id": organization_id}
        if department_id:
            query["department_id"] = department_id
        if status_filter:
            query["status"] = status_filter
        if employment_type:
            query["employment_type"] = employment_type
        if search:
            regex = {"$regex": re.escape(search.strip()), "$options": "i"}
            query["$or"] = [
                {"full_name": regex},
                {"work_email": regex},
                {"employee_code": regex},
                {"designation": regex},
            ]

        total = self._db["employees"].count_documents(query)
        skip = max(0, (page - 1) * page_size)
        docs = list(
            self._db["employees"]
            .find(query)
            .sort("created_at", DESCENDING)
            .skip(skip)
            .limit(max(1, min(page_size, 100)))
        )
        return EmployeeListResponse(
            items=[self._to_employee_public(d, include_salary=include_salary) for d in docs],
            total=total,
            page=page,
            page_size=page_size,
        )

    def get_employee(
        self, organization_id: str, employee_id: str, include_salary: bool = True
    ) -> EmployeePublic:
        doc = self._get_employee_doc(organization_id, employee_id)
        return self._to_employee_public(doc, include_salary=include_salary)

    def create_employee(
        self, organization_id: str, actor: UserPublic, payload: EmployeeCreate
    ) -> EmployeePublic:
        _parse_iso_date(payload.joining_date, "joining_date")
        work_email = payload.work_email.strip().lower()
        emp_code = (
            payload.employee_code.strip().upper()
            if payload.employee_code
            else self._next_employee_code(organization_id)
        )

        if self._db["employees"].find_one(
            {"organization_id": organization_id, "work_email": work_email}
        ):
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="An employee with this work email already exists in your organization.",
            )
        if self._db["employees"].find_one(
            {"organization_id": organization_id, "employee_code": emp_code}
        ):
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="An employee with this Employee ID already exists.",
            )

        dept_doc = self._get_department_doc(organization_id, payload.department_id)
        if dept_doc and not dept_doc.get("is_active", True):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Cannot assign a new employee to an inactive department.",
            )

        manager_name = None
        if payload.reporting_manager_id:
            mgr = self._get_employee_doc(organization_id, payload.reporting_manager_id)
            manager_name = mgr["full_name"]

        linked_user_id = payload.user_id
        if not linked_user_id:
            matched_user = self._db["users"].find_one(
                {"organization_id": organization_id, "email": work_email}
            )
            if matched_user:
                linked_user_id = matched_user["_id"]

        now = datetime.now(timezone.utc)
        doc = {
            "_id": uuid.uuid4().hex,
            "organization_id": organization_id,
            "user_id": linked_user_id,
            "employee_code": emp_code,
            "full_name": payload.full_name.strip(),
            "personal_email": payload.personal_email.strip().lower()
            if payload.personal_email
            else None,
            "work_email": work_email,
            "phone": payload.phone.strip() if payload.phone else None,
            "address": payload.address.strip() if payload.address else None,
            "emergency_contact": payload.emergency_contact.strip() if payload.emergency_contact else None,
            "department_id": dept_doc["_id"] if dept_doc else None,
            "department_name": dept_doc["name"] if dept_doc else None,
            "designation": payload.designation.strip(),
            "reporting_manager_id": payload.reporting_manager_id,
            "reporting_manager_name": manager_name,
            "joining_date": payload.joining_date,
            "employment_type": payload.employment_type.value,
            "work_location": payload.work_location.strip(),
            "status": payload.status.value,
            "salary": payload.salary,
            "created_at": now,
            "updated_at": now,
        }
        try:
            self._db["employees"].insert_one(doc)
        except DuplicateKeyError as exc:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Employee ID or work email already exists.",
            ) from exc

        self._events.log_event(
            organization_id=organization_id,
            case_id=doc["_id"],
            process_id="employee_lifecycle",
            process_name="Employee Directory",
            activity="EMPLOYEE_CREATED",
            resource=self._actor_label(actor),
            actor_user_id=actor.id,
            department=doc["department_name"] or "Human Resources",
            previous_status=None,
            new_status=doc["status"],
            metadata={
                "employee_code": emp_code,
                "employee_name": doc["full_name"],
                "designation": doc["designation"],
            },
        )
        return self._to_employee_public(doc, include_salary=True)

    def update_employee(
        self,
        organization_id: str,
        employee_id: str,
        actor: UserPublic,
        payload: EmployeeUpdate,
    ) -> EmployeePublic:
        doc = self._get_employee_doc(organization_id, employee_id)
        updates: Dict[str, Any] = {}
        if payload.full_name is not None:
            updates["full_name"] = payload.full_name.strip()
        if payload.personal_email is not None:
            updates["personal_email"] = payload.personal_email.strip().lower()
        if payload.work_email is not None:
            updates["work_email"] = payload.work_email.strip().lower()
        if payload.phone is not None:
            updates["phone"] = payload.phone.strip()
        if payload.address is not None:
            updates["address"] = payload.address.strip()
        if payload.emergency_contact is not None:
            updates["emergency_contact"] = payload.emergency_contact.strip()
        if payload.department_id is not None:
            if payload.department_id == "":
                updates["department_id"] = None
                updates["department_name"] = None
            else:
                dept = self._get_department_doc(organization_id, payload.department_id)
                assert dept is not None
                updates["department_id"] = dept["_id"]
                updates["department_name"] = dept["name"]
        if payload.designation is not None:
            updates["designation"] = payload.designation.strip()
        if payload.reporting_manager_id is not None:
            if payload.reporting_manager_id == "":
                updates["reporting_manager_id"] = None
                updates["reporting_manager_name"] = None
            elif payload.reporting_manager_id == employee_id:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail="An employee cannot be their own reporting manager.",
                )
            else:
                mgr = self._get_employee_doc(organization_id, payload.reporting_manager_id)
                updates["reporting_manager_id"] = mgr["_id"]
                updates["reporting_manager_name"] = mgr["full_name"]
        if payload.joining_date is not None:
            _parse_iso_date(payload.joining_date, "joining_date")
            updates["joining_date"] = payload.joining_date
        if payload.employment_type is not None:
            updates["employment_type"] = payload.employment_type.value
        if payload.work_location is not None:
            updates["work_location"] = payload.work_location.strip()
        if payload.status is not None:
            updates["status"] = payload.status.value
        if payload.salary is not None:
            updates["salary"] = payload.salary

        if not updates:
            return self._to_employee_public(doc, include_salary=True)

        updates["updated_at"] = datetime.now(timezone.utc)
        try:
            self._db["employees"].update_one(
                {"_id": employee_id, "organization_id": organization_id},
                {"$set": updates},
            )
        except DuplicateKeyError as exc:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Work email is already assigned to another employee.",
            ) from exc

        updated = self._get_employee_doc(organization_id, employee_id)
        self._events.log_event(
            organization_id=organization_id,
            case_id=employee_id,
            process_id="employee_lifecycle",
            process_name="Employee Directory",
            activity="EMPLOYEE_UPDATED",
            resource=self._actor_label(actor),
            actor_user_id=actor.id,
            department=updated.get("department_name") or "Human Resources",
            previous_status=doc["status"],
            new_status=updated["status"],
            metadata={"updated_fields": [k for k in updates.keys() if k != "updated_at"]},
        )
        return self._to_employee_public(updated, include_salary=True)

    def deactivate_employee(
        self, organization_id: str, employee_id: str, actor: UserPublic
    ) -> EmployeePublic:
        doc = self._get_employee_doc(organization_id, employee_id)
        if doc["status"] == EmployeeStatus.INACTIVE.value:
            return self._to_employee_public(doc, include_salary=True)

        now = datetime.now(timezone.utc)
        self._db["employees"].update_one(
            {"_id": employee_id, "organization_id": organization_id},
            {"$set": {"status": EmployeeStatus.INACTIVE.value, "updated_at": now}},
        )
        updated = self._get_employee_doc(organization_id, employee_id)
        self._events.log_event(
            organization_id=organization_id,
            case_id=employee_id,
            process_id="employee_lifecycle",
            process_name="Employee Directory",
            activity="EMPLOYEE_DEACTIVATED",
            resource=self._actor_label(actor),
            actor_user_id=actor.id,
            department=updated.get("department_name") or "Human Resources",
            previous_status=doc["status"],
            new_status=EmployeeStatus.INACTIVE.value,
            metadata={"employee_code": doc["employee_code"]},
        )
        return self._to_employee_public(updated, include_salary=True)

    def update_my_profile(
        self, organization_id: str, actor: UserPublic, payload: EmployeeSelfUpdate
    ) -> EmployeePublic:
        emp = self.resolve_employee_for_user(organization_id, actor)
        if not emp:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="No employee profile is linked to your account.",
            )
        updates: Dict[str, Any] = {}
        if payload.full_name is not None:
            updates["full_name"] = payload.full_name.strip()
        if payload.personal_email is not None:
            updates["personal_email"] = payload.personal_email.strip().lower()
        if payload.phone is not None:
            updates["phone"] = payload.phone.strip()
        if payload.address is not None:
            updates["address"] = payload.address.strip()
        if payload.emergency_contact is not None:
            updates["emergency_contact"] = payload.emergency_contact.strip()

        if not updates:
            return self._to_employee_public(emp, include_salary=False)

        updates["updated_at"] = datetime.now(timezone.utc)
        self._db["employees"].update_one(
            {"_id": emp["_id"], "organization_id": organization_id},
            {"$set": updates},
        )
        if "full_name" in updates:
            self._db["users"].update_one(
                {"_id": actor.id, "organization_id": organization_id},
                {"$set": {"full_name": updates["full_name"]}},
            )
        updated = self._get_employee_doc(organization_id, emp["_id"])
        self._events.log_event(
            organization_id=organization_id,
            case_id=emp["_id"],
            process_id="employee_self_service",
            process_name="Employee Self-Service",
            activity="EMPLOYEE_PROFILE_UPDATED",
            resource=self._actor_label(actor),
            actor_user_id=actor.id,
            department=updated.get("department_name") or "Human Resources",
            previous_status=emp["status"],
            new_status=updated["status"],
            metadata={"updated_fields": [k for k in updates.keys() if k != "updated_at"]},
        )
        return self._to_employee_public(updated, include_salary=False)

    def export_employees_csv(self, organization_id: str) -> str:
        docs = (
            self._db["employees"]
            .find({"organization_id": organization_id})
            .sort("employee_code", ASCENDING)
        )
        output = io.StringIO()
        writer = csv.writer(output)
        writer.writerow(
            [
                "Employee ID",
                "Full Name",
                "Work Email",
                "Personal Email",
                "Phone",
                "Department",
                "Designation",
                "Reporting Manager",
                "Joining Date",
                "Employment Type",
                "Work Location",
                "Status",
            ]
        )
        for d in docs:
            writer.writerow(
                [
                    d["employee_code"],
                    d["full_name"],
                    d["work_email"],
                    d.get("personal_email") or "",
                    d.get("phone") or "",
                    d.get("department_name") or "",
                    d["designation"],
                    d.get("reporting_manager_name") or "",
                    d["joining_date"],
                    d["employment_type"],
                    d["work_location"],
                    d["status"],
                ]
            )
        return output.getvalue()

    # ------------------------------------------------------------------
    # MODULE 3: Employee Onboarding
    # ------------------------------------------------------------------

    def _get_case_doc(self, organization_id: str, case_id: str) -> Dict[str, Any]:
        doc = self._db["onboarding_cases"].find_one(
            {"_id": case_id, "organization_id": organization_id}
        )
        if not doc:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Onboarding case not found in your organization.",
            )
        return doc

    def list_onboarding_cases(
        self, organization_id: str, employee_id: Optional[str] = None
    ) -> List[OnboardingCasePublic]:
        query: Dict[str, Any] = {"organization_id": organization_id}
        if employee_id:
            query["employee_id"] = employee_id
        docs = self._db["onboarding_cases"].find(query).sort("created_at", DESCENDING)
        return [self._to_onboarding_public(d) for d in docs]

    def create_onboarding_case(
        self, organization_id: str, actor: UserPublic, payload: OnboardingCreate
    ) -> OnboardingCasePublic:
        _parse_iso_date(payload.joining_date, "joining_date")
        emp = self._get_employee_doc(organization_id, payload.employee_id)
        existing_active = self._db["onboarding_cases"].find_one(
            {
                "organization_id": organization_id,
                "employee_id": payload.employee_id,
                "stage": {"$ne": OnboardingStage.COMPLETED.value},
            }
        )
        if existing_active:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="An active onboarding case already exists for this employee.",
            )

        coordinator_name = None
        if payload.coordinator_employee_id:
            coord = self._get_employee_doc(organization_id, payload.coordinator_employee_id)
            coordinator_name = coord["full_name"]

        now = datetime.now(timezone.utc)
        case_doc = {
            "_id": uuid.uuid4().hex,
            "organization_id": organization_id,
            "employee_id": emp["_id"],
            "employee_name": emp["full_name"],
            "employee_code": emp["employee_code"],
            "department_name": emp.get("department_name"),
            "joining_date": payload.joining_date,
            "coordinator_employee_id": payload.coordinator_employee_id,
            "coordinator_name": coordinator_name,
            "stage": OnboardingStage.INITIATED.value,
            "equipment_allocated": False,
            "training_completed": False,
            "exception_approved": False,
            "exception_reason": None,
            "notes": payload.notes.strip() if payload.notes else None,
            "created_at": now,
            "updated_at": now,
            "completed_at": None,
        }
        self._db["onboarding_cases"].insert_one(case_doc)
        self._db["employees"].update_one(
            {"_id": emp["_id"], "organization_id": organization_id},
            {"$set": {"status": EmployeeStatus.ONBOARDING.value, "updated_at": now}},
        )

        self._events.log_event(
            organization_id=organization_id,
            case_id=case_doc["_id"],
            process_id="employee_onboarding",
            process_name="Employee Onboarding",
            activity="ONBOARDING_CREATED",
            resource=self._actor_label(actor),
            actor_user_id=actor.id,
            department=emp.get("department_name") or "Human Resources",
            previous_status=None,
            new_status=OnboardingStage.INITIATED.value,
            metadata={"employee_id": emp["_id"], "employee_name": emp["full_name"]},
        )

        if emp.get("user_id"):
            self._notifications.create(
                organization_id=organization_id,
                recipient_user_id=emp["user_id"],
                title="Onboarding Initiated",
                message=f"Your onboarding case has been initiated for joining date {payload.joining_date}.",
                category="onboarding",
                related_entity_type="onboarding_case",
                related_entity_id=case_doc["_id"],
            )

        return self._to_onboarding_public(case_doc)

    def update_onboarding_stage(
        self,
        organization_id: str,
        case_id: str,
        actor: UserPublic,
        payload: OnboardingStageUpdate,
    ) -> OnboardingCasePublic:
        if payload.stage == OnboardingStage.COMPLETED:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Use the dedicated completion endpoint to mark onboarding completed.",
            )
        doc = self._get_case_doc(organization_id, case_id)
        if doc["stage"] == OnboardingStage.COMPLETED.value:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Completed onboarding cases cannot be reverted.",
            )

        now = datetime.now(timezone.utc)
        updates: Dict[str, Any] = {"stage": payload.stage.value, "updated_at": now}
        if payload.equipment_allocated is not None:
            updates["equipment_allocated"] = payload.equipment_allocated
        if payload.training_completed is not None:
            updates["training_completed"] = payload.training_completed
        if payload.notes is not None:
            updates["notes"] = payload.notes.strip()

        self._db["onboarding_cases"].update_one(
            {"_id": case_id, "organization_id": organization_id},
            {"$set": updates},
        )
        updated = self._get_case_doc(organization_id, case_id)
        self._events.log_event(
            organization_id=organization_id,
            case_id=case_id,
            process_id="employee_onboarding",
            process_name="Employee Onboarding",
            activity="ONBOARDING_STAGE_UPDATED",
            resource=self._actor_label(actor),
            actor_user_id=actor.id,
            department=updated.get("department_name") or "Human Resources",
            previous_status=doc["stage"],
            new_status=payload.stage.value,
            metadata={
                "equipment_allocated": updated.get("equipment_allocated", False),
                "training_completed": updated.get("training_completed", False),
            },
        )
        return self._to_onboarding_public(updated)

    def request_onboarding_document(
        self,
        organization_id: str,
        case_id: str,
        actor: UserPublic,
        payload: OnboardingDocumentRequest,
    ) -> OnboardingDocumentPublic:
        case_doc = self._get_case_doc(organization_id, case_id)
        if payload.due_date:
            _parse_iso_date(payload.due_date, "due_date")

        now = datetime.now(timezone.utc)
        doc_record = {
            "_id": uuid.uuid4().hex,
            "organization_id": organization_id,
            "case_id": case_id,
            "employee_id": case_doc["employee_id"],
            "title": payload.title.strip(),
            "doc_type": payload.doc_type.strip(),
            "mandatory": payload.mandatory,
            "due_date": payload.due_date,
            "status": DocumentStatus.REQUESTED.value,
            "file_name": None,
            "stored_rel_path": None,
            "content_type": None,
            "file_size": None,
            "rejection_reason": None,
            "notes": payload.notes.strip() if payload.notes else None,
            "submitted_at": None,
            "verified_at": None,
            "verified_by_name": None,
            "created_at": now,
        }
        self._db["onboarding_documents"].insert_one(doc_record)

        prev_stage = case_doc["stage"]
        if prev_stage == OnboardingStage.INITIATED.value:
            self._db["onboarding_cases"].update_one(
                {"_id": case_id, "organization_id": organization_id},
                {"$set": {"stage": OnboardingStage.DOCUMENTS_REQUESTED.value, "updated_at": now}},
            )

        self._events.log_event(
            organization_id=organization_id,
            case_id=case_id,
            process_id="employee_onboarding",
            process_name="Employee Onboarding",
            activity="DOCUMENT_REQUESTED",
            resource=self._actor_label(actor),
            actor_user_id=actor.id,
            department=case_doc.get("department_name") or "Human Resources",
            previous_status=prev_stage,
            new_status=DocumentStatus.REQUESTED.value,
            metadata={"document_id": doc_record["_id"], "title": doc_record["title"]},
        )

        emp = self._get_employee_doc(organization_id, case_doc["employee_id"])
        if emp.get("user_id"):
            self._notifications.create(
                organization_id=organization_id,
                recipient_user_id=emp["user_id"],
                title="Document Requested",
                message=f"HR requested '{doc_record['title']}' for your onboarding.",
                category="document",
                related_entity_type="onboarding_document",
                related_entity_id=doc_record["_id"],
            )

        return self._to_doc_public(doc_record)

    def submit_onboarding_document(
        self,
        organization_id: str,
        doc_id: str,
        actor: UserPublic,
        filename: str,
        content_type: str,
        content: bytes,
    ) -> OnboardingDocumentPublic:
        doc_rec = self._db["onboarding_documents"].find_one(
            {"_id": doc_id, "organization_id": organization_id}
        )
        if not doc_rec:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Requested document not found.",
            )

        if actor.role == UserRole.EMPLOYEE:
            emp = self.resolve_employee_for_user(organization_id, actor)
            if not emp or emp["_id"] != doc_rec["employee_id"]:
                raise HTTPException(
                    status_code=status.HTTP_403_FORBIDDEN,
                    detail="You can only upload documents for your own onboarding case.",
                )

        if doc_rec["status"] == DocumentStatus.VERIFIED.value:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="This document has already been verified.",
            )

        safe_name = _sanitize_filename(filename)
        ext = Path(safe_name).suffix.lower()
        if ext not in ALLOWED_DOC_EXTENSIONS:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Unsupported file type '{ext}'. Allowed: {', '.join(sorted(ALLOWED_DOC_EXTENSIONS))}.",
            )
        if len(content) == 0 or len(content) > MAX_UPLOAD_BYTES:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="File must be non-empty and under 5 MB.",
            )

        rel_path = Path(organization_id) / "onboarding" / f"{doc_id}_{safe_name}"
        full_path = self._upload_root / rel_path
        full_path.parent.mkdir(parents=True, exist_ok=True)
        full_path.write_bytes(content)

        now = datetime.now(timezone.utc)
        prev_status = doc_rec["status"]
        was_replaced = bool(doc_rec.get("file_name"))
        self._db["onboarding_documents"].update_one(
            {"_id": doc_id, "organization_id": organization_id},
            {
                "$set": {
                    "status": DocumentStatus.SUBMITTED.value,
                    "file_name": safe_name,
                    "stored_rel_path": str(rel_path),
                    "content_type": content_type or "application/octet-stream",
                    "file_size": len(content),
                    "rejection_reason": None,
                    "submitted_at": now,
                }
            },
        )

        case_doc = self._get_case_doc(organization_id, doc_rec["case_id"])
        if case_doc["stage"] in {
            OnboardingStage.INITIATED.value,
            OnboardingStage.DOCUMENTS_REQUESTED.value,
        }:
            self._db["onboarding_cases"].update_one(
                {"_id": case_doc["_id"], "organization_id": organization_id},
                {"$set": {"stage": OnboardingStage.DOCUMENTS_SUBMITTED.value, "updated_at": now}},
            )

        self._events.log_event(
            organization_id=organization_id,
            case_id=case_doc["_id"],
            process_id="employee_onboarding",
            process_name="Employee Onboarding",
            activity="DOCUMENT_REPLACED" if was_replaced else "DOCUMENT_SUBMITTED",
            resource=self._actor_label(actor),
            actor_user_id=actor.id,
            department=case_doc.get("department_name") or "Human Resources",
            previous_status=prev_status,
            new_status=DocumentStatus.SUBMITTED.value,
            metadata={"document_id": doc_id, "file_name": safe_name, "file_size": len(content)},
        )

        self._notifications.create(
            organization_id=organization_id,
            recipient_role=UserRole.HR_MANAGER.value,
            title="Document Submitted for Verification",
            message=f"{case_doc['employee_name']} uploaded '{doc_rec['title']}'.",
            category="document",
            related_entity_type="onboarding_document",
            related_entity_id=doc_id,
        )

        updated = self._db["onboarding_documents"].find_one({"_id": doc_id})
        assert updated is not None
        return self._to_doc_public(updated)

    def verify_onboarding_document(
        self,
        organization_id: str,
        doc_id: str,
        actor: UserPublic,
        payload: OnboardingDocumentVerify,
    ) -> OnboardingDocumentPublic:
        doc_rec = self._db["onboarding_documents"].find_one(
            {"_id": doc_id, "organization_id": organization_id}
        )
        if not doc_rec:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Document not found in your organization.",
            )
        if payload.action in {"reject", "request_resubmission"} and not (payload.reason or "").strip():
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="A reason is required when rejecting or requesting resubmission.",
            )
        if payload.action == "verify" and doc_rec["status"] != DocumentStatus.SUBMITTED.value:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Only submitted documents can be verified.",
            )

        now = datetime.now(timezone.utc)
        prev_status = doc_rec["status"]
        if payload.action == "verify":
            new_status = DocumentStatus.VERIFIED.value
            activity = "DOCUMENT_VERIFIED"
        elif payload.action == "reject":
            new_status = DocumentStatus.REJECTED.value
            activity = "DOCUMENT_REJECTED"
        else:
            new_status = DocumentStatus.RESUBMISSION_REQUESTED.value
            activity = "DOCUMENT_RESUBMISSION_REQUESTED"

        self._db["onboarding_documents"].update_one(
            {"_id": doc_id, "organization_id": organization_id},
            {
                "$set": {
                    "status": new_status,
                    "rejection_reason": payload.reason.strip() if payload.reason else None,
                    "verified_at": now if payload.action == "verify" else None,
                    "verified_by_name": actor.full_name,
                }
            },
        )

        case_doc = self._get_case_doc(organization_id, doc_rec["case_id"])
        all_docs = list(
            self._db["onboarding_documents"].find(
                {"organization_id": organization_id, "case_id": case_doc["_id"]}
            )
        )
        mandatory_docs = [d for d in all_docs if d.get("mandatory", True)]
        if mandatory_docs and all(d["status"] == DocumentStatus.VERIFIED.value for d in mandatory_docs):
            if case_doc["stage"] in {
                OnboardingStage.DOCUMENTS_REQUESTED.value,
                OnboardingStage.DOCUMENTS_SUBMITTED.value,
            }:
                self._db["onboarding_cases"].update_one(
                    {"_id": case_doc["_id"], "organization_id": organization_id},
                    {"$set": {"stage": OnboardingStage.DOCUMENTS_VERIFIED.value, "updated_at": now}},
                )

        self._events.log_event(
            organization_id=organization_id,
            case_id=case_doc["_id"],
            process_id="employee_onboarding",
            process_name="Employee Onboarding",
            activity=activity,
            resource=self._actor_label(actor),
            actor_user_id=actor.id,
            department=case_doc.get("department_name") or "Human Resources",
            previous_status=prev_status,
            new_status=new_status,
            metadata={"document_id": doc_id, "reason": payload.reason},
        )

        emp = self._get_employee_doc(organization_id, case_doc["employee_id"])
        if emp.get("user_id"):
            self._notifications.create(
                organization_id=organization_id,
                recipient_user_id=emp["user_id"],
                title=f"Document {new_status.replace('_', ' ').title()}",
                message=f"'{doc_rec['title']}' was marked as {new_status.replace('_', ' ')}.",
                category="document",
                related_entity_type="onboarding_document",
                related_entity_id=doc_id,
            )

        updated = self._db["onboarding_documents"].find_one({"_id": doc_id})
        assert updated is not None
        return self._to_doc_public(updated)

    def get_document_download(
        self, organization_id: str, doc_id: str, actor: UserPublic
    ) -> Tuple[Path, str, str]:
        doc_rec = self._db["onboarding_documents"].find_one(
            {"_id": doc_id, "organization_id": organization_id}
        )
        if not doc_rec or not doc_rec.get("stored_rel_path"):
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Uploaded document file not found.",
            )
        if actor.role == UserRole.EMPLOYEE:
            emp = self.resolve_employee_for_user(organization_id, actor)
            if not emp or emp["_id"] != doc_rec["employee_id"]:
                raise HTTPException(
                    status_code=status.HTTP_403_FORBIDDEN,
                    detail="You are not authorized to access this document.",
                )
        file_path = (self._upload_root / doc_rec["stored_rel_path"]).resolve()
        if not str(file_path).startswith(str(self._upload_root.resolve())) or not file_path.exists():
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Document file could not be located.",
            )
        return (
            file_path,
            doc_rec.get("file_name") or "document",
            doc_rec.get("content_type") or "application/octet-stream",
        )

    def complete_onboarding(
        self,
        organization_id: str,
        case_id: str,
        actor: UserPublic,
        payload: OnboardingCompleteRequest,
    ) -> OnboardingCasePublic:
        case_doc = self._get_case_doc(organization_id, case_id)
        if case_doc["stage"] == OnboardingStage.COMPLETED.value:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Onboarding case is already completed.",
            )

        docs = list(
            self._db["onboarding_documents"].find(
                {"organization_id": organization_id, "case_id": case_id, "mandatory": True}
            )
        )
        unverified = [d["title"] for d in docs if d["status"] != DocumentStatus.VERIFIED.value]

        tasks = list(
            self._db["hr_tasks"].find(
                {"organization_id": organization_id, "related_case_id": case_id}
            )
        )
        incomplete_tasks = [t["title"] for t in tasks if t["status"] != TaskStatus.COMPLETED.value]

        if (unverified or incomplete_tasks) and not payload.exception_approved:
            reasons = []
            if unverified:
                reasons.append(f"unverified mandatory documents ({', '.join(unverified)})")
            if incomplete_tasks:
                reasons.append(f"incomplete tasks ({', '.join(incomplete_tasks)})")
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Cannot complete onboarding due to {' and '.join(reasons)}. Approve an exception with reason to override.",
            )
        if payload.exception_approved and not (payload.exception_reason or "").strip():
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="An exception reason is required when overriding mandatory requirements.",
            )

        now = datetime.now(timezone.utc)
        self._db["onboarding_cases"].update_one(
            {"_id": case_id, "organization_id": organization_id},
            {
                "$set": {
                    "stage": OnboardingStage.COMPLETED.value,
                    "exception_approved": payload.exception_approved,
                    "exception_reason": payload.exception_reason.strip()
                    if payload.exception_reason
                    else None,
                    "updated_at": now,
                    "completed_at": now,
                }
            },
        )
        self._db["employees"].update_one(
            {"_id": case_doc["employee_id"], "organization_id": organization_id},
            {"$set": {"status": EmployeeStatus.ACTIVE.value, "updated_at": now}},
        )

        self._events.log_event(
            organization_id=organization_id,
            case_id=case_id,
            process_id="employee_onboarding",
            process_name="Employee Onboarding",
            activity="ONBOARDING_COMPLETED",
            resource=self._actor_label(actor),
            actor_user_id=actor.id,
            department=case_doc.get("department_name") or "Human Resources",
            previous_status=case_doc["stage"],
            new_status=OnboardingStage.COMPLETED.value,
            metadata={
                "exception_approved": payload.exception_approved,
                "exception_reason": payload.exception_reason,
            },
        )

        emp = self._get_employee_doc(organization_id, case_doc["employee_id"])
        if emp.get("user_id"):
            self._notifications.create(
                organization_id=organization_id,
                recipient_user_id=emp["user_id"],
                title="Onboarding Completed",
                message="Congratulations! Your employee onboarding has been marked as completed.",
                category="onboarding",
                related_entity_type="onboarding_case",
                related_entity_id=case_id,
            )

        updated = self._get_case_doc(organization_id, case_id)
        return self._to_onboarding_public(updated)

    # ------------------------------------------------------------------
    # MODULE 7: HR Task Management
    # ------------------------------------------------------------------

    def list_tasks(
        self,
        organization_id: str,
        *,
        assigned_to_employee_id: Optional[str] = None,
        status_filter: Optional[str] = None,
        priority_filter: Optional[str] = None,
        search: Optional[str] = None,
    ) -> List[HrTaskPublic]:
        query: Dict[str, Any] = {"organization_id": organization_id}
        if assigned_to_employee_id:
            query["assigned_to_employee_id"] = assigned_to_employee_id
        if priority_filter:
            query["priority"] = priority_filter
        if search:
            regex = {"$regex": re.escape(search.strip()), "$options": "i"}
            query["$or"] = [{"title": regex}, {"description": regex}, {"assigned_to_name": regex}]

        docs = self._db["hr_tasks"].find(query).sort("due_date", ASCENDING)
        items = [self._to_task_public(d) for d in docs]
        if status_filter:
            items = [t for t in items if t.status.value == status_filter]
        return items

    def create_task(
        self, organization_id: str, actor: UserPublic, payload: HrTaskCreate
    ) -> HrTaskPublic:
        _parse_iso_date(payload.due_date, "due_date")
        emp = self._get_employee_doc(organization_id, payload.assigned_to_employee_id)
        case_doc = None
        if payload.related_case_id:
            case_doc = self._get_case_doc(organization_id, payload.related_case_id)

        now = datetime.now(timezone.utc)
        doc = {
            "_id": uuid.uuid4().hex,
            "organization_id": organization_id,
            "title": payload.title.strip(),
            "description": payload.description.strip() if payload.description else None,
            "assigned_to_employee_id": emp["_id"],
            "assigned_to_name": emp["full_name"],
            "assigned_by_user_id": actor.id,
            "assigned_by_name": actor.full_name,
            "due_date": payload.due_date,
            "priority": payload.priority.value,
            "status": TaskStatus.TODO.value,
            "related_case_id": payload.related_case_id,
            "requires_hr_review": payload.requires_hr_review,
            "review_notes": None,
            "comments": [],
            "created_at": now,
            "updated_at": now,
            "completed_at": None,
        }
        self._db["hr_tasks"].insert_one(doc)

        if case_doc and case_doc["stage"] in {
            OnboardingStage.INITIATED.value,
            OnboardingStage.DOCUMENTS_REQUESTED.value,
            OnboardingStage.DOCUMENTS_SUBMITTED.value,
            OnboardingStage.DOCUMENTS_VERIFIED.value,
        }:
            self._db["onboarding_cases"].update_one(
                {"_id": case_doc["_id"], "organization_id": organization_id},
                {"$set": {"stage": OnboardingStage.TASKS_ASSIGNED.value, "updated_at": now}},
            )

        case_id_for_log = payload.related_case_id or doc["_id"]
        process_name = "Employee Onboarding" if payload.related_case_id else "HR Task Management"
        self._events.log_event(
            organization_id=organization_id,
            case_id=case_id_for_log,
            process_id="hr_tasks",
            process_name=process_name,
            activity="TASK_CREATED",
            resource=self._actor_label(actor),
            actor_user_id=actor.id,
            department=emp.get("department_name") or "Human Resources",
            previous_status=None,
            new_status=TaskStatus.TODO.value,
            metadata={"task_id": doc["_id"], "title": doc["title"], "due_date": doc["due_date"]},
        )
        self._events.log_event(
            organization_id=organization_id,
            case_id=case_id_for_log,
            process_id="hr_tasks",
            process_name=process_name,
            activity="TASK_ASSIGNED",
            resource=self._actor_label(actor),
            actor_user_id=actor.id,
            department=emp.get("department_name") or "Human Resources",
            previous_status=TaskStatus.TODO.value,
            new_status=TaskStatus.TODO.value,
            metadata={"task_id": doc["_id"], "assigned_to": emp["full_name"]},
        )

        if emp.get("user_id"):
            self._notifications.create(
                organization_id=organization_id,
                recipient_user_id=emp["user_id"],
                title="New HR Task Assigned",
                message=f"'{doc['title']}' has been assigned to you (due {doc['due_date']}).",
                category="task",
                related_entity_type="hr_task",
                related_entity_id=doc["_id"],
            )

        return self._to_task_public(doc)

    def update_task(
        self,
        organization_id: str,
        task_id: str,
        actor: UserPublic,
        payload: HrTaskUpdate,
    ) -> HrTaskPublic:
        doc = self._db["hr_tasks"].find_one(
            {"_id": task_id, "organization_id": organization_id}
        )
        if not doc:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Task not found in your organization.",
            )

        if actor.role == UserRole.EMPLOYEE:
            emp = self.resolve_employee_for_user(organization_id, actor)
            if not emp or emp["_id"] != doc["assigned_to_employee_id"]:
                raise HTTPException(
                    status_code=status.HTTP_403_FORBIDDEN,
                    detail="You can only update tasks assigned to you.",
                )
            if payload.assigned_to_employee_id is not None or payload.title is not None or payload.due_date is not None:
                raise HTTPException(
                    status_code=status.HTTP_403_FORBIDDEN,
                    detail="Employees can only update task progress status.",
                )
            if payload.status == TaskStatus.COMPLETED and doc.get("requires_hr_review"):
                raise HTTPException(
                    status_code=status.HTTP_403_FORBIDDEN,
                    detail="HR-controlled tasks must be submitted for review and completed by HR.",
                )

        now = datetime.now(timezone.utc)
        updates: Dict[str, Any] = {}
        reassigned = False
        if payload.title is not None:
            updates["title"] = payload.title.strip()
        if payload.description is not None:
            updates["description"] = payload.description.strip()
        if payload.due_date is not None:
            _parse_iso_date(payload.due_date, "due_date")
            updates["due_date"] = payload.due_date
        if payload.priority is not None:
            updates["priority"] = payload.priority.value
        if payload.review_notes is not None:
            updates["review_notes"] = payload.review_notes.strip()
        if payload.assigned_to_employee_id is not None and payload.assigned_to_employee_id != doc["assigned_to_employee_id"]:
            new_emp = self._get_employee_doc(organization_id, payload.assigned_to_employee_id)
            updates["assigned_to_employee_id"] = new_emp["_id"]
            updates["assigned_to_name"] = new_emp["full_name"]
            reassigned = True
            if new_emp.get("user_id"):
                self._notifications.create(
                    organization_id=organization_id,
                    recipient_user_id=new_emp["user_id"],
                    title="HR Task Reassigned to You",
                    message=f"'{doc['title']}' was assigned to you.",
                    category="task",
                    related_entity_type="hr_task",
                    related_entity_id=task_id,
                )

        if payload.status is not None:
            if payload.status == TaskStatus.OVERDUE:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail="Overdue status is computed automatically from due_date.",
                )
            updates["status"] = payload.status.value
            if payload.status == TaskStatus.COMPLETED:
                updates["completed_at"] = now

        if not updates:
            return self._to_task_public(doc)

        updates["updated_at"] = now
        self._db["hr_tasks"].update_one(
            {"_id": task_id, "organization_id": organization_id},
            {"$set": updates},
        )
        updated = self._db["hr_tasks"].find_one({"_id": task_id})
        assert updated is not None

        case_id_for_log = updated.get("related_case_id") or task_id
        is_onboarding_task = bool(updated.get("related_case_id"))
        process_name = "Employee Onboarding" if is_onboarding_task else "HR Task Management"
        if updates.get("status") == TaskStatus.COMPLETED.value and doc["status"] != TaskStatus.COMPLETED.value:
            activity = "TASK_COMPLETED"
        elif updates.get("status") == TaskStatus.UNDER_REVIEW.value and doc["status"] != TaskStatus.UNDER_REVIEW.value:
            activity = "ONBOARDING_TASK_SUBMITTED" if is_onboarding_task else "TASK_SUBMITTED"
        elif updates.get("status") == TaskStatus.IN_PROGRESS.value and doc["status"] != TaskStatus.IN_PROGRESS.value:
            activity = "ONBOARDING_TASK_STARTED" if is_onboarding_task else "TASK_STARTED"
        elif reassigned:
            activity = "TASK_REASSIGNED"
        else:
            activity = "TASK_UPDATED"

        self._events.log_event(
            organization_id=organization_id,
            case_id=case_id_for_log,
            process_id="hr_tasks",
            process_name=process_name,
            activity=activity,
            resource=self._actor_label(actor),
            actor_user_id=actor.id,
            department="Human Resources",
            previous_status=doc["status"],
            new_status=updated["status"],
            metadata={"task_id": task_id, "title": updated["title"]},
        )
        return self._to_task_public(updated)

    # ------------------------------------------------------------------
    # MODULE 4: Leave Management
    # ------------------------------------------------------------------

    def get_leave_policy(self, organization_id: str) -> LeavePolicyPublic:
        doc = self._db["leave_policies"].find_one({"organization_id": organization_id})
        if not doc:
            now = datetime.now(timezone.utc)
            doc = {
                "_id": uuid.uuid4().hex,
                "organization_id": organization_id,
                **DEFAULT_LEAVE_POLICY,
                "updated_at": now,
            }
            try:
                self._db["leave_policies"].insert_one(doc)
            except DuplicateKeyError:
                doc = self._db["leave_policies"].find_one({"organization_id": organization_id}) or doc
        return LeavePolicyPublic(
            organization_id=organization_id,
            annual_days=doc["annual_days"],
            sick_days=doc["sick_days"],
            casual_days=doc["casual_days"],
            parental_days=doc["parental_days"],
            require_document_above_days=doc.get("require_document_above_days", 3),
            updated_at=_as_utc(doc.get("updated_at")),
        )

    def update_leave_policy(
        self, organization_id: str, actor: UserPublic, payload: LeavePolicyUpdate
    ) -> LeavePolicyPublic:
        self.get_leave_policy(organization_id)
        now = datetime.now(timezone.utc)
        self._db["leave_policies"].update_one(
            {"organization_id": organization_id},
            {
                "$set": {
                    "annual_days": payload.annual_days,
                    "sick_days": payload.sick_days,
                    "casual_days": payload.casual_days,
                    "parental_days": payload.parental_days,
                    "require_document_above_days": payload.require_document_above_days,
                    "updated_at": now,
                }
            },
        )
        self._events.log_event(
            organization_id=organization_id,
            case_id=organization_id,
            process_id="leave_management",
            process_name="Leave Management",
            activity="LEAVE_POLICY_UPDATED",
            resource=self._actor_label(actor),
            actor_user_id=actor.id,
            department="Human Resources",
            previous_status=None,
            new_status="active",
            metadata=payload.model_dump(),
        )
        return self.get_leave_policy(organization_id)

    def get_leave_balance(
        self, organization_id: str, employee_id: str, year: Optional[int] = None
    ) -> LeaveBalancePublic:
        target_year = year or date.today().year
        policy = self.get_leave_policy(organization_id)
        bal = self._db["leave_balances"].find_one(
            {
                "organization_id": organization_id,
                "employee_id": employee_id,
                "year": target_year,
            }
        )
        if not bal:
            bal = {
                "_id": uuid.uuid4().hex,
                "organization_id": organization_id,
                "employee_id": employee_id,
                "year": target_year,
                "annual_used": 0,
                "sick_used": 0,
                "casual_used": 0,
                "parental_used": 0,
            }
            try:
                self._db["leave_balances"].insert_one(bal)
            except DuplicateKeyError:
                bal = self._db["leave_balances"].find_one(
                    {
                        "organization_id": organization_id,
                        "employee_id": employee_id,
                        "year": target_year,
                    }
                ) or bal

        return LeaveBalancePublic(
            organization_id=organization_id,
            employee_id=employee_id,
            year=target_year,
            annual_total=policy.annual_days,
            annual_used=bal["annual_used"],
            annual_remaining=max(0, policy.annual_days - bal["annual_used"]),
            sick_total=policy.sick_days,
            sick_used=bal["sick_used"],
            sick_remaining=max(0, policy.sick_days - bal["sick_used"]),
            casual_total=policy.casual_days,
            casual_used=bal["casual_used"],
            casual_remaining=max(0, policy.casual_days - bal["casual_used"]),
            parental_total=policy.parental_days,
            parental_used=bal["parental_used"],
            parental_remaining=max(0, policy.parental_days - bal["parental_used"]),
        )

    def _to_leave_public(
        self, doc: Dict[str, Any], include_overlaps: bool = False
    ) -> LeaveRequestPublic:
        overlapping_names: List[str] = []
        if include_overlaps and doc["status"] in {
            LeaveStatus.PENDING.value,
            LeaveStatus.INFO_REQUESTED.value,
            LeaveStatus.APPROVED.value,
        }:
            overlaps = self._db["leave_requests"].find(
                {
                    "organization_id": doc["organization_id"],
                    "_id": {"$ne": doc["_id"]},
                    "status": {
                        "$in": [
                            LeaveStatus.PENDING.value,
                            LeaveStatus.INFO_REQUESTED.value,
                            LeaveStatus.APPROVED.value,
                        ]
                    },
                    "start_date": {"$lte": doc["end_date"]},
                    "end_date": {"$gte": doc["start_date"]},
                }
            )
            overlapping_names = [o["employee_name"] for o in overlaps]

        return LeaveRequestPublic(
            id=doc["_id"],
            organization_id=doc["organization_id"],
            employee_id=doc["employee_id"],
            employee_name=doc["employee_name"],
            department_name=doc.get("department_name"),
            leave_type=LeaveType(doc["leave_type"]),
            start_date=doc["start_date"],
            end_date=doc["end_date"],
            days_count=doc["days_count"],
            reason=doc["reason"],
            status=LeaveStatus(doc["status"]),
            supporting_file_name=doc.get("supporting_file_name"),
            hr_comment=doc.get("hr_comment"),
            reviewed_by_name=doc.get("reviewed_by_name"),
            reviewed_at=_as_utc_opt(doc.get("reviewed_at")),
            overlapping_count=len(overlapping_names),
            overlapping_employees=overlapping_names,
            created_at=_as_utc(doc.get("created_at")),
            updated_at=_as_utc(doc.get("updated_at")),
        )

    def apply_leave(
        self,
        organization_id: str,
        actor: UserPublic,
        payload: LeaveApplyRequest,
    ) -> LeaveRequestPublic:
        emp = self.resolve_employee_for_user(organization_id, actor)
        if not emp:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="No employee profile is linked to your account. Ask HR to add your employee record.",
            )

        start = _parse_iso_date(payload.start_date, "start_date")
        end = _parse_iso_date(payload.end_date, "end_date")
        if end < start:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="End date cannot precede start date.",
            )
        days_count = (end - start).days + 1
        if days_count > 90:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Leave request duration cannot exceed 90 days.",
            )

        # Prevent duplicate / overlapping applications for the same employee
        overlap = self._db["leave_requests"].find_one(
            {
                "organization_id": organization_id,
                "employee_id": emp["_id"],
                "status": {
                    "$in": [
                        LeaveStatus.PENDING.value,
                        LeaveStatus.INFO_REQUESTED.value,
                        LeaveStatus.APPROVED.value,
                    ]
                },
                "start_date": {"$lte": payload.end_date},
                "end_date": {"$gte": payload.start_date},
            }
        )
        if overlap:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail=f"You already have a {overlap['status']} leave request overlapping {overlap['start_date']} to {overlap['end_date']}.",
            )

        balance = self.get_leave_balance(organization_id, emp["_id"], start.year)
        if payload.leave_type != LeaveType.UNPAID:
            remaining_map = {
                LeaveType.ANNUAL: balance.annual_remaining,
                LeaveType.SICK: balance.sick_remaining,
                LeaveType.CASUAL: balance.casual_remaining,
                LeaveType.PARENTAL: balance.parental_remaining,
            }
            available = remaining_map[payload.leave_type]
            if days_count > available:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail=f"Insufficient {payload.leave_type.value} leave balance ({available} days remaining, requested {days_count}).",
                )

        now = datetime.now(timezone.utc)
        doc = {
            "_id": uuid.uuid4().hex,
            "organization_id": organization_id,
            "employee_id": emp["_id"],
            "employee_name": emp["full_name"],
            "department_name": emp.get("department_name"),
            "leave_type": payload.leave_type.value,
            "start_date": payload.start_date,
            "end_date": payload.end_date,
            "days_count": days_count,
            "reason": payload.reason.strip(),
            "status": LeaveStatus.PENDING.value,
            "supporting_file_name": None,
            "supporting_rel_path": None,
            "hr_comment": None,
            "reviewed_by_name": None,
            "reviewed_at": None,
            "created_at": now,
            "updated_at": now,
        }
        self._db["leave_requests"].insert_one(doc)

        self._events.log_event(
            organization_id=organization_id,
            case_id=doc["_id"],
            process_id="leave_management",
            process_name="Leave Management",
            activity="LEAVE_APPLIED",
            resource=self._actor_label(actor),
            actor_user_id=actor.id,
            department=emp.get("department_name") or "Human Resources",
            previous_status=None,
            new_status=LeaveStatus.PENDING.value,
            metadata={
                "leave_type": payload.leave_type.value,
                "start_date": payload.start_date,
                "end_date": payload.end_date,
                "days_count": days_count,
            },
        )

        self._notifications.create(
            organization_id=organization_id,
            recipient_role=UserRole.HR_MANAGER.value,
            title="New Leave Application",
            message=f"{emp['full_name']} requested {days_count} day(s) of {payload.leave_type.value} leave.",
            category="leave",
            related_entity_type="leave_request",
            related_entity_id=doc["_id"],
        )

        return self._to_leave_public(doc, include_overlaps=False)

    def upload_leave_document(
        self,
        organization_id: str,
        request_id: str,
        actor: UserPublic,
        filename: str,
        content: bytes,
    ) -> LeaveRequestPublic:
        doc = self._db["leave_requests"].find_one(
            {"_id": request_id, "organization_id": organization_id}
        )
        if not doc:
            raise HTTPException(status_code=404, detail="Leave request not found.")
        emp = self.resolve_employee_for_user(organization_id, actor)
        if not emp or emp["_id"] != doc["employee_id"]:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="You can only attach documents to your own leave requests.",
            )
        safe_name = _sanitize_filename(filename)
        ext = Path(safe_name).suffix.lower()
        if ext not in ALLOWED_DOC_EXTENSIONS or len(content) == 0 or len(content) > MAX_UPLOAD_BYTES:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Invalid file type or size (max 5 MB).",
            )
        rel_path = Path(organization_id) / "leave" / f"{request_id}_{safe_name}"
        full_path = self._upload_root / rel_path
        full_path.parent.mkdir(parents=True, exist_ok=True)
        full_path.write_bytes(content)

        self._db["leave_requests"].update_one(
            {"_id": request_id, "organization_id": organization_id},
            {
                "$set": {
                    "supporting_file_name": safe_name,
                    "supporting_rel_path": str(rel_path),
                    "updated_at": datetime.now(timezone.utc),
                }
            },
        )
        updated = self._db["leave_requests"].find_one({"_id": request_id})
        assert updated is not None
        return self._to_leave_public(updated)

    def list_leave_requests(
        self,
        organization_id: str,
        *,
        employee_id: Optional[str] = None,
        status_filter: Optional[str] = None,
        leave_type: Optional[str] = None,
        include_overlaps: bool = True,
    ) -> List[LeaveRequestPublic]:
        query: Dict[str, Any] = {"organization_id": organization_id}
        if employee_id:
            query["employee_id"] = employee_id
        if status_filter:
            query["status"] = status_filter
        if leave_type:
            query["leave_type"] = leave_type
        docs = self._db["leave_requests"].find(query).sort("created_at", DESCENDING)
        return [self._to_leave_public(d, include_overlaps=include_overlaps) for d in docs]

    def decide_leave_request(
        self,
        organization_id: str,
        request_id: str,
        actor: UserPublic,
        payload: LeaveDecisionRequest,
    ) -> LeaveRequestPublic:
        doc = self._db["leave_requests"].find_one(
            {"_id": request_id, "organization_id": organization_id}
        )
        if not doc:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Leave request not found in your organization.",
            )

        prev_status = doc["status"]
        if prev_status not in {LeaveStatus.PENDING.value, LeaveStatus.INFO_REQUESTED.value}:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Cannot {payload.action} a leave request that is already {prev_status}.",
            )

        now = datetime.now(timezone.utc)
        if payload.action == "approve":
            leave_type = LeaveType(doc["leave_type"])
            year = _parse_iso_date(doc["start_date"]).year
            if leave_type != LeaveType.UNPAID:
                bal = self.get_leave_balance(organization_id, doc["employee_id"], year)
                remaining_map = {
                    LeaveType.ANNUAL: bal.annual_remaining,
                    LeaveType.SICK: bal.sick_remaining,
                    LeaveType.CASUAL: bal.casual_remaining,
                    LeaveType.PARENTAL: bal.parental_remaining,
                }
                if doc["days_count"] > remaining_map[leave_type]:
                    raise HTTPException(
                        status_code=status.HTTP_400_BAD_REQUEST,
                        detail="Insufficient leave balance remaining at approval time.",
                    )
                used_field = f"{leave_type.value}_used"
                self._db["leave_balances"].update_one(
                    {
                        "organization_id": organization_id,
                        "employee_id": doc["employee_id"],
                        "year": year,
                    },
                    {"$inc": {used_field: doc["days_count"]}},
                )
            new_status = LeaveStatus.APPROVED.value
            activity = "LEAVE_APPROVED"
        elif payload.action == "reject":
            if not (payload.comment or "").strip():
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail="Please provide a comment when rejecting a leave request.",
                )
            new_status = LeaveStatus.REJECTED.value
            activity = "LEAVE_REJECTED"
        else:
            new_status = LeaveStatus.INFO_REQUESTED.value
            activity = "LEAVE_INFO_REQUESTED"

        update_res = self._db["leave_requests"].update_one(
            {
                "_id": request_id,
                "organization_id": organization_id,
                "status": prev_status,
            },
            {
                "$set": {
                    "status": new_status,
                    "hr_comment": payload.comment.strip() if payload.comment else doc.get("hr_comment"),
                    "reviewed_by_name": actor.full_name,
                    "reviewed_at": now,
                    "updated_at": now,
                }
            },
        )
        if update_res.modified_count != 1:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Leave request status changed concurrently. Please refresh.",
            )

        updated = self._db["leave_requests"].find_one({"_id": request_id})
        assert updated is not None

        self._events.log_event(
            organization_id=organization_id,
            case_id=request_id,
            process_id="leave_management",
            process_name="Leave Management",
            activity=activity,
            resource=self._actor_label(actor),
            actor_user_id=actor.id,
            department=doc.get("department_name") or "Human Resources",
            previous_status=prev_status,
            new_status=new_status,
            metadata={"comment": payload.comment, "days_count": doc["days_count"]},
        )

        emp = self._get_employee_doc(organization_id, doc["employee_id"])
        if emp.get("user_id"):
            self._notifications.create(
                organization_id=organization_id,
                recipient_user_id=emp["user_id"],
                title=f"Leave Request {new_status.replace('_', ' ').title()}",
                message=f"Your leave request ({doc['start_date']} to {doc['end_date']}) was {new_status.replace('_', ' ')}.",
                category="leave",
                related_entity_type="leave_request",
                related_entity_id=request_id,
            )

        return self._to_leave_public(updated, include_overlaps=True)

    def cancel_leave_request(
        self, organization_id: str, request_id: str, actor: UserPublic
    ) -> LeaveRequestPublic:
        doc = self._db["leave_requests"].find_one(
            {"_id": request_id, "organization_id": organization_id}
        )
        if not doc:
            raise HTTPException(status_code=404, detail="Leave request not found.")
        emp = self.resolve_employee_for_user(organization_id, actor)
        if not emp or emp["_id"] != doc["employee_id"]:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="You can only cancel your own leave requests.",
            )
        prev_status = doc["status"]
        if prev_status not in {LeaveStatus.PENDING.value, LeaveStatus.INFO_REQUESTED.value}:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Only pending or info-requested leave requests can be cancelled.",
            )

        now = datetime.now(timezone.utc)
        self._db["leave_requests"].update_one(
            {"_id": request_id, "organization_id": organization_id},
            {"$set": {"status": LeaveStatus.CANCELLED.value, "updated_at": now}},
        )
        updated = self._db["leave_requests"].find_one({"_id": request_id})
        assert updated is not None
        self._events.log_event(
            organization_id=organization_id,
            case_id=request_id,
            process_id="leave_management",
            process_name="Leave Management",
            activity="LEAVE_CANCELLED",
            resource=self._actor_label(actor),
            actor_user_id=actor.id,
            department=doc.get("department_name") or "Human Resources",
            previous_status=prev_status,
            new_status=LeaveStatus.CANCELLED.value,
            metadata={"days_count": doc["days_count"]},
        )
        return self._to_leave_public(updated, include_overlaps=False)

    # ------------------------------------------------------------------
    # MODULE 5: Attendance Management
    # ------------------------------------------------------------------

    def _to_attendance_public(self, doc: Dict[str, Any]) -> AttendanceRecordPublic:
        return AttendanceRecordPublic(
            id=doc["_id"],
            organization_id=doc["organization_id"],
            employee_id=doc["employee_id"],
            employee_name=doc["employee_name"],
            employee_code=doc["employee_code"],
            department_name=doc.get("department_name"),
            date=doc["date"],
            status=AttendanceStatus(doc["status"]),
            notes=doc.get("notes"),
            marked_by_name=doc["marked_by_name"],
            correction_reason=doc.get("correction_reason"),
            corrected_by_name=doc.get("corrected_by_name"),
            corrected_at=_as_utc_opt(doc.get("corrected_at")),
            created_at=_as_utc(doc.get("created_at")),
            updated_at=_as_utc(doc.get("updated_at")),
        )

    def list_attendance(
        self,
        organization_id: str,
        *,
        date_filter: Optional[str] = None,
        employee_id: Optional[str] = None,
        department_name: Optional[str] = None,
    ) -> List[AttendanceRecordPublic]:
        query: Dict[str, Any] = {"organization_id": organization_id}
        if date_filter:
            query["date"] = date_filter
        if employee_id:
            query["employee_id"] = employee_id
        if department_name:
            query["department_name"] = department_name
        docs = self._db["attendance_records"].find(query).sort("date", DESCENDING)
        return [self._to_attendance_public(d) for d in docs]

    def mark_attendance(
        self, organization_id: str, actor: UserPublic, payload: AttendanceMarkRequest
    ) -> AttendanceRecordPublic:
        _parse_iso_date(payload.date, "date")
        emp = self._get_employee_doc(organization_id, payload.employee_id)
        existing = self._db["attendance_records"].find_one(
            {
                "organization_id": organization_id,
                "employee_id": emp["_id"],
                "date": payload.date,
            }
        )
        if existing:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Attendance is already marked for this employee on this date. Use correction with an audit reason to modify it.",
            )

        now = datetime.now(timezone.utc)
        doc = {
            "_id": uuid.uuid4().hex,
            "organization_id": organization_id,
            "employee_id": emp["_id"],
            "employee_name": emp["full_name"],
            "employee_code": emp["employee_code"],
            "department_name": emp.get("department_name"),
            "date": payload.date,
            "status": payload.status.value,
            "notes": payload.notes.strip() if payload.notes else None,
            "marked_by_name": actor.full_name,
            "correction_reason": None,
            "corrected_by_name": None,
            "corrected_at": None,
            "created_at": now,
            "updated_at": now,
        }
        self._db["attendance_records"].insert_one(doc)
        self._events.log_event(
            organization_id=organization_id,
            case_id=doc["_id"],
            process_id="attendance_management",
            process_name="Attendance Management",
            activity="ATTENDANCE_MARKED",
            resource=self._actor_label(actor),
            actor_user_id=actor.id,
            department=emp.get("department_name") or "Human Resources",
            previous_status=None,
            new_status=payload.status.value,
            metadata={"employee_id": emp["_id"], "date": payload.date},
        )
        return self._to_attendance_public(doc)

    def correct_attendance(
        self,
        organization_id: str,
        record_id: str,
        actor: UserPublic,
        payload: AttendanceCorrectRequest,
    ) -> AttendanceRecordPublic:
        doc = self._db["attendance_records"].find_one(
            {"_id": record_id, "organization_id": organization_id}
        )
        if not doc:
            raise HTTPException(status_code=404, detail="Attendance record not found.")

        now = datetime.now(timezone.utc)
        prev_status = doc["status"]
        self._db["attendance_records"].update_one(
            {"_id": record_id, "organization_id": organization_id},
            {
                "$set": {
                    "status": payload.status.value,
                    "correction_reason": payload.correction_reason.strip(),
                    "corrected_by_name": actor.full_name,
                    "corrected_at": now,
                    "updated_at": now,
                }
            },
        )
        updated = self._db["attendance_records"].find_one({"_id": record_id})
        assert updated is not None
        self._events.log_event(
            organization_id=organization_id,
            case_id=record_id,
            process_id="attendance_management",
            process_name="Attendance Management",
            activity="ATTENDANCE_CORRECTED",
            resource=self._actor_label(actor),
            actor_user_id=actor.id,
            department=doc.get("department_name") or "Human Resources",
            previous_status=prev_status,
            new_status=payload.status.value,
            metadata={"reason": payload.correction_reason.strip(), "date": doc["date"]},
        )
        return self._to_attendance_public(updated)

    def export_attendance_csv(
        self,
        organization_id: str,
        *,
        date_filter: Optional[str] = None,
        employee_id: Optional[str] = None,
        department_name: Optional[str] = None,
    ) -> str:
        records = self.list_attendance(
            organization_id,
            date_filter=date_filter,
            employee_id=employee_id,
            department_name=department_name,
        )
        output = io.StringIO()
        writer = csv.writer(output)
        writer.writerow(
            [
                "Date",
                "Employee Code",
                "Employee Name",
                "Department",
                "Status",
                "Marked By",
                "Correction Reason",
                "Corrected By",
                "Notes",
            ]
        )
        for r in records:
            writer.writerow(
                [
                    r.date,
                    r.employee_code,
                    r.employee_name,
                    r.department_name or "",
                    r.status.value,
                    r.marked_by_name,
                    r.correction_reason or "",
                    r.corrected_by_name or "",
                    r.notes or "",
                ]
            )
        return output.getvalue()

    # ------------------------------------------------------------------
    # MODULE 1, 8, 9, 10: Overview, Analytics, Events, Notifications
    # ------------------------------------------------------------------

    def get_overview(self, organization_id: str) -> HrOverviewResponse:
        today = date.today()
        today_str = today.isoformat()
        thirty_days_ago = (today - timedelta(days=30)).isoformat()

        employees = list(self._db["employees"].find({"organization_id": organization_id}))
        total_employees = len(employees)
        active_employees = sum(
            1 for e in employees if e["status"] != EmployeeStatus.INACTIVE.value
        )
        new_joiners_30d = sum(
            1 for e in employees if e["joining_date"] >= thirty_days_ago and e["joining_date"] <= today_str
        )
        upcoming_joiners = [
            self._to_employee_public(e, include_salary=False)
            for e in sorted(
                [e for e in employees if e["joining_date"] >= today_str and e["status"] != EmployeeStatus.INACTIVE.value],
                key=lambda x: x["joining_date"],
            )[:5]
        ]

        onboarding_docs = list(
            self._db["onboarding_cases"].find({"organization_id": organization_id})
        )
        ongoing_onboarding = sum(
            1 for c in onboarding_docs if c["stage"] != OnboardingStage.COMPLETED.value
        )
        pending_doc_verification = self._db["onboarding_documents"].count_documents(
            {"organization_id": organization_id, "status": DocumentStatus.SUBMITTED.value}
        )

        pending_leaves = list(
            self._db["leave_requests"]
            .find(
                {
                    "organization_id": organization_id,
                    "status": {"$in": [LeaveStatus.PENDING.value, LeaveStatus.INFO_REQUESTED.value]},
                }
            )
            .sort("created_at", DESCENDING)
        )

        all_tasks = list(self._db["hr_tasks"].find({"organization_id": organization_id}))
        overdue_hr_tasks = sum(
            1
            for t in all_tasks
            if t["status"] != TaskStatus.COMPLETED.value and t["due_date"] < today_str
        )

        dept_counts: Dict[str, int] = {}
        for e in employees:
            if e["status"] == EmployeeStatus.INACTIVE.value:
                continue
            dept = e.get("department_name") or "Unassigned"
            dept_counts[dept] = dept_counts.get(dept, 0) + 1
        department_distribution = [
            {"department": k, "count": v}
            for k, v in sorted(dept_counts.items(), key=lambda item: item[1], reverse=True)
        ]

        stage_counts: Dict[str, int] = {}
        for c in onboarding_docs:
            st = c["stage"]
            stage_counts[st] = stage_counts.get(st, 0) + 1
        onboarding_progress_summary = [
            {"stage": k, "count": v} for k, v in stage_counts.items()
        ]

        recent_events = [
            self._to_event_public(ev)
            for ev in self._events.list_events(organization_id, limit=15)
        ]

        return HrOverviewResponse(
            total_employees=total_employees,
            active_employees=active_employees,
            new_joiners_30d=new_joiners_30d,
            ongoing_onboarding=ongoing_onboarding,
            pending_document_verification=pending_doc_verification,
            pending_leave_approvals=len(pending_leaves),
            overdue_hr_tasks=overdue_hr_tasks,
            recent_activity=recent_events,
            upcoming_joiners=upcoming_joiners,
            pending_leave_requests=[
                self._to_leave_public(l, include_overlaps=True) for l in pending_leaves[:5]
            ],
            department_distribution=department_distribution,
            onboarding_progress_summary=onboarding_progress_summary,
        )

    def get_analytics(self, organization_id: str) -> HrAnalyticsResponse:
        today_str = date.today().isoformat()
        employees = list(self._db["employees"].find({"organization_id": organization_id}))
        emp_status_counts: Dict[str, int] = {}
        month_counts: Dict[str, int] = {}
        dept_stats_map: Dict[str, Dict[str, Any]] = {}

        for e in employees:
            st = e["status"]
            emp_status_counts[st] = emp_status_counts.get(st, 0) + 1
            ym = e["joining_date"][:7]
            month_counts[ym] = month_counts.get(ym, 0) + 1
            dept = e.get("department_name") or "Unassigned"
            if dept not in dept_stats_map:
                dept_stats_map[dept] = {"department": dept, "employees": 0, "active": 0}
            dept_stats_map[dept]["employees"] += 1
            if st != EmployeeStatus.INACTIVE.value:
                dept_stats_map[dept]["active"] += 1

        cases = list(
            self._db["onboarding_cases"].find({"organization_id": organization_id})
        )
        completed_cases = [c for c in cases if c["stage"] == OnboardingStage.COMPLETED.value]
        onboarding_completion_rate = (
            round((len(completed_cases) / len(cases)) * 100, 1) if cases else 0.0
        )
        durations: List[float] = []
        for c in completed_cases:
            if c.get("completed_at") and c.get("created_at"):
                delta = (_as_utc(c["completed_at"]) - _as_utc(c["created_at"])).total_seconds() / 86400.0
                durations.append(max(0.0, delta))
        avg_onboarding_duration_days = (
            round(sum(durations) / len(durations), 2) if durations else 0.0
        )

        pending_doc_verification = self._db["onboarding_documents"].count_documents(
            {"organization_id": organization_id, "status": DocumentStatus.SUBMITTED.value}
        )

        leaves = list(self._db["leave_requests"].find({"organization_id": organization_id}))
        leave_counts: Dict[str, int] = {}
        for l in leaves:
            key = f"{l['leave_type']}:{l['status']}"
            leave_counts[key] = leave_counts.get(key, 0) + 1
        leave_statistics = [
            {"leave_type": k.split(":")[0], "status": k.split(":")[1], "count": v}
            for k, v in leave_counts.items()
        ]

        tasks = list(self._db["hr_tasks"].find({"organization_id": organization_id}))
        completed_tasks = sum(1 for t in tasks if t["status"] == TaskStatus.COMPLETED.value)
        task_completion_rate = (
            round((completed_tasks / len(tasks)) * 100, 1) if tasks else 0.0
        )

        overdue_by_priority: Dict[str, int] = {}
        for t in tasks:
            if t["status"] != TaskStatus.COMPLETED.value and t["due_date"] < today_str:
                p = t["priority"]
                overdue_by_priority[p] = overdue_by_priority.get(p, 0) + 1

        return HrAnalyticsResponse(
            employee_distribution=[
                {"status": k, "count": v} for k, v in emp_status_counts.items()
            ],
            joining_trends=[
                {"month": k, "count": v} for k, v in sorted(month_counts.items())
            ],
            onboarding_completion_rate=onboarding_completion_rate,
            avg_onboarding_duration_days=avg_onboarding_duration_days,
            pending_document_verification=pending_doc_verification,
            leave_statistics=leave_statistics,
            department_statistics=list(dept_stats_map.values()),
            task_completion_rate=task_completion_rate,
            overdue_task_trends=[
                {"priority": k, "count": v} for k, v in overdue_by_priority.items()
            ],
        )

    def list_event_logs(
        self,
        organization_id: str,
        *,
        process_name: Optional[str] = None,
        activity: Optional[str] = None,
        limit: int = 100,
    ) -> List[EventLogPublic]:
        docs = self._events.list_events(
            organization_id,
            process_name=process_name,
            activity=activity,
            limit=limit,
        )
        return [self._to_event_public(d) for d in docs]

    def list_notifications(
        self, organization_id: str, actor: UserPublic
    ) -> List[NotificationPublic]:
        docs = self._notifications.list_for_user(
            organization_id=organization_id,
            user_id=actor.id,
            role=actor.role.value,
        )
        return [self._to_notification_public(d) for d in docs]

    def mark_notification_read(
        self, organization_id: str, notification_id: str, actor: UserPublic
    ) -> Dict[str, str]:
        ok = self._notifications.mark_read(
            organization_id=organization_id,
            notification_id=notification_id,
            user_id=actor.id,
            role=actor.role.value,
        )
        if not ok:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Notification not found.",
            )
        return {"status": "read"}

    def mark_all_notifications_read(
        self, organization_id: str, actor: UserPublic
    ) -> Dict[str, int]:
        count = self._notifications.mark_all_read(
            organization_id=organization_id,
            user_id=actor.id,
            role=actor.role.value,
        )
        return {"marked": count}

    def list_my_activity(
        self, organization_id: str, actor: UserPublic, limit: int = 20
    ) -> List[EventLogPublic]:
        docs = (
            self._db["event_logs"]
            .find({"organization_id": organization_id, "actor_user_id": actor.id})
            .sort("timestamp", DESCENDING)
            .limit(max(1, min(limit, 100)))
        )
        return [self._to_event_public(d) for d in docs]

    # ------------------------------------------------------------------
    # Employee Tasks: Comments
    # ------------------------------------------------------------------

    def add_task_comment(
        self,
        organization_id: str,
        task_id: str,
        actor: UserPublic,
        payload: HrTaskCommentCreate,
    ) -> HrTaskPublic:
        doc = self._db["hr_tasks"].find_one(
            {"_id": task_id, "organization_id": organization_id}
        )
        if not doc:
            raise HTTPException(status_code=404, detail="Task not found.")
        if actor.role == UserRole.EMPLOYEE:
            emp = self.resolve_employee_for_user(organization_id, actor)
            if not emp or emp["_id"] != doc["assigned_to_employee_id"]:
                raise HTTPException(
                    status_code=status.HTTP_403_FORBIDDEN,
                    detail="You can only comment on tasks assigned to you.",
                )

        comment_item = {
            "id": uuid.uuid4().hex,
            "author_user_id": actor.id,
            "author_name": actor.full_name,
            "comment": payload.comment.strip(),
            "created_at": datetime.now(timezone.utc),
        }
        self._db["hr_tasks"].update_one(
            {"_id": task_id, "organization_id": organization_id},
            {
                "$push": {"comments": comment_item},
                "$set": {"updated_at": datetime.now(timezone.utc)},
            },
        )
        updated = self._db["hr_tasks"].find_one({"_id": task_id})
        assert updated is not None
        self._events.log_event(
            organization_id=organization_id,
            case_id=updated.get("related_case_id") or task_id,
            process_id="hr_tasks",
            process_name="Employee Onboarding" if updated.get("related_case_id") else "HR Task Management",
            activity="TASK_COMMENT_ADDED",
            resource=self._actor_label(actor),
            actor_user_id=actor.id,
            department="Human Resources",
            previous_status=updated["status"],
            new_status=updated["status"],
            metadata={"task_id": task_id, "comment": comment_item["comment"]},
        )
        return self._to_task_public(updated)

    # ------------------------------------------------------------------
    # Employee Personal Documents (My Documents)
    # ------------------------------------------------------------------

    def _to_emp_doc_public(self, doc: Dict[str, Any]) -> EmployeeDocumentPublic:
        return EmployeeDocumentPublic(
            id=doc["_id"],
            organization_id=doc["organization_id"],
            employee_id=doc["employee_id"],
            category=EmployeeDocumentCategory(doc["category"]),
            title=doc["title"],
            status=DocumentStatus(doc["status"]),
            file_name=doc["file_name"],
            content_type=doc["content_type"],
            file_size=doc["file_size"],
            hr_comment=doc.get("hr_comment"),
            submitted_at=_as_utc(doc.get("submitted_at")),
            verified_at=_as_utc_opt(doc.get("verified_at")),
            verified_by_name=doc.get("verified_by_name"),
        )

    def list_employee_documents(
        self, organization_id: str, employee_id: str
    ) -> List[EmployeeDocumentPublic]:
        docs = (
            self._db["employee_documents"]
            .find({"organization_id": organization_id, "employee_id": employee_id})
            .sort("submitted_at", DESCENDING)
        )
        return [self._to_emp_doc_public(d) for d in docs]

    def upload_employee_document(
        self,
        organization_id: str,
        actor: UserPublic,
        category: EmployeeDocumentCategory,
        title: str,
        filename: str,
        content_type: str,
        content: bytes,
        replace_doc_id: Optional[str] = None,
    ) -> EmployeeDocumentPublic:
        emp = self.resolve_employee_for_user(organization_id, actor)
        if not emp:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="No employee profile is linked to your account.",
            )
        safe_name = _sanitize_filename(filename)
        ext = Path(safe_name).suffix.lower()
        if ext not in ALLOWED_DOC_EXTENSIONS:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Unsupported file type '{ext}'. Allowed: {', '.join(sorted(ALLOWED_DOC_EXTENSIONS))}.",
            )
        if len(content) == 0 or len(content) > MAX_UPLOAD_BYTES:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="File must be non-empty and under 5 MB.",
            )

        now = datetime.now(timezone.utc)
        doc_id = replace_doc_id or uuid.uuid4().hex
        rel_path = Path(organization_id) / "employee_docs" / f"{doc_id}_{safe_name}"
        full_path = self._upload_root / rel_path
        full_path.parent.mkdir(parents=True, exist_ok=True)
        full_path.write_bytes(content)

        if replace_doc_id:
            existing = self._db["employee_documents"].find_one(
                {"_id": replace_doc_id, "organization_id": organization_id, "employee_id": emp["_id"]}
            )
            if not existing:
                raise HTTPException(status_code=404, detail="Document to replace not found.")
            prev_status = existing["status"]
            self._db["employee_documents"].update_one(
                {"_id": replace_doc_id, "organization_id": organization_id},
                {
                    "$set": {
                        "title": title.strip() or existing["title"],
                        "status": DocumentStatus.SUBMITTED.value,
                        "file_name": safe_name,
                        "stored_rel_path": str(rel_path),
                        "content_type": content_type or "application/octet-stream",
                        "file_size": len(content),
                        "hr_comment": None,
                        "submitted_at": now,
                    }
                },
            )
            doc = self._db["employee_documents"].find_one({"_id": replace_doc_id})
            assert doc is not None
            activity = "DOCUMENT_REPLACED"
        else:
            prev_status = None
            doc = {
                "_id": doc_id,
                "organization_id": organization_id,
                "employee_id": emp["_id"],
                "category": category.value,
                "title": title.strip(),
                "status": DocumentStatus.SUBMITTED.value,
                "file_name": safe_name,
                "stored_rel_path": str(rel_path),
                "content_type": content_type or "application/octet-stream",
                "file_size": len(content),
                "hr_comment": None,
                "submitted_at": now,
                "verified_at": None,
                "verified_by_name": None,
            }
            self._db["employee_documents"].insert_one(doc)
            activity = "DOCUMENT_SUBMITTED"

        self._events.log_event(
            organization_id=organization_id,
            case_id=doc_id,
            process_id="employee_documents",
            process_name="Employee Documents",
            activity=activity,
            resource=self._actor_label(actor),
            actor_user_id=actor.id,
            department=emp.get("department_name") or "Human Resources",
            previous_status=prev_status,
            new_status=DocumentStatus.SUBMITTED.value,
            metadata={"category": category.value, "file_name": safe_name},
        )
        return self._to_emp_doc_public(doc)

    def download_employee_document(
        self, organization_id: str, doc_id: str, actor: UserPublic
    ) -> Tuple[Path, str, str]:
        doc = self._db["employee_documents"].find_one(
            {"_id": doc_id, "organization_id": organization_id}
        )
        if not doc or not doc.get("stored_rel_path"):
            raise HTTPException(status_code=404, detail="Document not found.")
        if actor.role == UserRole.EMPLOYEE:
            emp = self.resolve_employee_for_user(organization_id, actor)
            if not emp or emp["_id"] != doc["employee_id"]:
                raise HTTPException(
                    status_code=status.HTTP_403_FORBIDDEN,
                    detail="You are not authorized to access this document.",
                )
        file_path = (self._upload_root / doc["stored_rel_path"]).resolve()
        if not str(file_path).startswith(str(self._upload_root.resolve())) or not file_path.exists():
            raise HTTPException(status_code=404, detail="Document file could not be located.")
        return file_path, doc["file_name"], doc["content_type"]

    # ------------------------------------------------------------------
    # Employee Attendance Self-Service & Correction Requests
    # ------------------------------------------------------------------

    def _to_correction_public(self, doc: Dict[str, Any]) -> AttendanceCorrectionPublic:
        return AttendanceCorrectionPublic(
            id=doc["_id"],
            organization_id=doc["organization_id"],
            employee_id=doc["employee_id"],
            employee_name=doc["employee_name"],
            employee_code=doc["employee_code"],
            date=doc["date"],
            requested_status=AttendanceStatus(doc["requested_status"]),
            reason=doc["reason"],
            status=doc["status"],
            hr_comment=doc.get("hr_comment"),
            reviewed_by_name=doc.get("reviewed_by_name"),
            reviewed_at=_as_utc_opt(doc.get("reviewed_at")),
            created_at=_as_utc(doc.get("created_at")),
        )

    def list_my_attendance(
        self, organization_id: str, actor: UserPublic, month: Optional[str] = None
    ) -> List[AttendanceRecordPublic]:
        emp = self.resolve_employee_for_user(organization_id, actor)
        if not emp:
            return []
        query: Dict[str, Any] = {"organization_id": organization_id, "employee_id": emp["_id"]}
        if month:
            query["date"] = {"$regex": f"^{re.escape(month)}"}
        docs = self._db["attendance_records"].find(query).sort("date", DESCENDING)
        return [self._to_attendance_public(d) for d in docs]

    def request_attendance_correction(
        self, organization_id: str, actor: UserPublic, payload: AttendanceCorrectionCreate
    ) -> AttendanceCorrectionPublic:
        _parse_iso_date(payload.date, "date")
        emp = self.resolve_employee_for_user(organization_id, actor)
        if not emp:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="No employee profile is linked to your account.",
            )
        now = datetime.now(timezone.utc)
        doc = {
            "_id": uuid.uuid4().hex,
            "organization_id": organization_id,
            "employee_id": emp["_id"],
            "employee_name": emp["full_name"],
            "employee_code": emp["employee_code"],
            "date": payload.date,
            "requested_status": payload.requested_status.value,
            "reason": payload.reason.strip(),
            "status": "pending",
            "hr_comment": None,
            "reviewed_by_name": None,
            "reviewed_at": None,
            "created_at": now,
        }
        self._db["attendance_correction_requests"].insert_one(doc)
        self._events.log_event(
            organization_id=organization_id,
            case_id=doc["_id"],
            process_id="attendance_management",
            process_name="Attendance Management",
            activity="ATTENDANCE_CORRECTION_REQUESTED",
            resource=self._actor_label(actor),
            actor_user_id=actor.id,
            department=emp.get("department_name") or "Human Resources",
            previous_status=None,
            new_status="pending",
            metadata={"date": payload.date, "requested_status": payload.requested_status.value},
        )
        self._notifications.create(
            organization_id=organization_id,
            recipient_role=UserRole.HR_MANAGER.value,
            title="Attendance Correction Requested",
            message=f"{emp['full_name']} requested attendance correction for {payload.date} ({payload.requested_status.value}).",
            category="attendance",
            related_entity_type="attendance_correction",
            related_entity_id=doc["_id"],
        )
        return self._to_correction_public(doc)

    def list_attendance_corrections(
        self, organization_id: str, employee_id: Optional[str] = None
    ) -> List[AttendanceCorrectionPublic]:
        query: Dict[str, Any] = {"organization_id": organization_id}
        if employee_id:
            query["employee_id"] = employee_id
        docs = self._db["attendance_correction_requests"].find(query).sort("created_at", DESCENDING)
        return [self._to_correction_public(d) for d in docs]

    def decide_attendance_correction(
        self,
        organization_id: str,
        correction_id: str,
        actor: UserPublic,
        payload: AttendanceCorrectionDecision,
    ) -> AttendanceCorrectionPublic:
        doc = self._db["attendance_correction_requests"].find_one(
            {"_id": correction_id, "organization_id": organization_id}
        )
        if not doc:
            raise HTTPException(status_code=404, detail="Attendance correction request not found.")
        if doc["status"] != "pending":
            raise HTTPException(
                status_code=400,
                detail="This attendance correction request has already been processed.",
            )

        now = datetime.now(timezone.utc)
        new_status = "approved" if payload.action == "approve" else "rejected"
        self._db["attendance_correction_requests"].update_one(
            {"_id": correction_id, "organization_id": organization_id},
            {
                "$set": {
                    "status": new_status,
                    "hr_comment": payload.comment.strip() if payload.comment else None,
                    "reviewed_by_name": actor.full_name,
                    "reviewed_at": now,
                }
            },
        )

        emp = self._get_employee_doc(organization_id, doc["employee_id"])
        if new_status == "approved":
            existing_att = self._db["attendance_records"].find_one(
                {
                    "organization_id": organization_id,
                    "employee_id": doc["employee_id"],
                    "date": doc["date"],
                }
            )
            if existing_att:
                self._db["attendance_records"].update_one(
                    {"_id": existing_att["_id"]},
                    {
                        "$set": {
                            "status": doc["requested_status"],
                            "correction_reason": doc["reason"],
                            "corrected_by_name": actor.full_name,
                            "corrected_at": now,
                            "updated_at": now,
                        }
                    },
                )
            else:
                self._db["attendance_records"].insert_one(
                    {
                        "_id": uuid.uuid4().hex,
                        "organization_id": organization_id,
                        "employee_id": emp["_id"],
                        "employee_name": emp["full_name"],
                        "employee_code": emp["employee_code"],
                        "department_name": emp.get("department_name"),
                        "date": doc["date"],
                        "status": doc["requested_status"],
                        "notes": None,
                        "marked_by_name": actor.full_name,
                        "correction_reason": doc["reason"],
                        "corrected_by_name": actor.full_name,
                        "corrected_at": now,
                        "created_at": now,
                        "updated_at": now,
                    }
                )
            self._events.log_event(
                organization_id=organization_id,
                case_id=correction_id,
                process_id="attendance_management",
                process_name="Attendance Management",
                activity="ATTENDANCE_CORRECTED",
                resource=self._actor_label(actor),
                actor_user_id=actor.id,
                department=emp.get("department_name") or "Human Resources",
                previous_status="pending",
                new_status=doc["requested_status"],
                metadata={"date": doc["date"], "reason": doc["reason"]},
            )

        if emp.get("user_id"):
            self._notifications.create(
                organization_id=organization_id,
                recipient_user_id=emp["user_id"],
                title=f"Attendance Correction {new_status.title()}",
                message=f"Your attendance correction for {doc['date']} was {new_status}.",
                category="attendance",
                related_entity_type="attendance_correction",
                related_entity_id=correction_id,
            )

        updated = self._db["attendance_correction_requests"].find_one({"_id": correction_id})
        assert updated is not None
        return self._to_correction_public(updated)
