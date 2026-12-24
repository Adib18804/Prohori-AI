"""
Authentication API endpoints
"""

from datetime import datetime, timezone
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from pydantic import BaseModel, EmailStr
import structlog

from app.database import get_db
from app.models import AuditEvent, User
from app.models.product import ProductNotification
from app.api.deps import get_current_user_allow_suspended
from app.services.auth_service import AuthService

logger = structlog.get_logger(__name__)
router = APIRouter()


class RegisterRequest(BaseModel):
    email: EmailStr
    username: str
    password: str


class LoginRequest(BaseModel):
    email: EmailStr
    password: str


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: dict


class UserResponse(BaseModel):
    id: str
    email: str
    username: str
    role: str
    is_active: bool


@router.get("/me")
async def get_me(current_user: User = Depends(get_current_user_allow_suspended)):
    """Return the authenticated user's profile and moderation status."""
    return {
        "user": {
            "id": str(current_user.id),
            "email": current_user.email,
            "username": current_user.username,
            "role": current_user.role,
            "is_active": current_user.is_active,
            "warnings_count": current_user.warnings_count or 0,
            "last_warning_at": current_user.last_warning_at,
            "banned_until": current_user.banned_until,
            "ban_reason": current_user.ban_reason,
        }
    }


@router.post("/register", response_model=TokenResponse, status_code=status.HTTP_201_CREATED)
async def register(request: RegisterRequest, db: Session = Depends(get_db)):
    """
    Register a new user
    """
    # Check if user already exists
    existing_user = db.query(User).filter(
        (User.email == request.email) | (User.username == request.username)
    ).first()
    
    if existing_user:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="User with this email or username already exists"
        )
    
    # Create new user
    user = User(
        email=request.email,
        username=request.username,
        password_hash=AuthService.get_password_hash(request.password),
        role="user"
    )
    
    db.add(user)
    db.commit()
    db.refresh(user)
    
    # Generate access token
    access_token = AuthService.create_access_token(str(user.id))
    
    logger.info("User registered successfully", user_id=str(user.id), email=user.email)
    
    return {
        "access_token": access_token,
        "token_type": "bearer",
        "user": {
            "id": str(user.id),
            "email": user.email,
            "username": user.username,
            "role": user.role,
            "is_active": user.is_active
        }
    }


@router.post("/login", response_model=TokenResponse)
async def login(request: LoginRequest, db: Session = Depends(get_db)):
    """
    Authenticate user and return access token
    """
    user = AuthService.verify_credentials(db, request.email, request.password)

    if not user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect email or password",
            headers={"WWW-Authenticate": "Bearer"},
        )

    now = datetime.now(timezone.utc)
    banned_until = user.banned_until
    if banned_until is not None and banned_until.tzinfo is None:
        banned_until = banned_until.replace(tzinfo=timezone.utc)

    # Automatically lift an expired temporary suspension on verified sign-in.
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
        banned_until = None

    is_permanent = (banned_until is not None and banned_until.year >= 9999) or (not user.is_active and banned_until is None)
    is_temporary = banned_until is not None and banned_until.year < 9999 and banned_until > now

    if is_permanent or is_temporary:
        latest_ban = (
            db.query(AuditEvent)
            .filter(AuditEvent.user_id == user.id, AuditEvent.event_type == "admin.user.ban")
            .order_by(AuditEvent.created_at.desc())
            .first()
        )
        started_at = latest_ban.created_at.isoformat() if latest_ban and latest_ban.created_at else None
        status_kind = "permanent" if is_permanent else "temporary"
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail={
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
                "appeal_note": "If you believe this decision is an error, contact Prohori AI support.",
            },
        )

    user.last_login = datetime.utcnow()
    db.commit()

    # Generate access token
    access_token = AuthService.create_access_token(str(user.id))

    return {
        "access_token": access_token,
        "token_type": "bearer",
        "user": {
            "id": str(user.id),
            "email": user.email,
            "username": user.username,
            "role": user.role,
            "is_active": user.is_active
        }
    }
