"""Transparent weighted matching engine (pure Python, no AI involved).

Per-freelancer score (0-100) = weighted sum of five 0-100 sub-scores:
  skills, experience, availability, budget suitability, working-hours suitability.
Weights come from settings (env) and may be overridden per request.
"""
from datetime import date, timedelta

from app.core.config import settings
from app.models.freelancer import FreelancerProfile
from app.services import cost_service
from app.utils.skills import normalize_skill, skill_key

DEFAULT_WEIGHTS = {
    "skills": settings.WEIGHT_SKILLS,
    "experience": settings.WEIGHT_EXPERIENCE,
    "availability": settings.WEIGHT_AVAILABILITY,
    "budget": settings.WEIGHT_BUDGET,
    "hours": settings.WEIGHT_HOURS,
}


def normalise_weights(overrides: dict | None = None) -> dict[str, float]:
    weights = dict(DEFAULT_WEIGHTS)
    if overrides:
        for key, value in overrides.items():
            if key in weights and value is not None and value >= 0:
                weights[key] = float(value)
    total = sum(weights.values())
    if total <= 0:
        return dict(DEFAULT_WEIGHTS)
    return {k: v / total for k, v in weights.items()}


def project_window(start: date | None, duration_months: float) -> tuple[date, date]:
    start = start or date.today()
    days = max(1, round(float(duration_months) * 30.44))
    return start, start + timedelta(days=days - 1)


def availability_coverage(windows, start: date, end: date) -> float:
    """Fraction (0-1) of the project's calendar days covered by the freelancer's availability windows."""
    total_days = (end - start).days + 1
    clipped = []
    for w in windows:
        s, e = max(w.start_date, start), min(w.end_date, end)
        if s <= e:
            clipped.append((s, e))
    clipped.sort()
    covered, cursor = 0, None
    for s, e in clipped:  # merge overlapping windows so days are not double counted
        if cursor is None or s > cursor:
            covered += (e - s).days + 1
            cursor = e
        elif e > cursor:
            covered += (e - cursor).days
            cursor = e
    return min(1.0, covered / total_days)


def evaluate_freelancer(profile: FreelancerProfile, req: dict, weights: dict[str, float]) -> dict:
    """Score one freelancer against validated requirements. `req` keys: required_skills, team_size,
    duration_months, hours_per_day, minimum_experience, budget, start_date."""
    required = [normalize_skill(s) for s in req["required_skills"]]
    required_keys = {skill_key(s): s for s in required}
    owned = profile.skills
    owned_keys = {skill_key(s) for s in owned}
    matched = [name for key, name in required_keys.items() if key in owned_keys]
    missing = [name for key, name in required_keys.items() if key not in owned_keys]

    experience = float(profile.years_experience)
    min_exp = float(req.get("minimum_experience") or 0)
    rate = float(profile.hourly_rate)
    daily_hours = float(profile.daily_hours)
    hours_needed = float(req["hours_per_day"])
    days = cost_service.working_days(req["duration_months"])
    cost = cost_service.individual_cost(rate, hours_needed, days)
    start, end = project_window(req.get("start_date"), req["duration_months"])
    coverage = availability_coverage(profile.availability, start, end)

    budget = req.get("budget")
    per_head_budget = (float(budget) / max(1, int(req["team_size"]))) if budget else None

    skills_score = 100.0 if not required_keys else 100.0 * len(matched) / len(required_keys)
    experience_score = 100.0 if min_exp <= 0 else min(1.0, experience / min_exp) * 100.0
    availability_score = coverage * 100.0
    hours_score = min(1.0, daily_hours / hours_needed) * 100.0 if hours_needed > 0 else 100.0
    budget_score = 100.0 if per_head_budget is None or cost <= per_head_budget else max(0.0, per_head_budget / cost * 100.0)

    sub = {"skills": skills_score, "experience": experience_score, "availability": availability_score,
           "budget": budget_score, "hours": hours_score}
    total = round(sum(sub[k] * weights[k] for k in sub), 1)

    meets_exp = experience >= min_exp
    meets_hours = daily_hours >= hours_needed
    fully_available = coverage >= 0.999
    ideal = bool(matched or not required_keys) and not missing and meets_exp and meets_hours and fully_available

    reasons = []
    if required_keys:
        reasons.append(f"Skills: matches {len(matched)} of {len(required_keys)} required ({', '.join(matched) or 'none'})."
                       + (f" Missing: {', '.join(missing)}." if missing else ""))
    reasons.append(f"Experience: {experience:g} yrs" + (f" vs {min_exp:g} yrs required — {'meets' if meets_exp else 'below'} the minimum." if min_exp > 0 else " (no minimum set)."))
    reasons.append(f"Availability: covers {coverage * 100:.0f}% of the project window ({start:%d %b %Y} to {end:%d %b %Y}).")
    reasons.append(f"Working hours: offers up to {daily_hours:g} h/day vs {hours_needed:g} h/day needed — {'fine' if meets_hours else 'shortfall'}.")
    if per_head_budget is not None:
        reasons.append(f"Budget: estimated cost ₹{cost:,.0f} vs an even per-person share of ₹{per_head_budget:,.0f}.")
    else:
        reasons.append(f"Budget: no budget set; estimated cost ₹{cost:,.0f}.")

    return {
        "freelancer_id": profile.id,
        "name": profile.user.full_name,
        "headline": profile.headline,
        "bio": profile.bio,
        "skills": owned,
        "matched_skills": matched,
        "missing_skills": missing,
        "years_experience": experience,
        "hourly_rate": rate,
        "daily_hours": daily_hours,
        "github_url": profile.github_url,
        "portfolio_url": profile.portfolio_url,
        "is_demo": profile.is_demo,
        "availability_coverage_pct": round(coverage * 100, 1),
        "availability_windows": [{"start_date": w.start_date, "end_date": w.end_date, "note": w.note} for w in profile.availability],
        "working_days": days,
        "estimated_cost": cost,
        "score": total,
        "score_breakdown": {k: {"score": round(sub[k], 1), "weight": round(weights[k], 3), "contribution": round(sub[k] * weights[k], 1)} for k in sub},
        "meets_min_experience": meets_exp,
        "meets_hours": meets_hours,
        "fully_available": fully_available,
        "match_type": "ideal" if ideal else "partial",
        "explanations": reasons,
    }


def rank_freelancers(profiles: list[FreelancerProfile], req: dict, weight_overrides: dict | None = None,
                     limit: int | None = None) -> list[dict]:
    """Rank all profiles. Freelancers sharing none of the required skills are excluded."""
    weights = normalise_weights(weight_overrides)
    results = [evaluate_freelancer(p, req, weights) for p in profiles]
    if req["required_skills"]:
        results = [r for r in results if r["matched_skills"]]
    results.sort(key=lambda r: (r["match_type"] != "ideal", -r["score"], r["estimated_cost"]))
    return results[:limit] if limit else results
