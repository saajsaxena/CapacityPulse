# CapacityPulse

**AI-powered freelance team formation and resource optimisation platform (internship MVP).**

A manager types something like *"I need 3 Python developers for a 2-month project, 5 hours per day, at least 2 years of experience, budget ₹1,50,000"*. CapacityPulse reads the request, finds matching freelancers, builds and costs alternative **teams**, and lets the manager shortlist, interview and approve the final team. Freelancers keep their own profile, availability and interview invitations.

## How it works (architecture in one minute)

```
React (Vite) ──HTTP/JSON──▶ FastAPI ──SQLAlchemy──▶ MySQL
                              │
                              └──▶ AI service layer ──▶ OpenAI  (or the offline mock parser)
```

* **The AI only reads and explains.** It turns text into structured JSON (validated by Pydantic), may suggest clarification questions, and writes a short explanation of results.
* **Python does everything that matters:** database queries, skill / experience / availability checks, cost maths, ranking, team optimisation, scheduling conflicts. The AI never runs SQL and never calculates costs.
* **Mock AI mode** works with no API key, so you can run the whole project offline.

## Technologies

Backend: Python, FastAPI, Pydantic, SQLAlchemy 2, MySQL (PyMySQL), Alembic, JWT (python-jose), bcrypt, Pytest, Uvicorn.
Frontend: React 18, Vite, JavaScript, Tailwind CSS 3, React Router, Axios, Lucide icons.
AI: OpenAI API (model set in `.env`, default `gpt-5.4-mini`) with an offline mock provider.

## Folder structure

```
CapacityPulse/
├── backend/
│   ├── app/
│   │   ├── main.py                 FastAPI app, CORS, error handlers
│   │   ├── seed.py                 demo data (18 fictional freelancers)
│   │   ├── core/                   config, security (JWT, bcrypt), dependencies (roles)
│   │   ├── database/               engine + session, declarative base
│   │   ├── models/                 SQLAlchemy models
│   │   ├── schemas/                Pydantic request/response models
│   │   ├── routes/                 API endpoints
│   │   ├── services/
│   │   │   ├── ai_service.py            AI provider layer (OpenAI + mock)
│   │   │   ├── matching_service.py      weighted scoring engine
│   │   │   ├── optimization_service.py  team combinations
│   │   │   └── cost_service.py          all cost calculations
│   │   └── utils/
│   ├── alembic/                    migrations
│   ├── tests/                      25 automated tests
│   ├── requirements.txt
│   └── .env.example
├── frontend/                       React app (src/pages, components, layouts, services, context, hooks, utils)
├── docs/                           architecture.md, database-design.md, api-documentation.md
├── docker-compose.yml              optional MySQL container
└── README.md
```

## Prerequisites

* Python 3.10 or newer (tested on 3.12)
* Node.js 18 or newer (tested on 22) and npm
* MySQL 8 (or MariaDB 10.6+), **or** Docker Desktop to run the optional `docker-compose.yml`
* Optional: an OpenAI API key

## Setup (Windows PowerShell)

### 1. Create the MySQL database

Option A, MySQL installed locally:

```powershell
mysql -u root -p -e "CREATE DATABASE capacitypulse CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;"
```

Option B, Docker (creates the database and user for you):

```powershell
docker compose up -d
```

### 2. Backend

```powershell
cd CapacityPulse\backend
python -m venv venv
.\venv\Scripts\Activate.ps1
pip install -r requirements.txt
Copy-Item .env.example .env
```

If PowerShell refuses to run the activation script, run this once and try again:
`Set-ExecutionPolicy -Scope CurrentUser RemoteSigned`

Open `backend\.env` in VS Code and set:

* `DATABASE_URL` : `mysql+pymysql://root:YOUR_PASSWORD@localhost:3306/capacitypulse`
  (Docker option: `mysql+pymysql://capacity:capacity_pw@localhost:3306/capacitypulse`).
  If the password contains `@ : / #`, URL-encode it (for example `@` becomes `%40`).
* `SECRET_KEY` : generate one with `python -c "import secrets; print(secrets.token_urlsafe(48))"`

Create the tables, load demo data and start the API:

```powershell
alembic upgrade head
python -m app.seed
uvicorn app.main:app --reload --port 8000
```

* API: http://localhost:8000
* **Swagger UI: http://localhost:8000/docs**  (use the *Authorize* button with a demo email and password)
* Health check: http://localhost:8000/api/health (shows which AI provider is active)

### 3. Frontend (new PowerShell window)

```powershell
cd CapacityPulse\frontend
npm install
Copy-Item .env.example .env
npm run dev
```

Open **http://localhost:5173**.

## Demo logins

The seed script creates fictional accounts (all marked "Demo profile" in the UI). Every password is `Demo@12345`.

| Role | Email |
|---|---|
| Manager | `manager@example.com` |
| Freelancer | `aarav.mehta@example.com` (others follow `firstname.lastname@example.com`, e.g. `diya.nair@example.com`, `meera.iyer@example.com`, `kabir.malhotra@example.com`) |

