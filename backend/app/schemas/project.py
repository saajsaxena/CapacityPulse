from datetime import datetime
from pydantic import BaseModel, ConfigDict, Field

from app.models.enums import ProjectStatus
from app.schemas.planner import RequirementsIn


class ProjectCreate(BaseModel):
    title: str = Field(min_length=2, max_length=160)
    description: str = Field(default="", max_length=4000)
    requirements: RequirementsIn | None = None


class ProjectUpdate(BaseModel):
    title: str | None = Field(default=None, min_length=2, max_length=160)
    description: str | None = Field(default=None, max_length=4000)
    status: ProjectStatus | None = None


class ProjectOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    title: str
    description: str
    status: ProjectStatus
    created_at: datetime
    requirements: RequirementsIn | None = None
    shortlist_count: int = 0
    interview_count: int = 0
    approved_team_cost: float | None = None


class ShortlistAdd(BaseModel):
    freelancer_id: int
    match_score: float | None = Field(default=None, ge=0, le=100)


class TeamSave(BaseModel):
    label: str = Field(default="Custom team", max_length=80)
    freelancer_ids: list[int] = Field(min_length=1, max_length=50)
