from collections import Counter

from fastapi import APIRouter, Depends
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.dependencies import require_manager
from app.database.connection import get_db
from app.models import (FreelancerProfile, FreelancerSkill, Interview, Project, ProjectRequirement, Shortlist, Skill,
                        TeamRecommendation, TeamStatus, User)

router = APIRouter(prefix="/analytics", tags=["Analytics"])


@router.get("/manager")
def manager_analytics(db: Session = Depends(get_db), manager: User = Depends(require_manager)):
    projects = db.scalars(select(Project).where(Project.manager_id == manager.id)).all()
    project_ids = [p.id for p in projects]
    interviews = db.scalars(select(Interview).where(Interview.manager_id == manager.id)).all()
    shortlist = db.scalars(select(Shortlist).where(Shortlist.project_id.in_(project_ids))).all() if project_ids else []
    approved = db.scalars(select(TeamRecommendation).where(TeamRecommendation.project_id.in_(project_ids),
                                                           TeamRecommendation.status == TeamStatus.approved)).all() if project_ids else []
    budgets = {p.id: float(p.requirement.budget) for p in projects if p.requirement and p.requirement.budget}

    demanded = Counter(s for p in projects if p.requirement for s in p.requirement.required_skills)
    supply = db.execute(select(Skill.name, func.count(FreelancerSkill.id)).join(FreelancerSkill).group_by(Skill.name)
                        .order_by(func.count(FreelancerSkill.id).desc()).limit(10)).all()
    rate_row = db.execute(select(func.avg(FreelancerProfile.hourly_rate), func.min(FreelancerProfile.hourly_rate),
                                 func.max(FreelancerProfile.hourly_rate), func.count(FreelancerProfile.id))).one()
    return {
        "totals": {"projects": len(projects), "shortlisted": len(shortlist), "interviews": len(interviews),
                   "approved_teams": len(approved), "freelancers_in_pool": rate_row[3]},
        "projects_by_status": dict(Counter(p.status.value for p in projects)),
        "interviews_by_status": dict(Counter(i.status.value for i in interviews)),
        "shortlist_by_status": dict(Counter(s.status.value for s in shortlist)),
        "budget_vs_cost": [{"project": next(p.title for p in projects if p.id == t.project_id),
                            "budget": budgets.get(t.project_id), "team_cost": float(t.total_cost)} for t in approved],
        "skills_demanded": [{"skill": k, "count": v} for k, v in demanded.most_common(8)],
        "skill_supply": [{"skill": name, "count": count} for name, count in supply],
        "rates": {"average": round(float(rate_row[0] or 0), 0), "min": float(rate_row[1] or 0), "max": float(rate_row[2] or 0)},
    }
