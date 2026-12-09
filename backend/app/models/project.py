from datetime import date, datetime
from decimal import Decimal
from sqlalchemy import JSON, Date, DateTime, Enum, ForeignKey, Numeric, SmallInteger, String, Text, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database.base import Base
from app.models.enums import ProjectStatus, ShortlistStatus, TeamStatus
from app.utils.time import utcnow


class Project(Base):
    __tablename__ = "projects"

    id: Mapped[int] = mapped_column(primary_key=True)
    manager_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    title: Mapped[str] = mapped_column(String(160))
    description: Mapped[str] = mapped_column(Text, default="")
    status: Mapped[ProjectStatus] = mapped_column(Enum(ProjectStatus, native_enum=False, length=20), default=ProjectStatus.draft, index=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow)
    updated_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow, onupdate=utcnow)

    manager = relationship("User", back_populates="projects")
    requirement = relationship("ProjectRequirement", back_populates="project", uselist=False, cascade="all, delete-orphan")
    shortlist = relationship("Shortlist", back_populates="project", cascade="all, delete-orphan")
    teams = relationship("TeamRecommendation", back_populates="project", cascade="all, delete-orphan")
    interviews = relationship("Interview", back_populates="project", cascade="all, delete-orphan")


class ProjectRequirement(Base):
    __tablename__ = "project_requirements"

    id: Mapped[int] = mapped_column(primary_key=True)
    project_id: Mapped[int] = mapped_column(ForeignKey("projects.id", ondelete="CASCADE"), unique=True)
    raw_text: Mapped[str] = mapped_column(Text, default="")
    required_skills: Mapped[list] = mapped_column(JSON, default=list)
    team_size: Mapped[int] = mapped_column(SmallInteger, default=1)
    duration_months: Mapped[Decimal] = mapped_column(Numeric(5, 2), default=1)
    hours_per_day: Mapped[Decimal] = mapped_column(Numeric(4, 1), default=4)
    minimum_experience: Mapped[Decimal] = mapped_column(Numeric(4, 1), default=0)
    budget: Mapped[Decimal | None] = mapped_column(Numeric(14, 2), nullable=True)
    start_date: Mapped[date | None] = mapped_column(Date, nullable=True)
    additional_requirements: Mapped[list] = mapped_column(JSON, default=list)

    project = relationship("Project", back_populates="requirement")


class Shortlist(Base):
    __tablename__ = "shortlists"
    __table_args__ = (UniqueConstraint("project_id", "freelancer_id", name="uq_shortlist_project_freelancer"),)

    id: Mapped[int] = mapped_column(primary_key=True)
    project_id: Mapped[int] = mapped_column(ForeignKey("projects.id", ondelete="CASCADE"), index=True)
    freelancer_id: Mapped[int] = mapped_column(ForeignKey("freelancer_profiles.id", ondelete="CASCADE"), index=True)
    status: Mapped[ShortlistStatus] = mapped_column(Enum(ShortlistStatus, native_enum=False, length=20), default=ShortlistStatus.shortlisted)
    match_score: Mapped[Decimal | None] = mapped_column(Numeric(5, 1), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow)

    project = relationship("Project", back_populates="shortlist")
    freelancer = relationship("FreelancerProfile")


class TeamRecommendation(Base):
    __tablename__ = "team_recommendations"

    id: Mapped[int] = mapped_column(primary_key=True)
    project_id: Mapped[int] = mapped_column(ForeignKey("projects.id", ondelete="CASCADE"), index=True)
    label: Mapped[str] = mapped_column(String(80))
    total_cost: Mapped[Decimal] = mapped_column(Numeric(14, 2), default=0)
    budget_remaining: Mapped[Decimal | None] = mapped_column(Numeric(14, 2), nullable=True)
    team_score: Mapped[Decimal] = mapped_column(Numeric(5, 1), default=0)
    match_type: Mapped[str] = mapped_column(String(20), default="partial")
    unmet_requirements: Mapped[list] = mapped_column(JSON, default=list)
    status: Mapped[TeamStatus] = mapped_column(Enum(TeamStatus, native_enum=False, length=20), default=TeamStatus.proposed)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow)

    project = relationship("Project", back_populates="teams")
    members = relationship("TeamMember", back_populates="team", cascade="all, delete-orphan")


class TeamMember(Base):
    __tablename__ = "team_members"
    __table_args__ = (UniqueConstraint("team_id", "freelancer_id", name="uq_team_member"),)

    id: Mapped[int] = mapped_column(primary_key=True)
    team_id: Mapped[int] = mapped_column(ForeignKey("team_recommendations.id", ondelete="CASCADE"), index=True)
    freelancer_id: Mapped[int] = mapped_column(ForeignKey("freelancer_profiles.id", ondelete="CASCADE"), index=True)
    estimated_cost: Mapped[Decimal] = mapped_column(Numeric(14, 2), default=0)
    match_score: Mapped[Decimal] = mapped_column(Numeric(5, 1), default=0)

    team = relationship("TeamRecommendation", back_populates="members")
    freelancer = relationship("FreelancerProfile")
