from datetime import datetime, timedelta

from tests.conftest import auth_headers

PROMPT = ("I need 3 Python developers for a 2-month project, each working 5 hours per day. "
          "They should have at least 2 years of experience, and my total budget is ₹1,50,000.")


def _requirements(client, headers):
    res = client.post("/api/planner/analyze", json={"text": PROMPT}, headers=headers)
    assert res.status_code == 200, res.text
    r = res.json()["requirements"]
    return {"required_skills": r["required_skills"], "team_size": r["team_size"], "duration_months": r["duration_months"],
            "hours_per_day": r["hours_per_day"], "minimum_experience": r["minimum_experience"], "budget": r["budget"],
            "additional_requirements": [], "raw_text": PROMPT}


def test_full_planner_workflow(client, manager_headers):
    req = _requirements(client, manager_headers)
    match = client.post("/api/planner/match", json={"requirements": req}, headers=manager_headers)
    assert match.status_code == 200, match.text
    data = match.json()
    assert data["freelancers"] and data["teams"] and data["assumptions"] and data["summary"]
    team = data["teams"][0]
    assert team["match_type"] == "ideal"

    project = client.post("/api/projects", json={"title": "Portal build", "requirements": req}, headers=manager_headers)
    assert project.status_code == 201
    pid = project.json()["id"]

    ids = [m["freelancer_id"] for m in team["members"]]
    assert client.post(f"/api/projects/{pid}/shortlist", json={"freelancer_id": ids[0], "match_score": 90}, headers=manager_headers).status_code == 201
    assert client.post(f"/api/projects/{pid}/shortlist", json={"freelancer_id": ids[0]}, headers=manager_headers).status_code == 409

    saved = client.post(f"/api/projects/{pid}/teams", json={"label": team["label"], "freelancer_ids": ids}, headers=manager_headers)
    assert saved.status_code == 201
    assert abs(saved.json()["total_cost"] - team["total_cost"]) < 0.01  # server recomputed, matches the engine

    approved = client.post(f"/api/projects/{pid}/teams/{saved.json()['id']}/approve", headers=manager_headers)
    assert approved.status_code == 200 and approved.json()["status"] == "approved"
    assert client.get(f"/api/projects/{pid}", headers=manager_headers).json()["status"] == "staffed"
    assert len(client.get(f"/api/projects/{pid}/shortlist", headers=manager_headers).json()) == 3


def test_match_validation_errors(client, manager_headers):
    bad = client.post("/api/planner/match", json={"requirements": {"required_skills": [], "duration_months": 2, "hours_per_day": 5}}, headers=manager_headers)
    assert bad.status_code == 422 and "detail" in bad.json()


def test_managers_cannot_see_each_others_projects(client, manager_headers):
    pid = client.post("/api/projects", json={"title": "Private project"}, headers=manager_headers).json()["id"]
    other = client.post("/api/auth/register", json={"email": "m2@example.com", "password": "Passw0rd!!", "full_name": "Second Manager", "role": "manager"}).json()
    other_headers = {"Authorization": f"Bearer {other['access_token']}"}
    assert client.get(f"/api/projects/{pid}", headers=other_headers).status_code == 404
    assert client.get("/api/projects", headers=other_headers).json() == []


def test_freelancer_search_filters(client, manager_headers):
    res = client.get("/api/freelancers", params={"skills": ["Python"], "min_experience": 4, "max_rate": 300}, headers=manager_headers)
    names = [f["name"] for f in res.json()]
    assert names == ["Kabir Malhotra"] or "Kabir Malhotra" in names
    assert all(f["years_experience"] >= 4 and f["hourly_rate"] <= 300 for f in res.json())
    assert "email" not in res.json()[0]


def _future(hours=48):
    return (datetime.now() + timedelta(hours=hours)).replace(minute=0, second=0, microsecond=0).isoformat()


