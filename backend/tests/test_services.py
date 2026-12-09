from datetime import date, timedelta
from types import SimpleNamespace

import pytest

from app.database.connection import SessionLocal
from app.models import FreelancerProfile
from app.routes.freelancers import profile_query
from app.services import cost_service, matching_service, optimization_service
from app.services.ai_service import AIProviderError, AIService, MockAIProvider
from app.utils.skills import find_skills_in_text, normalize_skill

REQ = {"required_skills": ["Python"], "team_size": 3, "duration_months": 2, "hours_per_day": 5, "minimum_experience": 2,
       "budget": 150000, "start_date": date.today()}


def test_cost_formula_and_summary():
    days = cost_service.working_days(2)
    assert days == 44
    assert cost_service.individual_cost(200, 5, days) == 44000
    within = cost_service.team_cost_summary([44000, 44000], 100000)
    assert within["budget_remaining"] == 12000 and within["within_budget"] is True
    over = cost_service.team_cost_summary([80000, 80000], 100000)
    assert over["budget_exceeded_by"] == 60000 and over["within_budget"] is False


def test_availability_coverage_merges_windows():
    today = date.today()
    windows = [SimpleNamespace(start_date=today, end_date=today + timedelta(days=9)),
               SimpleNamespace(start_date=today + timedelta(days=5), end_date=today + timedelta(days=19))]
    assert matching_service.availability_coverage(windows, today, today + timedelta(days=19)) == 1.0
    assert matching_service.availability_coverage(windows[:1], today, today + timedelta(days=19)) == 0.5
    assert matching_service.availability_coverage([], today, today + timedelta(days=5)) == 0.0


def test_skill_normalisation():
    assert normalize_skill("reactjs") == "React"
    assert normalize_skill("  postgres ") == "PostgreSQL"
    assert find_skills_in_text("React Native and Python") == ["React Native", "Python"]


def test_weights_are_configurable_and_normalised():
    w = matching_service.normalise_weights({"skills": 1, "experience": 1, "availability": 1, "budget": 1, "hours": 1})
    assert pytest.approx(sum(w.values())) == 1 and pytest.approx(w["skills"]) == 0.2
    assert pytest.approx(sum(matching_service.normalise_weights().values())) == 1


def test_matching_and_team_optimisation(seeded):
    with SessionLocal() as db:
        profiles = list(db.scalars(profile_query()).unique())
        ranked = matching_service.rank_freelancers(profiles, REQ)
        assert ranked and all("Python" in r["matched_skills"] for r in ranked)
        assert all(0 <= r["score"] <= 100 for r in ranked)
        assert all(r["explanations"] for r in ranked)
        # Freelancers without Python must be excluded, nothing is invented
        assert not any("Python" not in r["skills"] for r in ranked)
        # Harsh has only 1 year of experience: must be flagged partial
        harsh = next(r for r in ranked if r["name"] == "Harsh Vardhan")
        assert harsh["match_type"] == "partial" and not harsh["meets_min_experience"]

        teams = optimization_service.build_team_options(ranked, REQ)
        assert 1 <= len(teams) <= 3
        best = teams[0]
        assert best["match_type"] == "ideal" and len(best["members"]) == 3
        assert best["total_cost"] <= REQ["budget"] and best["budget_remaining"] == REQ["budget"] - best["total_cost"]
        assert len({frozenset(m["freelancer_id"] for m in t["members"]) for t in teams}) == len(teams)


def test_partial_team_when_budget_too_small(seeded):
    with SessionLocal() as db:
        profiles = list(db.scalars(profile_query()).unique())
        req = {**REQ, "budget": 20000}
        teams = optimization_service.build_team_options(matching_service.rank_freelancers(profiles, req), req)
        assert teams[0]["match_type"] == "partial"
        assert any("Over budget" in u for u in teams[0]["unmet_requirements"])
        assert teams[0]["budget_exceeded_by"] > 0


def test_mock_ai_extracts_example_prompt():
    svc = AIService(MockAIProvider())
    r = svc.analyze("I need 3 Python developers for a 2-month project, each working 5 hours per day. "
                    "They should have at least 2 years of experience, and my total budget is ₹1,50,000.")
    q = r.requirements
    assert (q.required_skills, q.team_size, q.duration_months, q.hours_per_day, q.minimum_experience, q.budget) == (["Python"], 3, 2, 5, 2, 150000)
    assert r.is_complete and r.provider == "mock"


def test_mock_ai_lakh_and_weeks():
    q = AIService(MockAIProvider()).analyze("Need two React and Node.js engineers for 6 weeks, 4 hours a day, budget 1.5 lakh").requirements
    assert q.team_size == 2 and q.hours_per_day == 4 and q.budget == 150000 and round(q.duration_months, 1) == 1.4
    assert set(q.required_skills) == {"React", "Node.js"}


def test_clarification_questions_for_missing_info():
    r = AIService(MockAIProvider()).analyze("I need a developer for my startup project soon")
    assert not r.is_complete and len(r.clarification_questions) >= 2


def test_ai_failure_falls_back_to_mock():
    class Broken:
        name = "openai:broken"
        def extract_requirements(self, text): raise AIProviderError("boom")
        def explain(self, payload): raise AIProviderError("boom")

    svc = AIService(Broken(), fallback=MockAIProvider())
    r = svc.analyze("I need 2 Python developers for 3 months, 4 hours per day")
    assert "fallback" in r.provider and r.warnings and r.requirements.team_size == 2
    summary, source = svc.explain({"top_freelancer": None, "best_team": None})
    assert "template" in source


def test_ai_returning_invalid_values_is_rejected_then_falls_back():
    class Wrong:
        name = "openai:wrong"
        def extract_requirements(self, text): return {"team_size": -4, "required_skills": ["Python"]}
        def explain(self, payload): return ""

    r = AIService(Wrong(), fallback=MockAIProvider()).analyze("I need 2 Python developers for 3 months, 4 hours per day")
    assert "fallback" in r.provider
