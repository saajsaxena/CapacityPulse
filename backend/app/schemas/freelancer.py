from datetime import date
from pydantic import BaseModel, ConfigDict, Field, HttpUrl, field_validator, model_validator


class SkillIn(BaseModel):
    name: str = Field(min_length=1, max_length=80)
    proficiency: int = Field(default=3, ge=1, le=5)


class AvailabilityIn(BaseModel):
    start_date: date
    end_date: date
    note: str | None = Field(default=None, max_length=200)

    @model_validator(mode="after")
    def check_range(self):
        if self.end_date < self.start_date:
            raise ValueError("end_date must be on or after start_date")
        return self


class AvailabilityOut(AvailabilityIn):
    model_config = ConfigDict(from_attributes=True)
    id: int


class ProfileUpdate(BaseModel):
    headline: str | None = Field(default=None, max_length=160)
    bio: str | None = Field(default=None, max_length=3000)
    years_experience: float | None = Field(default=None, ge=0, le=60)
    hourly_rate: float | None = Field(default=None, ge=0, le=100000)
    daily_hours: float | None = Field(default=None, gt=0, le=16)
    portfolio_url: str | None = Field(default=None, max_length=300)
    github_url: str | None = Field(default=None, max_length=300)

    @field_validator("portfolio_url", "github_url")
    @classmethod
    def check_url(cls, value: str | None):
        if value in (None, ""):
            return None
        if not value.startswith(("http://", "https://")):
            raise ValueError("Links must start with http:// or https://")
        return value


class SkillOut(BaseModel):
    name: str
    proficiency: int


class FreelancerOut(BaseModel):
    """Freelancer profile as seen by managers (no email or other private account data)."""
    id: int
    name: str
    headline: str
    bio: str
    skills: list[SkillOut]
    years_experience: float
    hourly_rate: float
    daily_hours: float
    portfolio_url: str | None = None
    github_url: str | None = None
    is_demo: bool = False
    availability: list[AvailabilityOut] = []
    profile_completeness: int | None = None
