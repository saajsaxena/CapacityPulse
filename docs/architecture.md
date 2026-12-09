# Architecture

## Layers

| Layer | Folder | Responsibility |
|---|---|---|
| Routes | `backend/app/routes` | HTTP endpoints, role checks, input/output schemas. No business rules. |
| Schemas | `backend/app/schemas` | Pydantic validation of requests, AI output and responses. |
| Services | `backend/app/services` | Business logic: AI facade, matching, team optimisation, cost, notifications. |
| Models | `backend/app/models` | SQLAlchemy tables and relationships. |
| Core | `backend/app/core` | Settings from environment, JWT and bcrypt helpers, auth dependencies. |

## AI boundary

```
text ─▶ AIService.analyze ─▶ provider.extract_requirements (JSON) ─▶ Pydantic validation
                                   │ failure/invalid ─▶ mock fallback + warning
     ─▶ Python clarification checks (missing skills / team size / duration / hours)
requirements ─▶ matching_service ─▶ optimization_service ─▶ cost_service   (pure Python + DB reads)
results ─▶ AIService.explain (facts only) ─▶ short summary  (template fallback)
```

The LLM never receives database access, never issues SQL and never calculates money. `AIProvider` is a small protocol (`extract_requirements`, `explain`), so switching model or vendor means adding one class and returning it from `get_ai_service()`.

## Matching

`evaluate_freelancer` produces five sub-scores (0-100): skills (share of required skills owned), experience (years / minimum, capped), availability (share of project days covered by merged availability windows), budget fit (estimated cost vs an even per-person budget share) and hours (daily hours / hours needed). The weighted sum is the match score, and each sub-score and a sentence explaining it are returned so the result is auditable.

## Team optimisation

Candidates are ranked, the top N (N reduced so that C(N, team_size) ≤ 30,000) are enumerated. `team_score = 100 × (0.40 × skill coverage + 0.35 × average member score / 100 + 0.25 × budget fit)`. A team is *ideal* only when it has no unmet requirement. Options returned: best overall, lowest cost and most experienced within the best tier, topped up with next-best distinct teams.

## Security

bcrypt password hashes (never returned by any schema), JWT bearer tokens, role dependencies (`require_manager`, `require_freelancer`), ownership checks that return 404 for other managers' projects, CORS restricted to configured origins, centralised exception handlers that do not leak internals, secrets only from environment variables.

## Frontend

React Router with a role gate per section, a shared `DashboardLayout` (sidebar, notification bell), `AuthContext` (token and user), `PlannerContext` (planner session kept in `sessionStorage` so results survive page changes), and a single Axios client in `services/api.js` that attaches the token and turns errors into readable messages.
