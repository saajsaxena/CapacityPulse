"""Seed the database with FICTIONAL demo data.

Usage (from the backend folder):   python -m app.seed
Safe to run more than once: existing demo accounts are skipped.
"""
from datetime import date, timedelta

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.security import hash_password
from app.database.connection import SessionLocal
from app.models import (Availability, FreelancerProfile, FreelancerSkill, Project, ProjectRequirement, ProjectStatus, Skill,
                        User, UserRole)
from app.utils.skills import SKILL_CATALOG

DEMO_PASSWORD = "Demo@12345"
DEMO_MANAGER_EMAIL = "manager@example.com"

# (name, headline, years, hourly_rate INR, daily_hours, {skill: proficiency}, [(start_offset_days, end_offset_days), ...], bio)
FREELANCERS = [
    ("Aarav Mehta", "Python backend developer", 2.5, 210, 6, {"Python": 4, "Django": 4, "MySQL": 3, "SQL": 3}, [(-5, 400)],
     "Builds REST APIs and admin tools with Django. Comfortable with MySQL schema design."),
    ("Diya Nair", "Python / FastAPI developer", 3, 225, 5, {"Python": 4, "FastAPI": 4, "PostgreSQL": 3, "Docker": 3}, [(-5, 400)],
     "Designs async APIs with FastAPI and ships them in Docker."),
    ("Meera Iyer", "Python developer and data analyst", 2, 180, 6, {"Python": 4, "Data Analysis": 4, "SQL": 4, "Power BI": 3}, [(-5, 40)],
     "Turns messy spreadsheets into clean pipelines and dashboards. Available for the next six weeks only."),
    ("Kabir Malhotra", "Python automation engineer", 4, 240, 5, {"Python": 5, "Flask": 4, "Docker": 3, "AWS": 3}, [(21, 400)],
     "Automation scripts, scrapers and Flask services. Free to start in three weeks."),
    ("Rohan Kulkarni", "Senior Python and ML engineer", 7, 650, 4, {"Python": 5, "Machine Learning": 5, "AWS": 4, "Docker": 4}, [(-5, 30), (60, 300)],
     "Production ML systems, model serving and MLOps."),
    ("Ishita Banerjee", "Full-stack Python and React developer", 5, 420, 6, {"Python": 4, "Django": 4, "React": 4, "JavaScript": 4, "PostgreSQL": 3}, [(-5, 400)],
     "Takes features from database to UI. Good at turning vague briefs into shippable screens."),
    ("Arjun Reddy", "React front-end developer", 3, 260, 6, {"React": 5, "JavaScript": 5, "TypeScript": 4, "Figma": 3}, [(-5, 400)],
     "Component libraries, dashboards and performance tuning."),
    ("Sana Qureshi", "Full-stack JavaScript developer", 4.5, 340, 5, {"React": 4, "Node.js": 5, "MongoDB": 4, "TypeScript": 4}, [(-5, 400)],
     "MERN stack specialist who likes clear API contracts."),
    ("Vikram Joshi", "Node.js backend engineer", 6, 520, 4, {"Node.js": 5, "JavaScript": 5, "PostgreSQL": 4, "AWS": 4, "Docker": 4}, [(-5, 400)],
     "Scalable services, queues and cloud deployments."),
    ("Priya Deshmukh", "UI/UX designer", 4, 300, 5, {"UI/UX Design": 5, "Figma": 5}, [(-5, 400)],
     "Research-led product design, design systems and prototypes."),
    ("Nikhil Verma", "DevOps engineer", 8, 750, 3, {"DevOps": 5, "Docker": 5, "Kubernetes": 4, "AWS": 5}, [(10, 200)],
     "CI/CD, infrastructure as code and cost-aware cloud setups."),
    ("Ananya Rao", "Flutter mobile developer", 3, 280, 6, {"Flutter": 4, "React Native": 3, "JavaScript": 3}, [(-5, 400)],
     "Cross-platform apps with smooth animations and offline support."),
    ("Siddharth Gupta", "Java Spring Boot developer", 5, 450, 6, {"Java": 5, "Spring Boot": 4, "MySQL": 4, "SQL": 4}, [(-5, 400)],
     "Enterprise back ends, integrations and reporting modules."),
    ("Tanvi Kapoor", "QA automation engineer", 3.5, 220, 5, {"QA Testing": 5, "Python": 3, "JavaScript": 3}, [(-5, 400)],
     "Test strategy, Selenium suites and release checklists."),
    ("Harsh Vardhan", "Junior Python developer", 1, 150, 8, {"Python": 3, "Flask": 3, "SQL": 3}, [(-5, 400)],
     "Early-career developer with long daily availability and a quick learning curve."),
    ("Neha Pillai", "Angular / TypeScript developer", 4, 320, 4, {"Angular": 4, "TypeScript": 4, "JavaScript": 4}, [(-5, 400)],
     "Large Angular applications, state management and testing."),
    ("Rahul Menon", "Data scientist", 5, 550, 5, {"Python": 5, "Machine Learning": 4, "Data Analysis": 5, "SQL": 4}, [(14, 300)],
     "Forecasting, experimentation and stakeholder-friendly reporting."),
    ("Pooja Shetty", "PHP / Laravel developer", 6, 380, 6, {"PHP": 5, "Laravel": 5, "MySQL": 4}, [(-5, 400)],
     "E-commerce and CMS builds, payment integrations and migrations."),
]


