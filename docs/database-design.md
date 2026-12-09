# Database design

MySQL 8, SQLAlchemy ORM, Alembic migration `0001_initial_schema`. Enumerations are stored as short VARCHAR columns (not native ENUMs) so future changes are easy to migrate.

```
users 1──1 freelancer_profiles 1──* freelancer_skills *──1 skills
                    │ 1──* availability
users(manager) 1──* projects 1──1 project_requirements
                    │ 1──* shortlists *──1 freelancer_profiles
                    │ 1──* team_recommendations 1──* team_members *──1 freelancer_profiles
                    └ 1──* interviews *──1 freelancer_profiles, *──1 users(manager)
users 1──* notifications
```

| Table | Purpose | Key constraints and indexes |
|---|---|---|
| `users` | Accounts for both roles; bcrypt `password_hash`, `role`, optional `company`, `is_demo` | unique `email`; index on `role` |
| `freelancer_profiles` | Headline, bio, years of experience, hourly rate (INR), daily hours, portfolio / GitHub links | unique `user_id` (one profile per user); index on `hourly_rate` |
| `skills` | Skill catalogue | unique `name` |
| `freelancer_skills` | Skills of a freelancer with proficiency 1-5 | unique (`freelancer_id`, `skill_id`) |
| `availability` | Date windows in which a freelancer can work | index on `freelancer_id` |
| `projects` | A manager's project and its status (draft, active, staffed, closed) | FK `manager_id`; index on `status` |
| `project_requirements` | Structured requirements (skills JSON, team size, months, hours/day, min experience, budget, start date) plus the original text | unique `project_id` |
| `shortlists` | Freelancers shortlisted for a project; status shortlisted / interviewing / approved / rejected | unique (`project_id`, `freelancer_id`) |
| `team_recommendations` | A saved team: label, cost, budget remaining, score, ideal/partial, unmet requirements, status proposed / approved | FK `project_id` |
| `team_members` | Members of a saved team with their calculated cost and score | unique (`team_id`, `freelancer_id`) |
| `interviews` | Invitation: start time, duration, meeting type and link, notes, status, outcome | indexes on `scheduled_start`, `status`, FKs |
| `notifications` | In-app notifications | index on `user_id` |

Deleting a user or project cascades to the rows that depend on it. Costs stored on saved teams are always recomputed by the backend from the project's requirements, never taken from the browser.
