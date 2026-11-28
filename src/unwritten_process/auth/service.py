"""Business logic for organization registration, invitations, login, and password resets."""

from __future__ import annotations

import re
import uuid
from datetime import datetime, timedelta, timezone
from typing import Any, Dict, List, Optional, Tuple

from fastapi import HTTPException, status
from pymongo.database import Database
from pymongo.errors import DuplicateKeyError

from ..config import Settings
from ..events import EventLogger
from .models import (
    AuthResponse,
    CreateInvitationRequest,
    CreateOrganizationRequest,
    InvitationPublic,
    InvitationValidationResponse,
    JoinOrganizationRequest,
    LoginRequest,
    OrganizationPublic,
    UserPublic,
    UserRole,
)
from .security import (
    create_access_token,
    generate_invitation_code,
    generate_reset_token,
    hash_password,
    hash_reset_token,
    verify_password,
)


def _slugify(value: str) -> str:
    slug = re.sub(r"[^a-z0-9]+", "-", value.strip().lower()).strip("-")
    return slug or uuid.uuid4().hex[:8]


def _as_utc(dt: Optional[datetime]) -> Optional[datetime]:
    if dt is None:
        return None
    if dt.tzinfo is None:
        return dt.replace(tzinfo=timezone.utc)
    return dt.astimezone(timezone.utc)


def _to_user_public(doc: Dict[str, Any]) -> UserPublic:
    return UserPublic(
        id=doc["_id"],
        full_name=doc["full_name"],
        email=doc["email"],
        role=UserRole(doc["role"]),
        organization_id=doc["organization_id"],
        is_active=doc.get("is_active", True),
        created_at=_as_utc(doc["created_at"]) or datetime.now(timezone.utc),
        last_login_at=_as_utc(doc.get("last_login_at")),
    )


def _to_org_public(doc: Dict[str, Any]) -> OrganizationPublic:
    return OrganizationPublic(
        id=doc["_id"],
        name=doc["name"],
        slug=doc["slug"],
        industry=doc["industry"],
        size=doc["size"],
        created_at=_as_utc(doc["created_at"]) or datetime.now(timezone.utc),
    )


def _to_invitation_public(doc: Dict[str, Any]) -> InvitationPublic:
    return InvitationPublic(
        id=doc["_id"],
        code=doc["code"],
        organization_id=doc["organization_id"],
        role=UserRole(doc["role"]),
        invited_email=doc.get("invited_email"),
        max_uses=doc["max_uses"],
        uses_count=doc["uses_count"],
        status=doc["status"],
        created_by=doc["created_by"],
        created_at=_as_utc(doc["created_at"]) or datetime.now(timezone.utc),
        expires_at=_as_utc(doc["expires_at"]) or datetime.now(timezone.utc),
    )


