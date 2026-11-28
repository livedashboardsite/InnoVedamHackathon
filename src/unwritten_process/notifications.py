"""Centralized notification persistence and retrieval service."""

from __future__ import annotations

import uuid
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional

from pymongo import DESCENDING
from pymongo.database import Database


class NotificationService:
    """Stores and manages user/role notifications in the `notifications` collection."""

    def __init__(self, db: Database) -> None:
        self._col = db["notifications"]

    def create(
        self,
        *,
        organization_id: str,
        recipient_user_id: Optional[str] = None,
        recipient_role: Optional[str] = None,
        title: str,
        message: str,
        category: str,
        related_entity_type: Optional[str] = None,
        related_entity_id: Optional[str] = None,
        dedup_key: Optional[str] = None,
    ) -> Dict[str, Any]:
        """Create an unread notification for a specific user or role within the org."""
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
            "recipient_user_id": recipient_user_id,
            "recipient_role": recipient_role,
            "title": title,
            "message": message,
            "category": category,
            "related_entity_type": related_entity_type,
            "related_entity_id": related_entity_id,
            "is_read": False,
            "created_at": now,
        }
        if dedup_key:
            doc["dedup_key"] = dedup_key

        self._col.insert_one(doc)
        return doc

    def list_for_user(
        self,
        organization_id: str,
        user_id: str,
        role: str,
        limit: int = 50,
    ) -> List[Dict[str, Any]]:
        """List notifications addressed directly to the user or to their role in the org."""
        query: Dict[str, Any] = {
            "organization_id": organization_id,
            "$or": [
                {"recipient_user_id": user_id},
                {"recipient_user_id": None, "recipient_role": role},
            ],
        }
        return list(
            self._col.find(query).sort("created_at", DESCENDING).limit(max(1, min(limit, 200)))
        )

    def mark_read(
        self,
        organization_id: str,
        notification_id: str,
        user_id: str,
        role: str,
    ) -> bool:
        """Mark a notification as read if owned by the user or their role in the org."""
        result = self._col.update_one(
            {
                "_id": notification_id,
                "organization_id": organization_id,
                "$or": [
                    {"recipient_user_id": user_id},
                    {"recipient_user_id": None, "recipient_role": role},
                ],
            },
            {"$set": {"is_read": True, "read_at": datetime.now(timezone.utc)}},
        )
        return result.matched_count == 1

    def mark_all_read(
        self,
        organization_id: str,
        user_id: str,
        role: str,
    ) -> int:
        """Mark all notifications addressed to the user or their role as read."""
        result = self._col.update_many(
            {
                "organization_id": organization_id,
                "is_read": False,
                "$or": [
                    {"recipient_user_id": user_id},
                    {"recipient_user_id": None, "recipient_role": role},
                ],
            },
            {"$set": {"is_read": True, "read_at": datetime.now(timezone.utc)}},
        )
        return result.modified_count
