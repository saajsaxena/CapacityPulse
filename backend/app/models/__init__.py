"""Import every model so Base.metadata knows about all tables (needed by Alembic)."""
from app.models.enums import *  # noqa: F401,F403
from app.models.user import User  # noqa: F401
from app.models.freelancer import Availability, FreelancerProfile, FreelancerSkill, Skill  # noqa: F401
from app.models.project import (  # noqa: F401
    Project, ProjectRequirement, Shortlist, TeamMember, TeamRecommendation,
)
from app.models.interview import Interview, Notification  # noqa: F401
