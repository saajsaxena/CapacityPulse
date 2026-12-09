# API documentation

Interactive docs: run the backend and open http://localhost:8000/docs (Swagger UI) or /redoc.

All endpoints are under `/api`. Authenticated endpoints need the header `Authorization: Bearer <token>` (token from `/api/auth/login`).

Errors are JSON with a readable `detail` string. Status codes: 400 bad request, 401 not signed in, 403 wrong role, 404 not found (also used for other managers' projects), 409 conflict (duplicates, scheduling clashes, wrong state), 422 validation, 502 AI unavailable, 503 database problem.

| Method | Path | Summary | Who can call it |
|---|---|---|---|
| GET | `/api/analytics/manager` | Manager Analytics | Manager |
| POST | `/api/auth/login` | Login | Public |
| GET | `/api/auth/me` | Me | Any signed-in user (register/login: public) |
| PUT | `/api/auth/me` | Update Me | Any signed-in user (register/login: public) |
| PUT | `/api/auth/me/password` | Change Password | Any signed-in user (register/login: public) |
| POST | `/api/auth/register` | Register | Public |
| POST | `/api/auth/token` | OAuth2 form login (used by the Swagger 'Authorize' button) | Public |
| POST | `/api/freelancer/me/availability` | Add Availability | Freelancer |
| DELETE | `/api/freelancer/me/availability/{availability_id}` | Delete Availability | Freelancer |
| GET | `/api/freelancer/me/overview` | Overview | Freelancer |
| GET | `/api/freelancer/me/profile` | Get Profile | Freelancer |
| PUT | `/api/freelancer/me/profile` | Update Profile | Freelancer |
| GET | `/api/freelancer/me/projects` | My Project Status | Freelancer |
| PUT | `/api/freelancer/me/skills` | Replace Skills | Freelancer |
| GET | `/api/freelancers` | Search Freelancers | Manager (skills list: any user) |
| GET | `/api/freelancers/{freelancer_id}` | Get Freelancer | Manager (skills list: any user) |
| GET | `/api/health` | Health | Public |
| POST | `/api/interviews` | Create Interview | Manager creates/completes/cancels/records outcome; freelancer responds; list is role-aware |
| GET | `/api/interviews` | List Interviews | Manager creates/completes/cancels/records outcome; freelancer responds; list is role-aware |
| POST | `/api/interviews/{interview_id}/cancel` | Cancel | Manager creates/completes/cancels/records outcome; freelancer responds; list is role-aware |
| POST | `/api/interviews/{interview_id}/complete` | Complete | Manager creates/completes/cancels/records outcome; freelancer responds; list is role-aware |
| POST | `/api/interviews/{interview_id}/outcome` | Record Outcome | Manager creates/completes/cancels/records outcome; freelancer responds; list is role-aware |
| POST | `/api/interviews/{interview_id}/respond` | Respond | Manager creates/completes/cancels/records outcome; freelancer responds; list is role-aware |
| GET | `/api/notifications` | List Notifications | Any signed-in user |
| POST | `/api/notifications/read-all` | Read All | Any signed-in user |
| POST | `/api/notifications/{notification_id}/read` | Read One | Any signed-in user |
| POST | `/api/planner/analyze` | Analyze Requirements | Manager |
| POST | `/api/planner/match` | Match | Manager |
| GET | `/api/projects` | List Projects | Manager |
| POST | `/api/projects` | Create Project | Manager |
| GET | `/api/projects/{project_id}` | Get Project | Manager |
| PUT | `/api/projects/{project_id}` | Update Project | Manager |
| DELETE | `/api/projects/{project_id}` | Delete Project | Manager |
| PUT | `/api/projects/{project_id}/requirements` | Save Requirements | Manager |
| GET | `/api/projects/{project_id}/shortlist` | Project Shortlist | Manager |
| POST | `/api/projects/{project_id}/shortlist` | Add To Shortlist | Manager |
| DELETE | `/api/projects/{project_id}/shortlist/{freelancer_id}` | Remove From Shortlist | Manager |
| GET | `/api/projects/{project_id}/teams` | List Teams | Manager |
| POST | `/api/projects/{project_id}/teams` | Save Team | Manager |
| DELETE | `/api/projects/{project_id}/teams/{team_id}` | Delete Team | Manager |
| POST | `/api/projects/{project_id}/teams/{team_id}/approve` | Approve Team | Manager |
| GET | `/api/shortlists` | All Shortlists | Manager |
| GET | `/api/skills` | List Skills | Any signed-in user |

## Example: planner flow

```http
POST /api/planner/analyze
{ "text": "I need 3 Python developers for 2 months, 5 hours per day, 2+ years experience, budget 1.5 lakh" }
```

Returns validated `requirements`, `clarification_questions`, `is_complete`, `provider` and `warnings`. Then:

```http
POST /api/planner/match
{ "requirements": { "required_skills": ["Python"], "team_size": 3, "duration_months": 2, "hours_per_day": 5, "minimum_experience": 2, "budget": 150000 } }
```

Returns ranked `freelancers` (score, breakdown, explanations, cost), up to three `teams` (cost, budget remaining or exceeded, unmet requirements), `assumptions`, `weights_used` and an AI/templated `summary`. Optional `weights` in the request override the configured scoring weights for that call.
