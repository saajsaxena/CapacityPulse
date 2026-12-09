from sqlalchemy.orm import Session

from app.models import Notification


def notify(db: Session, user_id: int, title: str, message: str = "") -> None:
    """Queue an in-app notification (committed together with the caller's transaction)."""
    db.add(Notification(user_id=user_id, title=title, message=message))
