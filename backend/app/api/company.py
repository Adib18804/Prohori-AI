"""Multi-tenant Company Workspace & RBAC API endpoints."""

from datetime import datetime, timedelta
import json
import secrets
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, Request, status
from pydantic import BaseModel, EmailStr
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.config import get_settings
from app.database import get_db
from app.models import AuditEvent, User
from app.models.company import CompanyInvite, CompanyMember, CompanyWorkspace
from app.services.email_service import send_email

router = APIRouter()


class CreateWorkspaceRequest(BaseModel):
    name: str
    domain: Optional[str] = None
    plan: str = "team"


class InviteMemberRequest(BaseModel):
    email: EmailStr
    role: str = "company_member"  # company_member | company_admin


class AcceptInviteRequest(BaseModel):
    token: str


def _get_user_workspace(db: Session, user: User) -> Optional[CompanyWorkspace]:
    membership = db.query(CompanyMember).filter(CompanyMember.user_id == user.id).first()
    if membership:
        return db.query(CompanyWorkspace).filter(CompanyWorkspace.id == membership.company_id).first()
    return db.query(CompanyWorkspace).filter(CompanyWorkspace.owner_user_id == user.id).first()


@router.get("/workspace")
async def get_company_workspace(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Get the current user's multi-tenant company workspace, members, invites, and usage."""
    ws = _get_user_workspace(db, current_user)
    if not ws:
        return {"workspace": None, "members": [], "invites": [], "usage": None}

    members_rows = (
        db.query(CompanyMember, User)
        .join(User, User.id == CompanyMember.user_id)
        .filter(CompanyMember.company_id == ws.id)
        .all()
    )
    members = [
        {
            "id": str(u.id),
            "email": u.email,
            "username": u.username,
            "role": m.role,
            "monthly_token_limit": m.monthly_token_limit or ws.default_token_limit,
            "tokens_used": m.tokens_used or 0,
            "joined_at": m.joined_at.isoformat() if m.joined_at else None,
        }
        for m, u in members_rows
    ]

    invites_rows = (
        db.query(CompanyInvite)
        .filter(CompanyInvite.company_id == ws.id)
        .order_by(CompanyInvite.created_at.desc())
        .all()
    )
    invites = [
        {
            "id": str(inv.id),
            "email": inv.email,
            "role": inv.role,
            "status": inv.status,
            "created_at": inv.created_at.isoformat() if inv.created_at else None,
        }
        for inv in invites_rows
    ]

    member_ids = [u.id for _, u in members_rows] or [current_user.id]
    total_requests = (
        db.query(func.count(AuditEvent.id))
        .filter(AuditEvent.user_id.in_(member_ids))
        .scalar()
        or 0
    )

    return {
        "workspace": {
            "id": str(ws.id),
            "name": ws.name,
            "domain": ws.domain,
            "plan": ws.plan,
            "seat_limit": ws.seat_limit,
            "monthly_quota": ws.monthly_quota,
            "account_manager_email": ws.account_manager_email,
            "created_at": ws.created_at.isoformat() if ws.created_at else None,
        },
        "members": members,
        "invites": invites,
        "usage": {
            "seats_used": len(members),
            "seat_limit": ws.seat_limit,
            "requests_used": total_requests,
            "monthly_quota": ws.monthly_quota,
        },
    }


@router.post("/workspace", status_code=status.HTTP_201_CREATED)
async def create_company_workspace(
    payload: CreateWorkspaceRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Create a new multi-tenant company workspace and assign current user as company_admin."""
    existing = _get_user_workspace(db, current_user)
    if existing:
        raise HTTPException(status_code=400, detail="You already belong to a company workspace.")

    ws = CompanyWorkspace(
        name=payload.name.strip(),
        domain=payload.domain.strip() if payload.domain else None,
        plan=payload.plan,
        owner_user_id=current_user.id,
    )
    db.add(ws)
    db.flush()

    member = CompanyMember(
        company_id=ws.id,
        user_id=current_user.id,
        role="company_admin",
    )
    db.add(member)
    if current_user.role == "user":
        current_user.role = "company_admin"
    db.commit()
    db.refresh(ws)

    return {"id": str(ws.id), "name": ws.name, "plan": ws.plan, "role": current_user.role}


@router.post("/invite")
async def invite_company_member(
    payload: InviteMemberRequest,
    http_request: Request,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Invite a team member by email to the company workspace."""
    ws = _get_user_workspace(db, current_user)
    if not ws:
        raise HTTPException(status_code=404, detail="Create a company workspace first.")

    membership = (
        db.query(CompanyMember)
        .filter(CompanyMember.company_id == ws.id, CompanyMember.user_id == current_user.id)
        .first()
    )
    is_privileged = current_user.role in ("super_admin", "admin", "company_admin") or (
        membership and membership.role == "company_admin"
    )
    if not is_privileged:
        raise HTTPException(status_code=403, detail="Only a Company Admin can invite members.")

    token = secrets.token_urlsafe(24)
    invite = CompanyInvite(
        company_id=ws.id,
        email=payload.email.lower(),
        role=payload.role if payload.role in ("company_admin", "company_member") else "company_member",
        token=token,
        invited_by_id=current_user.id,
    )
    db.add(invite)
    db.commit()

    settings = get_settings()
    origin = http_request.headers.get("origin") or settings.frontend_url
    join_link = f"{origin.rstrip('/')}/company-workspace?invite={token}"
    send_email(
        payload.email,
        f"You're invited to {ws.name} on Prohori AI",
        f"Hello,\n\n{current_user.username} invited you to join {ws.name} on Prohori AI as {invite.role}.\nAccept here: {join_link}\n",
        f"<p>Hello,</p><p><strong>{current_user.username}</strong> invited you to join <strong>{ws.name}</strong> on Prohori AI.</p><p><a href='{join_link}'>Accept Invitation</a></p>",
    )

    return {"message": f"Invitation sent to {payload.email}", "invite_id": str(invite.id), "status": "pending"}


@router.post("/invite/accept")
async def accept_company_invite(
    payload: AcceptInviteRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Accept a company workspace invitation token."""
    invite = db.query(CompanyInvite).filter(CompanyInvite.token == payload.token, CompanyInvite.status == "pending").first()
    if not invite:
        raise HTTPException(status_code=404, detail="Invalid or expired invitation.")

    existing = db.query(CompanyMember).filter(CompanyMember.company_id == invite.company_id, CompanyMember.user_id == current_user.id).first()
    if not existing:
        db.add(CompanyMember(company_id=invite.company_id, user_id=current_user.id, role=invite.role))
    invite.status = "accepted"
    if current_user.role == "user" and invite.role == "company_admin":
        current_user.role = "company_admin"
    db.commit()
    return {"message": "Joined company workspace successfully."}


class UpdateModelsRequest(BaseModel):
    allowed_models: List[str]


class UpdateMemberLimitRequest(BaseModel):
    monthly_token_limit: int


class SupportAccessRequest(BaseModel):
    enabled: bool
    hours: int = 2


def _require_company_admin(db: Session, user: User) -> CompanyWorkspace:
    ws = _get_user_workspace(db, user)
    if not ws:
        raise HTTPException(status_code=404, detail="No company workspace found.")
    membership = db.query(CompanyMember).filter(
        CompanyMember.company_id == ws.id,
        CompanyMember.user_id == user.id,
    ).first()
    is_admin = (
        ws.owner_user_id == user.id
        or user.role in ("client_admin", "company_admin")
        or (membership and membership.role == "company_admin")
    )
    if not is_admin:
        raise HTTPException(status_code=403, detail="Client Admin access required.")
    return ws


@router.put("/models")
async def update_allowed_models(
    payload: UpdateModelsRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Client Admin: toggle allowed AI models for the organization."""
    ws = _require_company_admin(db, current_user)
    ws.allowed_models = json.dumps(payload.allowed_models)
    db.commit()
    return {"allowed_models": payload.allowed_models}


@router.put("/members/{user_id}/limit")
async def update_member_token_limit(
    user_id: str,
    payload: UpdateMemberLimitRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Client Admin: set monthly token limit for a specific org member."""
    ws = _require_company_admin(db, current_user)
    member = db.query(CompanyMember).filter(
        CompanyMember.company_id == ws.id,
        CompanyMember.user_id == user_id,
    ).first()
    if not member:
        raise HTTPException(status_code=404, detail="Member not found in your organization.")
    member.monthly_token_limit = max(0, payload.monthly_token_limit)
    db.commit()
    return {"user_id": user_id, "monthly_token_limit": member.monthly_token_limit}


@router.get("/audit")
async def get_org_audit_logs(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Client Admin: view organization-scoped audit logs (never exposes passwords)."""
    ws = _require_company_admin(db, current_user)
    member_ids = [
        m.user_id
        for m in db.query(CompanyMember).filter(CompanyMember.company_id == ws.id).all()
    ]
    if not member_ids:
        return {"events": []}
    events = (
        db.query(AuditEvent)
        .filter(AuditEvent.user_id.in_(member_ids))
        .order_by(AuditEvent.created_at.desc())
        .limit(50)
        .all()
    )
    return {
        "events": [
            {
                "id": str(e.id),
                "user_id": str(e.user_id) if e.user_id else None,
                "event_type": e.event_type,
                "success": e.success,
                "created_at": e.created_at.isoformat() if e.created_at else None,
            }
            for e in events
        ]
    }


@router.post("/support-access")
async def toggle_support_access(
    payload: SupportAccessRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Client Admin: grant or revoke temporary consent-based support access for Prohori CTO."""
    ws = _require_company_admin(db, current_user)
    if payload.enabled:
        ws.support_access_expires_at = datetime.utcnow() + timedelta(hours=max(1, min(payload.hours, 24)))
    else:
        ws.support_access_expires_at = None
    db.commit()
    return {
        "support_access_enabled": ws.support_access_expires_at is not None,
        "support_access_expires_at": ws.support_access_expires_at.isoformat() if ws.support_access_expires_at else None,
    }
