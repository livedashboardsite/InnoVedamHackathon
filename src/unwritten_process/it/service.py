"""Business logic for IT Support Tickets with central event logging and notifications."""

from __future__ import annotations

import re
import uuid
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

from fastapi import HTTPException, status
from pymongo import DESCENDING
from pymongo.database import Database

from ..auth.models import UserPublic, UserRole
from ..events import EventLogger
from ..notifications import NotificationService
from .models import (
    TicketAssignRequest,
    TicketCategory,
    TicketCommentCreate,
    TicketCommentPublic,
    TicketCreateRequest,
    TicketPriority,
    TicketPublic,
    TicketReopenRequest,
    TicketStatus,
    TicketUpdateRequest,
)

ALLOWED_EXTENSIONS = {".pdf", ".png", ".jpg", ".jpeg", ".txt", ".log", ".doc", ".docx"}
MAX_UPLOAD_BYTES = 5 * 1024 * 1024


def _as_utc(dt: Optional[datetime]) -> datetime:
    if dt is None:
        return datetime.now(timezone.utc)
    if dt.tzinfo is None:
        return dt.replace(tzinfo=timezone.utc)
    return dt.astimezone(timezone.utc)


def _as_utc_opt(dt: Optional[datetime]) -> Optional[datetime]:
    return _as_utc(dt) if dt is not None else None


def _sanitize_filename(filename: str) -> str:
    base = Path(filename or "attachment.txt").name
    cleaned = re.sub(r"[^A-Za-z0-9._-]+", "_", base).strip("._")
    return cleaned or "attachment.txt"


