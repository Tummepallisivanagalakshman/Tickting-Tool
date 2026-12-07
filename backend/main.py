from contextlib import asynccontextmanager
from datetime import datetime, timezone
from typing import Optional
import uuid

from fastapi import Depends, FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.orm import Session, joinedload

from .database import Base, SessionLocal, engine, get_db
from .models import (
    ActivityLogModel,
    AuditLogModel,
    DepartmentModel,
    EmployeeModel,
    RejectionRecordModel,
    StatusHistoryModel,
    TicketAttachmentModel,
    TicketCommentModel,
    TicketModel,
)
from .schemas import (
    ActorRequest,
    AddAttachmentRequest,
    AddCommentRequest,
    CancelTicketRequest,
    CreateTicketRequest,
    EscalateTicketRequest,
    ReassignTicketRequest,
    RejectTicketRequest,
    ResolveTicketRequest,
    ToggleAgentPermissionRequest,
    UpdateAvailabilityRequest,
    UpdateTicketRequest,
)
from .seed import seed_database
from .services.rejection_engine import (
    evaluate_rejection_thresholds,
    split_rejections_by_window,
)


@asynccontextmanager
async def lifespan(_app: FastAPI):
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        seed_database(db)
    finally:
        db.close()
    yield


app = FastAPI(
    title="Meridian Desk API",
    description="Python + FastAPI backend for the Meridian Desk internal ticketing management system.",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000", "http://127.0.0.1:3000", "*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


def _now() -> datetime:
    return datetime.now(timezone.utc)


def _uid(prefix: str) -> str:
    return f"{prefix}-{uuid.uuid4().hex[:10]}"


def _serialize_ticket(ticket: TicketModel) -> dict:
    active_rej, archived_rej = split_rejections_by_window(ticket.rejections)
    return {
        "id": ticket.id,
        "title": ticket.title,
        "description": ticket.description,
        "department": ticket.department,
        "reporterId": ticket.reporter_id,
        "assignedAgentId": ticket.assigned_agent_id,
        "priority": ticket.priority,
        "status": ticket.status,
        "createdAt": ticket.created_at.isoformat(),
        "updatedAt": ticket.updated_at.isoformat(),
        "dueAt": ticket.due_at.isoformat(),
        "escalationLevel": ticket.escalation_level,
        "escalationReason": ticket.escalation_reason,
        "escalatedAt": ticket.escalated_at.isoformat() if ticket.escalated_at else None,
        "flaggedForTeamLead": ticket.flagged_for_team_lead,
        "cancellationReason": ticket.cancellation_reason,
        "resolutionSummary": ticket.resolution_summary,
        "activeRejectionCount": len(active_rej),
        "archivedRejectionCount": len(archived_rej),
        "comments": [
            {
                "id": c.id,
                "authorId": c.author_id,
                "content": c.content,
                "isInternal": c.is_internal,
                "createdAt": c.created_at.isoformat(),
            }
            for c in sorted(ticket.comments, key=lambda x: x.created_at)
        ],
        "attachments": [
            {
                "id": a.id,
                "fileName": a.file_name,
                "fileSize": a.file_size,
                "fileType": a.file_type,
                "uploadedById": a.uploaded_by_id,
                "uploadedAt": a.uploaded_at.isoformat(),
            }
            for a in ticket.attachments
        ],
        "statusHistory": [
            {
                "id": h.id,
                "fromStatus": h.from_status,
                "toStatus": h.to_status,
                "changedById": h.changed_by_id,
                "changedAt": h.changed_at.isoformat(),
                "note": h.note,
            }
            for h in sorted(ticket.status_history, key=lambda x: x.changed_at)
        ],
        "activityLog": [
            {
                "id": a.id,
                "actorId": a.actor_id,
                "action": a.action,
                "detail": a.detail,
                "timestamp": a.timestamp.isoformat(),
            }
            for a in sorted(ticket.activity_log, key=lambda x: x.timestamp, reverse=True)
        ],
        "rejections": [
            {
                "id": r.id,
                "agentId": r.agent_id,
                "reason": r.reason,
                "rejectedAt": r.rejected_at.isoformat(),
            }
            for r in sorted(ticket.rejections, key=lambda x: x.rejected_at)
        ],
    }


def _get_ticket_or_404(db: Session, ticket_id: str) -> TicketModel:
    ticket = (
        db.query(TicketModel)
        .options(
            joinedload(TicketModel.comments),
            joinedload(TicketModel.attachments),
            joinedload(TicketModel.status_history),
            joinedload(TicketModel.activity_log),
            joinedload(TicketModel.rejections),
        )
        .filter(TicketModel.id == ticket_id)
        .first()
    )
    if not ticket:
        raise HTTPException(status_code=404, detail=f"Ticket {ticket_id} not found")
    return ticket


def _log_audit(
    db: Session,
    actor_id: str,
    action: str,
    category: str,
    target_id: str,
    summary: str,
) -> None:
    db.add(
        AuditLogModel(
            id=_uid("aud"),
            actor_id=actor_id,
            action=action,
            category=category,
            target_id=target_id,
            summary=summary,
            timestamp=_now(),
        )
    )


@app.get("/api/health")
def health_check():
    return {"status": "ok", "service": "meridian-desk-fastapi"}


@app.get("/api/bootstrap")
def get_bootstrap_state(db: Session = Depends(get_db)):
    employees = db.query(EmployeeModel).all()
    departments = db.query(DepartmentModel).options(joinedload(DepartmentModel.teams)).all()
    tickets = (
        db.query(TicketModel)
        .options(
            joinedload(TicketModel.comments),
            joinedload(TicketModel.attachments),
            joinedload(TicketModel.status_history),
            joinedload(TicketModel.activity_log),
            joinedload(TicketModel.rejections),
        )
        .order_by(TicketModel.updated_at.desc())
        .all()
    )
    audit_logs = db.query(AuditLogModel).order_by(AuditLogModel.timestamp.desc()).all()

    return {
        "employees": [
            {
                "id": e.id,
                "employeeCode": e.employee_code,
                "name": e.name,
                "email": e.email,
                "title": e.title,
                "department": e.department,
                "team": e.team,
                "role": e.role,
                "isAgent": e.is_agent,
                "availability": e.availability,
                "maxWorkload": e.max_workload,
                "shift": e.shift,
                "location": e.location,
                "joinedDate": e.joined_date,
            }
            for e in employees
        ],
        "departments": [
            {
                "name": d.name,
                "code": d.code,
                "headId": d.head_id,
                "description": d.description,
                "slaTargetHours": d.sla_target_hours,
                "teams": [
                    {
                        "id": t.id,
                        "name": t.name,
                        "leadId": t.lead_id,
                        "shiftCoverage": t.shift_coverage,
                        "focusArea": t.focus_area,
                    }
                    for t in d.teams
                ],
            }
            for d in departments
        ],
        "tickets": [_serialize_ticket(t) for t in tickets],
        "auditLogs": [
            {
                "id": a.id,
                "actorId": a.actor_id,
                "action": a.action,
                "category": a.category,
                "targetId": a.target_id,
                "summary": a.summary,
                "timestamp": a.timestamp.isoformat(),
            }
            for a in audit_logs
        ],
    }


@app.get("/api/tickets")
def list_tickets(
    department: Optional[str] = Query(default=None),
    status: Optional[str] = Query(default=None),
    reporter_id: Optional[str] = Query(default=None),
    assigned_agent_id: Optional[str] = Query(default=None),
    db: Session = Depends(get_db),
):
    query = db.query(TicketModel).options(
        joinedload(TicketModel.comments),
        joinedload(TicketModel.attachments),
        joinedload(TicketModel.status_history),
        joinedload(TicketModel.activity_log),
        joinedload(TicketModel.rejections),
    )
    if department:
        query = query.filter(TicketModel.department == department)
    if status:
        query = query.filter(TicketModel.status == status)
    if reporter_id:
        query = query.filter(TicketModel.reporter_id == reporter_id)
    if assigned_agent_id:
        query = query.filter(TicketModel.assigned_agent_id == assigned_agent_id)

    tickets = query.order_by(TicketModel.updated_at.desc()).all()
    return [_serialize_ticket(t) for t in tickets]


@app.post("/api/tickets", status_code=201)
def create_ticket(payload: CreateTicketRequest, db: Session = Depends(get_db)):
    existing_ids = [row[0] for row in db.query(TicketModel.id).all()]
    max_num = max(
        [int(tid.split("-")[1]) for tid in existing_ids if "-" in tid and tid.split("-")[1].isdigit()],
        default=1050,
    )
    ticket_id = f"MRD-{max_num + 1}"
    now = _now()
    initial_status = "Assigned" if payload.assigned_agent_id else "Open"

    ticket = TicketModel(
        id=ticket_id,
        title=payload.title.strip(),
        description=payload.description.strip(),
        department=payload.department,
        reporter_id=payload.reporter_id,
        assigned_agent_id=payload.assigned_agent_id,
        priority=payload.priority,
        status=initial_status,
        created_at=now,
        updated_at=now,
        due_at=payload.due_at,
        escalation_level="None",
        flagged_for_team_lead=False,
    )
    ticket.status_history.append(
        StatusHistoryModel(
            id=_uid("sh"),
            from_status=None,
            to_status=initial_status,
            changed_by_id=payload.reporter_id,
            changed_at=now,
            note="Ticket created",
        )
    )
    ticket.activity_log.append(
        ActivityLogModel(
            id=_uid("act"),
            actor_id=payload.reporter_id,
            action="Ticket Created",
            detail=f"Submitted under {payload.department} ({payload.priority} priority)",
            timestamp=now,
        )
    )

    db.add(ticket)
    _log_audit(
        db,
        payload.reporter_id,
        "Ticket Created",
        "Ticket",
        ticket_id,
        f"Created ticket '{ticket.title}' in {ticket.department}.",
    )
    db.commit()
    return _serialize_ticket(_get_ticket_or_404(db, ticket_id))


@app.put("/api/tickets/{ticket_id}")
def update_ticket(ticket_id: str, payload: UpdateTicketRequest, db: Session = Depends(get_db)):
    ticket = _get_ticket_or_404(db, ticket_id)
    now = _now()
    ticket.title = payload.title.strip()
    ticket.description = payload.description.strip()
    ticket.department = payload.department
    ticket.priority = payload.priority
    ticket.due_at = payload.due_at
    ticket.updated_at = now
    ticket.activity_log.append(
        ActivityLogModel(
            id=_uid("act"),
            actor_id=payload.actor_id,
            action="Ticket Updated",
            detail=f"Updated metadata ({payload.department} · {payload.priority})",
            timestamp=now,
        )
    )
    _log_audit(db, payload.actor_id, "Ticket Edited", "Ticket", ticket_id, f"Edited {ticket_id}.")
    db.commit()
    return _serialize_ticket(_get_ticket_or_404(db, ticket_id))


@app.post("/api/tickets/{ticket_id}/accept")
def accept_ticket(ticket_id: str, payload: ActorRequest, db: Session = Depends(get_db)):
    ticket = _get_ticket_or_404(db, ticket_id)
    now = _now()
    prev = ticket.status
    ticket.status = "Accepted"
    ticket.updated_at = now
    ticket.status_history.append(
        StatusHistoryModel(
            id=_uid("sh"), from_status=prev, to_status="Accepted",
            changed_by_id=payload.actor_id, changed_at=now, note="Assignment accepted by agent",
        )
    )
    ticket.activity_log.append(
        ActivityLogModel(
            id=_uid("act"), actor_id=payload.actor_id, action="Accepted Assignment",
            detail="Agent accepted assigned ticket", timestamp=now,
        )
    )
    _log_audit(db, payload.actor_id, "Assignment Accepted", "Assignment", ticket_id, f"Accepted {ticket_id}.")
    db.commit()
    return _serialize_ticket(_get_ticket_or_404(db, ticket_id))


@app.post("/api/tickets/{ticket_id}/start")
def start_working_ticket(ticket_id: str, payload: ActorRequest, db: Session = Depends(get_db)):
    ticket = _get_ticket_or_404(db, ticket_id)
    now = _now()
    prev = ticket.status
    ticket.status = "In Progress"
    ticket.updated_at = now
    ticket.status_history.append(
        StatusHistoryModel(
            id=_uid("sh"), from_status=prev, to_status="In Progress",
            changed_by_id=payload.actor_id, changed_at=now, note="Agent started active work",
        )
    )
    ticket.activity_log.append(
        ActivityLogModel(
            id=_uid("act"), actor_id=payload.actor_id, action="Started Work",
            detail="Status moved to In Progress", timestamp=now,
        )
    )
    _log_audit(db, payload.actor_id, "Work Started", "Ticket", ticket_id, f"Started working on {ticket_id}.")
    db.commit()
    return _serialize_ticket(_get_ticket_or_404(db, ticket_id))


@app.post("/api/tickets/{ticket_id}/claim")
def claim_ticket(ticket_id: str, payload: ActorRequest, db: Session = Depends(get_db)):
    ticket = _get_ticket_or_404(db, ticket_id)
    now = _now()
    prev = ticket.status
    ticket.assigned_agent_id = payload.actor_id
    ticket.status = "Accepted"
    ticket.updated_at = now
    ticket.status_history.append(
        StatusHistoryModel(
            id=_uid("sh"), from_status=prev, to_status="Accepted",
            changed_by_id=payload.actor_id, changed_at=now, note="Claimed from Unassigned Queue",
        )
    )
    ticket.activity_log.append(
        ActivityLogModel(
            id=_uid("act"), actor_id=payload.actor_id, action="Claimed Ticket",
            detail="Claimed from Unassigned Queue", timestamp=now,
        )
    )
    _log_audit(db, payload.actor_id, "Ticket Claimed", "Assignment", ticket_id, f"Claimed {ticket_id}.")
    db.commit()
    return _serialize_ticket(_get_ticket_or_404(db, ticket_id))


@app.post("/api/tickets/{ticket_id}/resolve")
def resolve_ticket(ticket_id: str, payload: ResolveTicketRequest, db: Session = Depends(get_db)):
    ticket = _get_ticket_or_404(db, ticket_id)
    now = _now()
    prev = ticket.status
    summary = payload.resolution_summary.strip()
    ticket.status = "Resolved"
    ticket.resolution_summary = summary
    ticket.updated_at = now
    ticket.status_history.append(
        StatusHistoryModel(
            id=_uid("sh"), from_status=prev, to_status="Resolved",
            changed_by_id=payload.actor_id, changed_at=now, note=summary,
        )
    )
    ticket.activity_log.append(
        ActivityLogModel(
            id=_uid("act"), actor_id=payload.actor_id, action="Resolved Ticket",
            detail=summary, timestamp=now,
        )
    )
    _log_audit(db, payload.actor_id, "Ticket Resolved", "Ticket", ticket_id, f"Resolved {ticket_id}: {summary}")
    db.commit()
    return _serialize_ticket(_get_ticket_or_404(db, ticket_id))


@app.post("/api/tickets/{ticket_id}/close")
def close_ticket(ticket_id: str, payload: ActorRequest, db: Session = Depends(get_db)):
    ticket = _get_ticket_or_404(db, ticket_id)
    now = _now()
    prev = ticket.status
    ticket.status = "Closed"
    ticket.updated_at = now
    ticket.status_history.append(
        StatusHistoryModel(
            id=_uid("sh"), from_status=prev, to_status="Closed",
            changed_by_id=payload.actor_id, changed_at=now, note="Ticket verified and closed",
        )
    )
    ticket.activity_log.append(
        ActivityLogModel(
            id=_uid("act"), actor_id=payload.actor_id, action="Closed Ticket",
            detail="Ticket closed", timestamp=now,
        )
    )
    _log_audit(db, payload.actor_id, "Ticket Closed", "Ticket", ticket_id, f"Closed {ticket_id}.")
    db.commit()
    return _serialize_ticket(_get_ticket_or_404(db, ticket_id))


@app.post("/api/tickets/{ticket_id}/cancel")
def cancel_ticket(ticket_id: str, payload: CancelTicketRequest, db: Session = Depends(get_db)):
    ticket = _get_ticket_or_404(db, ticket_id)
    now = _now()
    prev = ticket.status
    reason = payload.reason.strip()
    ticket.status = "Cancelled"
    ticket.assigned_agent_id = None
    ticket.cancellation_reason = reason
    ticket.updated_at = now
    ticket.status_history.append(
        StatusHistoryModel(
            id=_uid("sh"), from_status=prev, to_status="Cancelled",
            changed_by_id=payload.actor_id, changed_at=now, note=reason,
        )
    )
    ticket.activity_log.append(
        ActivityLogModel(
            id=_uid("act"), actor_id=payload.actor_id, action="Cancelled Ticket",
            detail=reason, timestamp=now,
        )
    )
    _log_audit(db, payload.actor_id, "Ticket Cancelled", "Ticket", ticket_id, f"Cancelled {ticket_id}: {reason}")
    db.commit()
    return _serialize_ticket(_get_ticket_or_404(db, ticket_id))


@app.post("/api/tickets/{ticket_id}/escalate")
def escalate_ticket(ticket_id: str, payload: EscalateTicketRequest, db: Session = Depends(get_db)):
    ticket = _get_ticket_or_404(db, ticket_id)
    now = _now()
    prev = ticket.status
    reason = payload.reason.strip()
    ticket.status = "Escalated"
    ticket.escalation_level = payload.level
    ticket.escalation_reason = reason
    ticket.escalated_at = now
    ticket.flagged_for_team_lead = True
    ticket.updated_at = now
    ticket.status_history.append(
        StatusHistoryModel(
            id=_uid("sh"), from_status=prev, to_status="Escalated",
            changed_by_id=payload.actor_id, changed_at=now,
            note=f"Escalated to {payload.level}: {reason}",
        )
    )
    ticket.activity_log.append(
        ActivityLogModel(
            id=_uid("act"), actor_id=payload.actor_id,
            action=f"Escalated to {payload.level}", detail=reason, timestamp=now,
        )
    )
    _log_audit(
        db, payload.actor_id, f"Escalated to {payload.level}", "Escalation", ticket_id,
        f"Escalated {ticket_id} to {payload.level}: {reason}",
    )
    db.commit()
    return _serialize_ticket(_get_ticket_or_404(db, ticket_id))


@app.post("/api/tickets/{ticket_id}/reject")
def reject_ticket(ticket_id: str, payload: RejectTicketRequest, db: Session = Depends(get_db)):
    ticket = _get_ticket_or_404(db, ticket_id)
    now = _now()
    prev = ticket.status
    reason = payload.reason.strip()

    ticket.rejections.append(
        RejectionRecordModel(
            id=_uid("rej"),
            agent_id=payload.agent_id,
            reason=reason,
            rejected_at=now,
        )
    )
    active_rejections, _ = split_rejections_by_window(ticket.rejections, now)
    active_count = len(active_rejections)
    decision = evaluate_rejection_thresholds(active_count)

    ticket.assigned_agent_id = None
    ticket.status = decision["status"]
    if decision["escalation_level"] != "None":
        ticket.escalation_level = decision["escalation_level"]
        ticket.escalation_reason = decision["reason"]
        ticket.escalated_at = now
    if decision["flagged_for_team_lead"]:
        ticket.flagged_for_team_lead = True
    ticket.updated_at = now

    ticket.status_history.append(
        StatusHistoryModel(
            id=_uid("sh"), from_status=prev, to_status=decision["status"],
            changed_by_id=payload.agent_id, changed_at=now,
            note=f"Rejected ({active_count} active in 14d): {reason}",
        )
    )
    ticket.activity_log.append(
        ActivityLogModel(
            id=_uid("act"), actor_id=payload.agent_id, action="Rejected Assignment",
            detail=f"{reason} (Active 14d count: {active_count})", timestamp=now,
        )
    )
    _log_audit(
        db, payload.agent_id, "Assignment Rejected", "Rejection", ticket_id,
        f"Rejected {ticket_id} (14d active={active_count}). Reason: {reason}",
    )
    db.commit()
    return _serialize_ticket(_get_ticket_or_404(db, ticket_id))


@app.post("/api/tickets/{ticket_id}/reassign")
def reassign_ticket(ticket_id: str, payload: ReassignTicketRequest, db: Session = Depends(get_db)):
    ticket = _get_ticket_or_404(db, ticket_id)
    now = _now()
    prev = ticket.status
    next_status = "Assigned" if payload.assigned_agent_id else "Open"

    ticket.assigned_agent_id = payload.assigned_agent_id
    if prev in ("Open", "Escalated") or payload.assigned_agent_id is None:
        ticket.status = next_status
    ticket.updated_at = now

    detail = (
        f"Assigned to {payload.assigned_agent_id}"
        if payload.assigned_agent_id
        else "Returned to Unassigned Queue"
    )
    if payload.note:
        detail = f"{detail} — {payload.note.strip()}"

    if ticket.status != prev:
        ticket.status_history.append(
            StatusHistoryModel(
                id=_uid("sh"), from_status=prev, to_status=ticket.status,
                changed_by_id=payload.actor_id, changed_at=now, note=detail,
            )
        )
    ticket.activity_log.append(
        ActivityLogModel(
            id=_uid("act"), actor_id=payload.actor_id,
            action="Reassigned Ticket" if payload.assigned_agent_id else "Unassigned Ticket",
            detail=detail, timestamp=now,
        )
    )
    _log_audit(db, payload.actor_id, "Ticket Reassigned", "Assignment", ticket_id, detail)
    db.commit()
    return _serialize_ticket(_get_ticket_or_404(db, ticket_id))


@app.post("/api/tickets/{ticket_id}/comments", status_code=201)
def add_comment(ticket_id: str, payload: AddCommentRequest, db: Session = Depends(get_db)):
    ticket = _get_ticket_or_404(db, ticket_id)
    now = _now()
    content = payload.content.strip()
    ticket.comments.append(
        TicketCommentModel(
            id=_uid("cmt"), author_id=payload.author_id,
            content=content, is_internal=payload.is_internal, created_at=now,
        )
    )
    ticket.updated_at = now
    ticket.activity_log.append(
        ActivityLogModel(
            id=_uid("act"), actor_id=payload.author_id,
            action="Internal Update Added" if payload.is_internal else "Public Comment Added",
            detail=content[:90], timestamp=now,
        )
    )
    _log_audit(db, payload.author_id, "Comment Added", "Ticket", ticket_id, f"Added comment to {ticket_id}.")
    db.commit()
    return _serialize_ticket(_get_ticket_or_404(db, ticket_id))


@app.post("/api/tickets/{ticket_id}/attachments", status_code=201)
def add_attachment(ticket_id: str, payload: AddAttachmentRequest, db: Session = Depends(get_db)):
    ticket = _get_ticket_or_404(db, ticket_id)
    now = _now()
    ticket.attachments.append(
        TicketAttachmentModel(
            id=_uid("att"),
            file_name=payload.file_name,
            file_size=payload.file_size,
            file_type=payload.file_type,
            uploaded_by_id=payload.uploaded_by_id,
            uploaded_at=now,
        )
    )
    ticket.updated_at = now
    _log_audit(
        db, payload.uploaded_by_id, "Attachment Added", "Ticket", ticket_id,
        f"Attached metadata for {payload.file_name} to {ticket_id}.",
    )
    db.commit()
    return _serialize_ticket(_get_ticket_or_404(db, ticket_id))


@app.patch("/api/employees/{employee_id}/availability")
def update_availability(
    employee_id: str,
    payload: UpdateAvailabilityRequest,
    db: Session = Depends(get_db),
):
    emp = db.query(EmployeeModel).filter(EmployeeModel.id == employee_id).first()
    if not emp:
        raise HTTPException(status_code=404, detail="Employee not found")
    emp.availability = payload.availability
    _log_audit(
        db, emp.id, "Availability Updated", "Employee", emp.employee_code,
        f"{emp.name} status set to {payload.availability}.",
    )
    db.commit()
    return {"id": emp.id, "availability": emp.availability}


@app.patch("/api/employees/{employee_id}/agent-permission")
def toggle_agent_permission(
    employee_id: str,
    payload: ToggleAgentPermissionRequest,
    db: Session = Depends(get_db),
):
    emp = db.query(EmployeeModel).filter(EmployeeModel.id == employee_id).first()
    if not emp:
        raise HTTPException(status_code=404, detail="Employee not found")
    emp.is_agent = not emp.is_agent
    if emp.is_agent and emp.max_workload == 0:
        emp.max_workload = 5
    _log_audit(
        db, payload.actor_id, "Agent Permission Changed", "Employee", emp.employee_code,
        f"{'Granted' if emp.is_agent else 'Revoked'} Agent permissions on {emp.name}.",
    )
    db.commit()
    return {"id": emp.id, "isAgent": emp.is_agent, "maxWorkload": emp.max_workload}


@app.post("/api/reset")
def reset_database(db: Session = Depends(get_db)):
    seed_database(db, force=True)
    return {"status": "reset_complete"}