def test_interview_lifecycle_and_conflicts(client, manager_headers):
    pid = client.get("/api/projects", headers=manager_headers).json()[0]["id"]
    fl = client.get("/api/freelancers", params={"q": "Aarav"}, headers=manager_headers).json()[0]["id"]
    other = client.get("/api/freelancers", params={"q": "Diya"}, headers=manager_headers).json()[0]["id"]
    payload = {"project_id": pid, "freelancer_id": fl, "scheduled_start": _future(), "duration_minutes": 30, "meeting_type": "Video call"}

    # must be shortlisted first
    assert client.post("/api/interviews", json=payload, headers=manager_headers).status_code == 400
    client.post(f"/api/projects/{pid}/shortlist", json={"freelancer_id": fl}, headers=manager_headers)
    client.post(f"/api/projects/{pid}/shortlist", json={"freelancer_id": other}, headers=manager_headers)

    created = client.post("/api/interviews", json=payload, headers=manager_headers)
    assert created.status_code == 201, created.text
    iid = created.json()["id"]

    # manager double-booking and freelancer double-booking are both blocked
    assert client.post("/api/interviews", json={**payload, "freelancer_id": other}, headers=manager_headers).status_code == 409
    past = client.post("/api/interviews", json={**payload, "scheduled_start": (datetime.now() - timedelta(days=1)).isoformat()}, headers=manager_headers)
    assert past.status_code == 400

    f_headers = auth_headers(client, "aarav.mehta@example.com")
    assert client.get("/api/auth/me", headers=f_headers).json()["email"] == "aarav.mehta@example.com"
    assert client.post(f"/api/interviews/{iid}/respond", json={"action": "accept"}, headers=manager_headers).status_code == 403
    mine = client.get("/api/interviews", headers=f_headers).json()
    assert len(mine) == 1 and mine[0]["status"] == "pending"
    assert client.get("/api/notifications", headers=f_headers).json()["unread"] >= 1

    # outcome before completion is blocked
    assert client.post(f"/api/interviews/{iid}/outcome", json={"outcome": "approved"}, headers=manager_headers).status_code == 409
    accepted = client.post(f"/api/interviews/{iid}/respond", json={"action": "accept"}, headers=f_headers)
    assert accepted.status_code == 200 and accepted.json()["status"] == "accepted"
    assert client.post(f"/api/interviews/{iid}/respond", json={"action": "decline"}, headers=f_headers).status_code == 409

    assert client.post(f"/api/interviews/{iid}/complete", headers=manager_headers).json()["status"] == "completed"
    done = client.post(f"/api/interviews/{iid}/outcome", json={"outcome": "approved", "notes": "Strong fit"}, headers=manager_headers)
    assert done.status_code == 200 and done.json()["outcome"] == "approved"

    statuses = {s["freelancer"]["id"]: s["status"] for s in client.get(f"/api/projects/{pid}/shortlist", headers=manager_headers).json()}
    assert statuses[fl] == "approved"
    projects = client.get("/api/freelancer/me/projects", headers=f_headers).json()
    assert projects[0]["status"] == "approved"


def test_declined_interview_frees_shortlist(client, manager_headers):
    pid = client.get("/api/projects", headers=manager_headers).json()[0]["id"]
    fl = client.get("/api/freelancers", params={"q": "Aarav"}, headers=manager_headers).json()[0]["id"]
    client.post(f"/api/projects/{pid}/shortlist", json={"freelancer_id": fl}, headers=manager_headers)
    iid = client.post("/api/interviews", json={"project_id": pid, "freelancer_id": fl, "scheduled_start": _future()}, headers=manager_headers).json()["id"]
    f_headers = auth_headers(client, "aarav.mehta@example.com")
    assert client.post(f"/api/interviews/{iid}/respond", json={"action": "decline"}, headers=f_headers).json()["status"] == "declined"
    assert client.get(f"/api/projects/{pid}/shortlist", headers=manager_headers).json()[0]["status"] == "shortlisted"
    # the slot is free again
    assert client.post("/api/interviews", json={"project_id": pid, "freelancer_id": fl, "scheduled_start": _future()}, headers=manager_headers).status_code == 201


def test_freelancer_profile_skills_availability(client, freelancer_headers):
    upd = client.put("/api/freelancer/me/profile", json={"headline": "Backend dev", "hourly_rate": 250, "daily_hours": 5, "github_url": "https://github.com/x"}, headers=freelancer_headers)
    assert upd.status_code == 200 and upd.json()["hourly_rate"] == 250
    assert client.put("/api/freelancer/me/profile", json={"github_url": "javascript:alert(1)"}, headers=freelancer_headers).status_code == 422

    skills = client.put("/api/freelancer/me/skills", json=[{"name": "reactjs", "proficiency": 4}, {"name": "Python", "proficiency": 5}, {"name": "Rust", "proficiency": 2}], headers=freelancer_headers)
    assert [s["name"] for s in skills.json()["skills"]] == ["Python", "React", "Rust"]

    win = {"start_date": "2031-01-01", "end_date": "2031-02-01"}
    assert client.post("/api/freelancer/me/availability", json=win, headers=freelancer_headers).status_code == 201
    assert client.post("/api/freelancer/me/availability", json={"start_date": "2031-01-15", "end_date": "2031-03-01"}, headers=freelancer_headers).status_code == 409
    assert client.post("/api/freelancer/me/availability", json={"start_date": "2031-05-02", "end_date": "2031-05-01"}, headers=freelancer_headers).status_code == 422


def test_analytics_and_health(client, manager_headers):
    assert client.get("/api/health").json()["ai_provider"] == "mock"
    data = client.get("/api/analytics/manager", headers=manager_headers).json()
    assert data["totals"]["projects"] == 1 and data["totals"]["freelancers_in_pool"] == 18
