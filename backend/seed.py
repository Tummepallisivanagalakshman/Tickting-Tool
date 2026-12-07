from datetime import datetime, timedelta, timezone
from sqlalchemy.orm import Session

from .models import (
    ActivityLogModel,
    AuditLogModel,
    DepartmentModel,
    EmployeeModel,
    RejectionRecordModel,
    StatusHistoryModel,
    TeamModel,
    TicketCommentModel,
    TicketModel,
)


def _ago(days: float = 0, hours: float = 0) -> datetime:
    return datetime.now(timezone.utc) - timedelta(days=days, hours=hours)


def _ahead(days: float = 0, hours: float = 0) -> datetime:
    return datetime.now(timezone.utc) + timedelta(days=days, hours=hours)


def seed_database(db: Session, force: bool = False) -> None:
    if force:
        db.query(AuditLogModel).delete()
        db.query(RejectionRecordModel).delete()
        db.query(ActivityLogModel).delete()
        db.query(StatusHistoryModel).delete()
        db.query(TicketCommentModel).delete()
        db.query(TicketModel).delete()
        db.query(TeamModel).delete()
        db.query(DepartmentModel).delete()
        db.query(EmployeeModel).delete()
        db.commit()

    if db.query(EmployeeModel).count() > 0:
        return

    employees = [
        EmployeeModel(
            id="emp-01", employee_code="EMP-101", name="Claire Bennett",
            email="c.bennett@meridiancorp.internal", title="Senior Editorial Specialist",
            department="Content", team="Editorial Operations", role="employee",
            is_agent=False, availability="Available", max_workload=0,
            shift="Day Shift (08:30–17:00)", location="Chicago HQ", joined_date="2023-03-14",
        ),
        EmployeeModel(
            id="emp-02", employee_code="EMP-104", name="Maya Patel",
            email="m.patel@meridiancorp.internal", title="IT Operations Specialist",
            department="Support", team="Service Desk Tier 2", role="employee",
            is_agent=True, availability="Available", max_workload=6,
            shift="Day Shift (08:00–16:30)", location="Chicago HQ", joined_date="2022-09-05",
        ),
        EmployeeModel(
            id="emp-03", employee_code="EMP-108", name="David Chen",
            email="d.chen@meridiancorp.internal", title="Support Operations Team Lead",
            department="Support", team="Service Desk Tier 2", role="team_lead",
            is_agent=True, availability="Busy", max_workload=5,
            shift="Day Shift (08:00–16:30)", location="Chicago HQ", joined_date="2021-04-19",
        ),
        EmployeeModel(
            id="emp-04", employee_code="EMP-112", name="Elena Rostova",
            email="e.rostova@meridiancorp.internal", title="Director of Internal Operations",
            department="Management", team="Executive Operations", role="manager",
            is_agent=False, availability="Available", max_workload=4,
            shift="Day Shift (08:30–17:30)", location="Chicago HQ", joined_date="2020-01-13",
        ),
        EmployeeModel(
            id="emp-05", employee_code="EMP-115", name="Priya Nair",
            email="p.nair@meridiancorp.internal", title="People Operations Partner",
            department="HR", team="Employee Lifecycle & Benefits", role="hr",
            is_agent=True, availability="Available", max_workload=5,
            shift="Day Shift (09:00–17:30)", location="Austin Hub", joined_date="2022-02-07",
        ),
        EmployeeModel(
            id="emp-06", employee_code="EMP-119", name="Marcus Vance",
            email="m.vance@meridiancorp.internal", title="Principal Systems Administrator",
            department="Development", team="Platform & Infrastructure", role="admin",
            is_agent=True, availability="Available", max_workload=6,
            shift="Day Shift (08:00–16:30)", location="Chicago HQ", joined_date="2019-11-01",
        ),
        EmployeeModel(
            id="emp-07", employee_code="EMP-124", name="Liam O’Connor",
            email="l.oconnor@meridiancorp.internal", title="Backend Software Engineer",
            department="Development", team="Core Applications", role="employee",
            is_agent=True, availability="Busy", max_workload=5,
            shift="Mid Shift (10:00–18:30)", location="Remote (US-East)", joined_date="2023-01-16",
        ),
        EmployeeModel(
            id="emp-08", employee_code="EMP-127", name="Sofia Alverez",
            email="s.alverez@meridiancorp.internal", title="Document Imaging Specialist",
            department="Scanning", team="Batch Intake & OCR", role="employee",
            is_agent=True, availability="Available", max_workload=7,
            shift="Day Shift (07:30–16:00)", location="Denver Facility", joined_date="2022-06-20",
        ),
        EmployeeModel(
            id="emp-09", employee_code="EMP-131", name="Noah Lindqvist",
            email="n.lindqvist@meridiancorp.internal", title="Scanning Operations Lead",
            department="Scanning", team="Batch Intake & OCR", role="team_lead",
            is_agent=True, availability="On Break", max_workload=5,
            shift="Day Shift (07:30–16:00)", location="Denver Facility", joined_date="2020-08-10",
        ),
        EmployeeModel(
            id="emp-10", employee_code="EMP-135", name="Hannah Brooks",
            email="h.brooks@meridiancorp.internal", title="Quality Evaluation Analyst",
            department="Evaluation", team="Compliance & QA Audit", role="employee",
            is_agent=True, availability="Available", max_workload=6,
            shift="Mid Shift (10:30–19:00)", location="Austin Hub", joined_date="2023-07-03",
        ),
        EmployeeModel(
            id="emp-11", employee_code="EMP-139", name="Omar Farooq",
            email="o.farooq@meridiancorp.internal", title="Evaluation Team Lead",
            department="Evaluation", team="Compliance & QA Audit", role="team_lead",
            is_agent=True, availability="Available", max_workload=5,
            shift="Day Shift (08:30–17:00)", location="Austin Hub", joined_date="2021-05-24",
        ),
        EmployeeModel(
            id="emp-12", employee_code="EMP-142", name="Rachel Kim",
            email="r.kim@meridiancorp.internal", title="Content Systems Coordinator",
            department="Content", team="Knowledge & Publishing", role="employee",
            is_agent=True, availability="On Leave", max_workload=5,
            shift="Evening Shift (13:00–21:30)", location="Remote (US-West)", joined_date="2022-11-14",
        ),
        EmployeeModel(
            id="emp-13", employee_code="EMP-148", name="Trevor Walsh",
            email="t.walsh@meridiancorp.internal", title="Service Desk Analyst",
            department="Support", team="Service Desk Tier 1", role="employee",
            is_agent=True, availability="Available", max_workload=6,
            shift="Evening Shift (14:00–22:30)", location="Chicago HQ", joined_date="2024-02-05",
        ),
        EmployeeModel(
            id="emp-14", employee_code="EMP-153", name="Amara Okafor",
            email="a.okafor@meridiancorp.internal", title="Operations Coordinator",
            department="Management", team="Executive Operations", role="employee",
            is_agent=False, availability="Available", max_workload=0,
            shift="Day Shift (08:30–17:00)", location="Chicago HQ", joined_date="2024-06-10",
        ),
    ]
    db.add_all(employees)
    db.flush()

    departments = [
        DepartmentModel(name="Management", code="MGT", head_id="emp-04", description="Executive governance, cross-department approvals, and SLA escalation oversight.", sla_target_hours=24),
        DepartmentModel(name="HR", code="HRD", head_id="emp-05", description="Employee onboarding, payroll inquiries, leave administration, and role permissions.", sla_target_hours=48),
        DepartmentModel(name="Development", code="DEV", head_id="emp-06", description="Internal platforms, API integrations, authentication services, and bug fixes.", sla_target_hours=24),
        DepartmentModel(name="Support", code="SUP", head_id="emp-03", description="Employee workstation support, peripheral provisioning, and software troubleshooting.", sla_target_hours=12),
        DepartmentModel(name="Scanning", code="SCN", head_id="emp-09", description="High-volume physical document digitization, OCR calibration, and intake batch QA.", sla_target_hours=16),
        DepartmentModel(name="Evaluation", code="EVL", head_id="emp-11", description="Quality scoring, regulatory sampling, and calibration reviews across processed batches.", sla_target_hours=36),
        DepartmentModel(name="Content", code="CNT", head_id="emp-12", description="Internal documentation, SOP templates, knowledge base articles, and editorial publishing.", sla_target_hours=48),
    ]
    db.add_all(departments)
    db.flush()

    teams = [
        TeamModel(id="team-mgt-1", department_name="Management", name="Executive Operations", lead_id="emp-04", shift_coverage="08:30–17:30 CST", focus_area="Budget approvals, compliance sign-offs, Manager escalations"),
        TeamModel(id="team-hr-1", department_name="HR", name="Employee Lifecycle & Benefits", lead_id="emp-05", shift_coverage="09:00–17:30 CST", focus_area="Onboarding, payroll, benefits, policy governance"),
        TeamModel(id="team-dev-1", department_name="Development", name="Platform & Infrastructure", lead_id="emp-06", shift_coverage="08:00–16:30 CST", focus_area="SSO, VPN, cloud infrastructure, database access"),
        TeamModel(id="team-dev-2", department_name="Development", name="Core Applications", lead_id="emp-06", shift_coverage="10:00–18:30 EST", focus_area="Internal web apps, reporting pipelines, automation"),
        TeamModel(id="team-sup-1", department_name="Support", name="Service Desk Tier 1", lead_id="emp-03", shift_coverage="14:00–22:30 CST", focus_area="First-line incident triage, password resets, desk setup"),
        TeamModel(id="team-sup-2", department_name="Support", name="Service Desk Tier 2", lead_id="emp-03", shift_coverage="08:00–16:30 CST", focus_area="Endpoint diagnostics, network troubleshooting, escalations"),
        TeamModel(id="team-scn-1", department_name="Scanning", name="Batch Intake & OCR", lead_id="emp-09", shift_coverage="07:30–16:00 MST", focus_area="Scanner calibration, batch ingestion, indexing exceptions"),
        TeamModel(id="team-evl-1", department_name="Evaluation", name="Compliance & QA Audit", lead_id="emp-11", shift_coverage="08:30–19:00 CST", focus_area="Rubric reviews, audit sampling, discrepancy resolution"),
        TeamModel(id="team-cnt-1", department_name="Content", name="Editorial Operations", lead_id="emp-01", shift_coverage="08:30–17:00 CST", focus_area="Policy handbooks, internal communications"),
        TeamModel(id="team-cnt-2", department_name="Content", name="Knowledge & Publishing", lead_id="emp-12", shift_coverage="13:00–21:30 PST", focus_area="SOP repository, brand templates, KB maintenance"),
    ]
    db.add_all(teams)

    t1 = TicketModel(
        id="MRD-1041",
        title="Intermittent VPN tunnel drops on remote MacBook workstations",
        description="Multiple remote analysts report WireGuard VPN sessions disconnecting every 25–30 minutes after the latest endpoint security policy push.",
        department="Support",
        reporter_id="emp-01",
        assigned_agent_id="emp-02",
        priority="High",
        status="Assigned",
        created_at=_ago(days=9),
        updated_at=_ago(hours=2),
        due_at=_ahead(hours=10),
        escalation_level="None",
        flagged_for_team_lead=False,
    )
    t1.rejections = [
        RejectionRecordModel(id="rej-1041-1", agent_id="emp-13", reason="Requires Tier 2 firewall inspection permissions.", rejected_at=_ago(days=8)),
        RejectionRecordModel(id="rej-1041-2", agent_id="emp-07", reason="Endpoint VPN profiles managed by Support Ops.", rejected_at=_ago(days=6)),
        RejectionRecordModel(id="rej-1041-3", agent_id="emp-13", reason="Routed back to Tier 1 before macOS logs attached.", rejected_at=_ago(days=4)),
        RejectionRecordModel(id="rej-1041-4", agent_id="emp-08", reason="Assigned to Scanning queue accidentally.", rejected_at=_ago(days=2)),
    ]
    t1.status_history = [
        StatusHistoryModel(id="sh-1041-1", from_status=None, to_status="Open", changed_by_id="emp-01", changed_at=_ago(days=9)),
        StatusHistoryModel(id="sh-1041-2", from_status="Open", to_status="Assigned", changed_by_id="emp-03", changed_at=_ago(hours=2), note="Assigned to Maya Patel"),
    ]
    t1.activity_log = [
        ActivityLogModel(id="act-1041-1", actor_id="emp-01", action="Ticket Created", detail="Submitted under Support department", timestamp=_ago(days=9)),
        ActivityLogModel(id="act-1041-2", actor_id="emp-03", action="Assigned Ticket", detail="Assigned to Maya Patel", timestamp=_ago(hours=2)),
    ]

    t2 = TicketModel(
        id="MRD-1034",
        title="Optical skew exceeding 1.8 degrees on Kodak i5850 high-speed scanner #04",
        description="Batch intake rolls from scanner #04 are showing recurring bottom-right corner clipping on legal-size forms.",
        department="Scanning",
        reporter_id="emp-08",
        assigned_agent_id=None,
        priority="High",
        status="Open",
        created_at=_ago(days=11),
        updated_at=_ago(hours=9),
        due_at=_ago(hours=12),
        escalation_level="Team Lead",
        escalation_reason="Auto-flagged at 5 active rejections within 14 days for Team Lead review.",
        escalated_at=_ago(hours=9),
        flagged_for_team_lead=True,
    )
    t2.rejections = [
        RejectionRecordModel(id="rej-1034-1", agent_id="emp-13", reason="Physical scanner calibration requires on-site Denver Scanning staff.", rejected_at=_ago(days=10)),
        RejectionRecordModel(id="rej-1034-2", agent_id="emp-02", reason="Hardware warranty servicing coordinated by Scanning Lead.", rejected_at=_ago(days=8)),
        RejectionRecordModel(id="rej-1034-3", agent_id="emp-07", reason="Mechanical feed roller issue, not an OCR software defect.", rejected_at=_ago(days=6)),
        RejectionRecordModel(id="rej-1034-4", agent_id="emp-10", reason="Evaluation team verifies output quality only.", rejected_at=_ago(days=3)),
        RejectionRecordModel(id="rej-1034-5", agent_id="emp-08", reason="Requires vendor service key held by Scanning Team Lead.", rejected_at=_ago(hours=9)),
    ]

    t3 = TicketModel(
        id="MRD-1028",
        title="Cross-department data retention policy conflict between Evaluation and Content archives",
        description="Evaluation compliance guidelines require 7-year storage while Content purges drafts after 180 days.",
        department="Evaluation",
        reporter_id="emp-10",
        assigned_agent_id="emp-04",
        priority="Critical",
        status="Escalated",
        created_at=_ago(days=12),
        updated_at=_ago(hours=5),
        due_at=_ago(days=1),
        escalation_level="Manager",
        escalation_reason="Auto-escalated to Manager after reaching 7 active rejections within 14 days.",
        escalated_at=_ago(hours=5),
        flagged_for_team_lead=True,
    )
    t3.rejections = [
        RejectionRecordModel(id=f"rej-1028-{i}", agent_id="emp-07", reason="Requires cross-department Management policy alignment.", rejected_at=_ago(days=12 - i))
        for i in range(1, 8)
    ]

    t4 = TicketModel(
        id="MRD-1019",
        title="Standardize PDF/A archival metadata headers for quarterly audit exports",
        description="Audit export bundles omit custom department codes required by external archival verifier.",
        department="Development",
        reporter_id="emp-11",
        assigned_agent_id="emp-07",
        priority="Medium",
        status="In Progress",
        created_at=_ago(days=27),
        updated_at=_ago(days=1),
        due_at=_ahead(days=2),
        escalation_level="None",
        flagged_for_team_lead=False,
    )
    t4.rejections = [
        RejectionRecordModel(id="rej-1019-1", agent_id="emp-08", reason="Export serializer is in Core Applications.", rejected_at=_ago(days=25)),
        RejectionRecordModel(id="rej-1019-2", agent_id="emp-12", reason="Not an editorial template task.", rejected_at=_ago(days=22)),
        RejectionRecordModel(id="rej-1019-3", agent_id="emp-13", reason="Outside Service Desk support boundaries.", rejected_at=_ago(days=19)),
        RejectionRecordModel(id="rej-1019-4", agent_id="emp-02", reason="Escalated to Development after confirming schema error.", rejected_at=_ago(days=16)),
        RejectionRecordModel(id="rej-1019-5", agent_id="emp-06", reason="Re-routed to Core Applications backlog.", rejected_at=_ago(days=6)),
        RejectionRecordModel(id="rej-1019-6", agent_id="emp-10", reason="Spec clarified; returning to Development.", rejected_at=_ago(days=3)),
    ]

    db.add_all([t1, t2, t3, t4])
    db.add(
        AuditLogModel(
            id="aud-seed-1",
            actor_id="emp-06",
            action="Database Initialized",
            category="System",
            target_id="MRD-SYSTEM",
            summary="Initialized Meridian Desk SQLite database with default operational seed data.",
            timestamp=_ago(hours=1),
        )
    )
    db.commit()