class AuthService:
    """Encapsulates MongoDB persistence and auth rules with strict tenant isolation."""

    def __init__(self, db: Database, settings: Settings) -> None:
        self._db = db
        self._settings = settings

    def create_organization_and_admin(
        self, payload: CreateOrganizationRequest
    ) -> AuthResponse:
        email = payload.email.strip().lower()
        org_name = payload.organization_name.strip()
        org_slug = _slugify(org_name)

        if self._db["users"].find_one({"email": email}):
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="An account with this work email already exists.",
            )

        if self._db["organizations"].find_one({"slug": org_slug}):
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="An organization with this name already exists.",
            )

        now = datetime.now(timezone.utc)
        org_id = uuid.uuid4().hex
        user_id = uuid.uuid4().hex

        org_doc = {
            "_id": org_id,
            "name": org_name,
            "slug": org_slug,
            "industry": payload.industry.strip(),
            "size": payload.organization_size,
            "owner_user_id": user_id,
            "created_at": now,
        }
        user_doc = {
            "_id": user_id,
            "full_name": payload.full_name.strip(),
            "email": email,
            "password_hash": hash_password(payload.password),
            "role": UserRole.ORG_ADMIN.value,
            "organization_id": org_id,
            "is_active": True,
            "created_at": now,
            "last_login_at": now,
        }

        try:
            self._db["organizations"].insert_one(org_doc)
            self._db["users"].insert_one(user_doc)
        except DuplicateKeyError as exc:
            # Roll back partial insert if a race occurred
            self._db["users"].delete_one({"_id": user_id})
            self._db["organizations"].delete_one({"_id": org_id})
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Email or organization already exists.",
            ) from exc

        token, expires_in = create_access_token(
            user_id=user_id,
            organization_id=org_id,
            role=UserRole.ORG_ADMIN.value,
            settings=self._settings,
        )
        return AuthResponse(
            access_token=token,
            expires_in=expires_in,
            user=_to_user_public(user_doc),
            organization=_to_org_public(org_doc),
        )

    def _get_valid_invitation_doc(
        self, raw_code: str, email: Optional[str] = None
    ) -> Tuple[Dict[str, Any], Dict[str, Any]]:
        code = raw_code.strip().upper()
        invite = self._db["invitations"].find_one({"code": code})
        if not invite:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Invitation code not found. Please verify the code with your administrator.",
            )

        if invite.get("status") != "active":
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="This invitation code is no longer active.",
            )

        now = datetime.now(timezone.utc)
        expires_at = _as_utc(invite.get("expires_at"))
        if expires_at is not None and expires_at <= now:
            self._db["invitations"].update_one(
                {"_id": invite["_id"]}, {"$set": {"status": "expired"}}
            )
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="This invitation code has expired.",
            )

        if invite.get("uses_count", 0) >= invite.get("max_uses", 1):
            self._db["invitations"].update_one(
                {"_id": invite["_id"]}, {"$set": {"status": "used"}}
            )
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="This invitation code has already reached its usage limit.",
            )

        invited_email = invite.get("invited_email")
        if email and invited_email and invited_email.lower() != email.strip().lower():
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="This invitation code is restricted to a different work email address.",
            )

        org = self._db["organizations"].find_one({"_id": invite["organization_id"]})
        if not org:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Associated organization no longer exists.",
            )
        return invite, org

    def validate_invitation(self, raw_code: str) -> InvitationValidationResponse:
        invite, org = self._get_valid_invitation_doc(raw_code)
        return InvitationValidationResponse(
            valid=True,
            code=invite["code"],
            organization_name=org["name"],
            assigned_role=UserRole(invite["role"]),
            invited_email=invite.get("invited_email"),
            expires_at=_as_utc(invite["expires_at"]) or datetime.now(timezone.utc),
        )

    def join_organization(self, payload: JoinOrganizationRequest) -> AuthResponse:
        email = payload.email.strip().lower()
        if self._db["users"].find_one({"email": email}):
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="An account with this work email already exists.",
            )

        invite, org = self._get_valid_invitation_doc(payload.invitation_code, email=email)

        # Role is strictly determined by the invitation document in MongoDB.
        assigned_role = UserRole(invite["role"]).value
        now = datetime.now(timezone.utc)
        user_id = uuid.uuid4().hex

        user_doc = {
            "_id": user_id,
            "full_name": payload.full_name.strip(),
            "email": email,
            "password_hash": hash_password(payload.password),
            "role": assigned_role,
            "organization_id": org["_id"],
            "is_active": True,
            "created_at": now,
            "last_login_at": now,
        }

        # Atomically claim one usage slot on the invitation.
        claim_result = self._db["invitations"].update_one(
            {
                "_id": invite["_id"],
                "status": "active",
                "uses_count": {"$lt": invite["max_uses"]},
            },
            {"$inc": {"uses_count": 1}},
        )
        if claim_result.modified_count != 1:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="This invitation code is no longer available.",
            )

        updated_invite = self._db["invitations"].find_one({"_id": invite["_id"]})
        if updated_invite and updated_invite["uses_count"] >= updated_invite["max_uses"]:
            self._db["invitations"].update_one(
                {"_id": invite["_id"]}, {"$set": {"status": "used"}}
            )

        try:
            self._db["users"].insert_one(user_doc)
        except DuplicateKeyError as exc:
            # Revert usage counter if user insert failed concurrently
            self._db["invitations"].update_one(
                {"_id": invite["_id"]},
                {"$inc": {"uses_count": -1}, "$set": {"status": "active"}},
            )
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="An account with this work email already exists.",
            ) from exc

        self._sync_employee_profile_on_join(
            organization_id=org["_id"],
            user_doc=user_doc,
            assigned_role=assigned_role,
        )

        token, expires_in = create_access_token(
            user_id=user_id,
            organization_id=org["_id"],
            role=assigned_role,
            settings=self._settings,
        )
        return AuthResponse(
            access_token=token,
            expires_in=expires_in,
            user=_to_user_public(user_doc),
            organization=_to_org_public(org),
        )

    def _next_employee_code(self, organization_id: str) -> str:
        count = self._db["employees"].count_documents({"organization_id": organization_id})
        for offset in range(1, 100):
            candidate = f"EMP-{count + offset:04d}"
            if not self._db["employees"].find_one(
                {"organization_id": organization_id, "employee_code": candidate}
            ):
                return candidate
        return f"EMP-{uuid.uuid4().hex[:6].upper()}"

    def _sync_employee_profile_on_join(
        self,
        *,
        organization_id: str,
        user_doc: Dict[str, Any],
        assigned_role: str,
    ) -> None:
        """Create or link an employee directory profile when an invited user joins."""
        email = user_doc["email"]
        user_id = user_doc["_id"]
        now = datetime.now(timezone.utc)

        existing = self._db["employees"].find_one(
            {
                "organization_id": organization_id,
                "$or": [{"user_id": user_id}, {"work_email": email}],
            }
        )
        if existing:
            if not existing.get("user_id"):
                self._db["employees"].update_one(
                    {"_id": existing["_id"], "organization_id": organization_id},
                    {"$set": {"user_id": user_id, "updated_at": now}},
                )
            return

        designation_map = {
            UserRole.EMPLOYEE.value: "Employee",
            UserRole.HR_MANAGER.value: "HR Manager",
            UserRole.IT_MANAGER.value: "IT Manager",
            UserRole.ORG_ADMIN.value: "Organization Admin",
        }
        emp_code = self._next_employee_code(organization_id)
        emp_doc = {
            "_id": uuid.uuid4().hex,
            "organization_id": organization_id,
            "user_id": user_id,
            "employee_id": emp_code,
            "employee_code": emp_code,
            "full_name": user_doc["full_name"],
            "personal_email": None,
            "work_email": email,
            "phone": None,
            "address": None,
            "emergency_contact": None,
            "department_id": None,
            "department_name": None,
            "designation": designation_map.get(assigned_role, "Employee"),
            "reporting_manager_id": None,
            "reporting_manager_name": None,
            "joining_date": now.date().isoformat(),
            "employment_type": "full_time",
            "work_location": "Headquarters",
            "status": "active",
            "employment_status": "active",
            "salary": None,
            "created_at": now,
            "updated_at": now,
        }
        try:
            self._db["employees"].insert_one(emp_doc)
            EventLogger(self._db).log_event(
                organization_id=organization_id,
                case_id=emp_doc["_id"],
                process_id="employee_lifecycle",
                process_name="Employee Directory",
                activity="EMPLOYEE_CREATED",
                resource=f"{user_doc['full_name']} ({email})",
                actor_user_id=user_id,
                department="Human Resources",
                previous_status=None,
                new_status="active",
                metadata={
                    "employee_code": emp_code,
                    "employee_name": user_doc["full_name"],
                    "source": "invitation_registration",
                },
            )
        except DuplicateKeyError:
            # Concurrent safety: link user_id if another request created the profile first
            self._db["employees"].update_one(
                {"organization_id": organization_id, "work_email": email},
                {"$set": {"user_id": user_id, "updated_at": now}},
            )

    def authenticate(self, payload: LoginRequest) -> AuthResponse:
        email = payload.email.strip().lower()
        user_doc = self._db["users"].find_one({"email": email})
        if not user_doc or not verify_password(payload.password, user_doc.get("password_hash", "")):
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid work email or password.",
            )

        if not user_doc.get("is_active", True):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="This account has been deactivated. Contact your organization administrator.",
            )

        org_doc = self._db["organizations"].find_one({"_id": user_doc["organization_id"]})
        if not org_doc:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="User organization could not be found.",
            )

        now = datetime.now(timezone.utc)
        self._db["users"].update_one(
            {"_id": user_doc["_id"]}, {"$set": {"last_login_at": now}}
        )
        user_doc["last_login_at"] = now

        token, expires_in = create_access_token(
            user_id=user_doc["_id"],
            organization_id=org_doc["_id"],
            role=user_doc["role"],
            settings=self._settings,
            remember_me=payload.remember_me,
        )
        return AuthResponse(
            access_token=token,
            expires_in=expires_in,
            user=_to_user_public(user_doc),
            organization=_to_org_public(org_doc),
        )

    def get_user_and_org(
        self, user_id: str, organization_id: str
    ) -> Tuple[UserPublic, OrganizationPublic]:
        user_doc = self._db["users"].find_one(
            {"_id": user_id, "organization_id": organization_id}
        )
        if not user_doc or not user_doc.get("is_active", True):
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Authentication session is invalid or inactive.",
            )
        org_doc = self._db["organizations"].find_one({"_id": organization_id})
        if not org_doc:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Organization context is no longer valid.",
            )
        return _to_user_public(user_doc), _to_org_public(org_doc)

    def request_password_reset(self, email: str) -> Dict[str, Any]:
        normalized = email.strip().lower()
        user_doc = self._db["users"].find_one({"email": normalized, "is_active": True})
        response: Dict[str, Any] = {
            "message": (
                "If an account with that work email exists, password reset instructions have been issued."
            )
        }
        if not user_doc:
            return response

        raw_token, token_hash = generate_reset_token()
        now = datetime.now(timezone.utc)
        expires_at = now + timedelta(minutes=30)

        self._db["password_resets"].insert_one(
            {
                "_id": uuid.uuid4().hex,
                "user_id": user_doc["_id"],
                "organization_id": user_doc["organization_id"],
                "token_hash": token_hash,
                "used": False,
                "created_at": now,
                "expires_at": expires_at,
            }
        )

        # Expose reset token only in explicit development mode when no email service is wired.
        if self._settings.app_env == "development":
            response["dev_reset_token"] = raw_token
        return response

    # ---------------------------------------------------------------------------
    # Admin member management – update role / active status
    # ---------------------------------------------------------------------------
    def update_member_role(
        self,
        organization_id: str,
        user_id: str,
        role: Optional[str] = None,
        is_active: Optional[bool] = None,
    ) -> UserPublic:
        """Admin updates a member's role and/or active flag.

        * Must belong to the same organization.
        * Role, if provided, must be a valid UserRole value.
        * Returns the updated public user representation.
        """
        # Verify target user belongs to organization
        user_doc = self._db["users"].find_one({"_id": user_id, "organization_id": organization_id})
        if not user_doc:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="User not found in this organization.",
            )
        update_fields: Dict[str, Any] = {}
        if role is not None:
            # Validate role string against enum
            try:
                UserRole(role)  # will raise ValueError if invalid
            except ValueError:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail="Invalid role specified.",
                )
            update_fields["role"] = role
        if is_active is not None:
            update_fields["is_active"] = bool(is_active)
        if not update_fields:
            # Nothing to change – just return current snapshot
            return _to_user_public(user_doc)
        result = self._db["users"].update_one({"_id": user_id}, {"$set": update_fields})
        if result.modified_count != 1:
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail="Failed to update user.",
            )
        # Return refreshed document
        updated_doc = self._db["users"].find_one({"_id": user_id})
        return _to_user_public(updated_doc)

    def reset_password(self, raw_token: str, new_password: str) -> Dict[str, str]:
        token_hash = hash_reset_token(raw_token.strip())
        reset_doc = self._db["password_resets"].find_one(
            {"token_hash": token_hash, "used": False}
        )
        if not reset_doc:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Invalid or already used password reset token.",
            )

        now = datetime.now(timezone.utc)
        expires_at = _as_utc(reset_doc.get("expires_at"))
        if expires_at is not None and expires_at <= now:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Password reset token has expired.",
            )

        self._db["users"].update_one(
            {"_id": reset_doc["user_id"]},
            {"$set": {"password_hash": hash_password(new_password)}},
        )
        self._db["password_resets"].update_one(
            {"_id": reset_doc["_id"]}, {"$set": {"used": True, "used_at": now}}
        )
        return {"message": "Password has been updated successfully. You can now sign in."}

    def change_password(
        self, user_id: str, current_password: str, new_password: str
    ) -> Dict[str, str]:
        user_doc = self._db["users"].find_one({"_id": user_id})
        if not user_doc or not verify_password(current_password, user_doc.get("password_hash", "")):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Current password is incorrect.",
            )
        self._db["users"].update_one(
            {"_id": user_id},
            {"$set": {"password_hash": hash_password(new_password)}},
        )
        return {"message": "Your password has been updated successfully."}

    def create_invitation(
        self,
        organization_id: str,
        created_by_user_id: str,
        payload: CreateInvitationRequest,
    ) -> InvitationPublic:
        now = datetime.now(timezone.utc)
        expires_at = now + timedelta(days=payload.expires_in_days)
        invited_email = payload.invited_email.strip().lower() if payload.invited_email else None

        for _ in range(5):
            code = generate_invitation_code()
            doc = {
                "_id": uuid.uuid4().hex,
                "code": code,
                "token_hash": hash_reset_token(code),
                "organization_id": organization_id,
                "role": payload.role.value,
                "invited_email": invited_email,
                "max_uses": payload.max_uses,
                "uses_count": 0,
                "status": "active",
                "created_by": created_by_user_id,
                "created_at": now,
                "expires_at": expires_at,
            }
            try:
                self._db["invitations"].insert_one(doc)
                return _to_invitation_public(doc)
            except DuplicateKeyError:
                continue

        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Could not generate a unique invitation code.",
        )

    def list_invitations(self, organization_id: str) -> List[InvitationPublic]:
        docs = (
            self._db["invitations"]
            .find({"organization_id": organization_id})
            .sort("created_at", -1)
        )
        return [_to_invitation_public(doc) for doc in docs]

    def revoke_invitation(self, organization_id: str, invitation_id: str) -> Dict[str, str]:
        result = self._db["invitations"].update_one(
            {"_id": invitation_id, "organization_id": organization_id},
            {"$set": {"status": "revoked"}},
        )
        if result.matched_count == 0:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Invitation not found in your organization.",
            )
        return {"status": "revoked"}

    def list_organization_members(self, organization_id: str) -> List[UserPublic]:
        docs = (
            self._db["users"]
            .find({"organization_id": organization_id})
            .sort("created_at", -1)
        )
        return [_to_user_public(doc) for doc in docs]
