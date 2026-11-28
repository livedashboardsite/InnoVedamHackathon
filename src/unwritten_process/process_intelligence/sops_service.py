"""Organization-scoped SOP persistence and validation service (Phase I)."""

from __future__ import annotations

from datetime import datetime, timezone
from typing import Any, Dict, List, Optional
import uuid

from fastapi import HTTPException, status
from pymongo import ASCENDING, DESCENDING
from pymongo.database import Database
from pymongo.errors import DuplicateKeyError

from ..auth.models import UserPublic, UserRole
from .models import SopCreateRequest, SopPublic, SopUpdateRequest


def _clean_steps(steps: List[str], field_name: str) -> List[str]:
    cleaned = [s.strip() for s in steps if isinstance(s, str) and s.strip()]
    if not cleaned:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"{field_name} must contain at least one non-empty activity.",
        )
    return cleaned


def _clean_alternatives(alts: List[List[str]]) -> List[List[str]]:
    cleaned: List[List[str]] = []
    for idx, route in enumerate(alts, start=1):
        steps = [s.strip() for s in route if isinstance(s, str) and s.strip()]
        if not steps:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Authorized alternative route #{idx} must contain at least one activity.",
            )
        cleaned.append(steps)
    return cleaned


def _iso(val: Any) -> str:
    if isinstance(val, datetime):
        dt = val.replace(tzinfo=timezone.utc) if val.tzinfo is None else val.astimezone(timezone.utc)
        return dt.isoformat()
    return str(val or "")


def _to_sop_public(doc: Dict[str, Any]) -> SopPublic:
    return SopPublic(
        id=str(doc["_id"]),
        organization_id=str(doc["organization_id"]),
        process_name=str(doc["process_name"]),
        sop_name=str(doc["sop_name"]),
        description=str(doc.get("description") or ""),
        standard_path=list(doc.get("standard_path") or []),
        mandatory_controls=list(doc.get("mandatory_controls") or []),
        authorized_alternatives=[list(r) for r in (doc.get("authorized_alternatives") or [])],
        approval_activities=list(doc.get("approval_activities") or []),
        terminal_activities=list(doc.get("terminal_activities") or []),
        queue_delay_threshold_minutes=float(doc.get("queue_delay_threshold_minutes", 120.0)),
        department=str(doc.get("department") or "All"),
        is_active=bool(doc.get("is_active", True)),
        version=int(doc.get("version", 1)),
        created_by=str(doc.get("created_by") or ""),
        created_at=_iso(doc.get("created_at")),
        updated_at=_iso(doc.get("updated_at")),
    )


def _is_visible_to_role(doc: Dict[str, Any], role: UserRole) -> bool:
    if role == UserRole.ORG_ADMIN:
        return True
    dept = str(doc.get("department") or "All").strip().lower()
    proc = str(doc.get("process_name") or "").strip().lower()
    if dept in {"", "all", "organization", "all departments"}:
        return True
    if role == UserRole.HR_MANAGER:
        return any(k in dept or k in proc for k in ("hr", "human", "leave", "attendance", "onboard", "employee"))
    if role == UserRole.IT_MANAGER:
        return any(k in dept or k in proc for k in ("it", "information", "incident", "ticket", "access", "support"))
    return False


