from datetime import date, datetime
from decimal import Decimal
from sqlalchemy import Boolean, Date, DateTime, ForeignKey, Numeric, SmallInteger, String, Text, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database.base import Base
from app.utils.time import utcnow


class Skill(Base):
    __tablename__ = "skills"

    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(80), unique=True, index=True)


class FreelancerProfile(Base):
    __tablename__ = "freelancer_profiles"

    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), unique=True)
    headline: Mapped[str] = mapped_column(String(160), default="")
    bio: Mapped[str] = mapped_column(Text, default="")
    years_experience: Mapped[Decimal] = mapped_column(Numeric(4, 1), default=0)
    hourly_rate: Mapped[Decimal] = mapped_column(Numeric(10, 2), default=0, index=True)
    daily_hours: Mapped[Decimal] = mapped_column(Numeric(4, 1), default=4)
    portfolio_url: Mapped[str | None] = mapped_column(String(300), nullable=True)
    github_url: Mapped[str | None] = mapped_column(String(300), nullable=True)
    is_demo: Mapped[bool] = mapped_column(Boolean, default=False)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow)
    updated_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow, onupdate=utcnow)

    user = relationship("User", back_populates="freelancer_profile")
    skill_links = relationship("FreelancerSkill", back_populates="freelancer", cascade="all, delete-orphan")
    availability = relationship("Availability", back_populates="freelancer", cascade="all, delete-orphan",
                                order_by="Availability.start_date")

    @property
    def skills(self) -> list[str]:
        return sorted(link.skill.name for link in self.skill_links)


class FreelancerSkill(Base):
    __tablename__ = "freelancer_skills"
    __table_args__ = (UniqueConstraint("freelancer_id", "skill_id", name="uq_freelancer_skill"),)

    id: Mapped[int] = mapped_column(primary_key=True)
    freelancer_id: Mapped[int] = mapped_column(ForeignKey("freelancer_profiles.id", ondelete="CASCADE"), index=True)
    skill_id: Mapped[int] = mapped_column(ForeignKey("skills.id", ondelete="CASCADE"), index=True)
    proficiency: Mapped[int] = mapped_column(SmallInteger, default=3)  # 1 (basic) .. 5 (expert)

    freelancer = relationship("FreelancerProfile", back_populates="skill_links")
    skill = relationship("Skill")


class Availability(Base):
    """A date window in which the freelancer can take on work."""
    __tablename__ = "availability"

    id: Mapped[int] = mapped_column(primary_key=True)
    freelancer_id: Mapped[int] = mapped_column(ForeignKey("freelancer_profiles.id", ondelete="CASCADE"), index=True)
    start_date: Mapped[date] = mapped_column(Date)
    end_date: Mapped[date] = mapped_column(Date)
    note: Mapped[str | None] = mapped_column(String(200), nullable=True)

    freelancer = relationship("FreelancerProfile", back_populates="availability")
