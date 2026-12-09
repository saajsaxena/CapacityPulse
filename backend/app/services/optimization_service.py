"""Team optimisation: choose the best combinations of ranked freelancers.

team_score (0-100) = 100 * (0.40 * skill coverage + 0.35 * average member score/100 + 0.25 * budget fit)
An 'ideal' team needs: full team size, every required skill covered, every member individually ideal
and the total cost within budget (when a budget is given). Everything else is labelled 'partial'.
"""
from itertools import combinations
from math import comb

from app.services import cost_service
from app.utils.skills import normalize_skill, skill_key

MAX_COMBINATIONS = 30000
W_COVERAGE, W_SCORE, W_BUDGET = 0.40, 0.35, 0.25


def _pool_size(candidates: int, k: int) -> int:
    n = min(candidates, 16)
    while n > k and comb(n, k) > MAX_COMBINATIONS:
        n -= 1
    return n


def build_team(members: list[dict], req: dict) -> dict:
    required = {skill_key(s): normalize_skill(s) for s in req["required_skills"]}
    covered_keys = {skill_key(s) for m in members for s in m["matched_skills"]}
    covered = [name for key, name in required.items() if key in covered_keys]
    uncovered = [name for key, name in required.items() if key not in covered_keys]
    coverage = 1.0 if not required else len(covered) / len(required)

    budget = float(req["budget"]) if req.get("budget") else None
    cost = cost_service.team_cost_summary([m["estimated_cost"] for m in members], budget)
    avg_score = sum(m["score"] for m in members) / len(members)
    budget_fit = 1.0 if budget is None or cost["total_cost"] <= budget else max(0.0, budget / cost["total_cost"])
    team_score = round(100 * (W_COVERAGE * coverage + W_SCORE * avg_score / 100 + W_BUDGET * budget_fit), 1)

    unmet = []
    if len(members) < req["team_size"]:
        unmet.append(f"Only {len(members)} of {req['team_size']} requested team members could be found.")
    if uncovered:
        unmet.append(f"Skills not covered by the team: {', '.join(uncovered)}.")
    for m in members:
        if not m["meets_min_experience"]:
            unmet.append(f"{m['name']} has {m['years_experience']:g} yrs, below the {req['minimum_experience']:g} yr minimum.")
        if not m["meets_hours"]:
            unmet.append(f"{m['name']} offers only {m['daily_hours']:g} h/day (needs {req['hours_per_day']:g}).")
        if not m["fully_available"]:
            unmet.append(f"{m['name']} is available for only {m['availability_coverage_pct']:.0f}% of the project window.")
    if cost["within_budget"] is False:
        unmet.append(f"Over budget by ₹{cost['budget_exceeded_by']:,.0f}.")

    ideal = not unmet
    return {
        "label": "",
        "match_type": "ideal" if ideal else "partial",
        "members": [{k: m[k] for k in ("freelancer_id", "name", "headline", "skills", "matched_skills", "years_experience",
                                       "hourly_rate", "estimated_cost", "score", "match_type")} for m in members],
        "team_score": team_score,
        "skill_coverage_pct": round(coverage * 100, 1),
        "covered_skills": covered,
        "uncovered_skills": uncovered,
        "average_member_score": round(avg_score, 1),
        "total_experience_years": round(sum(m["years_experience"] for m in members), 1),
        "unmet_requirements": unmet,
        **cost,
    }


def build_team_options(ranked: list[dict], req: dict, max_options: int = 3) -> list[dict]:
    """Return up to `max_options` distinct team alternatives with labels."""
    if not ranked:
        return []
    k = min(int(req["team_size"]), len(ranked))
    pool = ranked[:_pool_size(len(ranked), k)]
    teams = [build_team(list(combo), req) for combo in combinations(pool, k)]
    # If fewer people exist than requested, build_team already records the shortfall.
    teams.sort(key=lambda t: (t["match_type"] != "ideal", -t["skill_coverage_pct"], -t["team_score"]))

    best = teams[0]
    tier = [t for t in teams if t["match_type"] == best["match_type"] and t["skill_coverage_pct"] == best["skill_coverage_pct"]]
    cheapest = min(tier, key=lambda t: (t["total_cost"], -t["team_score"]))
    experienced = max(tier, key=lambda t: (t["total_experience_years"], t["team_score"]))

    options, seen = [], set()
    for label, team in (("Best overall", best), ("Lowest cost", cheapest), ("Most experienced", experienced)):
        key = frozenset(m["freelancer_id"] for m in team["members"])
        if key in seen:
            continue
        seen.add(key)
        options.append({**team, "label": label})
    for team in teams:  # top up with next-best distinct teams
        if len(options) >= max_options:
            break
        key = frozenset(m["freelancer_id"] for m in team["members"])
        if key not in seen:
            seen.add(key)
            options.append({**team, "label": f"Alternative {len(options)}"})
    return options[:max_options]
