from datetime import date
from pydantic import BaseModel, Field, field_validator

from app.utils.skills import normalize_skill


class ExtractedRequirements(BaseModel):
    """What the AI (or mock parser) extracts. Every field is optional because the manager may omit details."""
    project_title: str | None = Field(default=None, max_length=160)
    required_skills: list[str] = Field(default_factory=list)
    team_size: int | None = Field(default=None, ge=1, le=50)
    duration_months: float | None = Field(default=None, gt=0, le=36)
    hours_per_day: float | None = Field(default=None, gt=0, le=16)
    minimum_experience: float | None = Field(default=None, ge=0, le=60)
    budget: float | None = Field(default=None, gt=0)
    additional_requirements: list[str] = Field(default_factory=list)
    clarification_questions: list[str] = Field(default_factory=list)

    @field_validator("required_skills")
    @classmethod
    def clean_skills(cls, value: list[str]) -> list[str]:
        seen, out = set(), []
        for item in value:
            name = normalize_skill(str(item))
            if name and name.lower() not in seen:
                seen.add(name.lower())
                out.append(name)
        return out


class AnalyzeRequest(BaseModel):
    text: str = Field(min_length=10, max_length=4000)


class AnalyzeResponse(BaseModel):
    requirements: ExtractedRequirements
    clarification_questions: list[str]
    is_complete: bool
    provider: str
    warnings: list[str] = []


class RequirementsIn(BaseModel):
    """Validated requirements used by the matching engine and stored on projects."""
    required_skills: list[str] = Field(min_length=1, max_length=15)
    team_size: int = Field(default=1, ge=1, le=50)
    duration_months: float = Field(gt=0, le=36)
    hours_per_day: float = Field(gt=0, le=16)
    minimum_experience: float = Field(default=0, ge=0, le=60)
    budget: float | None = Field(default=None, gt=0)
    start_date: date | None = None
    additional_requirements: list[str] = Field(default_factory=list, max_length=20)
    raw_text: str = Field(default="", max_length=4000)

    @field_validator("required_skills")
    @classmethod
    def clean_skills(cls, value: list[str]) -> list[str]:
        out, seen = [], set()
        for item in value:
            name = normalize_skill(item)
            if name and name.lower() not in seen:
                seen.add(name.lower())
                out.append(name)
        if not out:
            raise ValueError("At least one skill is required")
        return out


class MatchRequest(BaseModel):
    requirements: RequirementsIn
    weights: dict[str, float] | None = None
    include_ai_summary: bool = True
    max_freelancers: int = Field(default=30, ge=1, le=100)


class MatchResponse(BaseModel):
    requirements: RequirementsIn
    freelancers: list[dict]
    teams: list[dict]
    weights_used: dict[str, float]
    assumptions: list[str]
    summary: str | None = None
    summary_source: str | None = None
    total_candidates: int
