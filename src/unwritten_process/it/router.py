"""FastAPI routes for IT Support Ticket Management."""

from __future__ import annotations

from pathlib import Path
from typing import List, Optional

from fastapi import APIRouter, Depends, File, Query, Request, UploadFile, status
from fastapi.responses import FileResponse
from pymongo.database import Database

from ..auth.dependencies import (
    CurrentUserContext,
    get_current_user,
    get_db_dep,
    require_roles,
)
from ..auth.models import UserRole
from .models import (
    TicketAssignRequest,
    TicketCommentCreate,
    TicketCreateRequest,
    TicketPublic,
    TicketReopenRequest,
    TicketUpdateRequest,
)
from .service import ItService

it_router = APIRouter(prefix="/api/it", tags=["IT Support"])

IT_ROLES = require_roles(UserRole.IT_MANAGER, UserRole.ORG_ADMIN)


def get_it_service(request: Request, db: Database = Depends(get_db_dep)) -> ItService:
    upload_root: Optional[Path] = getattr(request.app.state, "upload_root", None)
    return ItService(db=db, upload_root=upload_root)


@it_router.get("/me/tickets", response_model=List[TicketPublic])
def list_my_tickets(
    current: CurrentUserContext = Depends(get_current_user),
    service: ItService = Depends(get_it_service),
) -> List[TicketPublic]:
    return service.list_my_tickets(current.user.organization_id, current.user)


@it_router.get("/tickets", response_model=List[TicketPublic])
def list_org_tickets(
    status_filter: Optional[str] = Query(default=None, alias="status"),
    category: Optional[str] = Query(default=None),
    assigned_to_me: bool = Query(default=False),
    current: CurrentUserContext = Depends(IT_ROLES),
    service: ItService = Depends(get_it_service),
) -> List[TicketPublic]:
    return service.list_org_tickets(
        current.user.organization_id,
        status_filter=status_filter,
        category=category,
        assigned_to_user_id=current.user.id if assigned_to_me else None,
    )


@it_router.post(
    "/tickets",
    response_model=TicketPublic,
    status_code=status.HTTP_201_CREATED,
)
def create_ticket(
    payload: TicketCreateRequest,
    current: CurrentUserContext = Depends(get_current_user),
    service: ItService = Depends(get_it_service),
) -> TicketPublic:
    return service.create_ticket(current.user.organization_id, current.user, payload)


@it_router.post("/tickets/{ticket_id}/attachment", response_model=TicketPublic)
async def upload_ticket_attachment(
    ticket_id: str,
    file: UploadFile = File(...),
    current: CurrentUserContext = Depends(get_current_user),
    service: ItService = Depends(get_it_service),
) -> TicketPublic:
    content = await file.read()
    return service.upload_attachment(
        current.user.organization_id,
        ticket_id,
        current.user,
        file.filename or "attachment.txt",
        file.content_type or "application/octet-stream",
        content,
    )


@it_router.get("/tickets/{ticket_id}/attachment")
def download_ticket_attachment(
    ticket_id: str,
    current: CurrentUserContext = Depends(get_current_user),
    service: ItService = Depends(get_it_service),
) -> FileResponse:
    path, filename, content_type = service.download_attachment(
        current.user.organization_id, ticket_id, current.user
    )
    return FileResponse(path=str(path), filename=filename, media_type=content_type)


@it_router.post("/tickets/{ticket_id}/assign", response_model=TicketPublic)
def assign_ticket(
    ticket_id: str,
    payload: TicketAssignRequest,
    current: CurrentUserContext = Depends(IT_ROLES),
    service: ItService = Depends(get_it_service),
) -> TicketPublic:
    return service.assign_ticket(
        current.user.organization_id, ticket_id, current.user, payload
    )


@it_router.patch("/tickets/{ticket_id}", response_model=TicketPublic)
def update_ticket(
    ticket_id: str,
    payload: TicketUpdateRequest,
    current: CurrentUserContext = Depends(IT_ROLES),
    service: ItService = Depends(get_it_service),
) -> TicketPublic:
    return service.update_ticket(
        current.user.organization_id, ticket_id, current.user, payload
    )


@it_router.post("/tickets/{ticket_id}/comments", response_model=TicketPublic)
def add_ticket_comment(
    ticket_id: str,
    payload: TicketCommentCreate,
    current: CurrentUserContext = Depends(get_current_user),
    service: ItService = Depends(get_it_service),
) -> TicketPublic:
    return service.add_comment(
        current.user.organization_id, ticket_id, current.user, payload
    )


@it_router.post("/tickets/{ticket_id}/confirm-resolution", response_model=TicketPublic)
def confirm_ticket_resolution(
    ticket_id: str,
    current: CurrentUserContext = Depends(get_current_user),
    service: ItService = Depends(get_it_service),
) -> TicketPublic:
    return service.confirm_resolution(
        current.user.organization_id, ticket_id, current.user
    )


@it_router.post("/tickets/{ticket_id}/reopen", response_model=TicketPublic)
def reopen_ticket(
    ticket_id: str,
    payload: TicketReopenRequest,
    current: CurrentUserContext = Depends(get_current_user),
    service: ItService = Depends(get_it_service),
) -> TicketPublic:
    return service.reopen_ticket(
        current.user.organization_id, ticket_id, current.user, payload
    )
