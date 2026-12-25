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


class RequestJoinWorkspaceRequest(BaseModel):
    workspace_id: str


def _normalize_domain(domain: Optional[str]) -> Optional[str]:
    if not domain:
        return None
    cleaned = domain.strip().lower()
    for prefix in ("https://", "http://"):
        if cleaned.startswith(prefix):
            cleaned = cleaned[len(prefix):]
    cleaned = cleaned.split("/")[0].lstrip("@").strip()
    return cleaned or None


def _extract_email_domain(email: str) -> str:
    return email.strip().lower().split("@")[-1] if "@" in email else ""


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
        user_domain = _extract_email_domain(current_user.email)
        discovered = None
        if user_domain:
            all_ws = db.query(CompanyWorkspace).filter(CompanyWorkspace.domain.isnot(None)).all()
            for candidate in all_ws:
                if _normalize_domain(candidate.domain) == user_domain:
                    existing_req = (
                        db.query(CompanyInvite)
                        .filter(
                            CompanyInvite.company_id == candidate.id,
                            CompanyInvite.email == current_user.email.lower(),
                        )
                        .order_by(CompanyInvite.created_at.desc())
                        .first()
                    )
                    discovered = {
                        "id": str(candidate.id),
                        "name": candidate.name,
                        "domain": _normalize_domain(candidate.domain),
                        "request_status": existing_req.status if existing_req else None,
                    }
                    break
        return {
            "workspace": None,
            "members": [],
            "invites": [],
            "usage": None,
            "discovered_workspace": discovered,
        }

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

    is_company_admin = (
        ws.owner_user_id == current_user.id
        or current_user.role in ("super_admin", "client_admin")
        or any(
            m.user_id == current_user.id and m.role == "company_admin"
            for m, _ in members_rows
        )
    )

    invites = []
    if is_company_admin:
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
                "token": inv.token,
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

    total_tokens_used = sum((m.tokens_used or 0) for m, _ in members_rows)
    token_pool_total = (ws.monthly_quota or 50000) * 20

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
            "token_pool_used": total_tokens_used,
            "token_pool_total": token_pool_total,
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


class CreateJoinLinkRequest(BaseModel):
    role: str = "company_member"