The login page has buttons that fill these in. Running `python -m app.seed` again is safe (existing demo accounts are skipped).

## Try the main workflow

1. Sign in as the manager and open **AI Project Planner**.
2. Click an example (or paste the Python example above) and press **Analyze requirements**.
3. Edit any extracted value, then press **Find freelancers & teams**.
4. Expand **Why this score** on a card, press **Shortlist**, then open **Team Builder** to compare teams.
5. On **Shortlisted**, press **Interview** to send an invitation. Interview before approving a team; approved members can no longer be scheduled.
6. Sign in as that freelancer (for example Aarav), open **Project Invitations** and accept.
7. Back as the manager: **Interviews** → *Mark completed* → *Record outcome*, then approve the final team in **Team Builder**.

## AI configuration

| `AI_MODE` | Behaviour |
|---|---|
| `auto` (default) | OpenAI if `OPENAI_API_KEY` is set, otherwise the offline mock parser |
| `mock` | Always the offline mock parser (no key, no internet) |
| `openai` | OpenAI; falls back to the mock parser if the key is missing or a call fails (the UI says so) |

To use OpenAI, put your key in `backend\.env` (`OPENAI_API_KEY=...`) and restart Uvicorn. The model comes from `OPENAI_MODEL` (default `gpt-5.4-mini`, as requested). Check the exact model name available to your account and change it there if needed. Never commit `.env`.

The mock parser understands phrasing like "3 Python developers", "2-month", "6 weeks", "5 hours per day", "at least 2 years experience", "₹1,50,000", "1.5 lakh", "80k". If something important is missing (skills, team size, duration, hours per day) the planner asks follow-up questions.

## Matching and cost rules

* **Score (0-100)** = skills 40% + experience 20% + availability 20% + budget fit 10% + working hours 10%. Change the weights with `WEIGHT_*` in `.env`; they are normalised automatically.
* **Cost** = hourly rate × hours per day × working days, where **working days = months × 22** (`WORKING_DAYS_PER_MONTH`). Taxes and fees are excluded. These assumptions are shown in the planner.
* **Availability** = share of the project's calendar days covered by the freelancer's availability windows (project start date defaults to today).
* **Ideal vs partial:** a freelancer or team is *ideal* only if every requirement is met (skills, minimum experience, hours per day, full availability, team size, budget). Otherwise it is *partial* and the unmet items are listed.
* **Teams:** all combinations of the top candidates are evaluated; up to three distinct options are shown (best overall, lowest cost, most experienced, or next-best alternatives).

## Run the tests

```powershell
cd CapacityPulse\backend
.\venv\Scripts\Activate.ps1
python -m pytest -q
```

Tests use an in-memory SQLite database, so they do not touch MySQL.

## Common errors and fixes

| Problem | Fix |
|---|---|
| `Can't connect to MySQL server` / API returns 503 "database unavailable" | MySQL is not running, or `DATABASE_URL` is wrong. Check user, password, port and that the `capacitypulse` database exists. |
| `Access denied for user` | Wrong MySQL password in `DATABASE_URL`. |
| `RuntimeError: 'cryptography' package is required` | Run `pip install -r requirements.txt` again (MySQL 8 logins need it). |
| `alembic: command not found` | Activate the virtual environment first (`.\venv\Scripts\Activate.ps1`). |
| Frontend shows "Cannot reach the API" | Start Uvicorn, and check `VITE_API_URL` in `frontend\.env` (default `http://localhost:8000/api`). Restart `npm run dev` after editing it. |
| Browser console CORS error | Add your frontend URL to `CORS_ORIGINS` in `backend\.env` and restart Uvicorn. |
| 401 right after login | `SECRET_KEY` changed while a token was stored. Sign out and in again. |
| Planner says the AI is unavailable | Check `OPENAI_API_KEY` and `OPENAI_MODEL`, or set `AI_MODE=mock`. |
| Port 8000 or 5173 already in use | Stop the other program or use `--port 8001` (then update `VITE_API_URL`). |

## Known limitations

* Verified in the build environment: backend tests (SQLite), Alembic upgrade/downgrade on SQLite, the live API over HTTP, the frontend production build, and a headless-browser run through the main manager and freelancer flows. **Not verified there:** a real MySQL server (none was available), the live OpenAI API (no key), and `docker-compose.yml`. The code uses portable SQLAlchemy types, but please run the migration against your MySQL and report anything unexpected.
* Interview times are plain local date-times with no time-zone handling. There is no calendar integration or reminder emails; notifications are in-app only.
* Team optimisation evaluates combinations of at most the 16 best candidates (and at most 30,000 combinations) to stay fast.
* The mock parser is rule-based and English-only; unusual phrasing may need manual edits in the requirements form.
* Freelancer cost uses the *requested* hours per day for everyone; shortfalls are flagged rather than re-priced.
* No password reset, email verification, rate limiting or file uploads (out of MVP scope).
* Tokens are stored in the browser's localStorage (fine for an MVP, consider httpOnly cookies for production).
