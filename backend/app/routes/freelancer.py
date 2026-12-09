"""Endpoints used by freelancers to manage their own profile, skills and availability."""
from datetime import datetime

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.dependencies import get_my_profile
from app.database.connection import get_db
from app.models import (Availability, FreelancerProfile, FreelancerSkill, Interview, InterviewStatus, Shortlist, Skill)
from app.schemas.freelancer import AvailabilityIn, FreelancerOut, ProfileUpdate, SkillIn
from app.utils.serializers import freelancer_out, interview_out
from app.utils.skills import normalize_skill

router = APIRouter(prefix="/freelancer/me", tags=["Freelancer (self)"])


@router.get("/profile", response_model=FreelancerOut)
def get_profile(profile: FreelancerProfile = Depends(get_my_profile)):
    return freelancer_out(profile)


@router.put("/profile", response_model=FreelancerOut)
def update_profile(payload: ProfileUpdate, profile: FreelancerProfile = Depends(get_my_profile), db: Session = Depends(get_db)):
    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(profile, field, value)
    db.commit()
    db.refresh(profile)
    return freelancer_out(profile)


@router.put("/skills", response_model=FreelancerOut)
def replace_skills(skills: list[SkillIn], profile: FreelancerProfile = Depends(get_my_profile), db: Session = Depends(get_db)):
    if len(skills) > 40:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, "A maximum of 40 skills is allowed")
    wanted: dict[str, int] = {}
    for item in skills:
        name = normalize_skill(item.name)
        if name:
            wanted[name] = item.proficiency
    profile.skill_links.clear()
    db.flush()
    for name, proficiency in wanted.items():
        skill = db.scalar(select(Skill).where(Skill.name == name))
        if not skill:
            skill = Skill(name=name)
            db.add(skill)
            db.flush()
        profile.skill_links.append(FreelancerSkill(skill_id=skill.id, proficiency=proficiency))
    db.commit()
    db.refresh(profile)
    return freelancer_out(profile)


@router.post("/availability", response_model=FreelancerOut, status_code=status.HTTP_201_CREATED)
def add_availability(payload: AvailabilityIn, profile: FreelancerProfile = Depends(get_my_profile), db: Session = Depends(get_db)):
    for existing in profile.availability:
        if payload.start_date <= existing.end_date and payload.end_date >= existing.start_date:
            raise HTTPException(status.HTTP_409_CONFLICT, "This window overlaps one you already added. Remove or edit that one first.")
    profile.availability.append(Availability(**payload.model_dump()))
    db.commit()
    db.refresh(profile)
    return freelancer_out(profile)


@router.delete("/availability/{availability_id}", response_model=FreelancerOut)
def delete_availability(availability_id: int, profile: FreelancerProfile = Depends(get_my_profile), db: Session = Depends(get_db)):
    window = next((a for a in profile.availability if a.id == availability_id), None)
    if not window:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Availability window not found")
    profile.availability.remove(window)
    db.commit()
    db.refresh(profile)
    return freelancer_out(profile)


@router.get("/projects")
def my_project_status(profile: FreelancerProfile = Depends(get_my_profile), db: Session = Depends(get_db)):
    """Projects that have shortlisted or selected this freelancer, with the current selection status."""
    rows = db.scalars(select(Shortlist).where(Shortlist.freelancer_id == profile.id).order_by(Shortlist.created_at.desc())).all()
    out = []
    for row in rows:
        project = row.project
        req = project.requirement
        out.append({
            "project_id": project.id, "project_title": project.title, "manager_name": project.manager.full_name,
            "company": project.manager.company, "status": row.status,
            "skills": req.required_skills if req else [], "duration_months": float(req.duration_months) if req else None,
            "hours_per_day": float(req.hours_per_day) if req else None, "created_at": row.created_at,
        })
    return out


@router.get("/overview")
def overview(profile: FreelancerProfile = Depends(get_my_profile), db: Session = Depends(get_db)):
    interviews = db.scalars(select(Interview).where(Interview.freelancer_id == profile.id)).all()
    now = datetime.now()
    shortlists = db.scalars(select(Shortlist).where(Shortlist.freelancer_id == profile.id)).all()
    upcoming = sorted((i for i in interviews if i.status == InterviewStatus.accepted and i.scheduled_start >= now),
                      key=lambda i: i.scheduled_start)
    return {
        "profile": freelancer_out(profile),
        "pending_invitations": sum(1 for i in interviews if i.status == InterviewStatus.pending),
        "upcoming_interviews": [interview_out(i) for i in upcoming[:5]],
        "shortlisted_count": sum(1 for s in shortlists if s.status.value in ("shortlisted", "interviewing")),
        "selected_count": sum(1 for s in shortlists if s.status.value == "approved"),
        "total_interviews": len(interviews),
    }
