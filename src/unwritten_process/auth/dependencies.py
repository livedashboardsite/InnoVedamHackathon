"""FastAPI dependencies for JWT validation, RBAC enforcement, and tenant isolation."""

from __future__ import annotations

from dataclasses import dataclass
from typing import Callable, Optional

import jwt
from fastapi import Depends, HTTPException, Request, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from pymongo.database import Database

from ..config import Settings
from .models import OrganizationPublic, UserPublic, UserRole
from .security import decode_access_token
from .service import AuthService

_bearer_scheme = HTTPBearer(auto_error=False)


@dataclass(frozen=True)
class CurrentUserContext:
    """Verified user and organization context derived from JWT + MongoDB lookup."""

    user: UserPublic
    organization: OrganizationPublic


def get_settings_dep(request: Request) -> Settings:
    return request.app.state.settings


def get_db_dep(request: Request) -> Database:
    return request.app.state.db


def get_auth_service(
    db: Database = Depends(get_db_dep),
    settings: Settings = Depends(get_settings_dep),
) -> AuthService:
    return AuthService(db=db, settings=settings)


def get_current_user(
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(_bearer_scheme),
    settings: Settings = Depends(get_settings_dep),
    service: AuthService = Depends(get_auth_service),
) -> CurrentUserContext:
    """Validate Bearer JWT and resolve the active user and organization from MongoDB."""
    if credentials is None or credentials.scheme.lower() != "bearer":
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication credentials were not provided.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    try:
        payload = decode_access_token(credentials.credentials, settings)
    except jwt.ExpiredSignatureError as exc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Your session has expired. Please sign in again.",
            headers={"WWW-Authenticate": "Bearer"},
        ) from exc
    except jwt.PyJWTError as exc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid authentication token.",
            headers={"WWW-Authenticate": "Bearer"},
        ) from exc

    user, org = service.get_user_and_org(
        user_id=str(payload["sub"]),
        organization_id=str(payload["org_id"]),
    )
    if user.role.value != payload.get("role"):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="User permissions have changed. Please sign in again.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    return CurrentUserContext(user=user, organization=org)


def require_roles(*allowed_roles: UserRole) -> Callable[..., CurrentUserContext]:
    """Return a dependency enforcing that the authenticated user holds one of allowed_roles."""
    allowed_set = set(allowed_roles)

    def _checker(
        current: CurrentUserContext = Depends(get_current_user),
    ) -> CurrentUserContext:
        if current.user.role not in allowed_set:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="You do not have permission to access this resource.",
            )
        return current

    return _checker


def assert_same_organization(
    current: CurrentUserContext, target_organization_id: str
) -> None:
    """Enforce strict organization-level isolation across tenant resources."""
    if current.user.organization_id != target_organization_id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Cross-organization access is prohibited.",
        )