class ItService:
    """Manages IT support tickets, ownership isolation, event logging, and notifications."""

    def __init__(self, db: Database, upload_root: Optional[Path] = None) -> None:
        self._db = db
        self._events = EventLogger(db)
        self._notifications = NotificationService(db)
        self._upload_root = upload_root or Path("data/private_uploads")

    def _actor_label(self, actor: UserPublic) -> str:
        return f"{actor.full_name} ({actor.email})"

    def _to_public(self, doc: Dict[str, Any]) -> TicketPublic:
        return TicketPublic(
            id=doc["_id"],
            organization_id=doc["organization_id"],
            ticket_code=doc["ticket_code"],
            title=doc["title"],
            category=TicketCategory(doc["category"]),
            description=doc["description"],
            priority=TicketPriority(doc["priority"]),
            status=TicketStatus(doc["status"]),
            created_by_user_id=doc["created_by_user_id"],
            created_by_name=doc["created_by_name"],
            created_by_email=doc["created_by_email"],
            assigned_to_user_id=doc.get("assigned_to_user_id"),
            assigned_to_name=doc.get("assigned_to_name"),
            attachment_file_name=doc.get("attachment_file_name"),
            resolution_notes=doc.get("resolution_notes"),
            reopen_reason=doc.get("reopen_reason"),
            comments=[
                TicketCommentPublic(
                    id=c["id"],
                    author_user_id=c["author_user_id"],
                    author_name=c["author_name"],
                    author_role=c["author_role"],
                    comment=c["comment"],
                    created_at=_as_utc(c.get("created_at")),
                )
                for c in (doc.get("comments") or [])
            ],
            created_at=_as_utc(doc.get("created_at")),
            updated_at=_as_utc(doc.get("updated_at")),
            resolved_at=_as_utc_opt(doc.get("resolved_at")),
            closed_at=_as_utc_opt(doc.get("closed_at")),
        )

    def _get_ticket_doc(
        self, organization_id: str, ticket_id: str, actor: Optional[UserPublic] = None
    ) -> Dict[str, Any]:
        doc = self._db["it_tickets"].find_one(
            {"_id": ticket_id, "organization_id": organization_id}
        )
        if not doc:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="IT ticket not found in your organization.",
            )
        if actor and actor.role == UserRole.EMPLOYEE and doc["created_by_user_id"] != actor.id:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="You can only access your own IT tickets.",
            )
        return doc

    def _next_ticket_code(self, organization_id: str) -> str:
        count = self._db["it_tickets"].count_documents({"organization_id": organization_id})
        for offset in range(1, 100):
            code = f"IT-{count + offset:04d}"
            if not self._db["it_tickets"].find_one(
                {"organization_id": organization_id, "ticket_code": code}
            ):
                return code
        return f"IT-{uuid.uuid4().hex[:6].upper()}"

    def create_ticket(
        self, organization_id: str, actor: UserPublic, payload: TicketCreateRequest
    ) -> TicketPublic:
        now = datetime.now(timezone.utc)
        ticket_code = self._next_ticket_code(organization_id)
        doc = {
            "_id": uuid.uuid4().hex,
            "organization_id": organization_id,
            "ticket_code": ticket_code,
            "title": payload.title.strip(),
            "category": payload.category.value,
            "description": payload.description.strip(),
            "priority": payload.priority.value,
            "status": TicketStatus.OPEN.value,
            "created_by_user_id": actor.id,
            "created_by_name": actor.full_name,
            "created_by_email": actor.email,
            "assigned_to_user_id": None,
            "assigned_to_name": None,
            "attachment_file_name": None,
            "attachment_rel_path": None,
            "attachment_content_type": None,
            "resolution_notes": None,
            "reopen_reason": None,
            "comments": [],
            "created_at": now,
            "updated_at": now,
            "resolved_at": None,
            "closed_at": None,
        }
        self._db["it_tickets"].insert_one(doc)
        self._events.log_event(
            organization_id=organization_id,
            case_id=doc["_id"],
            process_id="it_support",
            process_name="IT Support",
            activity="IT_TICKET_CREATED",
            resource=self._actor_label(actor),
            actor_user_id=actor.id,
            department="Information Technology",
            previous_status=None,
            new_status=TicketStatus.OPEN.value,
            metadata={
                "ticket_code": ticket_code,
                "category": payload.category.value,
                "priority": payload.priority.value,
            },
        )
        self._notifications.create(
            organization_id=organization_id,
            recipient_role=UserRole.IT_MANAGER.value,
            title=f"New IT Ticket {ticket_code}",
            message=f"{actor.full_name} raised a {payload.priority.value} priority {payload.category.value} ticket: {doc['title']}",
            category="it_support",
            related_entity_type="it_ticket",
            related_entity_id=doc["_id"],
        )
        return self._to_public(doc)

    def list_my_tickets(
        self, organization_id: str, actor: UserPublic
    ) -> List[TicketPublic]:
        docs = (
            self._db["it_tickets"]
            .find({"organization_id": organization_id, "created_by_user_id": actor.id})
            .sort("created_at", DESCENDING)
        )
        return [self._to_public(d) for d in docs]

    def list_org_tickets(
        self,
        organization_id: str,
        *,
        status_filter: Optional[str] = None,
        category: Optional[str] = None,
        assigned_to_user_id: Optional[str] = None,
    ) -> List[TicketPublic]:
        query: Dict[str, Any] = {"organization_id": organization_id}
        if status_filter:
            query["status"] = status_filter
        if category:
            query["category"] = category
        if assigned_to_user_id:
            query["assigned_to_user_id"] = assigned_to_user_id
        docs = self._db["it_tickets"].find(query).sort("created_at", DESCENDING)
        return [self._to_public(d) for d in docs]

    def upload_attachment(
        self,
        organization_id: str,
        ticket_id: str,
        actor: UserPublic,
        filename: str,
        content_type: str,
        content: bytes,
    ) -> TicketPublic:
        doc = self._get_ticket_doc(organization_id, ticket_id, actor=actor)
        safe_name = _sanitize_filename(filename)
        ext = Path(safe_name).suffix.lower()
        if ext not in ALLOWED_EXTENSIONS or len(content) == 0 or len(content) > MAX_UPLOAD_BYTES:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Invalid attachment type or size (max 5 MB).",
            )
        rel_path = Path(organization_id) / "it_tickets" / f"{ticket_id}_{safe_name}"
        full_path = self._upload_root / rel_path
        full_path.parent.mkdir(parents=True, exist_ok=True)
        full_path.write_bytes(content)

        self._db["it_tickets"].update_one(
            {"_id": ticket_id, "organization_id": organization_id},
            {
                "$set": {
                    "attachment_file_name": safe_name,
                    "attachment_rel_path": str(rel_path),
                    "attachment_content_type": content_type or "application/octet-stream",
                    "updated_at": datetime.now(timezone.utc),
                }
            },
        )
        updated = self._get_ticket_doc(organization_id, ticket_id)
        return self._to_public(updated)

    def download_attachment(
        self, organization_id: str, ticket_id: str, actor: UserPublic
    ) -> Tuple[Path, str, str]:
        doc = self._get_ticket_doc(organization_id, ticket_id, actor=actor)
        if not doc.get("attachment_rel_path"):
            raise HTTPException(status_code=404, detail="No attachment on this ticket.")
        file_path = (self._upload_root / doc["attachment_rel_path"]).resolve()
        if not str(file_path).startswith(str(self._upload_root.resolve())) or not file_path.exists():
            raise HTTPException(status_code=404, detail="Attachment file not found.")
        return (
            file_path,
            doc.get("attachment_file_name") or "attachment",
            doc.get("attachment_content_type") or "application/octet-stream",
        )

    def assign_ticket(
        self,
        organization_id: str,
        ticket_id: str,
        actor: UserPublic,
        payload: TicketAssignRequest,
    ) -> TicketPublic:
        doc = self._get_ticket_doc(organization_id, ticket_id)
        assignee_id = payload.assigned_to_user_id or actor.id
        assignee = self._db["users"].find_one(
            {"_id": assignee_id, "organization_id": organization_id, "is_active": True}
        )
        if not assignee:
            raise HTTPException(status_code=404, detail="Assignee not found in your organization.")

        prev_status = doc["status"]
        new_status = TicketStatus.ASSIGNED.value if prev_status == TicketStatus.OPEN.value else prev_status
        now = datetime.now(timezone.utc)
        self._db["it_tickets"].update_one(
            {"_id": ticket_id, "organization_id": organization_id},
            {
                "$set": {
                    "assigned_to_user_id": assignee["_id"],
                    "assigned_to_name": assignee["full_name"],
                    "status": new_status,
                    "updated_at": now,
                }
            },
        )
        updated = self._get_ticket_doc(organization_id, ticket_id)
        self._events.log_event(
            organization_id=organization_id,
            case_id=ticket_id,
            process_id="it_support",
            process_name="IT Support",
            activity="IT_TICKET_ASSIGNED",
            resource=self._actor_label(actor),
            actor_user_id=actor.id,
            department="Information Technology",
            previous_status=prev_status,
            new_status=new_status,
            metadata={"ticket_code": doc["ticket_code"], "assigned_to": assignee["full_name"]},
        )
        self._notifications.create(
            organization_id=organization_id,
            recipient_user_id=doc["created_by_user_id"],
            title=f"IT Ticket {doc['ticket_code']} Assigned",
            message=f"Your ticket '{doc['title']}' was assigned to {assignee['full_name']}.",
            category="it_support",
            related_entity_type="it_ticket",
            related_entity_id=ticket_id,
        )
        return self._to_public(updated)

    def update_ticket(
        self,
        organization_id: str,
        ticket_id: str,
        actor: UserPublic,
        payload: TicketUpdateRequest,
    ) -> TicketPublic:
        doc = self._get_ticket_doc(organization_id, ticket_id)
        now = datetime.now(timezone.utc)
        updates: Dict[str, Any] = {}
        prev_status = doc["status"]

        if payload.priority is not None:
            updates["priority"] = payload.priority.value
        if payload.resolution_notes is not None:
            updates["resolution_notes"] = payload.resolution_notes.strip()
        if payload.status is not None:
            updates["status"] = payload.status.value
            if payload.status == TicketStatus.RESOLVED:
                updates["resolved_at"] = now
            elif payload.status == TicketStatus.CLOSED:
                updates["closed_at"] = now

        if not updates:
            return self._to_public(doc)

        updates["updated_at"] = now
        self._db["it_tickets"].update_one(
            {"_id": ticket_id, "organization_id": organization_id},
            {"$set": updates},
        )
        updated = self._get_ticket_doc(organization_id, ticket_id)

        activity = (
            "IT_TICKET_RESOLVED"
            if updates.get("status") == TicketStatus.RESOLVED.value
            else "IT_TICKET_UPDATED"
        )
        self._events.log_event(
            organization_id=organization_id,
            case_id=ticket_id,
            process_id="it_support",
            process_name="IT Support",
            activity=activity,
            resource=self._actor_label(actor),
            actor_user_id=actor.id,
            department="Information Technology",
            previous_status=prev_status,
            new_status=updated["status"],
            metadata={"ticket_code": doc["ticket_code"], "resolution_notes": updated.get("resolution_notes")},
        )
        self._notifications.create(
            organization_id=organization_id,
            recipient_user_id=doc["created_by_user_id"],
            title=(
                f"IT Ticket {doc['ticket_code']} Resolved"
                if updated["status"] == TicketStatus.RESOLVED.value
                else f"IT Ticket {doc['ticket_code']} Updated"
            ),
            message=f"Ticket '{doc['title']}' status is now {updated['status']}.",
            category="it_support",
            related_entity_type="it_ticket",
            related_entity_id=ticket_id,
        )
        return self._to_public(updated)

    def add_comment(
        self,
        organization_id: str,
        ticket_id: str,
        actor: UserPublic,
        payload: TicketCommentCreate,
    ) -> TicketPublic:
        doc = self._get_ticket_doc(organization_id, ticket_id, actor=actor)
        comment_item = {
            "id": uuid.uuid4().hex,
            "author_user_id": actor.id,
            "author_name": actor.full_name,
            "author_role": actor.role.value,
            "comment": payload.comment.strip(),
            "created_at": datetime.now(timezone.utc),
        }
        self._db["it_tickets"].update_one(
            {"_id": ticket_id, "organization_id": organization_id},
            {
                "$push": {"comments": comment_item},
                "$set": {"updated_at": datetime.now(timezone.utc)},
            },
        )
        updated = self._get_ticket_doc(organization_id, ticket_id)
        self._events.log_event(
            organization_id=organization_id,
            case_id=ticket_id,
            process_id="it_support",
            process_name="IT Support",
            activity="IT_TICKET_COMMENT_ADDED",
            resource=self._actor_label(actor),
            actor_user_id=actor.id,
            department="Information Technology",
            previous_status=doc["status"],
            new_status=doc["status"],
            metadata={"ticket_code": doc["ticket_code"], "comment": comment_item["comment"]},
        )
        return self._to_public(updated)

    def confirm_resolution(
        self, organization_id: str, ticket_id: str, actor: UserPublic
    ) -> TicketPublic:
        doc = self._get_ticket_doc(organization_id, ticket_id, actor=actor)
        if doc["status"] != TicketStatus.RESOLVED.value:
            raise HTTPException(
                status_code=400,
                detail="Only resolved tickets can be confirmed closed.",
            )
        now = datetime.now(timezone.utc)
        self._db["it_tickets"].update_one(
            {"_id": ticket_id, "organization_id": organization_id},
            {"$set": {"status": TicketStatus.CLOSED.value, "closed_at": now, "updated_at": now}},
        )
        updated = self._get_ticket_doc(organization_id, ticket_id)
        self._events.log_event(
            organization_id=organization_id,
            case_id=ticket_id,
            process_id="it_support",
            process_name="IT Support",
            activity="TICKET_RESOLUTION_CONFIRMED",
            resource=self._actor_label(actor),
            actor_user_id=actor.id,
            department="Information Technology",
            previous_status=TicketStatus.RESOLVED.value,
            new_status=TicketStatus.CLOSED.value,
            metadata={"ticket_code": doc["ticket_code"]},
        )
        return self._to_public(updated)

    def reopen_ticket(
        self,
        organization_id: str,
        ticket_id: str,
        actor: UserPublic,
        payload: TicketReopenRequest,
    ) -> TicketPublic:
        doc = self._get_ticket_doc(organization_id, ticket_id, actor=actor)
        if doc["status"] not in {TicketStatus.RESOLVED.value, TicketStatus.CLOSED.value}:
            raise HTTPException(
                status_code=400,
                detail="Only resolved or closed tickets can be reopened.",
            )
        now = datetime.now(timezone.utc)
        prev_status = doc["status"]
        self._db["it_tickets"].update_one(
            {"_id": ticket_id, "organization_id": organization_id},
            {
                "$set": {
                    "status": TicketStatus.OPEN.value,
                    "reopen_reason": payload.reason.strip(),
                    "updated_at": now,
                }
            },
        )
        updated = self._get_ticket_doc(organization_id, ticket_id)
        self._events.log_event(
            organization_id=organization_id,
            case_id=ticket_id,
            process_id="it_support",
            process_name="IT Support",
            activity="IT_TICKET_REOPEN_REQUESTED",
            resource=self._actor_label(actor),
            actor_user_id=actor.id,
            department="Information Technology",
            previous_status=prev_status,
            new_status=TicketStatus.OPEN.value,
            metadata={"ticket_code": doc["ticket_code"], "reason": payload.reason.strip()},
        )
        self._notifications.create(
            organization_id=organization_id,
            recipient_role=UserRole.IT_MANAGER.value,
            title=f"IT Ticket {doc['ticket_code']} Reopened",
            message=f"{actor.full_name} reopened '{doc['title']}': {payload.reason.strip()}",
            category="it_support",
            related_entity_type="it_ticket",
            related_entity_id=ticket_id,
        )
        return self._to_public(updated)
