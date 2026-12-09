"""FastAPI dependencies: current user and role-based access control."""
from fastapi import Depends, HTTPException, status
from fastapi.security import OAuth2PasswordBearer
from sqlalchemy.orm import Session

from app.core.security import decode_access_token
from app.database.connection import get_db
from app.models import FreelancerProfile, User, UserRole

oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/api/auth/token")


def get_current_user(token: str = Depends(oauth2_scheme), db: Session = Depends(get_db)) -> User:
    credentials_error = HTTPException(status.HTTP_401_UNAUTHORIZED, "Could not validate credentials",
                                      headers={"WWW-Authenticate": "Bearer"})
    payload = decode_access_token(token)
    if not payload or "sub" not in payload:
        raise credentials_error
    user = db.get(User, int(payload["sub"]))
    if not user or not user.is_active:
        raise credentials_error
    return user


def require_role(role: UserRole):
    def checker(user: User = Depends(get_current_user)) -> User:
        if user.role != role:
            raise HTTPException(status.HTTP_403_FORBIDDEN, f"This action requires the {role.value} role")
        return user
    return checker


require_manager = require_role(UserRole.manager)
require_freelancer = require_role(UserRole.freelancer)


def get_my_profile(user: User = Depends(require_freelancer), db: Session = Depends(get_db)) -> FreelancerProfile:
    profile = user.freelancer_profile
    if not profile:  # defensive: registration always creates one
        profile = FreelancerProfile(user_id=user.id)
        db.add(profile)
        db.commit()
        db.refresh(profile)
    return profile
