
"""Interview scheduling: invitations, responses, completion and outcomes."""
from datetime import datetime, timedelta

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.dependencies import get_current_user, require_freelancer, require_manager
from app.database.connection import get_db
from app.models import (
    Interview,
    InterviewOutcome,
    InterviewStatus,
    Project,
    Shortlist,
    ShortlistStatus,
    User,
    UserRole,
)
from app.schemas.interview import InterviewCreate, InterviewOutcomeIn, InterviewRespond
from app.services.notification_service import notify
from app.utils.serializers import interview_out

router = APIRouter(prefix="/interviews", tags=["Interviews"])

ACTIVE = (InterviewStatus.pending, InterviewStatus.accepted)


def _end(i: Interview) -> datetime:
    return i.scheduled_start + timedelta(minutes=i.duration_minutes)


def _find_conflict(
    db: Session,
    *,
    start: datetime,
    minutes: int,
    freelancer_id: int | None = None,
    manager_id: int | None = None,
    statuses=ACTIVE,
    exclude_id: int | None = None,
) -> Interview | None:
    end = start + timedelta(minutes=minutes)

    stmt = select(Interview).where(Interview.status.in_(statuses))

    if freelancer_id is not None:
        stmt = stmt.where(Interview.freelancer_id == freelancer_id)

    if manager_id is not None:
        stmt = stmt.where(Interview.manager_id == manager_id)

    for other in db.scalars(stmt):
        if exclude_id and other.id == exclude_id:
            continue

        if start < _end(other) and end > other.scheduled_start:
            return other

    return None


def _get(db: Session, interview_id: int) -> Interview:
    interview = db.get(Interview, interview_id)

    if not interview:
        raise HTTPException(
            status.HTTP_404_NOT_FOUND,
            "Interview not found"
        )

    return interview


@router.post("", status_code=status.HTTP_201_CREATED)
def create_interview(
    payload: InterviewCreate,
    db: Session = Depends(get_db),
    manager: User = Depends(require_manager),
):
    project = db.get(Project, payload.project_id)

    if not project or project.manager_id != manager.id:
        raise HTTPException(
            status.HTTP_404_NOT_FOUND,
            "Project not found"
        )

    row = db.scalar(
        select(Shortlist).where(
            Shortlist.project_id == project.id,
            Shortlist.freelancer_id == payload.freelancer_id
        )
    )

    if not row:
        raise HTTPException(
            status.HTTP_400_BAD_REQUEST,
            "Shortlist this freelancer for the project before scheduling an interview"
        )

    # Allow approved freelancers, but prevent interviews with rejected freelancers.
    if row.status == ShortlistStatus.rejected:
        raise HTTPException(
            status.HTTP_400_BAD_REQUEST,
            "This freelancer has been rejected for the project"
        )

    if payload.scheduled_start < datetime.now() - timedelta(minutes=5):
        raise HTTPException(
            status.HTTP_400_BAD_REQUEST,
            "The interview time must be in the future"
        )

    clash = _find_conflict(
        db,
        start=payload.scheduled_start,
        minutes=payload.duration_minutes,
        manager_id=manager.id
    )

    if clash:
        raise HTTPException(
            status.HTTP_409_CONFLICT,
            f"You already have an interview at {clash.scheduled_start:%d %b %Y %H:%M}. Pick a different time."
        )

    clash = _find_conflict(
        db,
        start=payload.scheduled_start,
        minutes=payload.duration_minutes,
        freelancer_id=payload.freelancer_id
    )

    if clash:
        raise HTTPException(
            status.HTTP_409_CONFLICT,
            "This freelancer already has an interview that overlaps that time. Pick a different time."
        )

    if payload.meeting_link and not payload.meeting_link.startswith(("http://", "https://")):
        raise HTTPException(
            status.HTTP_422_UNPROCESSABLE_ENTITY,
            "Meeting link must start with http:// or https://"
        )

    interview = Interview(
        manager_id=manager.id,
        **payload.model_dump()
    )

    db.add(interview)
    row.status = ShortlistStatus.interviewing

    db.flush()

    notify(
        db,
        interview.freelancer.user_id,
        "Interview invitation",
        f"{manager.full_name} invited you to an interview for “{project.title}” on {payload.scheduled_start:%d %b %Y at %H:%M}."
    )

    db.commit()
    db.refresh(interview)

    return interview_out(interview)


