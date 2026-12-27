"""Multi-tenant Company Workspace & RBAC API endpoints."""

from datetime import datetime, timedelta, timezone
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
from app.models import (
    AuditEvent,
    ProductNotification,
    ProtectedRequest,
    Session as ChatSession,
    TriageResult,
    User,
    Verdict,
)
from app.models.models import ViolationLog
from app.models.company import CompanyInvite, CompanyMember, CompanyWorkspace
from app.services.email_service import send_email
from app.services.realtime import publish_user_event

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

    now_utc = datetime.now(timezone.utc)
    members_rows = (
        db.query(CompanyMember, User)
        .join(User, User.id == CompanyMember.user_id)
        .filter(CompanyMember.company_id == ws.id)
        .order_by(CompanyMember.joined_at.asc())
        .all()
    )
    member_ids = [u.id for _, u in members_rows]

    req_counts_map = {}
    if member_ids:
        req_counts = (
            db.query(ProtectedRequest.user_id, func.count(ProtectedRequest.id))
            .filter(ProtectedRequest.user_id.in_(member_ids))
            .group_by(ProtectedRequest.user_id)
            .all()
        )
        req_counts_map = {uid: cnt for uid, cnt in req_counts}

    def _is_user_suspended(u: User) -> bool:
        if not u.is_active:
            return True
        if u.banned_until:
            bu = u.banned_until
            if bu.tzinfo is None:
                bu = bu.replace(tzinfo=timezone.utc)
            if bu > now_utc:
                return True
        return False

    members = [
        {
            "id": str(u.id),
            "email": u.email,
            "username": u.username,
            "role": m.role,
            "platform_role": u.role,
            "is_owner": ws.owner_user_id == u.id,
            "is_active": bool(u.is_active),
            "is_suspended": _is_user_suspended(u),
            "banned_until": u.banned_until.isoformat() if u.banned_until else None,
            "ban_reason": u.ban_reason,
            "warnings_count": u.warnings_count or 0,
            "total_violations": u.total_violations or 0,
            "monthly_token_limit": m.monthly_token_limit if m.monthly_token_limit is not None else ws.default_token_limit,
            "tokens_used": m.tokens_used or 0,
            "requests_count": req_counts_map.get(u.id, 0),
            "last_login": u.last_login.isoformat() if u.last_login else None,
            "joined_at": m.joined_at.isoformat() if m.joined_at else None,
            "created_at": u.created_at.isoformat() if u.created_at else None,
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

    effective_member_ids = member_ids or [current_user.id]
    total_requests = (
        db.query(func.count(ProtectedRequest.id))
        .filter(ProtectedRequest.user_id.in_(effective_member_ids))
        .scalar()
        or 0
    )

    total_tokens_used = sum((m.tokens_used or 0) for m, _ in members_rows)
    token_pool_total = (ws.monthly_quota or 50000) * 20

    parsed_models = None
    if ws.allowed_models:
        try:
            parsed_models = json.loads(ws.allowed_models)
        except Exception:
            parsed_models = None

    return {
        "workspace": {
            "id": str(ws.id),
            "name": ws.name,
            "domain": ws.domain,
            "plan": ws.plan,
            "seat_limit": ws.seat_limit,
            "monthly_quota": ws.monthly_quota,
            "default_token_limit": ws.default_token_limit,
            "allowed_models": parsed_models,
            "support_access_expires_at": ws.support_access_expires_at.isoformat() if ws.support_access_expires_at else None,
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
    monthly_token_limit: Optional[int] = None


class UpdateMemberRoleRequest(BaseModel):
    role: str  # company_member | company_admin


class MemberWarnRequest(BaseModel):
    reason: str = "Organization security policy warning issued by Client Admin."


class MemberSuspendRequest(BaseModel):
    duration_hours: Optional[int] = 24
    permanent: bool = False
    reason: str = "Suspended by Organization Client Admin."


class MemberUnsuspendRequest(BaseModel):
    reason: str = "Account restored by Organization Client Admin."


class SupportAccessRequest(BaseModel):
    enabled: bool = True
    minutes: int = 30
    hours: Optional[int] = None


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


def _get_org_member_or_404(db: Session, ws: CompanyWorkspace, user_id: str):
    row = (
        db.query(CompanyMember, User)
        .join(User, User.id == CompanyMember.user_id)
        .filter(CompanyMember.company_id == ws.id, CompanyMember.user_id == user_id)
        .first()
    )
    if not row:
        raise HTTPException(status_code=404, detail="Member not found in your organization.")
    return row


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
    member, target_user = _get_org_member_or_404(db, ws, user_id)
    if payload.monthly_token_limit is None:
        member.monthly_token_limit = None
    else:
        member.monthly_token_limit = max(0, payload.monthly_token_limit)

    db.add(AuditEvent(
        event_type="company.member.token_limit_updated",
        user_id=target_user.id,
        event_data={
            "target_email": target_user.email,
            "monthly_token_limit": member.monthly_token_limit,
            "updated_by": current_user.email,
            "organization": ws.name,
        },
        risk_level="LOW",
        success=True,
    ))
    db.commit()
    return {
        "user_id": user_id,
        "monthly_token_limit": member.monthly_token_limit if member.monthly_token_limit is not None else ws.default_token_limit,
        "message": f"Token limit updated for {target_user.username}.",
    }


@router.get("/members/{user_id}/details")
async def get_org_member_details(
    user_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    Client Admin Data Plane: Inspect full org member profile (never exposes password),
    token consumption & quota, chat sessions, prompts, security verdicts, and violations.
    Strictly isolated to the Client Admin's own organization.
    """
    ws = _require_company_admin(db, current_user)
    member, target_user = _get_org_member_or_404(db, ws, user_id)
    now_utc = datetime.now(timezone.utc)

    is_suspended = not target_user.is_active
    if not is_suspended and target_user.banned_until:
        bu = target_user.banned_until
        if bu.tzinfo is None:
            bu = bu.replace(tzinfo=timezone.utc)
        is_suspended = bu > now_utc

    effective_limit = (
        member.monthly_token_limit
        if member.monthly_token_limit is not None
        else (ws.default_token_limit or 100000)
    )
    tokens_used = member.tokens_used or 0
    token_percent = min(100.0, round((tokens_used / effective_limit) * 100, 1)) if effective_limit > 0 else 0.0

    # Sessions for this org member
    sessions = (
        db.query(ChatSession)
        .filter(ChatSession.user_id == target_user.id)
        .order_by(ChatSession.updated_at.desc())
        .limit(30)
        .all()
    )
    session_name_map = {s.id: (s.session_name or "Protected Chat") for s in sessions}

    # Protected requests (prompts) + triage + verdicts
    requests_rows = (
        db.query(ProtectedRequest)
        .filter(ProtectedRequest.user_id == target_user.id)
        .order_by(ProtectedRequest.created_at.desc())
        .limit(100)
        .all()
    )
    req_ids = [r.id for r in requests_rows]

    triage_map = {}
    verdict_map = {}
    if req_ids:
        for tr in db.query(TriageResult).filter(TriageResult.request_id.in_(req_ids)).all():
            triage_map[tr.request_id] = tr
        for vd in db.query(Verdict).filter(Verdict.request_id.in_(req_ids)).order_by(Verdict.created_at.desc()).all():
            if vd.request_id not in verdict_map:
                verdict_map[vd.request_id] = vd

    session_msg_counts = {}
    chats = []
    allowed_count = 0
    blocked_count = 0
    redacted_count = 0

    for r in requests_rows:
        if r.session_id:
            session_msg_counts[r.session_id] = session_msg_counts.get(r.session_id, 0) + 1
        tr = triage_map.get(r.id)
        vd = verdict_map.get(r.id)

        if vd:
            final_verdict = vd.verdict
            risk_level = vd.risk_level
            confidence = float(vd.confidence) if vd.confidence is not None else None
            attack_types = list(vd.attack_types or [])
            reason = vd.reason
            model_used = vd.model_used or (tr.model_used if tr else None)
            processing_time_ms = vd.processing_time_ms or (tr.processing_time_ms if tr else None)
            redacted_prompt = vd.redacted_prompt
        elif tr:
            final_verdict = "ALLOW" if tr.classification == "SAFE" else "BLOCK"
            risk_level = "LOW" if tr.classification == "SAFE" else ("HIGH" if tr.classification == "HIGH_RISK" else "MEDIUM")
            confidence = float(tr.confidence) if tr.confidence is not None else None
            attack_types = list(tr.attack_types or [])
            reason = tr.reason or f"Fast-lane triage classified as {tr.classification}"
            model_used = tr.model_used
            processing_time_ms = tr.processing_time_ms
            redacted_prompt = None
        else:
            final_verdict = "ALLOW"
            risk_level = "LOW"
            confidence = None
            attack_types = []
            reason = "Screened by Prohori gateway"
            model_used = None
            processing_time_ms = None
            redacted_prompt = None

        if final_verdict == "ALLOW":
            allowed_count += 1
        elif final_verdict == "BLOCK":
            blocked_count += 1
        elif final_verdict == "REDACT":
            redacted_count += 1

        chats.append({
            "id": str(r.id),
            "session_id": str(r.session_id) if r.session_id else None,
            "session_name": session_name_map.get(r.session_id, "Protected Chat") if r.session_id else "Protected Chat",
            "prompt": r.original_prompt,
            "verdict": final_verdict,
            "risk_level": risk_level,
            "risk_score": float(tr.risk_score) if tr and tr.risk_score is not None else None,
            "confidence": confidence,
            "attack_types": attack_types,
            "reason": reason,
            "model_used": model_used,
            "processing_time_ms": processing_time_ms,
            "redacted_prompt": redacted_prompt,
            "created_at": r.created_at.isoformat() if r.created_at else None,
        })

    # Violations for this member
    violations_rows = (
        db.query(ViolationLog)
        .filter(ViolationLog.user_id == target_user.id)
        .order_by(ViolationLog.created_at.desc())
        .limit(50)
        .all()
    )
    violations = [
        {
            "id": str(v.id),
            "prompt": v.prompt,
            "verdict": v.verdict,
            "risk_level": v.risk_level,
            "attack_types": list(v.attack_types or []),
            "warned": bool(v.warned),
            "banned": bool(v.banned),
            "created_at": v.created_at.isoformat() if v.created_at else None,
        }
        for v in violations_rows
    ]

    # Recent audit events for this member
    audit_rows = (
        db.query(AuditEvent)
        .filter(AuditEvent.user_id == target_user.id)
        .order_by(AuditEvent.created_at.desc())
        .limit(30)
        .all()
    )
    audit_events = [
        {
            "id": str(a.id),
            "event_type": a.event_type,
            "risk_level": a.risk_level,
            "success": bool(a.success),
            "detail": (a.event_data or {}).get("reason") if isinstance(a.event_data, dict) else None,
            "created_at": a.created_at.isoformat() if a.created_at else None,
        }
        for a in audit_rows
    ]

    return {
        "member": {
            "id": str(target_user.id),
            "username": target_user.username,
            "email": target_user.email,
            "org_role": member.role,
            "platform_role": target_user.role,
            "is_owner": ws.owner_user_id == target_user.id,
            "is_active": bool(target_user.is_active),
            "is_suspended": is_suspended,
            "banned_until": target_user.banned_until.isoformat() if target_user.banned_until else None,
            "ban_reason": target_user.ban_reason,
            "warnings_count": target_user.warnings_count or 0,
            "last_warning_at": target_user.last_warning_at.isoformat() if target_user.last_warning_at else None,
            "total_violations": target_user.total_violations or 0,
            "tokens_used": tokens_used,
            "monthly_token_limit": member.monthly_token_limit,
            "effective_token_limit": effective_limit,
            "token_percent": token_percent,
            "joined_at": member.joined_at.isoformat() if member.joined_at else None,
            "last_login": target_user.last_login.isoformat() if target_user.last_login else None,
            "created_at": target_user.created_at.isoformat() if target_user.created_at else None,
        },
        "stats": {
            "total_requests": len(chats),
            "allowed_count": allowed_count,
            "blocked_count": blocked_count,
            "redacted_count": redacted_count,
            "sessions_count": len(sessions),
            "violations_count": len(violations),
            "tokens_used": tokens_used,
            "token_limit": effective_limit,
            "token_percent": token_percent,
        },
        "sessions": [
            {
                "id": str(s.id),
                "name": s.session_name or "Protected Chat",
                "message_count": session_msg_counts.get(s.id, 0),
                "created_at": s.created_at.isoformat() if s.created_at else None,
                "updated_at": s.updated_at.isoformat() if s.updated_at else None,
            }
            for s in sessions
        ],
        "chats": chats,
        "violations": violations,
        "audit_events": audit_events,
    }


@router.patch("/members/{user_id}/role")
async def update_org_member_role(
    user_id: str,
    payload: UpdateMemberRoleRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Client Admin: promote or demote an organization member (org-scoped roles only)."""
    ws = _require_company_admin(db, current_user)
    if payload.role not in ("company_member", "company_admin"):
        raise HTTPException(
            status_code=400,
            detail="Invalid organization role. Allowed roles: company_member, company_admin.",
        )

    member, target_user = _get_org_member_or_404(db, ws, user_id)

    if ws.owner_user_id == target_user.id and payload.role != "company_admin":
        raise HTTPException(
            status_code=400,
            detail="Cannot demote the organization owner.",
        )

    if member.role == "company_admin" and payload.role == "company_member":
        admin_count = (
            db.query(func.count(CompanyMember.id))
            .filter(CompanyMember.company_id == ws.id, CompanyMember.role == "company_admin")
            .scalar()
            or 0
        )
        if admin_count <= 1:
            raise HTTPException(
                status_code=400,
                detail="Organization must keep at least one Company Admin.",
            )

    old_role = member.role
    member.role = payload.role
    # Keep platform role aligned safely for standard users only (never touch super_admin / prohori_admin)
    if target_user.role in ("user", "client_admin"):
        if payload.role == "company_admin" and target_user.role == "user":
            target_user.role = "client_admin"
        elif payload.role == "company_member" and target_user.role == "client_admin" and ws.owner_user_id != target_user.id:
            target_user.role = "user"

    db.add(AuditEvent(
        event_type="company.member.role_updated",
        user_id=target_user.id,
        event_data={
            "target_email": target_user.email,
            "old_role": old_role,
            "new_role": payload.role,
            "updated_by": current_user.email,
            "organization": ws.name,
        },
        risk_level="LOW",
        success=True,
    ))
    db.commit()
    return {
        "user_id": user_id,
        "role": member.role,
        "message": f"Updated {target_user.username}'s role to {member.role.replace('_', ' ')}.",
    }


@router.post("/members/{user_id}/warn")
async def warn_org_member(
    user_id: str,
    payload: MemberWarnRequest = MemberWarnRequest(),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Client Admin: issue a formal warning to an organization member."""
    ws = _require_company_admin(db, current_user)
    _, target_user = _get_org_member_or_404(db, ws, user_id)

    if target_user.id == current_user.id:
        raise HTTPException(status_code=400, detail="You cannot warn your own account.")
    if ws.owner_user_id == target_user.id:
        raise HTTPException(status_code=403, detail="Cannot warn the organization owner.")

    now = datetime.now(timezone.utc)
    target_user.warnings_count = (target_user.warnings_count or 0) + 1
    target_user.last_warning_at = now

    reason = payload.reason.strip() if payload.reason else f"Warning issued by {ws.name} Admin."
    db.add(AuditEvent(
        event_type="company.member.warn",
        user_id=target_user.id,
        event_data={
            "target_email": target_user.email,
            "reason": reason,
            "warnings_count": target_user.warnings_count,
            "issued_by": current_user.email,
            "organization": ws.name,
        },
        risk_level="MEDIUM",
        success=True,
    ))
    db.add(ProductNotification(
        user_id=target_user.id,
        title=f"Organization warning #{target_user.warnings_count} ({ws.name})",
        body=reason,
        kind="warning",
    ))
    db.commit()
    db.refresh(target_user)

    try:
        publish_user_event(str(target_user.id), "account_status", {
            "action": "warning",
            "warnings_count": target_user.warnings_count,
            "warnings_left": max(0, 3 - (target_user.warnings_count or 0)),
            "reason": reason,
        })
    except Exception:
        pass

    return {
        "user_id": user_id,
        "warnings_count": target_user.warnings_count,
        "message": f"Warning #{target_user.warnings_count} sent to {target_user.username}.",
    }


@router.post("/members/{user_id}/reset-warnings")
async def reset_org_member_warnings(
    user_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Client Admin: reset warning count for an organization member."""
    ws = _require_company_admin(db, current_user)
    _, target_user = _get_org_member_or_404(db, ws, user_id)

    target_user.warnings_count = 0
    target_user.last_warning_at = None

    db.add(AuditEvent(
        event_type="company.member.reset_warnings",
        user_id=target_user.id,
        event_data={
            "target_email": target_user.email,
            "reset_by": current_user.email,
            "organization": ws.name,
        },
        risk_level="LOW",
        success=True,
    ))
    db.commit()
    return {
        "user_id": user_id,
        "warnings_count": 0,
        "message": f"Warnings cleared for {target_user.username}.",
    }


@router.post("/members/{user_id}/suspend")
async def suspend_org_member(
    user_id: str,
    payload: MemberSuspendRequest = MemberSuspendRequest(),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Client Admin: suspend an organization member temporarily or permanently."""
    ws = _require_company_admin(db, current_user)
    _, target_user = _get_org_member_or_404(db, ws, user_id)

    if target_user.id == current_user.id:
        raise HTTPException(status_code=400, detail="You cannot suspend your own account.")
    if ws.owner_user_id == target_user.id:
        raise HTTPException(status_code=403, detail="Cannot suspend the organization owner.")

    now = datetime.now(timezone.utc)
    if payload.permanent:
        ban_until = datetime(9999, 12, 31, 23, 59, 59, tzinfo=timezone.utc)
        duration_label = "permanent"
    else:
        hours = max(1, min(payload.duration_hours or 24, 24 * 365))
        ban_until = now + timedelta(hours=hours)
        duration_label = f"{hours}h"

    reason = payload.reason.strip() if payload.reason else f"Suspended by {ws.name} Admin."
    target_user.banned_until = ban_until
    target_user.ban_reason = reason
    target_user.is_active = False

    db.add(AuditEvent(
        event_type="company.member.suspend",
        user_id=target_user.id,
        event_data={
            "target_email": target_user.email,
            "reason": reason,
            "duration": duration_label,
            "permanent": payload.permanent,
            "issued_by": current_user.email,
            "organization": ws.name,
        },
        risk_level="HIGH",
        success=True,
    ))
    db.add(ProductNotification(
        user_id=target_user.id,
        title="Account permanently suspended" if payload.permanent else "Account temporarily suspended",
        body=reason,
        kind="permanent" if payload.permanent else "temporary",
        ends_at=None if payload.permanent else ban_until.isoformat(),
    ))
    db.commit()

    try:
        publish_user_event(str(target_user.id), "account_status", {
            "action": "banned",
            "account_status": "permanent" if payload.permanent else "temporary",
            "reason": reason,
            "started_at": now.isoformat(),
            "ends_at": None if payload.permanent else ban_until.isoformat(),
        })
    except Exception:
        pass

    return {
        "user_id": user_id,
        "status": "suspended",
        "banned_until": ban_until.isoformat(),
        "message": f"{target_user.username} suspended ({duration_label}).",
    }


@router.post("/members/{user_id}/unsuspend")
async def unsuspend_org_member(
    user_id: str,
    payload: MemberUnsuspendRequest = MemberUnsuspendRequest(),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Client Admin: restore a suspended organization member."""
    ws = _require_company_admin(db, current_user)
    _, target_user = _get_org_member_or_404(db, ws, user_id)

    target_user.banned_until = None
    target_user.ban_reason = None
    target_user.is_active = True

    reason = payload.reason.strip() if payload.reason else f"Account restored by {ws.name} Admin."
    db.add(AuditEvent(
        event_type="company.member.unsuspend",
        user_id=target_user.id,
        event_data={
            "target_email": target_user.email,
            "reason": reason,
            "issued_by": current_user.email,
            "organization": ws.name,
        },
        risk_level="LOW",
        success=True,
    ))
    db.add(ProductNotification(
        user_id=target_user.id,
        title=f"Account restored ({ws.name})",
        body=reason,
        kind="info",
    ))
    db.commit()

    try:
        publish_user_event(str(target_user.id), "account_status", {
            "action": "restored",
            "reason": reason,
        })
    except Exception:
        pass

    return {
        "user_id": user_id,
        "status": "active",
        "message": f"{target_user.username} restored and reactivated.",
    }


@router.delete("/members/{user_id}")
async def remove_org_member(
    user_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Client Admin: remove a member from the organization workspace."""
    ws = _require_company_admin(db, current_user)
    member, target_user = _get_org_member_or_404(db, ws, user_id)

    if target_user.id == current_user.id:
        raise HTTPException(status_code=400, detail="You cannot remove yourself from the workspace.")
    if ws.owner_user_id == target_user.id:
        raise HTTPException(status_code=403, detail="Cannot remove the organization owner.")

    db.delete(member)
    if target_user.role == "client_admin":
        target_user.role = "user"

    db.add(AuditEvent(
        event_type="company.member.removed",
        user_id=target_user.id,
        event_data={
            "target_email": target_user.email,
            "removed_by": current_user.email,
            "organization": ws.name,
        },
        risk_level="MEDIUM",
        success=True,
    ))
    db.commit()
    return {
        "user_id": user_id,
        "message": f"{target_user.username} removed from {ws.name}.",
    }


@router.get("/audit")
async def get_org_audit_logs(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Client Admin: view organization-scoped audit logs (never exposes passwords)."""
    ws = _require_company_admin(db, current_user)
    member_rows = (
        db.query(CompanyMember.user_id, User.email, User.username)
        .join(User, User.id == CompanyMember.user_id)
        .filter(CompanyMember.company_id == ws.id)
        .all()
    )
    if not member_rows:
        return {"logs": [], "events": []}
    member_ids = [r[0] for r in member_rows]
    email_map = {r[0]: r[1] for r in member_rows}
    name_map = {r[0]: r[2] for r in member_rows}

    events = (
        db.query(AuditEvent)
        .filter(AuditEvent.user_id.in_(member_ids))
        .order_by(AuditEvent.created_at.desc())
        .limit(80)
        .all()
    )

    def _format_detail(e: AuditEvent) -> Optional[str]:
        if not isinstance(e.event_data, dict):
            return None
        if e.event_data.get("reason"):
            return str(e.event_data["reason"])
        if e.event_data.get("verdict"):
            return f"Verdict: {e.event_data['verdict']} ({e.event_data.get('risk_level', 'LOW')})"
        if e.event_data.get("new_role"):
            return f"Role changed: {e.event_data.get('old_role')} -> {e.event_data.get('new_role')}"
        if "monthly_token_limit" in e.event_data:
            return f"Token limit set to {e.event_data['monthly_token_limit']}"
        return None

    formatted = [
        {
            "id": str(e.id),
            "user_id": str(e.user_id) if e.user_id else None,
            "user_email": email_map.get(e.user_id, "unknown"),
            "username": name_map.get(e.user_id, "user"),
            "event_type": e.event_type,
            "risk_level": e.risk_level,
            "detail": _format_detail(e),
            "success": bool(e.success),
            "created_at": e.created_at.isoformat() if e.created_at else None,
        }
        for e in events
    ]
    return {"logs": formatted, "events": formatted}


@router.post("/support-access")
async def toggle_support_access(
    payload: SupportAccessRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Client Admin: grant or revoke temporary consent-based support access (default 30 min) for Prohori Technical Support."""
    ws = _require_company_admin(db, current_user)
    if payload.enabled:
        duration_minutes = payload.hours * 60 if payload.hours is not None else payload.minutes
        duration_minutes = max(5, min(duration_minutes, 1440))
        ws.support_access_expires_at = datetime.utcnow() + timedelta(minutes=duration_minutes)
        action_name = "support_access_granted"
        detail_msg = f"Granted {duration_minutes}-minute consent-based technical support access"
    else:
        ws.support_access_expires_at = None
        action_name = "support_access_revoked"
        detail_msg = "Revoked technical support access"

    db.add(
        AuditEvent(
            id=str(uuid.uuid4()),
            event_type=action_name,
            user_id=current_user.id,
            details=f"{detail_msg} for {ws.name}",
            severity="info",
        )
    )
    db.commit()
    return {
        "support_access_enabled": ws.support_access_expires_at is not None,
        "support_access_expires_at": (
            ws.support_access_expires_at.isoformat() + "Z"
            if ws.support_access_expires_at
            else None
        ),
        "message": detail_msg,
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
