"""Centralized, append-only PM4Py-compatible event logging service."""

from __future__ import annotations

import uuid
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional

from pymongo import DESCENDING
from pymongo.database import Database


class EventLogger:
    """Append-only event logger writing to the central `event_logs` collection."""

    def __init__(self, db: Database) -> None:
        self._col = db["event_logs"]

    def log_event(
        self,
        *,
        organization_id: str,
        case_id: str,
        process_id: str,
        process_name: str,
        activity: str,
        resource: str,
        actor_user_id: str,
        department: str = "Human Resources",
        previous_status: Optional[str] = None,
        new_status: Optional[str] = None,
        metadata: Optional[Dict[str, Any]] = None,
        dedup_key: Optional[str] = None,
    ) -> Dict[str, Any]:
        """Insert a timestamped, immutable event record into `event_logs`.

        If `dedup_key` is provided and an event with the same `(organization_id, dedup_key)`
        already exists, the existing event is returned instead of inserting a duplicate.
        """
        if dedup_key:
            existing = self._col.find_one(
                {"organization_id": organization_id, "dedup_key": dedup_key}
            )
            if existing:
                return existing

        now = datetime.now(timezone.utc)
        doc: Dict[str, Any] = {
            "_id": uuid.uuid4().hex,
            "organization_id": organization_id,
            "case_id": case_id,
            "process_id": process_id,
            "process_name": process_name,
            "activity": activity,
            "timestamp": now,
            "resource": resource,
            "actor_user_id": actor_user_id,
            "department": department,
            "previous_status": previous_status,
            "new_status": new_status,
            "metadata": metadata or {},
        }
        if dedup_key:
            doc["dedup_key"] = dedup_key

        self._col.insert_one(doc)
        return doc

    def list_events(
        self,
        organization_id: str,
        *,
        process_name: Optional[str] = None,
        case_id: Optional[str] = None,
        activity: Optional[str] = None,
        limit: int = 100,
    ) -> List[Dict[str, Any]]:
        """Query historical events strictly scoped to `organization_id`."""
        query: Dict[str, Any] = {"organization_id": organization_id}
        if process_name:
            query["process_name"] = process_name
        if case_id:
            query["case_id"] = case_id
        if activity:
            query["activity"] = activity

        cursor = self._col.find(query).sort("timestamp", DESCENDING).limit(max(1, min(limit, 500)))
        return list(cursor)
