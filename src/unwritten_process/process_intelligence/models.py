"""Pydantic schemas for live MongoDB Process Intelligence analysis."""

from __future__ import annotations

from typing import Any, Dict, List, Optional

from pydantic import BaseModel, ConfigDict, Field


class LiveSopInput(BaseModel):
    """Optional SOP definition supplied for conformance checking."""

    model_config = ConfigDict(extra="forbid")

    domain: Optional[str] = None
    standard_path: List[str] = Field(default_factory=list)
    authorized_alternatives: List[List[str]] = Field(default_factory=list)
    mandatory_controls: List[str] = Field(default_factory=list)
    approval_activities: List[str] = Field(default_factory=list)
    terminal_activities: List[str] = Field(default_factory=list)
    queue_delay_threshold_minutes: float = Field(default=120.0, ge=0.0)


class LiveAnalysisRequest(BaseModel):
    """Request payload for live MongoDB event_logs analysis (org derived from JWT)."""

    model_config = ConfigDict(extra="forbid")

    process_name: Optional[str] = Field(default=None, max_length=120)
    start_date: Optional[str] = Field(default=None, max_length=40)
    end_date: Optional[str] = Field(default=None, max_length=40)
    sop: Optional[LiveSopInput] = None


class SopCreateRequest(BaseModel):
    """Request payload to create an organization-scoped SOP."""

    model_config = ConfigDict(extra="forbid")

    process_name: str = Field(min_length=1, max_length=120)
    sop_name: str = Field(min_length=1, max_length=160)
    description: str = Field(default="", max_length=1000)
    standard_path: List[str] = Field(min_length=1)
    mandatory_controls: List[str] = Field(default_factory=list)
    authorized_alternatives: List[List[str]] = Field(default_factory=list)
    approval_activities: List[str] = Field(default_factory=list)
    terminal_activities: List[str] = Field(default_factory=list)
    queue_delay_threshold_minutes: float = Field(default=120.0, ge=0.0)
    department: str = Field(default="All", max_length=120)
    is_active: bool = Field(default=True)


class SopUpdateRequest(BaseModel):
    """Request payload to update an existing organization-scoped SOP."""

    model_config = ConfigDict(extra="forbid")

    sop_name: Optional[str] = Field(default=None, min_length=1, max_length=160)
    description: Optional[str] = Field(default=None, max_length=1000)
    standard_path: Optional[List[str]] = Field(default=None, min_length=1)
    mandatory_controls: Optional[List[str]] = None
    authorized_alternatives: Optional[List[List[str]]] = None
    approval_activities: Optional[List[str]] = None
    terminal_activities: Optional[List[str]] = None
    queue_delay_threshold_minutes: Optional[float] = Field(default=None, ge=0.0)
    department: Optional[str] = Field(default=None, max_length=120)
    is_active: Optional[bool] = None


class SopPublic(BaseModel):
    """Organization-scoped SOP definition returned by the API."""

    id: str
    organization_id: str
    process_name: str
    sop_name: str
    description: str
    standard_path: List[str]
    mandatory_controls: List[str]
    authorized_alternatives: List[List[str]]
    approval_activities: List[str]
    terminal_activities: List[str]
    queue_delay_threshold_minutes: float
    department: str
    is_active: bool
    version: int
    created_by: str
    created_at: str
    updated_at: str


class LiveAnalysisResponse(BaseModel):
    """Structured Process Intelligence output derived from MongoDB event_logs."""

    organization_id: str
    process_name: str
    available_processes: List[str] = Field(default_factory=list)
    sop_available: bool
    sop_id: Optional[str] = None
    sop_name: Optional[str] = None
    sop_version: Optional[int] = None
    sop_updated_at: Optional[str] = None
    sop_source: str = "none"
    analysis_timestamp: Optional[str] = None
    data_source: str = "LIVE ORGANIZATION DATA"
    processing_time_supported: bool
    total_cases: int
    total_events: int
    skipped_events: int
    activity_frequencies: Dict[str, int]
    repeated_activities: List[Dict[str, Any]]
    process_variants: List[Dict[str, Any]]
    directly_follows_graph: Dict[str, int]
    waiting_time_metrics: List[Dict[str, Any]]
    processing_time_metrics: List[Dict[str, Any]]
    deviations: List[Dict[str, Any]]
    recommendations: List[Dict[str, Any]]
    supporting_case_ids: List[str]
    cases: List[Dict[str, Any]]
    sop_comparison: Optional[Dict[str, Any]] = None
