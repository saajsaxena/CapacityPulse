"""Projects, saved requirements, shortlists and team recommendations (manager only)."""
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.dependencies import require_manager
from app.database.connection import get_db
from app.models import (FreelancerProfile, Project, ProjectRequirement, ProjectStatus, Shortlist, ShortlistStatus,
                        TeamMember, TeamRecommendation, TeamStatus, User)
from app.routes.freelancers import profile_query
from app.schemas.planner import RequirementsIn
from app.schemas.project import ProjectCreate, ProjectOut, ProjectUpdate, ShortlistAdd, TeamSave
from app.services import matching_service, optimization_service
from app.services.notification_service import notify
from app.utils.serializers import project_out, shortlist_out, team_out

router = APIRouter(tags=["Projects"])


def owned_project(db: Session, project_id: int, manager: User) -> Project:
    project = db.get(Project, project_id)
    # 404 (not 403) for other managers' projects so project ids cannot be probed.
    if not project or project.manager_id != manager.id:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Project not found")
    return project


def _apply_requirements(project: Project, req: RequirementsIn) -> None:
    data = req.model_dump()
    if project.requirement:
        for key, value in data.items():
            setattr(project.requirement, key, value)
    else:
        project.requirement = ProjectRequirement(**data)


@router.get("/projects", response_model=list[ProjectOut])
def list_projects(db: Session = Depends(get_db), manager: User = Depends(require_manager)):
    projects = db.scalars(select(Project).where(Project.manager_id == manager.id).order_by(Project.created_at.desc())).all()
    return [project_out(p) for p in projects]


@router.post("/projects", response_model=ProjectOut, status_code=status.HTTP_201_CREATED)
def create_project(payload: ProjectCreate, db: Session = Depends(get_db), manager: User = Depends(require_manager)):
    project = Project(manager_id=manager.id, title=payload.title.strip(), description=payload.description,
                      status=ProjectStatus.active if payload.requirements else ProjectStatus.draft)
    if payload.requirements:
        _apply_requirements(project, payload.requirements)
    db.add(project)
    db.commit()
    db.refresh(project)
    return project_out(project)


@router.get("/projects/{project_id}", response_model=ProjectOut)
def get_project(project_id: int, db: Session = Depends(get_db), manager: User = Depends(require_manager)):
    return project_out(owned_project(db, project_id, manager))


@router.put("/projects/{project_id}", response_model=ProjectOut)
def update_project(project_id: int, payload: ProjectUpdate, db: Session = Depends(get_db), manager: User = Depends(require_manager)):
    project = owned_project(db, project_id, manager)
    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(project, field, value)
    db.commit()
    db.refresh(project)
    return project_out(project)


@router.put("/projects/{project_id}/requirements", response_model=ProjectOut)
def save_requirements(project_id: int, payload: RequirementsIn, db: Session = Depends(get_db), manager: User = Depends(require_manager)):
    project = owned_project(db, project_id, manager)
    _apply_requirements(project, payload)
    if project.status == ProjectStatus.draft:
        project.status = ProjectStatus.active
    db.commit()
    db.refresh(project)
    return project_out(project)


