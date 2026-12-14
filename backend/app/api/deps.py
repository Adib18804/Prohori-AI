"""
API dependencies
"""

from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from sqlalchemy.orm import Session
from jose import JWTError, jwt
import structlog

from app.config import get_settings
from app.database import get_db
from app.models import User
from app.security.rate_limit import get_limiter

logger = structlog.get_logger(__name__)
settings = get_settings()

security = HTTPBearer()


def get_current_user(
    credentials: HTTPAuthorizationCredentials = Depends(security),
    db: Session = Depends(get_db)
) -> User:
    """
    Get current authenticated user from JWT token
    """
    credentials_exception = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Could not validate credentials",
        headers={"WWW-Authenticate": "Bearer"},
    )
    
    try:
        token = credentials.credentials
        payload = jwt.decode(
            token,
            settings.jwt_secret,
            algorithms=[settings.jwt_algorithm],
            options={"leeway": 10}  # 10 seconds clock skew tolerance
        )
        user_id: str = payload.get("sub")
        if user_id is None:
            raise credentials_exception
    except JWTError as e:
        logger.warning("JWT validation failed", exc_info=e)
        raise credentials_exception
    
    user = db.query(User).filter(User.id == user_id).first()
    if user is None or not user.is_active:
        raise credentials_exception
    
    return user


def get_current_admin(
    current_user: User = Depends(get_current_user)
) -> User:
    """
    Verify current user has admin or super_admin role
    """
    if current_user.role not in ("admin", "super_admin"):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Admin access required"
        )
    return current_user


async def rate_limit_check(
    current_user: User = Depends(get_current_user),
):
    """
    Enforce a per-user request limit for the current backend process.

    This is a useful single-instance MVP control, not a distributed limiter:
    counters reset on process restart and are not shared across replicas.
    """
    limiter = get_limiter(settings.requests_per_minute)
    allowed, retry_after = limiter.check(str(current_user.id))
    if not allowed:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="Request limit reached. Please wait before sending another prompt.",
            headers={"Retry-After": str(retry_after)},
        )
