"""Manager-facing freelancer discovery."""
from datetime import date

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session, selectinload

from app.core.dependencies import get_current_user, require_manager
from app.database.connection import get_db
from app.models import FreelancerProfile, FreelancerSkill, Skill, User
from app.schemas.freelancer import FreelancerOut
from app.services.matching_service import availability_coverage
from app.utils.serializers import freelancer_out
from app.utils.skills import normalize_skill

router = APIRouter(tags=["Freelancer discovery"])


def profile_query():
    return select(FreelancerProfile).options(
        selectinload(FreelancerProfile.user),
        selectinload(FreelancerProfile.skill_links).selectinload(FreelancerSkill.skill),
        selectinload(FreelancerProfile.availability),
    )


@router.get("/skills", response_model=list[str])
def list_skills(db: Session = Depends(get_db), _: User = Depends(get_current_user)):
    return list(db.scalars(select(Skill.name).order_by(Skill.name)))


@router.get("/freelancers", response_model=list[FreelancerOut])
def search_freelancers(
    q: str | None = Query(None, max_length=100, description="Matches name, headline or bio"),
    skills: list[str] = Query(default=[], description="Repeat for several skills; freelancer must have all"),
    min_experience: float | None = Query(None, ge=0),
    max_rate: float | None = Query(None, ge=0),
    min_daily_hours: float | None = Query(None, ge=0),
    available_from: date | None = None,
    available_to: date | None = None,
    sort: str = Query("experience", pattern="^(experience|rate_asc|rate_desc|name)$"),
    limit: int = Query(50, ge=1, le=200),
    offset: int = Query(0, ge=0),
    db: Session = Depends(get_db),
    _: User = Depends(require_manager),
):
    stmt = profile_query().join(FreelancerProfile.user)
    if q:
        like = f"%{q.strip()}%"
        stmt = stmt.where((User.full_name.like(like)) | (FreelancerProfile.headline.like(like)) | (FreelancerProfile.bio.like(like)))
    if min_experience is not None:
        stmt = stmt.where(FreelancerProfile.years_experience >= min_experience)
    if max_rate is not None:
        stmt = stmt.where(FreelancerProfile.hourly_rate <= max_rate)
    if min_daily_hours is not None:
        stmt = stmt.where(FreelancerProfile.daily_hours >= min_daily_hours)
    for name in {normalize_skill(s) for s in skills if s.strip()}:
        has_skill = select(FreelancerSkill.id).join(Skill).where(
            FreelancerSkill.freelancer_id == FreelancerProfile.id, func.lower(Skill.name) == name.lower()).exists()
        stmt = stmt.where(has_skill)
    order = {"experience": FreelancerProfile.years_experience.desc(), "rate_asc": FreelancerProfile.hourly_rate.asc(),
             "rate_desc": FreelancerProfile.hourly_rate.desc(), "name": User.full_name.asc()}[sort]
    profiles = list(db.scalars(stmt.order_by(order, FreelancerProfile.id).limit(limit).offset(offset)).unique())
    if available_from or available_to:
        start = available_from or available_to
        end = available_to or available_from
        if end < start:
            raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, "available_to must not be before available_from")
        profiles = [p for p in profiles if availability_coverage(p.availability, start, end) >= 0.999]
    return [freelancer_out(p) for p in profiles]


@router.get("/freelancers/{freelancer_id}", response_model=FreelancerOut)
def get_freelancer(freelancer_id: int, db: Session = Depends(get_db), _: User = Depends(require_manager)):
    profile = db.scalar(profile_query().where(FreelancerProfile.id == freelancer_id))
    if not profile:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Freelancer not found")
    return freelancer_out(profile)
