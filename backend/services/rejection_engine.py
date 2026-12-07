from datetime import datetime, timedelta, timezone
from typing import Iterable, Tuple

from ..models import RejectionRecordModel

TEAM_LEAD_FLAG_THRESHOLD = 5
MANAGER_ESCALATION_THRESHOLD = 7
ACTIVE_WINDOW_DAYS = 14


def _ensure_utc(dt: datetime) -> datetime:
    if dt.tzinfo is None:
        return dt.replace(tzinfo=timezone.utc)
    return dt.astimezone(timezone.utc)


def split_rejections_by_window(
    rejections: Iterable[RejectionRecordModel],
    now: datetime | None = None,
) -> Tuple[list[RejectionRecordModel], list[RejectionRecordModel]]:
    """
    Separates active rejections (within 14 days) from archived rejections (>14 days)
    while preserving all historical records.
    """
    reference = _ensure_utc(now or datetime.now(timezone.utc))
    cutoff = reference - timedelta(days=ACTIVE_WINDOW_DAYS)

    active: list[RejectionRecordModel] = []
    archived: list[RejectionRecordModel] = []

    for record in rejections:
        if _ensure_utc(record.rejected_at) >= cutoff:
            active.append(record)
        else:
            archived.append(record)

    return active, archived


def evaluate_rejection_thresholds(active_count: int) -> dict:
    """
    Evaluates Team Lead (5) and Manager (7) escalation thresholds based on
    active rejections inside the rolling 14-day window.
    """
    escalate_manager = active_count >= MANAGER_ESCALATION_THRESHOLD
    flag_team_lead = active_count >= TEAM_LEAD_FLAG_THRESHOLD

    if escalate_manager:
        return {
            "status": "Escalated",
            "escalation_level": "Manager",
            "flagged_for_team_lead": True,
            "reason": f"Auto-escalated to Manager after reaching {active_count} active rejections within {ACTIVE_WINDOW_DAYS} days.",
        }

    if flag_team_lead:
        return {
            "status": "Open",
            "escalation_level": "Team Lead",
            "flagged_for_team_lead": True,
            "reason": f"Auto-flagged for Team Lead after reaching {active_count} active rejections within {ACTIVE_WINDOW_DAYS} days.",
        }

    return {
        "status": "Open",
        "escalation_level": "None",
        "flagged_for_team_lead": False,
        "reason": None,
    }
