"""FastAPI routes for live MongoDB Process Intelligence analysis."""

from __future__ import annotations

from dataclasses import asdict
from pathlib import Path
import tempfile
from typing import Any, Dict, List, Optional
import xml.etree.ElementTree as ET
import zipfile

from fastapi import APIRouter, Depends, File, HTTPException, Query, UploadFile, status
from pymongo.database import Database

from ..auth.dependencies import CurrentUserContext, get_db_dep, require_roles
from ..auth.models import UserRole
from ..ps03_workbook import ingest_and_discover_ps03_workbook
from .models import (
    LiveAnalysisRequest,
    LiveAnalysisResponse,
    SopCreateRequest,
    SopPublic,
    SopUpdateRequest,
)
from .service import LiveProcessIntelligenceService
from .sops_service import SopManagementService

pi_router = APIRouter(
    prefix="/api/process-intelligence",
    tags=["Process Intelligence"],
)

PI_ROLES = require_roles(
    UserRole.ORG_ADMIN,
    UserRole.HR_MANAGER,
    UserRole.IT_MANAGER,
)
SOP_ADMIN_ONLY = require_roles(UserRole.ORG_ADMIN)


def get_pi_service(
    db: Database = Depends(get_db_dep),
) -> LiveProcessIntelligenceService:
    return LiveProcessIntelligenceService(db=db)


def get_sop_service(
    db: Database = Depends(get_db_dep),
) -> SopManagementService:
    return SopManagementService(db=db)


@pi_router.post(
    "/sops",
    response_model=SopPublic,
    status_code=status.HTTP_201_CREATED,
)
def create_sop(
    payload: SopCreateRequest,
    current: CurrentUserContext = Depends(SOP_ADMIN_ONLY),
    service: SopManagementService = Depends(get_sop_service),
) -> SopPublic:
    """Organization Admin creates an organization-scoped SOP."""
    return service.create_sop(current.user, payload)


@pi_router.get("/sops", response_model=List[SopPublic])
def list_sops(
    process_name: Optional[str] = Query(default=None),
    active_only: bool = Query(default=False),
    current: CurrentUserContext = Depends(PI_ROLES),
    service: SopManagementService = Depends(get_sop_service),
) -> List[SopPublic]:
    """List organization SOPs (Admin sees all; HR/IT managers see relevant SOPs read-only)."""
    return service.list_sops(current.user, process_name=process_name, active_only=active_only)


@pi_router.get("/sops/{sop_id}", response_model=SopPublic)
def get_sop(
    sop_id: str,
    current: CurrentUserContext = Depends(PI_ROLES),
    service: SopManagementService = Depends(get_sop_service),
) -> SopPublic:
    """Retrieve a single organization SOP."""
    return service.get_sop(current.user, sop_id)


@pi_router.patch("/sops/{sop_id}", response_model=SopPublic)
def update_sop(
    sop_id: str,
    payload: SopUpdateRequest,
    current: CurrentUserContext = Depends(SOP_ADMIN_ONLY),
    service: SopManagementService = Depends(get_sop_service),
) -> SopPublic:
    """Organization Admin updates an SOP (increments version without altering historical event_logs)."""
    return service.update_sop(current.user, sop_id, payload)


@pi_router.post("/sops/{sop_id}/activate", response_model=SopPublic)
def activate_sop(
    sop_id: str,
    current: CurrentUserContext = Depends(SOP_ADMIN_ONLY),
    service: SopManagementService = Depends(get_sop_service),
) -> SopPublic:
    """Activate an organization SOP."""
    return service.set_active_status(current.user, sop_id, True)


@pi_router.post("/sops/{sop_id}/deactivate", response_model=SopPublic)
def deactivate_sop(
    sop_id: str,
    current: CurrentUserContext = Depends(SOP_ADMIN_ONLY),
    service: SopManagementService = Depends(get_sop_service),
) -> SopPublic:
    """Deactivate an organization SOP."""
    return service.set_active_status(current.user, sop_id, False)


@pi_router.delete("/sops/{sop_id}")
def delete_sop(
    sop_id: str,
    current: CurrentUserContext = Depends(SOP_ADMIN_ONLY),
    service: SopManagementService = Depends(get_sop_service),
) -> Dict[str, str]:
    """Delete an organization SOP."""
    return service.delete_sop(current.user, sop_id)


@pi_router.post("/analyze/live", response_model=LiveAnalysisResponse)
def analyze_live_events(
    payload: LiveAnalysisRequest,
    current: CurrentUserContext = Depends(PI_ROLES),
    service: LiveProcessIntelligenceService = Depends(get_pi_service),
) -> LiveAnalysisResponse:
    """Analyze live MongoDB `event_logs` strictly scoped to the authenticated organization."""
    return service.analyze_live(current.user.organization_id, payload)


@pi_router.post("/datasets/analyze")
async def analyze_uploaded_ps03_dataset(
    file: UploadFile = File(...),
    current: CurrentUserContext = Depends(PI_ROLES),
) -> Dict[str, Any]:
    """Ingest, validate, and analyze a PS03 Excel workbook (.xlsx)."""
    filename = Path(file.filename or "dataset.xlsx").name
    if not filename.lower().endswith(".xlsx"):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Only .xlsx PS03 workbooks are supported.",
        )
    content = await file.read()
    if not content:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Uploaded Excel workbook is empty.",
        )
    with tempfile.NamedTemporaryFile(suffix=".xlsx", prefix="ps03_") as tmp:
        tmp.write(content)
        tmp.flush()
        try:
            report, validation, discovery = ingest_and_discover_ps03_workbook(Path(tmp.name))
        except (ValueError, zipfile.BadZipFile, ET.ParseError, KeyError) as exc:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Invalid or corrupted PS03 Excel workbook: {exc}",
            ) from exc

    bottleneck_analysis = discovery.pop("bottleneck_analysis", None)
    sop_comparison = discovery.get("sop_comparison")
    operational_intelligence = discovery.get("operational_intelligence")
    process_optimization = discovery.get("process_optimization")
    return {
        "organization_id": current.user.organization_id,
        "validation": asdict(validation),
        "process_discovery": discovery,
        "discovery": discovery,
        "bottleneck_analysis": bottleneck_analysis,
        "sop_comparison": sop_comparison,
        "operational_intelligence": operational_intelligence,
        "process_optimization": process_optimization,
        "analysis": report.to_dict(),
    }