@router.delete("/projects/{project_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_project(project_id: int, db: Session = Depends(get_db), manager: User = Depends(require_manager)):
    db.delete(owned_project(db, project_id, manager))
    db.commit()


# ------------------------------------------------------------------ shortlist
@router.get("/shortlists")
def all_shortlists(db: Session = Depends(get_db), manager: User = Depends(require_manager)):
    rows = db.scalars(select(Shortlist).join(Project).where(Project.manager_id == manager.id).order_by(Shortlist.created_at.desc())).all()
    return [shortlist_out(s) for s in rows]


@router.get("/projects/{project_id}/shortlist")
def project_shortlist(project_id: int, db: Session = Depends(get_db), manager: User = Depends(require_manager)):
    project = owned_project(db, project_id, manager)
    return [shortlist_out(s) for s in project.shortlist]


@router.post("/projects/{project_id}/shortlist", status_code=status.HTTP_201_CREATED)
def add_to_shortlist(project_id: int, payload: ShortlistAdd, db: Session = Depends(get_db), manager: User = Depends(require_manager)):
    project = owned_project(db, project_id, manager)
    freelancer = db.get(FreelancerProfile, payload.freelancer_id)
    if not freelancer:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Freelancer not found")
    if any(s.freelancer_id == freelancer.id for s in project.shortlist):
        raise HTTPException(status.HTTP_409_CONFLICT, "This freelancer is already shortlisted for the project")
    row = Shortlist(project_id=project.id, freelancer_id=freelancer.id, match_score=payload.match_score)
    db.add(row)
    notify(db, freelancer.user_id, "You were shortlisted", f"{manager.full_name} shortlisted you for “{project.title}”.")
    db.commit()
    db.refresh(row)
    return shortlist_out(row)


@router.delete("/projects/{project_id}/shortlist/{freelancer_id}", status_code=status.HTTP_204_NO_CONTENT)
def remove_from_shortlist(project_id: int, freelancer_id: int, db: Session = Depends(get_db), manager: User = Depends(require_manager)):
    project = owned_project(db, project_id, manager)
    row = next((s for s in project.shortlist if s.freelancer_id == freelancer_id), None)
    if not row:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Freelancer is not on this shortlist")
    db.delete(row)
    db.commit()


# ------------------------------------------------------------------ team recommendations
@router.get("/projects/{project_id}/teams")
def list_teams(project_id: int, db: Session = Depends(get_db), manager: User = Depends(require_manager)):
    project = owned_project(db, project_id, manager)
    return [team_out(t) for t in project.teams]


@router.post("/projects/{project_id}/teams", status_code=status.HTTP_201_CREATED)
def save_team(project_id: int, payload: TeamSave, db: Session = Depends(get_db), manager: User = Depends(require_manager)):
    """Save a team. Costs and scores are recomputed server-side from the project's saved requirements."""
    project = owned_project(db, project_id, manager)
    if not project.requirement:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Save the project requirements before saving a team")
    ids = list(dict.fromkeys(payload.freelancer_ids))
    profiles = list(db.scalars(profile_query().where(FreelancerProfile.id.in_(ids))).unique())
    if len(profiles) != len(ids):
        raise HTTPException(status.HTTP_404_NOT_FOUND, "One or more freelancers were not found")
    r = project.requirement
    req = {"required_skills": r.required_skills, "team_size": r.team_size, "duration_months": float(r.duration_months),
           "hours_per_day": float(r.hours_per_day), "minimum_experience": float(r.minimum_experience),
           "budget": float(r.budget) if r.budget is not None else None, "start_date": r.start_date}
    weights = matching_service.normalise_weights()
    evaluated = [matching_service.evaluate_freelancer(p, req, weights) for p in profiles]
    summary = optimization_service.build_team(evaluated, req)
    team = TeamRecommendation(project_id=project.id, label=payload.label, total_cost=summary["total_cost"],
                              budget_remaining=summary["budget_remaining"], team_score=summary["team_score"],
                              match_type=summary["match_type"], unmet_requirements=summary["unmet_requirements"])
    for e in evaluated:
        team.members.append(TeamMember(freelancer_id=e["freelancer_id"], estimated_cost=e["estimated_cost"], match_score=e["score"]))
    db.add(team)
    db.commit()
    db.refresh(team)
    return team_out(team)


@router.post("/projects/{project_id}/teams/{team_id}/approve")
def approve_team(project_id: int, team_id: int, db: Session = Depends(get_db), manager: User = Depends(require_manager)):
    """Final approval: marks the team approved, selects its members and notifies them."""
    project = owned_project(db, project_id, manager)
    team = next((t for t in project.teams if t.id == team_id), None)
    if not team:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Team not found")
    for other in project.teams:
        other.status = TeamStatus.approved if other.id == team.id else TeamStatus.proposed
    existing = {s.freelancer_id: s for s in project.shortlist}
    for member in team.members:
        row = existing.get(member.freelancer_id)
        if row:
            row.status = ShortlistStatus.approved
        else:
            db.add(Shortlist(project_id=project.id, freelancer_id=member.freelancer_id, status=ShortlistStatus.approved,
                             match_score=member.match_score))
        notify(db, member.freelancer.user_id, "You were selected",
               f"You have been selected for the team on “{project.title}”.")
    project.status = ProjectStatus.staffed
    db.commit()
    db.refresh(team)
    return team_out(team)


@router.delete("/projects/{project_id}/teams/{team_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_team(project_id: int, team_id: int, db: Session = Depends(get_db), manager: User = Depends(require_manager)):
    project = owned_project(db, project_id, manager)
    team = next((t for t in project.teams if t.id == team_id), None)
    if not team:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Team not found")
    if team.status == TeamStatus.approved:
        raise HTTPException(status.HTTP_409_CONFLICT, "An approved team cannot be deleted")
    db.delete(team)
    db.commit()
