import enum


class UserRole(str, enum.Enum):
    freelancer = "freelancer"
    manager = "manager"


class ProjectStatus(str, enum.Enum):
    draft = "draft"
    active = "active"
    staffed = "staffed"
    closed = "closed"


class ShortlistStatus(str, enum.Enum):
    shortlisted = "shortlisted"
    interviewing = "interviewing"
    approved = "approved"
    rejected = "rejected"


class InterviewStatus(str, enum.Enum):
    pending = "pending"
    accepted = "accepted"
    declined = "declined"
    completed = "completed"
    cancelled = "cancelled"


class InterviewOutcome(str, enum.Enum):
    approved = "approved"
    rejected = "rejected"


class TeamStatus(str, enum.Enum):
    proposed = "proposed"
    approved = "approved"