@router.get("")
def list_interviews(
    status_filter: InterviewStatus | None = Query(None, alias="status"),
    project_id: int | None = None,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    stmt = select(Interview).order_by(Interview.scheduled_start)

    if user.role == UserRole.manager:
        stmt = stmt.where(Interview.manager_id == user.id)
    else:
        stmt = stmt.where(
            Interview.freelancer_id == user.freelancer_profile.id
        )

    if status_filter:
        stmt = stmt.where(Interview.status == status_filter)

    if project_id:
        stmt = stmt.where(Interview.project_id == project_id)

    return [interview_out(i) for i in db.scalars(stmt)]


@router.post("/{interview_id}/respond")
def respond(
    interview_id: int,
    payload: InterviewRespond,
    db: Session = Depends(get_db),
    user: User = Depends(require_freelancer),
):
    interview = _get(db, interview_id)

    if interview.freelancer_id != user.freelancer_profile.id:
        raise HTTPException(
            status.HTTP_404_NOT_FOUND,
            "Interview not found"
        )

    if interview.status != InterviewStatus.pending:
        raise HTTPException(
            status.HTTP_409_CONFLICT,
            f"This invitation was already {interview.status.value}"
        )

    if payload.action == "accept":
        clash = _find_conflict(
            db,
            start=interview.scheduled_start,
            minutes=interview.duration_minutes,
            freelancer_id=interview.freelancer_id,
            statuses=(InterviewStatus.accepted,),
            exclude_id=interview.id
        )

        if clash:
            raise HTTPException(
                status.HTTP_409_CONFLICT,
                "You have already accepted another interview at an overlapping time"
            )

        interview.status = InterviewStatus.accepted

    else:
        interview.status = InterviewStatus.declined

        row = db.scalar(
            select(Shortlist).where(
                Shortlist.project_id == interview.project_id,
                Shortlist.freelancer_id == interview.freelancer_id
            )
        )

        if row and row.status == ShortlistStatus.interviewing:
            row.status = ShortlistStatus.shortlisted

    notify(
        db,
        interview.manager_id,
        f"Interview {interview.status.value}",
        f"{user.full_name} {interview.status.value} the interview for “{interview.project.title}”."
    )

    db.commit()
    db.refresh(interview)

    return interview_out(interview)


def _manager_interview(
    db: Session,
    interview_id: int,
    manager: User
) -> Interview:
    interview = _get(db, interview_id)

    if interview.manager_id != manager.id:
        raise HTTPException(
            status.HTTP_404_NOT_FOUND,
            "Interview not found"
        )

    return interview


@router.post("/{interview_id}/complete")
def complete(
    interview_id: int,
    db: Session = Depends(get_db),
    manager: User = Depends(require_manager),
):
    interview = _manager_interview(db, interview_id, manager)

    if interview.status != InterviewStatus.accepted:
        raise HTTPException(
            status.HTTP_409_CONFLICT,
            "Only accepted interviews can be marked as completed"
        )

    interview.status = InterviewStatus.completed

    db.commit()
    db.refresh(interview)

    return interview_out(interview)


@router.post("/{interview_id}/cancel")
def cancel(
    interview_id: int,
    db: Session = Depends(get_db),
    manager: User = Depends(require_manager),
):
    interview = _manager_interview(db, interview_id, manager)

    if interview.status not in ACTIVE:
        raise HTTPException(
            status.HTTP_409_CONFLICT,
            "Only pending or accepted interviews can be cancelled"
        )

    interview.status = InterviewStatus.cancelled

    row = db.scalar(
        select(Shortlist).where(
            Shortlist.project_id == interview.project_id,
            Shortlist.freelancer_id == interview.freelancer_id
        )
    )

    if row and row.status == ShortlistStatus.interviewing:
        row.status = ShortlistStatus.shortlisted

    notify(
        db,
        interview.freelancer.user_id,
        "Interview cancelled",
        f"The interview for “{interview.project.title}” was cancelled."
    )

    db.commit()
    db.refresh(interview)

    return interview_out(interview)


@router.post("/{interview_id}/outcome")
def record_outcome(
    interview_id: int,
    payload: InterviewOutcomeIn,
    db: Session = Depends(get_db),
    manager: User = Depends(require_manager),
):
    interview = _manager_interview(db, interview_id, manager)

    if interview.status != InterviewStatus.completed:
        raise HTTPException(
            status.HTTP_409_CONFLICT,
            "Mark the interview as completed before recording an outcome"
        )

    interview.outcome = payload.outcome
    interview.outcome_notes = payload.notes

    row = db.scalar(
        select(Shortlist).where(
            Shortlist.project_id == interview.project_id,
            Shortlist.freelancer_id == interview.freelancer_id
        )
    )

    if row:
        row.status = (
            ShortlistStatus.approved
            if payload.outcome == InterviewOutcome.approved
            else ShortlistStatus.rejected
        )

    notify(
        db,
        interview.freelancer.user_id,
        f"Interview outcome: {payload.outcome.value}",
        f"You were {payload.outcome.value} for “{interview.project.title}”."
    )

    db.commit()
    db.refresh(interview)

    return interview_out(interview)
