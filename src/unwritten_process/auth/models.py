"""Pydantic schemas and role definitions for authentication and RBAC."""

from __future__ import annotations

from datetime import datetime
from enum import Enum
from typing import Optional

from pydantic import BaseModel, ConfigDict, EmailStr, Field, model_validator


class UserRole(str, Enum):
    """Supported enterprise roles in InnoVedam - The Unwritten Process."""

    EMPLOYEE = "employee"
    HR_MANAGER = "hr_manager"
    IT_MANAGER = "it_manager"
    ORG_ADMIN = "org_admin"


ALLOWED_ORG_SIZES = {"1-10", "11-50", "51-200", "201-1000", "1000+"}


def _validate_password_strength(password: str) -> str:
    if len(password) < 8:
        raise ValueError("Password must be at least 8 characters long.")
    if not any(ch.isalpha() for ch in password) or not any(ch.isdigit() for ch in password):
        raise ValueError("Password must include both letters and numbers.")
    return password


class CreateOrganizationRequest(BaseModel):
    """Signup flow 1: create a new organization and its initial Organization Admin."""

    model_config = ConfigDict(extra="forbid")

    full_name: str = Field(..., min_length=2, max_length=120)
    email: EmailStr
    password: str = Field(..., min_length=8, max_length=128)
    confirm_password: str = Field(..., min_length=8, max_length=128)
    organization_name: str = Field(..., min_length=2, max_length=140)
    industry: str = Field(..., min_length=2, max_length=80)
    organization_size: str = Field(..., min_length=2, max_length=32)

    @model_validator(mode="after")
    def validate_fields(self) -> "CreateOrganizationRequest":
        _validate_password_strength(self.password)
        if self.password != self.confirm_password:
            raise ValueError("Password and confirm password do not match.")
        if self.organization_size not in ALLOWED_ORG_SIZES:
            raise ValueError(
                f"Invalid organization size. Choose one of: {', '.join(sorted(ALLOWED_ORG_SIZES))}."
            )
        return self


class JoinOrganizationRequest(BaseModel):
    """Signup flow 2: join an existing organization using an invitation code."""

    model_config = ConfigDict(extra="forbid")

    full_name: str = Field(..., min_length=2, max_length=120)
    email: EmailStr
    password: str = Field(..., min_length=8, max_length=128)
    confirm_password: str = Field(..., min_length=8, max_length=128)
    invitation_code: str = Field(..., min_length=4, max_length=64)

    @model_validator(mode="after")
    def validate_fields(self) -> "JoinOrganizationRequest":
        _validate_password_strength(self.password)
        if self.password != self.confirm_password:
            raise ValueError("Password and confirm password do not match.")
        return self


class LoginRequest(BaseModel):
    """Work email and password login request."""

    model_config = ConfigDict(extra="forbid")

    email: EmailStr
    password: str = Field(..., min_length=1, max_length=128)
    remember_me: bool = False


class ForgotPasswordRequest(BaseModel):
    """Request a password reset token."""

    model_config = ConfigDict(extra="forbid")

    email: EmailStr


class ResetPasswordRequest(BaseModel):
    """Complete a password reset using a valid reset token."""

    model_config = ConfigDict(extra="forbid")

    token: str = Field(..., min_length=16, max_length=256)
    new_password: str = Field(..., min_length=8, max_length=128)
    confirm_password: str = Field(..., min_length=8, max_length=128)

    @model_validator(mode="after")
    def validate_passwords(self) -> "ResetPasswordRequest":
        _validate_password_strength(self.new_password)
        if self.new_password != self.confirm_password:
            raise ValueError("New password and confirm password do not match.")
        return self


class ChangePasswordRequest(BaseModel):
    """Authenticated user password change request."""

    model_config = ConfigDict(extra="forbid")

    current_password: str = Field(..., min_length=1, max_length=128)
    new_password: str = Field(..., min_length=8, max_length=128)
    confirm_password: str = Field(..., min_length=8, max_length=128)

    @model_validator(mode="after")
    def validate_passwords(self) -> "ChangePasswordRequest":
        _validate_password_strength(self.new_password)
        if self.new_password != self.confirm_password:
            raise ValueError("New password and confirm password do not match.")
        return self


class CreateInvitationRequest(BaseModel):
    """Admin-only request to create an organization invitation code."""

    model_config = ConfigDict(extra="forbid")

    role: UserRole
    invited_email: Optional[EmailStr] = None
    max_uses: int = Field(default=1, ge=1, le=50)
    expires_in_days: int = Field(default=7, ge=1, le=90)


class UserPublic(BaseModel):
    """Safe public representation of a user (never includes password hash)."""

    id: str
    full_name: str
    email: EmailStr
    role: UserRole
    organization_id: str
    is_active: bool
    created_at: datetime
    last_login_at: Optional[datetime] = None


class OrganizationPublic(BaseModel):
    """Safe public representation of an organization."""

    id: str
    name: str
    slug: str
    industry: str
    size: str
    created_at: datetime


class AuthResponse(BaseModel):
    """Token and user/organization payload returned after signup or login."""

    access_token: str
    token_type: str = "bearer"
    expires_in: int
    user: UserPublic
    organization: OrganizationPublic


class MeResponse(BaseModel):
    """Authenticated current user and organization context."""

    user: UserPublic
    organization: OrganizationPublic


class InvitationPublic(BaseModel):
    """Invitation metadata visible to organization admins."""

    id: str
    code: str
    organization_id: str
    role: UserRole
    invited_email: Optional[str] = None
    max_uses: int
    uses_count: int
    status: str
    created_by: str
    created_at: datetime
    expires_at: datetime


class InvitationValidationResponse(BaseModel):
    """Public preview returned when validating an invitation code before signup."""

    valid: bool
    code: str
    organization_name: str
    assigned_role: UserRole
    invited_email: Optional[str] = None
    expires_at: datetime
