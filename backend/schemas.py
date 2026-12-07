from datetime import datetime
from typing import Literal, Optional
from pydantic import BaseModel, Field

DepartmentName = Literal[
    "Management",
    "HR",
    "Development",
    "Support",
    "Scanning",
    "Evaluation",
    "Content",
]

AvailabilityStatus = Literal["Available", "Busy", "On Break", "On Leave"]
TicketPriority = Literal["Low", "Medium", "High", "Critical"]
TicketStatus = Literal[
    "Open",
    "Assigned",
    "Accepted",
    "In Progress",
    "Escalated",
    "Resolved",
    "Closed",
    "Cancelled",
]
EscalationLevel = Literal["None", "Team Lead", "Manager"]


class CreateTicketRequest(BaseModel):
    title: str = Field(..., min_length=6, max_length=200)
    description: str = Field(..., min_length=15)
    department: DepartmentName
    priority: TicketPriority = "Medium"
    due_at: datetime
    reporter_id: str
    assigned_agent_id: Optional[str] = None


class UpdateTicketRequest(BaseModel):
    title: str = Field(..., min_length=6, max_length=200)
    description: str = Field(..., min_length=15)
    department: DepartmentName
    priority: TicketPriority
    due_at: datetime
    actor_id: str


class ActorRequest(BaseModel):
    actor_id: str


class ResolveTicketRequest(BaseModel):
    actor_id: str
    resolution_summary: str = Field(..., min_length=10)


class CancelTicketRequest(BaseModel):
    actor_id: str
    reason: str = Field(..., min_length=8)


class EscalateTicketRequest(BaseModel):
    actor_id: str
    level: Literal["Team Lead", "Manager"]
    reason: str = Field(..., min_length=10)


class RejectTicketRequest(BaseModel):
    agent_id: str
    reason: str = Field(..., min_length=10)


class ReassignTicketRequest(BaseModel):
    actor_id: str
    assigned_agent_id: Optional[str] = None
    note: Optional[str] = None


class AddCommentRequest(BaseModel):
    author_id: str
    content: str = Field(..., min_length=1)
    is_internal: bool = False


class AddAttachmentRequest(BaseModel):
    uploaded_by_id: str
    file_name: str = Field(..., min_length=1)
    file_size: str
    file_type: str = "application/octet-stream"


class UpdateAvailabilityRequest(BaseModel):
    availability: AvailabilityStatus


class ToggleAgentPermissionRequest(BaseModel):
    actor_id: str