class SopManagementService:
    """CRUD and governance rules for organization-scoped SOPs in `db['sops']`."""

    def __init__(self, db: Database) -> None:
        self._db = db
        self._col = db["sops"]

    def _ensure_no_other_active_for_process(
        self,
        organization_id: str,
        process_name: str,
        exclude_sop_id: Optional[str] = None,
    ) -> None:
        query: Dict[str, Any] = {
            "organization_id": organization_id,
            "process_name": process_name,
            "is_active": True,
        }
        if exclude_sop_id:
            query["_id"] = {"$ne": exclude_sop_id}
        existing = self._col.find_one(query)
        if existing:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail=(
                    f"An active SOP ('{existing.get('sop_name')}') already exists for process "
                    f"'{process_name}'. Deactivate it before activating another SOP for the same process."
                ),
            )

    def create_sop(self, actor: UserPublic, payload: SopCreateRequest) -> SopPublic:
        process_name = payload.process_name.strip()
        sop_name = payload.sop_name.strip()
        if not process_name or not sop_name:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="process_name and sop_name are required.",
            )

        standard_path = _clean_steps(payload.standard_path, "standard_path")
        authorized_alts = _clean_alternatives(payload.authorized_alternatives)
        mandatory = [m.strip() for m in payload.mandatory_controls if m.strip()]
        approvals = [a.strip() for a in payload.approval_activities if a.strip()]
        terminals = [t.strip() for t in payload.terminal_activities if t.strip()] or [standard_path[-1]]

        if payload.is_active:
            self._ensure_no_other_active_for_process(actor.organization_id, process_name)

        now = datetime.now(timezone.utc)
        doc = {
            "_id": uuid.uuid4().hex,
            "organization_id": actor.organization_id,
            "process_name": process_name,
            "domain": process_name,
            "sop_name": sop_name,
            "description": payload.description.strip(),
            "standard_path": standard_path,
            "mandatory_controls": mandatory,
            "authorized_alternatives": authorized_alts,
            "approval_activities": approvals,
            "terminal_activities": terminals,
            "queue_delay_threshold_minutes": float(payload.queue_delay_threshold_minutes),
            "department": payload.department.strip() or "All",
            "is_active": payload.is_active,
            "version": 1,
            "created_by": actor.id,
            "created_at": now,
            "updated_at": now,
        }
        try:
            self._col.insert_one(doc)
        except DuplicateKeyError as exc:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail=f"SOP '{sop_name}' already exists for process '{process_name}'.",
            ) from exc

        return _to_sop_public(doc)

    def list_sops(
        self,
        actor: UserPublic,
        process_name: Optional[str] = None,
        active_only: bool = False,
    ) -> List[SopPublic]:
        query: Dict[str, Any] = {"organization_id": actor.organization_id}
        if process_name:
            query["process_name"] = process_name.strip()
        if active_only:
            query["is_active"] = True

        docs = list(
            self._col.find(query).sort(
                [("process_name", ASCENDING), ("is_active", DESCENDING), ("version", DESCENDING)]
            )
        )
        return [
            _to_sop_public(d) for d in docs if _is_visible_to_role(d, actor.role)
        ]

    def get_sop(self, actor: UserPublic, sop_id: str) -> SopPublic:
        doc = self._col.find_one({"_id": sop_id, "organization_id": actor.organization_id})
        if not doc:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="SOP not found in your organization.",
            )
        if not _is_visible_to_role(doc, actor.role):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="You do not have permission to view this SOP.",
            )
        return _to_sop_public(doc)

    def update_sop(
        self, actor: UserPublic, sop_id: str, payload: SopUpdateRequest
    ) -> SopPublic:
        doc = self._col.find_one({"_id": sop_id, "organization_id": actor.organization_id})
        if not doc:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="SOP not found in your organization.",
            )

        updates: Dict[str, Any] = {}
        if payload.sop_name is not None:
            name = payload.sop_name.strip()
            if not name:
                raise HTTPException(status_code=400, detail="sop_name cannot be empty.")
            updates["sop_name"] = name
        if payload.description is not None:
            updates["description"] = payload.description.strip()
        if payload.standard_path is not None:
            updates["standard_path"] = _clean_steps(payload.standard_path, "standard_path")
        if payload.mandatory_controls is not None:
            updates["mandatory_controls"] = [m.strip() for m in payload.mandatory_controls if m.strip()]
        if payload.authorized_alternatives is not None:
            updates["authorized_alternatives"] = _clean_alternatives(payload.authorized_alternatives)
        if payload.approval_activities is not None:
            updates["approval_activities"] = [a.strip() for a in payload.approval_activities if a.strip()]
        if payload.terminal_activities is not None:
            updates["terminal_activities"] = [t.strip() for t in payload.terminal_activities if t.strip()]
        if payload.queue_delay_threshold_minutes is not None:
            updates["queue_delay_threshold_minutes"] = float(payload.queue_delay_threshold_minutes)
        if payload.department is not None:
            updates["department"] = payload.department.strip() or "All"
        if payload.is_active is not None:
            if payload.is_active:
                self._ensure_no_other_active_for_process(
                    actor.organization_id, str(doc["process_name"]), exclude_sop_id=sop_id
                )
            updates["is_active"] = payload.is_active

        updates["version"] = int(doc.get("version", 1)) + 1
        updates["updated_at"] = datetime.now(timezone.utc)

        try:
            self._col.update_one(
                {"_id": sop_id, "organization_id": actor.organization_id},
                {"$set": updates},
            )
        except DuplicateKeyError as exc:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="An SOP with that name already exists for this process.",
            ) from exc

        updated = self._col.find_one({"_id": sop_id, "organization_id": actor.organization_id})
        assert updated is not None
        return _to_sop_public(updated)

    def set_active_status(
        self, actor: UserPublic, sop_id: str, is_active: bool
    ) -> SopPublic:
        return self.update_sop(actor, sop_id, SopUpdateRequest(is_active=is_active))

    def delete_sop(self, actor: UserPublic, sop_id: str) -> Dict[str, str]:
        res = self._col.delete_one({"_id": sop_id, "organization_id": actor.organization_id})
        if res.deleted_count == 0:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="SOP not found in your organization.",
            )
        return {"status": "deleted", "sop_id": sop_id}
