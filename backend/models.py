from datetime import datetime, timezone
from sqlalchemy import Boolean, Column, DateTime, ForeignKey, Integer, String, Text
from sqlalchemy.orm import relationship

from .database import Base


def utc_now() -> datetime:
    return datetime.now(timezone.utc)


class EmployeeModel(Base):
    __tablename__ = "employees"

    id = Column(String, primary_key=True, index=True)
    employee_code = Column(String, unique=True, nullable=False)
    name = Column(String, nullable=False)
    email = Column(String, unique=True, nullable=False)
    title = Column(String, nullable=False)
    department = Column(String, nullable=False, index=True)
    team = Column(String, nullable=False)
    role = Column(String, nullable=False, default="employee")
    is_agent = Column(Boolean, nullable=False, default=False)
    availability = Column(String, nullable=False, default="Available")
    max_workload = Column(Integer, nullable=False, default=5)
    shift = Column(String, nullable=False)
    location = Column(String, nullable=False)
    joined_date = Column(String, nullable=False)


class DepartmentModel(Base):
    __tablename__ = "departments"

    name = Column(String, primary_key=True)
    code = Column(String, unique=True, nullable=False)
    head_id = Column(String, ForeignKey("employees.id"), nullable=False)
    description = Column(Text, nullable=False)
    sla_target_hours = Column(Integer, nullable=False, default=24)

    teams = relationship("TeamModel", back_populates="department", cascade="all, delete-orphan")


class TeamModel(Base):
    __tablename__ = "teams"

    id = Column(String, primary_key=True)
    department_name = Column(String, ForeignKey("departments.name"), nullable=False)
    name = Column(String, nullable=False)
    lead_id = Column(String, ForeignKey("employees.id"), nullable=False)
    shift_coverage = Column(String, nullable=False)
    focus_area = Column(String, nullable=False)

    department = relationship("DepartmentModel", back_populates="teams")


class TicketModel(Base):
    __tablename__ = "tickets"

    id = Column(String, primary_key=True, index=True)
    title = Column(String, nullable=False)
    description = Column(Text, nullable=False)
    department = Column(String, nullable=False, index=True)
    reporter_id = Column(String, ForeignKey("employees.id"), nullable=False, index=True)
    assigned_agent_id = Column(String, ForeignKey("employees.id"), nullable=True, index=True)
    priority = Column(String, nullable=False, default="Medium")
    status = Column(String, nullable=False, default="Open", index=True)
    created_at = Column(DateTime(timezone=True), nullable=False, default=utc_now)
    updated_at = Column(DateTime(timezone=True), nullable=False, default=utc_now)
    due_at = Column(DateTime(timezone=True), nullable=False)
    escalation_level = Column(String, nullable=False, default="None")
    escalation_reason = Column(Text, nullable=True)
    escalated_at = Column(DateTime(timezone=True), nullable=True)
    flagged_for_team_lead = Column(Boolean, nullable=False, default=False)
    cancellation_reason = Column(Text, nullable=True)
    resolution_summary = Column(Text, nullable=True)

    comments = relationship("TicketCommentModel", back_populates="ticket", cascade="all, delete-orphan")
    attachments = relationship("TicketAttachmentModel", back_populates="ticket", cascade="all, delete-orphan")
    status_history = relationship("StatusHistoryModel", back_populates="ticket", cascade="all, delete-orphan")
    activity_log = relationship("ActivityLogModel", back_populates="ticket", cascade="all, delete-orphan")
    rejections = relationship("RejectionRecordModel", back_populates="ticket", cascade="all, delete-orphan")


class TicketCommentModel(Base):
    __tablename__ = "ticket_comments"

    id = Column(String, primary_key=True)
    ticket_id = Column(String, ForeignKey("tickets.id"), nullable=False, index=True)
    author_id = Column(String, ForeignKey("employees.id"), nullable=False)
    content = Column(Text, nullable=False)
    is_internal = Column(Boolean, nullable=False, default=False)
    created_at = Column(DateTime(timezone=True), nullable=False, default=utc_now)

    ticket = relationship("TicketModel", back_populates="comments")


class TicketAttachmentModel(Base):
    __tablename__ = "ticket_attachments"

    id = Column(String, primary_key=True)
    ticket_id = Column(String, ForeignKey("tickets.id"), nullable=False, index=True)
    file_name = Column(String, nullable=False)
    file_size = Column(String, nullable=False)
    file_type = Column(String, nullable=False)
    uploaded_by_id = Column(String, ForeignKey("employees.id"), nullable=False)
    uploaded_at = Column(DateTime(timezone=True), nullable=False, default=utc_now)

    ticket = relationship("TicketModel", back_populates="attachments")


class StatusHistoryModel(Base):
    __tablename__ = "status_history"

    id = Column(String, primary_key=True)
    ticket_id = Column(String, ForeignKey("tickets.id"), nullable=False, index=True)
    from_status = Column(String, nullable=True)
    to_status = Column(String, nullable=False)
    changed_by_id = Column(String, ForeignKey("employees.id"), nullable=False)
    changed_at = Column(DateTime(timezone=True), nullable=False, default=utc_now)
    note = Column(Text, nullable=True)

    ticket = relationship("TicketModel", back_populates="status_history")


class ActivityLogModel(Base):
    __tablename__ = "activity_logs"

    id = Column(String, primary_key=True)
    ticket_id = Column(String, ForeignKey("tickets.id"), nullable=False, index=True)
    actor_id = Column(String, ForeignKey("employees.id"), nullable=False)
    action = Column(String, nullable=False)
    detail = Column(Text, nullable=False)
    timestamp = Column(DateTime(timezone=True), nullable=False, default=utc_now)

    ticket = relationship("TicketModel", back_populates="activity_log")


class RejectionRecordModel(Base):
    __tablename__ = "rejection_records"

    id = Column(String, primary_key=True)
    ticket_id = Column(String, ForeignKey("tickets.id"), nullable=False, index=True)
    agent_id = Column(String, ForeignKey("employees.id"), nullable=False)
    reason = Column(Text, nullable=False)
    rejected_at = Column(DateTime(timezone=True), nullable=False, default=utc_now)

    ticket = relationship("TicketModel", back_populates="rejections")


class AuditLogModel(Base):
    __tablename__ = "audit_logs"

    id = Column(String, primary_key=True)
    actor_id = Column(String, ForeignKey("employees.id"), nullable=False)
    action = Column(String, nullable=False)
    category = Column(String, nullable=False)
    target_id = Column(String, nullable=False)
    summary = Column(Text, nullable=False)
    timestamp = Column(DateTime(timezone=True), nullable=False, default=utc_now)
