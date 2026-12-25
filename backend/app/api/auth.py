"""
Authentication API endpoints
"""

from datetime import datetime, timedelta, timezone
from fastapi import APIRouter, Depends, HTTPException, Request, status
from jose import JWTError, jwt
from sqlalchemy.orm import Session
from pydantic import BaseModel, EmailStr
import structlog

from app.config import get_settings
from app.database import get_db
from app.models import AuditEvent, User
from app.models.company import CompanyMember, CompanyWorkspace
from app.models.product import ProductNotification
from app.api.deps import get_current_user_allow_suspended
from app.services.auth_service import AuthService
from app.services.email_service import send_email

logger = structlog.get_logger(__name__)
router = APIRouter()


class RegisterRequest(BaseModel):
    email: EmailStr
    username: str
    password: str
    full_name: str | None = None
    organization: str | None = None
    organization_domain: str | None = None
    requested_role: str | None = None  # "user" | "client_admin"
    use_case: str | None = None


class LoginRequest(BaseModel):
    email: EmailStr
    password: str


class TokenResponse(BaseModel):
    access_token: str
    refresh_token: str | None = None
    token_type: str = "bearer"
    user: dict


class RefreshTokenRequest(BaseModel):
    refresh_token: str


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
            "approval_status": getattr(current_user, "approval_status", "approved"),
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
    
    requested_role = (request.requested_role or "user").strip().lower()
    is_client_admin_request = requested_role == "client_admin"
    is_prohori_admin_request = requested_role == "prohori_admin"
    needs_approval = is_client_admin_request or is_prohori_admin_request

    # Create new user (elevated roles stay 'user' until Super Admin approves)
    user = User(
        email=request.email,
        username=request.username,
        password_hash=AuthService.get_password_hash(request.password),
        role="user",
        approval_status="pending" if needs_approval else "approved",
        requested_role=requested_role if needs_approval else None,
    )
    
    db.add(user)
    db.commit()
    db.refresh(user)

    if is_client_admin_request and request.organization and request.organization.strip():
        ws = CompanyWorkspace(
            name=request.organization.strip(),
            domain=(request.organization_domain or "").strip() or None,
            plan="team",
            owner_user_id=user.id,
            approval_status="pending",
        )
        db.add(ws)
        db.commit()
        db.refresh(ws)
        db.add(CompanyMember(company_id=ws.id, user_id=user.id, role="company_admin"))
        db.commit()
    
    # Generate access & refresh tokens
    access_token = AuthService.create_access_token(str(user.id))
    refresh_token = AuthService.create_refresh_token(str(user.id))
    
    logger.info("User registered successfully", user_id=str(user.id), email=user.email)
    
    return {
        "access_token": access_token,
        "refresh_token": refresh_token,
        "token_type": "bearer",
        "user": {
            "id": str(user.id),
            "email": user.email,
            "username": user.username,
            "role": user.role,
            "approval_status": getattr(user, "approval_status", "approved"),
            "is_active": user.is_active
        }
    }


class ForgotPasswordRequest(BaseModel):
    email: EmailStr


class ResetPasswordRequest(BaseModel):
    token: str
    new_password: str


@router.post("/forgot-password")
async def forgot_password(
    payload: ForgotPasswordRequest,
    http_request: Request,
    db: Session = Depends(get_db),
):
    """Send a password reset link if the email belongs to an existing account."""
    settings = get_settings()
    user = db.query(User).filter(User.email == payload.email).first()

    if user:
        expire = datetime.utcnow() + timedelta(minutes=15)
        reset_token = jwt.encode(
            {
                "sub": str(user.id),
                "purpose": "password_reset",
                "exp": expire,
                "iat": datetime.utcnow(),
            },
            settings.jwt_secret,
            algorithm=settings.jwt_algorithm,
        )
        origin = http_request.headers.get("origin") or settings.frontend_url
        reset_link = f"{origin.rstrip('/')}/reset-password?token={reset_token}"

        subject = "Reset your Prohori AI password"
        body_text = (
            f"Hello {user.username},\n\n"
            f"We received a request to reset your Prohori AI password.\n"
            f"Click the link below to set a new password (valid for 15 minutes):\n\n"
            f"{reset_link}\n\n"
            f"If you did not request this, you can safely ignore this email.\n\n"
            f"— Prohori AI Security Team"
        )
        body_html = f"""
        <div style="font-family: Arial, sans-serif; max-width: 520px; margin: 0 auto; padding: 24px; color: #0f172a;">
          <h2 style="margin: 0 0 12px; color: #0f766e;">Reset your Prohori AI password</h2>
          <p style="margin: 0 0 16px; line-height: 1.6;">Hello <strong>{user.username}</strong>,</p>
          <p style="margin: 0 0 20px; line-height: 1.6;">
            We received a request to reset your Prohori AI password. Click the button below to set a new password.
            This link expires in <strong>15 minutes</strong>.
          </p>
          <p style="margin: 0 0 24px;">
            <a href="{reset_link}" style="display: inline-block; background: #0f766e; color: #ffffff; text-decoration: none; padding: 12px 20px; border-radius: 8px; font-weight: 600;">
              Reset Password
            </a>
          </p>
          <p style="margin: 0 0 8px; font-size: 13px; color: #475569;">
            If you did not request this, you can safely ignore this email.
          </p>
          <p style="margin: 0; font-size: 12px; color: #94a3b8;">Prohori AI Security Gateway</p>
        </div>
        """
        sent = send_email(user.email, subject, body_text, body_html)
        if not sent:
            logger.warning("Password reset email could not be sent", user_id=str(user.id))

    return {
        "message": "If an account with that email exists, a password reset link has been sent."
    }