@router.post("/join-link")
async def create_workspace_join_link(
    payload: CreateJoinLinkRequest,
    http_request: Request,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Generate a shareable workspace join link without requiring an email."""
    ws = _get_user_workspace(db, current_user)
    if not ws:
        raise HTTPException(status_code=404, detail="Create a company workspace first.")

    membership = (
        db.query(CompanyMember)
        .filter(CompanyMember.company_id == ws.id, CompanyMember.user_id == current_user.id)
        .first()
    )
    is_privileged = current_user.role in ("super_admin", "admin", "company_admin", "client_admin") or (
        membership and membership.role == "company_admin"
    )
    if not is_privileged:
        raise HTTPException(status_code=403, detail="Only a Company Admin can create join links.")

    token = secrets.token_urlsafe(24)
    ws_domain = _normalize_domain(ws.domain) or "workspace.local"
    role = payload.role if payload.role in ("company_admin", "company_member") else "company_member"
    invite = CompanyInvite(
        company_id=ws.id,
        email=f"join-link-{token[:8]}@{ws_domain}",
        role=role,
        token=token,
        invited_by_id=current_user.id,
    )
    db.add(invite)
    db.commit()

    settings = get_settings()
    origin = http_request.headers.get("origin") or settings.frontend_url
    join_link = f"{origin.rstrip('/')}/company-workspace?invite={token}"
    return {
        "message": "Join link created.",
        "invite_id": str(invite.id),
        "token": token,
        "join_link": join_link,
        "role": role,
        "status": "pending",
    }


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

    ws_domain = _normalize_domain(ws.domain)
    if ws_domain and _extract_email_domain(payload.email) != ws_domain:
        raise HTTPException(
            status_code=400,
            detail=f"Only @{ws_domain} email addresses can be invited to {ws.name}.",
        )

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

    return {
        "message": f"Invitation created for {payload.email}",
        "invite_id": str(invite.id),
        "token": token,
        "join_link": join_link,
        "status": "pending",
    }


@router.post("/invite/accept")
async def accept_company_invite(
    payload: AcceptInviteRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Accept a company workspace invitation token (submits for Client Admin approval)."""
    invite = db.query(CompanyInvite).filter(CompanyInvite.token == payload.token).first()
    if not invite or invite.status in ("revoked", "rejected"):
        raise HTTPException(status_code=404, detail="Invalid or expired invitation.")

    ws = db.query(CompanyWorkspace).filter(CompanyWorkspace.id == invite.company_id).first()
    if not ws:
        raise HTTPException(status_code=404, detail="Workspace not found.")

    ws_domain = _normalize_domain(ws.domain)
    if ws_domain and _extract_email_domain(current_user.email) != ws_domain:
        raise HTTPException(
            status_code=403,
            detail=f"Only @{ws_domain} accounts can join {ws.name}.",
        )

    existing = (
        db.query(CompanyMember)
        .filter(CompanyMember.company_id == invite.company_id, CompanyMember.user_id == current_user.id)
        .first()
    )
    if existing:
        return {"status": "accepted", "message": f"You are already a member of {ws.name}."}

    if invite.status == "pending_approval":
        return {"status": "pending_approval", "message": f"Your request to join {ws.name} is already pending Client Admin approval."}

    if invite.status == "accepted":
        raise HTTPException(status_code=400, detail="This invitation has already been used.")

    invite.email = current_user.email.lower()
    invite.status = "pending_approval"
    db.commit()
    return {
        "status": "pending_approval",
        "message": f"Join request submitted for {ws.name}. Waiting for Client Admin approval.",
    }


@router.post("/workspace/request-join")
async def request_join_workspace(
    payload: RequestJoinWorkspaceRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Request to join a domain-matched company workspace (requires Client Admin approval)."""
    existing_ws = _get_user_workspace(db, current_user)
    if existing_ws:
        raise HTTPException(status_code=400, detail="You already belong to a company workspace.")

    ws = db.query(CompanyWorkspace).filter(CompanyWorkspace.id == payload.workspace_id).first()
    if not ws:
        raise HTTPException(status_code=404, detail="Workspace not found.")

    ws_domain = _normalize_domain(ws.domain)
    if ws_domain and _extract_email_domain(current_user.email) != ws_domain:
        raise HTTPException(
            status_code=403,
            detail=f"Only @{ws_domain} accounts can request to join {ws.name}.",
        )

    existing_req = (
        db.query(CompanyInvite)
        .filter(
            CompanyInvite.company_id == ws.id,
            CompanyInvite.email == current_user.email.lower(),
            CompanyInvite.status.in_(["pending", "pending_approval"]),
        )
        .first()
    )
    if existing_req:
        existing_req.status = "pending_approval"
        db.commit()
        return {"status": "pending_approval", "message": f"Join request is pending approval from {ws.name} admin."}

    req = CompanyInvite(
        company_id=ws.id,
        email=current_user.email.lower(),
        role="company_member",
        token=secrets.token_urlsafe(24),
        status="pending_approval",
        invited_by_id=current_user.id,
    )
    db.add(req)
    db.commit()
    return {"status": "pending_approval", "message": f"Join request sent to {ws.name} admin for approval."}


@router.post("/invites/{invite_id}/approve")
async def approve_company_invite(
    invite_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Client Admin: approve a pending invite or join request."""
    ws = _require_company_admin(db, current_user)
    invite = (
        db.query(CompanyInvite)
        .filter(CompanyInvite.id == invite_id, CompanyInvite.company_id == ws.id)
        .first()
    )
    if not invite:
        raise HTTPException(status_code=404, detail="Invitation or join request not found.")
    if invite.status not in ("pending", "pending_approval"):
        raise HTTPException(status_code=400, detail=f"Cannot approve request with status '{invite.status}'.")

    target_user = db.query(User).filter(func.lower(User.email) == invite.email.lower()).first()
    if not target_user:
        raise HTTPException(
            status_code=400,
            detail=f"User {invite.email} has not registered an account yet. They must sign up or click the invite link first.",
        )

    existing = (
        db.query(CompanyMember)
        .filter(CompanyMember.company_id == ws.id, CompanyMember.user_id == target_user.id)
        .first()
    )
    if not existing:
        db.add(CompanyMember(company_id=ws.id, user_id=target_user.id, role=invite.role))
    invite.status = "accepted"
    if target_user.role == "user" and invite.role == "company_admin":
        target_user.role = "company_admin"
    db.commit()
    return {"message": f"{target_user.email} approved and added to {ws.name}.", "status": "accepted"}


@router.post("/invites/{invite_id}/reject")
async def reject_company_invite(
    invite_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Client Admin: reject or revoke a pending invite or join request."""
    ws = _require_company_admin(db, current_user)
    invite = (
        db.query(CompanyInvite)
        .filter(CompanyInvite.id == invite_id, CompanyInvite.company_id == ws.id)
        .first()
    )
    if not invite:
        raise HTTPException(status_code=404, detail="Invitation or join request not found.")
    invite.status = "rejected"
    db.commit()
    return {"message": f"Request for {invite.email} rejected.", "status": "rejected"}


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


class TokenTopUpRequest(BaseModel):
    tokens: int = 500000


@router.post("/tokens/topup")
async def topup_organization_tokens(
    payload: TokenTopUpRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Client Admin: add tokens to the shared organization token pool (Demo Billing)."""
    ws = _require_company_admin(db, current_user)
    added_tokens = max(100000, min(payload.tokens, 10_000_000))
    ws.monthly_quota = (ws.monthly_quota or 50000) + (added_tokens // 20)
    db.commit()
    db.refresh(ws)
    return {
        "message": f"Added {added_tokens:,} tokens to {ws.name}'s shared token pool.",
        "token_pool_total": ws.monthly_quota * 20,
        "monthly_quota": ws.monthly_quota,
    }