def _slug(name: str) -> str:
    return name.lower().replace(" ", ".")


def get_or_create_skill(db: Session, name: str) -> Skill:
    skill = db.scalar(select(Skill).where(Skill.name == name))
    if not skill:
        skill = Skill(name=name)
        db.add(skill)
        db.flush()
    return skill


def seed(db: Session) -> dict:
    today = date.today()
    created = {"skills": 0, "freelancers": 0, "managers": 0}

    for name in SKILL_CATALOG:
        if not db.scalar(select(Skill.id).where(Skill.name == name)):
            db.add(Skill(name=name))
            created["skills"] += 1
    db.flush()

    password_hash = hash_password(DEMO_PASSWORD)
    if not db.scalar(select(User).where(User.email == DEMO_MANAGER_EMAIL)):
        manager = User(email=DEMO_MANAGER_EMAIL, password_hash=password_hash, full_name="Demo Manager", role=UserRole.manager,
                       company="Northwind Digital (demo)", is_demo=True)
        db.add(manager)
        db.flush()
        project = Project(manager_id=manager.id, title="Customer portal backend (demo project)", status=ProjectStatus.active,
                          description="Sample project created by the seed script.")
        project.requirement = ProjectRequirement(
            raw_text="I need 3 Python developers for a 2-month project, each working 5 hours per day, at least 2 years of experience, budget ₹1,50,000.",
            required_skills=["Python"], team_size=3, duration_months=2, hours_per_day=5, minimum_experience=2, budget=150000,
            start_date=today, additional_requirements=[])
        db.add(project)
        created["managers"] += 1

    for name, headline, years, rate, hours, skills, windows, bio in FREELANCERS:
        email = f"{_slug(name)}@example.com"
        if db.scalar(select(User).where(User.email == email)):
            continue
        user = User(email=email, password_hash=password_hash, full_name=name, role=UserRole.freelancer, is_demo=True)
        db.add(user)
        db.flush()
        profile = FreelancerProfile(user_id=user.id, headline=headline, bio=bio, years_experience=years, hourly_rate=rate,
                                    daily_hours=hours, portfolio_url=f"https://example.com/demo-portfolio/{_slug(name)}", is_demo=True)
        db.add(profile)
        db.flush()
        for skill_name, proficiency in skills.items():
            profile.skill_links.append(FreelancerSkill(skill_id=get_or_create_skill(db, skill_name).id, proficiency=proficiency))
        for start_offset, end_offset in windows:
            profile.availability.append(Availability(start_date=today + timedelta(days=start_offset),
                                                     end_date=today + timedelta(days=end_offset), note="Demo availability"))
        created["freelancers"] += 1

    db.commit()
    return created


if __name__ == "__main__":
    with SessionLocal() as session:
        result = seed(session)
    print(f"Seed complete: {result}")
    print(f"Demo manager login:    {DEMO_MANAGER_EMAIL} / {DEMO_PASSWORD}")
    print(f"Demo freelancer login: aarav.mehta@example.com / {DEMO_PASSWORD}  (every freelancer uses firstname.lastname@example.com)")