@router.post("/reset-password")
async def reset_password(
    payload: ResetPasswordRequest,
    db: Session = Depends(get_db),
):
    """Validate a password reset token and update the user's password."""
    if len(payload.new_password) < 6:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Password must be at least 6 characters long.",
        )

    settings = get_settings()
    try:
        decoded = jwt.decode(
            payload.token,
            settings.jwt_secret,
            algorithms=[settings.jwt_algorithm],
        )
    except JWTError:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid or expired password reset link.",
        )

    if decoded.get("purpose") != "password_reset" or not decoded.get("sub"):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid password reset token.",
        )

    user = db.query(User).filter(User.id == decoded["sub"]).first()
    if not user:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Account not found.",
        )

    user.password_hash = AuthService.get_password_hash(payload.new_password)
    db.commit()
    logger.info("Password reset completed", user_id=str(user.id))

    return {"message": "Password has been reset successfully. You can now sign in."}


@router.post("/refresh", response_model=TokenResponse)
async def refresh_access_token(
    payload: RefreshTokenRequest,
    db: Session = Depends(get_db),
):
    """Exchange a valid refresh token for a new access token and refresh token."""
    settings = get_settings()
    credentials_exception = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Invalid or expired refresh token",
    )
    try:
        decoded = jwt.decode(
            payload.refresh_token,
            settings.jwt_secret,
            algorithms=[settings.jwt_algorithm],
            options={"leeway": 10},
        )
        if decoded.get("type") != "refresh" or not decoded.get("sub"):
            raise credentials_exception
        user_id = decoded["sub"]
    except JWTError:
        raise credentials_exception

    user = db.query(User).filter(User.id == user_id).first()
    if not user or not user.is_active:
        raise credentials_exception

    new_access_token = AuthService.create_access_token(str(user.id))
    new_refresh_token = AuthService.create_refresh_token(str(user.id))
    return {
        "access_token": new_access_token,
        "refresh_token": new_refresh_token,
        "token_type": "bearer",
        "user": {
            "id": str(user.id),
            "email": user.email,
            "username": user.username,
            "role": user.role,
            "approval_status": getattr(user, "approval_status", "approved"),
            "is_active": user.is_active,
        },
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

    # Generate access & refresh tokens
    access_token = AuthService.create_access_token(str(user.id))
    refresh_token = AuthService.create_refresh_token(str(user.id))

    return {
        "access_token": access_token,
        "refresh_token": refresh_token,
        "token_type": "bearer",
        "user": {
            "id": str(user.id),
            "email": user.email,
            "username": user.username,
            "role": user.role,
            "approval_status": getattr(user, "approval_status", "approved"),
            "is_active": user.is_active
        }
    }


class ForgotPasswordRequest(BaseModel):
    email: EmailStr


class ResetPasswordRequest(BaseModel):
    token: str
    new_password: str


@router.post("/forgot-password")
async def forgot_password(
    payload: ForgotPasswordRequest,
    http_request: Request,
    db: Session = Depends(get_db),
):
    """Send a password reset link if the email belongs to an existing account."""
    settings = get_settings()
    user = db.query(User).filter(User.email == payload.email).first()

    if user:
        expire = datetime.utcnow() + timedelta(minutes=15)
        reset_token = jwt.encode(
            {
                "sub": str(user.id),
                "purpose": "password_reset",
                "exp": expire,
                "iat": datetime.utcnow(),
            },
            settings.jwt_secret,
            algorithm=settings.jwt_algorithm,
        )
        origin = http_request.headers.get("origin") or settings.frontend_url
        reset_link = f"{origin.rstrip('/')}/reset-password?token={reset_token}"

        subject = "Reset your Prohori AI password"
        body_text = (
            f"Hello {user.username},\n\n"
            f"We received a request to reset your Prohori AI password.\n"
            f"Click the link below to set a new password (valid for 15 minutes):\n\n"
            f"{reset_link}\n\n"
            f"If you did not request this, you can safely ignore this email.\n\n"
            f"— Prohori AI Security Team"
        )
        body_html = f"""
        <div style="font-family: Arial, sans-serif; max-width: 520px; margin: 0 auto; padding: 24px; color: #0f172a;">
          <h2 style="margin: 0 0 12px; color: #0f766e;">Reset your Prohori AI password</h2>
          <p style="margin: 0 0 16px; line-height: 1.6;">Hello <strong>{user.username}</strong>,</p>
          <p style="margin: 0 0 20px; line-height: 1.6;">
            We received a request to reset your Prohori AI password. Click the button below to set a new password.
            This link expires in <strong>15 minutes</strong>.
          </p>
          <p style="margin: 0 0 24px;">
            <a href="{reset_link}" style="display: inline-block; background: #0f766e; color: #ffffff; text-decoration: none; padding: 12px 20px; border-radius: 8px; font-weight: 600;">
              Reset Password
            </a>
          </p>
          <p style="margin: 0 0 8px; font-size: 13px; color: #475569;">
            If you did not request this, you can safely ignore this email.
          </p>
          <p style="margin: 0; font-size: 12px; color: #94a3b8;">Prohori AI Security Gateway</p>
        </div>
        """
        sent = send_email(user.email, subject, body_text, body_html)
        if not sent:
            logger.warning("Password reset email could not be sent", user_id=str(user.id))

    return {
        "message": "If an account with that email exists, a password reset link has been sent."
    }


@router.post("/reset-password")
async def reset_password(
    payload: ResetPasswordRequest,
    db: Session = Depends(get_db),
):
    """Validate a password reset token and update the user's password."""
    if len(payload.new_password) < 6:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Password must be at least 6 characters long.",
        )

    settings = get_settings()
    try:
        decoded = jwt.decode(
            payload.token,
            settings.jwt_secret,
            algorithms=[settings.jwt_algorithm],
        )
    except JWTError:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid or expired password reset link.",
        )

    if decoded.get("purpose") != "password_reset" or not decoded.get("sub"):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid password reset token.",
        )

    user = db.query(User).filter(User.id == decoded["sub"]).first()
    if not user:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Account not found.",
        )

    user.password_hash = AuthService.get_password_hash(payload.new_password)
    db.commit()
    logger.info("Password reset completed", user_id=str(user.id))

    return {"message": "Password has been reset successfully. You can now sign in."}


@router.post("/refresh", response_model=TokenResponse)
async def refresh_access_token(
    payload: RefreshTokenRequest,
    db: Session = Depends(get_db),
):
    """Exchange a valid refresh token for a new access token and refresh token."""
    settings = get_settings()
    credentials_exception = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Invalid or expired refresh token",
    )
    try:
        decoded = jwt.decode(
            payload.refresh_token,
            settings.jwt_secret,
            algorithms=[settings.jwt_algorithm],
            options={"leeway": 10},
        )
        if decoded.get("type") != "refresh" or not decoded.get("sub"):
            raise credentials_exception
        user_id = decoded["sub"]
    except JWTError:
        raise credentials_exception

    user = db.query(User).filter(User.id == user_id).first()
    if not user or not user.is_active:
        raise credentials_exception

    new_access_token = AuthService.create_access_token(str(user.id))
    new_refresh_token = AuthService.create_refresh_token(str(user.id))
    return {
        "access_token": new_access_token,
        "refresh_token": new_refresh_token,
        "token_type": "bearer",
        "user": {
            "id": str(user.id),
            "email": user.email,
            "username": user.username,
            "role": user.role,
            "approval_status": getattr(user, "approval_status", "approved"),
            "is_active": user.is_active,
        },
    }
