"""AI project planner: natural language -> validated requirements -> Python matching + team optimisation."""
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.core.dependencies import require_manager
from app.database.connection import get_db
from app.models import User
from app.routes.freelancers import profile_query
from app.schemas.planner import AnalyzeRequest, AnalyzeResponse, MatchRequest, MatchResponse
from app.services import cost_service, matching_service, optimization_service
from app.services.ai_service import AIProviderError, get_ai_service

router = APIRouter(prefix="/planner", tags=["AI Project Planner"])


@router.post("/analyze", response_model=AnalyzeResponse)
def analyze_requirements(payload: AnalyzeRequest, _: User = Depends(require_manager)):
    """Step 1-5: send text to the AI, validate the JSON it returns, and report anything that is missing."""
    try:
        return get_ai_service().analyze(payload.text)
    except AIProviderError as exc:
        raise HTTPException(status.HTTP_502_BAD_GATEWAY, f"The AI service is unavailable: {exc}") from exc


def run_match(db: Session, request: MatchRequest, profiles=None) -> dict:
    req = request.requirements.model_dump()
    profiles = profiles if profiles is not None else list(db.scalars(profile_query()).unique())
    ranked = matching_service.rank_freelancers(profiles, req, request.weights)
    teams = optimization_service.build_team_options(ranked, req)
    return {"req": req, "ranked": ranked, "teams": teams}


@router.post("/match", response_model=MatchResponse)
def match(payload: MatchRequest, db: Session = Depends(get_db), _: User = Depends(require_manager)):
    """Step 6-9: deterministic matching engine. SQL is only ever issued by this backend, never by the AI."""
    result = run_match(db, payload)
    req, ranked, teams = result["req"], result["ranked"], result["teams"]

    summary = source = None
    if payload.include_ai_summary:
        facts = {
            "requirements": {k: req[k] for k in ("required_skills", "team_size", "duration_months", "hours_per_day", "minimum_experience", "budget")},
            "candidates_found": len(ranked),
            "top_freelancer": {k: ranked[0][k] for k in ("name", "score", "years_experience", "hourly_rate", "estimated_cost")} if ranked else None,
            "best_team": {k: teams[0][k] for k in ("label", "match_type", "total_cost", "budget", "budget_remaining",
                                                    "budget_exceeded_by", "within_budget", "unmet_requirements")}
                         | {"members": [m["name"] for m in teams[0]["members"]]} if teams else None,
        }
        summary, source = get_ai_service().explain(facts)

    return MatchResponse(
        requirements=payload.requirements,
        freelancers=ranked[: payload.max_freelancers],
        teams=teams,
        weights_used={k: round(v, 3) for k, v in matching_service.normalise_weights(payload.weights).items()},
        assumptions=cost_service.cost_assumptions(req["duration_months"], req["hours_per_day"], req["team_size"]),
        summary=summary, summary_source=source, total_candidates=len(ranked),
    )
