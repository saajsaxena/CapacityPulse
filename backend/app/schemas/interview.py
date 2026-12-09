from datetime import datetime
from typing import Literal
from pydantic import BaseModel, Field

from app.models.enums import InterviewOutcome


class InterviewCreate(BaseModel):
    project_id: int
    freelancer_id: int
    scheduled_start: datetime
    duration_minutes: int = Field(default=30, ge=15, le=240)
    meeting_type: str = Field(default="Video call", max_length=40)
    meeting_link: str | None = Field(default=None, max_length=300)
    notes: str | None = Field(default=None, max_length=2000)


class InterviewRespond(BaseModel):
    action: Literal["accept", "decline"]


class InterviewOutcomeIn(BaseModel):
    outcome: InterviewOutcome
    notes: str | None = Field(default=None, max_length=2000)
