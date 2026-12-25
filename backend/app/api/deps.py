"""
API dependencies
"""

from datetime import datetime, timezone
from typing import Optional
from fastapi import Depends, HTTPException, Query, status
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from sqlalchemy.orm import Session
from jose import JWTError, jwt
import structlog

from app.config import get_settings
from app.database import get_db
from app.models import AuditEvent, User
from app.models.product import ProductNotification
from app.security.rate_limit import get_limiter

logger = structlog.get_logger(__name__)
settings = get_settings()

security = HTTPBearer()
optional_security = HTTPBearer(auto_error=False)


def _decode_user_from_token(token: str, db: Session) -> User:
    credentials_exception = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Could not validate credentials",
        headers={"WWW-Authenticate": "Bearer"},
    )
    try:
        payload = jwt.decode(
            token,
            settings.jwt_secret,
            algorithms=[settings.jwt_algorithm],
            options={"leeway": 10},
        )
        user_id: str = payload.get("sub")
        if user_id is None:
            raise credentials_exception
    except JWTError as e:
        logger.warning("JWT validation failed", exc_info=e)
        raise credentials_exception

    user = db.query(User).filter(User.id == user_id).first()
    if user is None:
        raise credentials_exception
    return user


def _check_suspension(user: User, db: Session) -> Optional[dict]:
    """Return structured suspension payload if user is currently suspended, else None."""
    now = datetime.now(timezone.utc)
    banned_until = user.banned_until
    if banned_until is not None and banned_until.tzinfo is None:
        banned_until = banned_until.replace(tzinfo=timezone.utc)

    if banned_until is not None and banned_until.year < 9999 and banned_until <= now:
        user.banned_until = None
        user.ban_reason = None
        user.is_active = True
        db.add(ProductNotification(
            user_id=user.id,
            title="Account restored",
            body="Your temporary suspension has ended and your account is active again.",
            kind="restored",
        ))
        db.commit()
        return None

    is_permanent = (banned_until is not None and banned_until.year >= 9999) or (not user.is_active and banned_until is None)
    is_temporary = banned_until is not None and banned_until.year < 9999 and banned_until > now

    if not (is_permanent or is_temporary):
        return None

    latest_ban = (
        db.query(AuditEvent)
        .filter(AuditEvent.user_id == user.id, AuditEvent.event_type == "admin.user.ban")
        .order_by(AuditEvent.created_at.desc())
        .first()
    )
    started_at = latest_ban.created_at.isoformat() if latest_ban and latest_ban.created_at else None
    status_kind = "permanent" if is_permanent else "temporary"
    return {
        "code": "account_suspended",
        "account_status": status_kind,
        "message": (
            "Your account has been permanently suspended."
            if is_permanent
            else "Your account is temporarily suspended."
        ),
        "reason": user.ban_reason or "Security policy violation.",
        "started_at": started_at,
        "ends_at": None if is_permanent else banned_until.isoformat(),
        "appeal_note": "If you believe this decision is an error, submit an appeal via Support.",
    }


def get_current_user_allow_suspended(
    credentials: HTTPAuthorizationCredentials = Depends(security),
    db: Session = Depends(get_db),
) -> User:
    """Authenticate user even if suspended (for viewing status / submitting appeals)."""
    return _decode_user_from_token(credentials.credentials, db)


def get_current_user_from_header_or_query(
    token: Optional[str] = Query(default=None),
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(optional_security),
    db: Session = Depends(get_db),
) -> User:
    """Authenticate SSE clients via Bearer header or ?token= query param."""
    raw = credentials.credentials if credentials else token
    if not raw:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Missing authentication token",
        )
    return _decode_user_from_token(raw, db)


def get_current_user(
    credentials: HTTPAuthorizationCredentials = Depends(security),
    db: Session = Depends(get_db)
) -> User:
    """
    Get current authenticated active user from JWT token.
    Returns 403 account_suspended (instead of 401) when suspended so the UI
    can show the suspension reason and appeal link.
    """
    user = _decode_user_from_token(credentials.credentials, db)
    suspension = _check_suspension(user, db)
    if suspension is not None:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=suspension,
        )
    return user


def get_current_admin(
    current_user: User = Depends(get_current_user)
) -> User:
    """
    Verify current user has admin, prohori_admin, or super_admin role
    """
    if current_user.role not in ("admin", "prohori_admin", "super_admin"):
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
