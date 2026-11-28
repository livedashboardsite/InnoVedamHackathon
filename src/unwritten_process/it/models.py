"""Pydantic schemas for IT Support Ticket Management."""

from __future__ import annotations

from datetime import datetime
from enum import Enum
from typing import List, Optional

from pydantic import BaseModel, ConfigDict, Field


class TicketCategory(str, Enum):
    HARDWARE = "Hardware"
    SOFTWARE = "Software"
    NETWORK = "Network"
    EMAIL = "Email"
    ACCOUNT_ACCESS = "Account Access"
    OTHER = "Other"


class TicketPriority(str, Enum):
    LOW = "low"
    MEDIUM = "medium"
    HIGH = "high"
    URGENT = "urgent"


class TicketStatus(str, Enum):
    OPEN = "Open"
    ASSIGNED = "Assigned"
    IN_PROGRESS = "In Progress"
    RESOLVED = "Resolved"
    CLOSED = "Closed"


class TicketCreateRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    title: str = Field(..., min_length=3, max_length=160)
    category: TicketCategory
    description: str = Field(..., min_length=5, max_length=2000)
    priority: TicketPriority = TicketPriority.MEDIUM


class TicketAssignRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    assigned_to_user_id: Optional[str] = None


class TicketUpdateRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    status: Optional[TicketStatus] = None
    priority: Optional[TicketPriority] = None
    resolution_notes: Optional[str] = Field(default=None, max_length=1000)


class TicketCommentCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    comment: str = Field(..., min_length=1, max_length=1000)


class TicketReopenRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    reason: str = Field(..., min_length=3, max_length=500)


class TicketCommentPublic(BaseModel):
    id: str
    author_user_id: str
    author_name: str
    author_role: str
    comment: str
    created_at: datetime


class TicketPublic(BaseModel):
    id: str
    organization_id: str
    ticket_code: str
    title: str
    category: TicketCategory
    description: str
    priority: TicketPriority
    status: TicketStatus
    created_by_user_id: str
    created_by_name: str
    created_by_email: str
    assigned_to_user_id: Optional[str] = None
    assigned_to_name: Optional[str] = None
    attachment_file_name: Optional[str] = None
    resolution_notes: Optional[str] = None
    reopen_reason: Optional[str] = None
    comments: List[TicketCommentPublic] = Field(default_factory=list)
    created_at: datetime
    updated_at: datetime
    resolved_at: Optional[datetime] = None
    closed_at: Optional[datetime] = None
