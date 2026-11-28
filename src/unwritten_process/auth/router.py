"""FastAPI routes for authentication, invitations, and RBAC-protected dashboards."""

from __future__ import annotations

from typing import Any, Dict, List

from fastapi import APIRouter, Depends, status

from .dependencies import (
    CurrentUserContext,
    get_auth_service,
    get_current_user,
    require_roles,
)
from .models import (
    AuthResponse,
    ChangePasswordRequest,
    CreateInvitationRequest,
    CreateOrganizationRequest,
    ForgotPasswordRequest,
    InvitationPublic,
    InvitationValidationResponse,
    JoinOrganizationRequest,
    LoginRequest,
    MeResponse,
    ResetPasswordRequest,
    UserPublic,
    UserRole,
)
from .service import AuthService

auth_router = APIRouter(prefix="/api/auth", tags=["Authentication"])
dashboard_router = APIRouter(prefix="/api/dashboards", tags=["Role Dashboards"])


@auth_router.post(
    "/signup/create-organization",
    response_model=AuthResponse,
    status_code=status.HTTP_201_CREATED,
)
def signup_create_organization(
    payload: CreateOrganizationRequest,
    service: AuthService = Depends(get_auth_service),
) -> AuthResponse:
    """Create a new organization and register its first user as Organization Admin."""
    return service.create_organization_and_admin(payload)


@auth_router.post(
    "/signup/join-organization",
    response_model=AuthResponse,
    status_code=status.HTTP_201_CREATED,
)
def signup_join_organization(
    payload: JoinOrganizationRequest,
    service: AuthService = Depends(get_auth_service),
) -> AuthResponse:
    """Join an existing organization with a valid invitation code; role comes from the invitation."""
    return service.join_organization(payload)


@auth_router.get(
    "/invitations/validate/{code}",
    response_model=InvitationValidationResponse,
)
def validate_invitation_code(
    code: str,
    service: AuthService = Depends(get_auth_service),
) -> InvitationValidationResponse:
    """Validate an invitation code and preview its organization and assigned role."""
    return service.validate_invitation(code)


@auth_router.post("/login", response_model=AuthResponse)
def login(
    payload: LoginRequest,
    service: AuthService = Depends(get_auth_service),
) -> AuthResponse:
    """Authenticate an existing user with email and password and issue a JWT."""
    return service.authenticate(payload)


@auth_router.get("/me", response_model=MeResponse)
def read_current_user(
    current: CurrentUserContext = Depends(get_current_user),
) -> MeResponse:
    """Return the authenticated user and organization derived from JWT and MongoDB."""
    return MeResponse(user=current.user, organization=current.organization)


@auth_router.post("/forgot-password")
def forgot_password(
    payload: ForgotPasswordRequest,
    service: AuthService = Depends(get_auth_service),
) -> Dict[str, Any]:
    """Issue a password reset token when the work email is registered."""
    return service.request_password_reset(payload.email)


@auth_router.post("/reset-password")
def reset_password(
    payload: ResetPasswordRequest,
    service: AuthService = Depends(get_auth_service),
) -> Dict[str, str]:
    """Reset password using a valid reset token."""
    return service.reset_password(payload.token, payload.new_password)


@auth_router.post("/change-password")
def change_password(
    payload: ChangePasswordRequest,
    current: CurrentUserContext = Depends(get_current_user),
    service: AuthService = Depends(get_auth_service),
) -> Dict[str, str]:
    """Change password for the currently authenticated user."""
    return service.change_password(
        current.user.id, payload.current_password, payload.new_password
    )


@auth_router.post(
    "/invitations",
    response_model=InvitationPublic,
    status_code=status.HTTP_201_CREATED,
)
def create_invitation(
    payload: CreateInvitationRequest,
    current: CurrentUserContext = Depends(require_roles(UserRole.ORG_ADMIN)),
    service: AuthService = Depends(get_auth_service),
) -> InvitationPublic:
    """Organization Admin endpoint to generate role-scoped invitation codes."""
    return service.create_invitation(
        organization_id=current.user.organization_id,
        created_by_user_id=current.user.id,
        payload=payload,
    )


@auth_router.get("/invitations", response_model=List[InvitationPublic])
def list_invitations(
    current: CurrentUserContext = Depends(require_roles(UserRole.ORG_ADMIN)),
    service: AuthService = Depends(get_auth_service),
) -> List[InvitationPublic]:
    """List invitation codes belonging strictly to the current user's organization."""
    return service.list_invitations(current.user.organization_id)


@auth_router.delete("/invitations/{invitation_id}")
def revoke_invitation(
    invitation_id: str,
    current: CurrentUserContext = Depends(require_roles(UserRole.ORG_ADMIN)),
    service: AuthService = Depends(get_auth_service),
) -> Dict[str, str]:
    """Revoke an invitation belonging to the current user's organization."""
    return service.revoke_invitation(current.user.organization_id, invitation_id)


@auth_router.get("/members", response_model=List[UserPublic])
def list_organization_members(
    current: CurrentUserContext = Depends(
        require_roles(UserRole.ORG_ADMIN, UserRole.HR_MANAGER)
    ),
    service: AuthService = Depends(get_auth_service),
) -> List[UserPublic]:
    """List users belonging strictly to the current user's organization."""
    return service.list_organization_members(current.user.organization_id)

# ---------------------------------------------------------------------------
# Admin member management – role & active status updates
# ---------------------------------------------------------------------------
@auth_router.patch(
    "/members/{user_id}",
    response_model=UserPublic,
    status_code=status.HTTP_200_OK,
)
def update_member(
    user_id: str,
    payload: dict,
    current: CurrentUserContext = Depends(require_roles(UserRole.ORG_ADMIN)),
    service: AuthService = Depends(get_auth_service),
) -> UserPublic:
    """Admin can change a member's role or active status within the same organization.

    Expected JSON payload (any subset):
        { "role": "employee" | "hr_manager" | "it_manager" | "org_admin", "is_active": true|false }
    """
    role = payload.get("role")
    is_active = payload.get("is_active")
    return service.update_member_role(
        organization_id=current.user.organization_id,
        user_id=user_id,
        role=role,
        is_active=is_active,
    )


@dashboard_router.get("/employee")
def employee_dashboard_entry(
    current: CurrentUserContext = Depends(require_roles(UserRole.EMPLOYEE)),
) -> Dict[str, Any]:
    return {
        "authorized": True,
        "workspace": "employee",
        "user": current.user,
        "organization": current.organization,
    }


@dashboard_router.get("/hr")
def hr_dashboard_entry(
    current: CurrentUserContext = Depends(require_roles(UserRole.HR_MANAGER)),
) -> Dict[str, Any]:
    return {
        "authorized": True,
        "workspace": "hr_manager",
        "user": current.user,
        "organization": current.organization,
    }


@dashboard_router.get("/it")
def it_dashboard_entry(
    current: CurrentUserContext = Depends(require_roles(UserRole.IT_MANAGER)),
) -> Dict[str, Any]:
    return {
        "authorized": True,
        "workspace": "it_manager",
        "user": current.user,
        "organization": current.organization,
    }


@dashboard_router.get("/admin")
def admin_dashboard_entry(
    current: CurrentUserContext = Depends(require_roles(UserRole.ORG_ADMIN)),
) -> Dict[str, Any]:
    return {
        "authorized": True,
        "workspace": "org_admin",
        "user": current.user,
        "organization": current.organization,
    }
