"""Helpers that turn ORM objects into API-friendly dicts."""
from app.models import FreelancerProfile, Interview, Project, Shortlist, TeamRecommendation


def profile_completeness(p: FreelancerProfile) -> int:
    checks = [bool(p.headline), bool(p.bio), float(p.years_experience) > 0, float(p.hourly_rate) > 0,
              len(p.skill_links) > 0, len(p.availability) > 0, bool(p.github_url or p.portfolio_url)]
    return round(100 * sum(checks) / len(checks))


def freelancer_out(p: FreelancerProfile) -> dict:
    return {
        "id": p.id, "name": p.user.full_name, "headline": p.headline, "bio": p.bio,
        "skills": sorted(({"name": l.skill.name, "proficiency": l.proficiency} for l in p.skill_links), key=lambda s: s["name"]),
        "years_experience": float(p.years_experience), "hourly_rate": float(p.hourly_rate),
        "daily_hours": float(p.daily_hours), "portfolio_url": p.portfolio_url, "github_url": p.github_url,
        "is_demo": p.is_demo,
        "availability": [{"id": a.id, "start_date": a.start_date, "end_date": a.end_date, "note": a.note} for a in p.availability],
        "profile_completeness": profile_completeness(p),
    }


def requirement_out(project: Project) -> dict | None:
    r = project.requirement
    if not r:
        return None
    return {
        "required_skills": r.required_skills, "team_size": r.team_size, "duration_months": float(r.duration_months),
        "hours_per_day": float(r.hours_per_day), "minimum_experience": float(r.minimum_experience),
        "budget": float(r.budget) if r.budget is not None else None, "start_date": r.start_date,
        "additional_requirements": r.additional_requirements or [], "raw_text": r.raw_text or "",
    }


def project_out(project: Project) -> dict:
    approved = next((t for t in project.teams if t.status.value == "approved"), None)
    return {
        "id": project.id, "title": project.title, "description": project.description, "status": project.status,
        "created_at": project.created_at, "requirements": requirement_out(project),
        "shortlist_count": len(project.shortlist), "interview_count": len(project.interviews),
        "approved_team_cost": float(approved.total_cost) if approved else None,
    }


def shortlist_out(s: Shortlist) -> dict:
    return {"id": s.id, "project_id": s.project_id, "project_title": s.project.title, "status": s.status,
            "match_score": float(s.match_score) if s.match_score is not None else None,
            "created_at": s.created_at, "freelancer": freelancer_out(s.freelancer)}


def team_out(t: TeamRecommendation) -> dict:
    return {
        "id": t.id, "project_id": t.project_id, "label": t.label, "status": t.status,
        "total_cost": float(t.total_cost), "budget_remaining": float(t.budget_remaining) if t.budget_remaining is not None else None,
        "team_score": float(t.team_score), "match_type": t.match_type, "unmet_requirements": t.unmet_requirements or [],
        "created_at": t.created_at,
        "members": [{"freelancer_id": m.freelancer_id, "name": m.freelancer.user.full_name, "estimated_cost": float(m.estimated_cost),
                     "match_score": float(m.match_score), "hourly_rate": float(m.freelancer.hourly_rate),
                     "years_experience": float(m.freelancer.years_experience), "skills": m.freelancer.skills} for m in t.members],
    }


def interview_out(i: Interview) -> dict:
    return {
        "id": i.id, "project_id": i.project_id, "project_title": i.project.title,
        "freelancer_id": i.freelancer_id, "freelancer_name": i.freelancer.user.full_name,
        "freelancer_headline": i.freelancer.headline,
        "manager_id": i.manager_id, "manager_name": i.manager.full_name, "company": i.manager.company,
        "scheduled_start": i.scheduled_start, "duration_minutes": i.duration_minutes,
        "meeting_type": i.meeting_type, "meeting_link": i.meeting_link, "notes": i.notes,
        "status": i.status, "outcome": i.outcome, "outcome_notes": i.outcome_notes, "created_at": i.created_at,
    }
