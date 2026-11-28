"""MongoDB client management and collection index initialization."""

from __future__ import annotations

from typing import Optional

from pymongo import ASCENDING, MongoClient
from pymongo.database import Database

from .config import Settings


class DatabaseManager:
    """Manages a PyMongo client and ensures required collection indexes exist."""

    def __init__(self, settings: Settings, client: Optional[MongoClient] = None) -> None:
        self._settings = settings
        self._client = client
        self._owns_client = client is None

    def connect(self) -> Database:
        """Return the configured MongoDB database, initializing indexes once."""
        if self._client is None:
            self._client = MongoClient(
                self._settings.mongodb_uri,
                serverSelectionTimeoutMS=5000,
            )
        db = self._client[self._settings.mongodb_db_name]
        self.ensure_indexes(db)
        return db

    def close(self) -> None:
        """Close owned MongoDB client connections."""
        if self._client is not None and self._owns_client:
            self._client.close()
            self._client = None

    @staticmethod
    def ensure_indexes(db: Database) -> None:
        """Create indexes on users, organizations, invitations, and password_resets."""
        db["organizations"].create_index([("slug", ASCENDING)], unique=True)

        db["users"].create_index([("email", ASCENDING)], unique=True)
        db["users"].create_index([("organization_id", ASCENDING), ("role", ASCENDING)])

        db["invitations"].create_index([("code", ASCENDING)], unique=True)
        db["invitations"].create_index([("organization_id", ASCENDING), ("status", ASCENDING)])

        db["password_resets"].create_index([("token_hash", ASCENDING)], unique=True)
        db["password_resets"].create_index([("expires_at", ASCENDING)], expireAfterSeconds=0)

        # HR & Central Event Logging collections indexes
        db["departments"].create_index(
            [("organization_id", ASCENDING), ("name", ASCENDING)], unique=True
        )
        db["employees"].create_index(
            [("organization_id", ASCENDING), ("employee_code", ASCENDING)], unique=True
        )
        db["employees"].create_index(
            [("organization_id", ASCENDING), ("work_email", ASCENDING)], unique=True
        )
        db["employees"].create_index([("organization_id", ASCENDING), ("user_id", ASCENDING)])
        db["employees"].create_index([("organization_id", ASCENDING), ("department_id", ASCENDING)])

        db["onboarding_cases"].create_index([("organization_id", ASCENDING), ("employee_id", ASCENDING)])
        db["onboarding_cases"].create_index([("organization_id", ASCENDING), ("status", ASCENDING)])
        db["onboarding_documents"].create_index([("organization_id", ASCENDING), ("case_id", ASCENDING)])
        db["hr_tasks"].create_index([("organization_id", ASCENDING), ("assigned_to_employee_id", ASCENDING)])
        db["hr_tasks"].create_index([("organization_id", ASCENDING), ("due_date", ASCENDING)])

        db["leave_policies"].create_index([("organization_id", ASCENDING)], unique=True)
        db["leave_balances"].create_index(
            [("organization_id", ASCENDING), ("employee_id", ASCENDING), ("year", ASCENDING)],
            unique=True,
        )
        db["leave_requests"].create_index([("organization_id", ASCENDING), ("employee_id", ASCENDING)])
        db["leave_requests"].create_index([("organization_id", ASCENDING), ("status", ASCENDING)])

        db["attendance_records"].create_index(
            [("organization_id", ASCENDING), ("employee_id", ASCENDING), ("date", ASCENDING)],
            unique=True,
        )
        db["attendance_correction_requests"].create_index(
            [("organization_id", ASCENDING), ("employee_id", ASCENDING)]
        )
        db["employee_documents"].create_index(
            [("organization_id", ASCENDING), ("employee_id", ASCENDING)]
        )
        db["it_tickets"].create_index([("organization_id", ASCENDING), ("created_by_user_id", ASCENDING)])
        db["it_tickets"].create_index([("organization_id", ASCENDING), ("status", ASCENDING)])
        db["notifications"].create_index([("organization_id", ASCENDING), ("recipient_user_id", ASCENDING)])
        db["event_logs"].create_index([("organization_id", ASCENDING), ("timestamp", ASCENDING)])
        db["event_logs"].create_index([("organization_id", ASCENDING), ("case_id", ASCENDING)])
        db["event_logs"].create_index([("organization_id", ASCENDING), ("process_name", ASCENDING)])
        db["sops"].create_index(
            [("organization_id", ASCENDING), ("process_name", ASCENDING), ("sop_name", ASCENDING)],
            unique=True,
        )
        db["sops"].create_index(
            [("organization_id", ASCENDING), ("process_name", ASCENDING), ("is_active", ASCENDING)]
        )
