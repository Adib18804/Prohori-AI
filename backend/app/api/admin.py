"""
Admin API endpoints for super_admin and admin users
"""
from fastapi import APIRouter, Depends, HTTPException, status, Query
from sqlalchemy.orm import Session, aliased
from sqlalchemy import text, func
from pydantic import BaseModel
from typing import Optional, List, Any, Dict
from datetime import datetime, timedelta, timezone
import structlog

from app.database import get_db
from app.api.deps import get_current_user
from app.models import User, Incident, AuditEvent, Plan, SystemSetting, ProductNotification
from app.models.models import (
    ProtectedRequest,
    Session as ChatSession,
    TriageResult,
    Verdict,
    ViolationLog,
    GatewayTenant,
    GatewayAPIKey,
    GatewayUsage,
)
from app.services.realtime import publish_user_event

logger = structlog.get_logger(__name__)
router = APIRouter()


def require_admin(current_user: User = Depends(get_current_user)):
    """Require admin, prohori_admin, or super_admin role"""
    if current_user.role not in ['admin', 'prohori_admin', 'super_admin']:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Admin access required"
        )
    return current_user


def require_super_admin(current_user: User = Depends(get_current_user)):
    """Require super_admin role"""
    if current_user.role != 'super_admin':
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Super admin access required"
        )
    return current_user


# Schemas
class UserListItem(BaseModel):
    id: str
    email: str
    username: str
    role: str
    plan_code: str
    free_uses_used: int
    free_uses_limit: int
    monthly_debate_count: int
    is_active: bool
    created_at: datetime
    last_login: Optional[datetime]
    warnings_count: int
    banned_until: Optional[datetime]
    ban_reason: Optional[str]
    total_violations: int


class UserUpdate(BaseModel):
    plan_code: Optional[str] = None
    role: Optional[str] = None
    is_active: Optional[bool] = None
    free_uses_limit: Optional[int] = None


class PlanCreate(BaseModel):
    code: str
    name: str
    price_usd_cents: int
    monthly_debate_limit: int
    protected_apps_limit: int
    features_json: Dict[str, Any]


class PlanUpdate(BaseModel):
    name: Optional[str] = None
    price_usd_cents: Optional[int] = None
    monthly_debate_limit: Optional[int] = None
    protected_apps_limit: Optional[int] = None
    features_json: Optional[Dict[str, Any]] = None
    is_active: Optional[bool] = None


class SettingsUpdate(BaseModel):
    settings: Dict[str, Any]


class WarnRequest(BaseModel):
    reason: Optional[str] = "Policy violation warning issued by admin."


class BanRequest(BaseModel):
    duration_hours: Optional[int] = None
    permanent: Optional[bool] = False
    reason: Optional[str] = "Banned by administrator."


class RestoreRequest(BaseModel):
    reason: Optional[str] = "Account restored by administrator."


# User Management
@router.get("/users")
async def list_users(
    page: int = Query(1, ge=1),
    limit: int = Query(20, ge=1, le=100),
    plan: Optional[str] = None,
    is_active: Optional[bool] = None,
    q: Optional[str] = None,
    db: Session = Depends(get_db),
    admin: User = Depends(require_admin)
):
    """List all users with pagination and filters"""
    query = db.query(User)
    
    if plan:
        query = query.filter(User.plan_code == plan)
    if is_active is not None:
        query = query.filter(User.is_active == is_active)
    if q:
        search = f"%{q}%"
        query = query.filter(
            (User.email.ilike(search)) | (User.username.ilike(search))
        )
    
    total = query.count()
    users = query.order_by(User.created_at.desc()).offset((page - 1) * limit).limit(limit).all()
    
    return {
        "total": total,
        "page": page,
        "limit": limit,
        "users": [
            UserListItem(
                id=str(u.id),
                email=u.email,
                username=u.username,
                role=u.role,
                plan_code=getattr(u, 'plan_code', 'free') or 'free',
                free_uses_used=getattr(u, 'free_uses_used', 0) or 0,
                free_uses_limit=getattr(u, 'free_uses_limit', 5) or 5,
                monthly_debate_count=getattr(u, 'monthly_debate_count', 0) or 0,
                is_active=u.is_active,
                created_at=u.created_at,
                last_login=u.last_login,
                warnings_count=getattr(u, 'warnings_count', 0) or 0,
                banned_until=getattr(u, 'banned_until', None),
                ban_reason=getattr(u, 'ban_reason', None),
                total_violations=getattr(u, 'total_violations', 0) or 0,
            ) for u in users
        ]
    }


@router.get("/users/{user_id}")
async def get_user(
    user_id: str,
    db: Session = Depends(get_db),
    admin: User = Depends(require_admin)
):
    """Get single user details"""
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    
    return UserListItem(
        id=str(user.id),
        email=user.email,
        username=user.username,
        role=user.role,
        plan_code=getattr(user, 'plan_code', 'free') or 'free',
        free_uses_used=getattr(user, 'free_uses_used', 0) or 0,
        free_uses_limit=getattr(user, 'free_uses_limit', 5) or 5,
        monthly_debate_count=getattr(user, 'monthly_debate_count', 0) or 0,
        is_active=user.is_active,
        created_at=user.created_at,
        last_login=user.last_login,
        warnings_count=getattr(user, 'warnings_count', 0) or 0,
        banned_until=getattr(user, 'banned_until', None),
        ban_reason=getattr(user, 'ban_reason', None),
        total_violations=getattr(user, 'total_violations', 0) or 0,
    )


@router.get("/users/{user_id}/details")
async def get_user_full_details(
    user_id: str,
    db: Session = Depends(get_db),
    admin: User = Depends(require_admin),
):
    """
    Comprehensive enterprise user inspection for Super Admin & Prohori Admin.
    Never exposes password_hash. Respects Zero-Access Privacy by masking raw
    prompt contents for organization members.
    """
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    now_utc = datetime.now(timezone.utc)
    is_banned_flag = False
    is_permanent_flag = False
    if user.banned_until:
        bu = user.banned_until
        if bu.tzinfo is None:
            bu = bu.replace(tzinfo=timezone.utc)
        if bu > now_utc:
            is_banned_flag = True
            is_permanent_flag = bu.year >= 9999
    is_suspended = (not user.is_active) or is_banned_flag

    # Organization membership (if any)
    from app.models.company import CompanyMember, CompanyWorkspace

    org_info = None
    membership = db.query(CompanyMember).filter(CompanyMember.user_id == user.id).first()
    if membership:
        ws = db.query(CompanyWorkspace).filter(CompanyWorkspace.id == membership.company_id).first()
        if ws:
            org_info = {
                "id": str(ws.id),
                "name": ws.name,
                "domain": ws.domain,
                "plan": ws.plan,
                "org_role": membership.role,
                "is_owner": ws.owner_user_id == user.id,
                "tokens_used": membership.tokens_used or 0,
                "monthly_token_limit": membership.monthly_token_limit
                if membership.monthly_token_limit is not None
                else ws.default_token_limit,
                "joined_at": membership.joined_at.isoformat() if membership.joined_at else None,
            }

    # Gateway API tenant (if any)
    gateway_info = None
    tenant = db.query(GatewayTenant).filter(GatewayTenant.owner_user_id == user.id).first()
    active_keys_count = 0
    if tenant:
        keys = db.query(GatewayAPIKey).filter(GatewayAPIKey.tenant_id == tenant.id).all()
        active_keys_count = sum(1 for k in keys if not k.is_revoked)
        month_start = now_utc.replace(day=1, hour=0, minute=0, second=0, microsecond=0)
        gw_req_count = (
            db.query(func.count(GatewayUsage.id))
            .filter(GatewayUsage.tenant_id == tenant.id, GatewayUsage.created_at >= month_start)
            .scalar()
            or 0
        )
        gateway_info = {
            "tenant_id": str(tenant.id),
            "name": tenant.name,
            "is_active": bool(tenant.is_active),
            "monthly_request_limit": tenant.monthly_request_limit,
            "requests_this_month": int(gw_req_count),
            "active_keys": active_keys_count,
            "total_keys": len(keys),
        }

    # Sessions count
    sessions_count = (
        db.query(func.count(ChatSession.id))
        .filter(ChatSession.user_id == user.id)
        .scalar()
        or 0
    )

    # Recent protected requests + triage + verdict (mask org prompts under Zero-Access Privacy)
    is_org_user = org_info is not None
    req_rows = (
        db.query(ProtectedRequest)
        .filter(ProtectedRequest.user_id == user.id)
        .order_by(ProtectedRequest.created_at.desc())
        .limit(60)
        .all()
    )
    req_ids = [r.id for r in req_rows]
    triage_map = {}
    verdict_map = {}
    if req_ids:
        for tr in db.query(TriageResult).filter(TriageResult.request_id.in_(req_ids)).all():
            triage_map[tr.request_id] = tr
        for vd in (
            db.query(Verdict)
            .filter(Verdict.request_id.in_(req_ids))
            .order_by(Verdict.created_at.desc())
            .all()
        ):
            if vd.request_id not in verdict_map:
                verdict_map[vd.request_id] = vd

    allowed_count = 0
    blocked_count = 0
    redacted_count = 0
    requests_list = []

    for r in req_rows:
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
        elif tr:
            final_verdict = "ALLOW" if tr.classification == "SAFE" else "BLOCK"
            risk_level = (
                "LOW"
                if tr.classification == "SAFE"
                else ("HIGH" if tr.classification == "HIGH_RISK" else "MEDIUM")
            )
            confidence = float(tr.confidence) if tr.confidence is not None else None
            attack_types = list(tr.attack_types or [])
            reason = tr.reason or f"Fast-lane triage classified as {tr.classification}"
            model_used = tr.model_used
            processing_time_ms = tr.processing_time_ms
        else:
            final_verdict = "ALLOW"
            risk_level = "LOW"
            confidence = None
            attack_types = []
            reason = "Screened by Prohori gateway"
            model_used = None
            processing_time_ms = None

        if final_verdict == "ALLOW":
            allowed_count += 1
        elif final_verdict == "BLOCK":
            blocked_count += 1
        elif final_verdict == "REDACT":
            redacted_count += 1

        requests_list.append(
            {
                "id": str(r.id),
                "prompt": (
                    "[Protected organization prompt — visible to Client Admin only]"
                    if is_org_user
                    else r.original_prompt
                ),
                "is_masked": is_org_user,
                "verdict": final_verdict,
                "risk_level": risk_level,
                "risk_score": float(tr.risk_score) if tr and tr.risk_score is not None else None,
                "confidence": confidence,
                "attack_types": attack_types,
                "reason": reason,
                "model_used": model_used,
                "processing_time_ms": processing_time_ms,
                "created_at": r.created_at.isoformat() if r.created_at else None,
            }
        )

    # Violations (ViolationLog)
    violation_rows = (
        db.query(ViolationLog)
        .filter(ViolationLog.user_id == user.id)
        .order_by(ViolationLog.created_at.desc())
        .limit(40)
        .all()
    )
    violations = [
        {
            "id": str(v.id),
            "prompt": (
                "[Protected organization prompt — visible to Client Admin only]"
                if is_org_user
                else v.prompt
            ),
            "is_masked": is_org_user,
            "verdict": v.verdict,
            "risk_level": v.risk_level,
            "attack_types": list(v.attack_types or []),
            "warned": bool(v.warned),
            "banned": bool(v.banned),
            "created_at": v.created_at.isoformat() if v.created_at else None,
        }
        for v in violation_rows
    ]

    # Moderation & governance audit history
    history_rows = (
        db.query(AuditEvent)
        .filter(
            AuditEvent.user_id == user.id,
            AuditEvent.event_type.in_(
                [
                    "admin.user.warn",
                    "admin.user.ban",
                    "admin.user.unban",
                    "admin.user.reset_warnings",
                    "admin.user.updated",
                    "company.member.warn",
                    "company.member.suspend",
                    "company.member.unsuspend",
                    "company.member.role_updated",
                    "company.member.reset_warnings",
                ]
            ),
        )
        .order_by(AuditEvent.created_at.desc())
        .limit(50)
        .all()
    )
    history = []
    for ev in history_rows:
        data = ev.event_data if isinstance(ev.event_data, dict) else {}
        ts = ev.created_at
        if ts is not None and ts.tzinfo is None:
            ts = ts.replace(tzinfo=timezone.utc)
        history.append(
            {
                "id": str(ev.id),
                "event_type": ev.event_type,
                "reason": data.get("reason") or data.get("summary"),
                "duration": data.get("duration"),
                "permanent": data.get("permanent"),
                "banned_until": data.get("banned_until"),
                "issued_by": data.get("issued_by_admin_email") or data.get("issued_by") or data.get("updated_by"),
                "created_at": ts.isoformat() if ts else None,
            }
        )

    return {
        "user": {
            "id": str(user.id),
            "email": user.email,
            "username": user.username,
            "role": user.role,
            "approval_status": getattr(user, "approval_status", "approved") or "approved",
            "plan_code": getattr(user, "plan_code", "free") or "free",
            "free_uses_used": getattr(user, "free_uses_used", 0) or 0,
            "free_uses_limit": getattr(user, "free_uses_limit", 5) or 5,
            "monthly_debate_count": getattr(user, "monthly_debate_count", 0) or 0,
            "is_active": bool(user.is_active),
            "is_suspended": is_suspended,
            "is_permanent_ban": is_permanent_flag,
            "banned_until": user.banned_until.isoformat() if user.banned_until else None,
            "ban_reason": user.ban_reason,
            "warnings_count": getattr(user, "warnings_count", 0) or 0,
            "last_warning_at": user.last_warning_at.isoformat() if user.last_warning_at else None,
            "total_violations": getattr(user, "total_violations", 0) or 0,
            "created_at": user.created_at.isoformat() if user.created_at else None,
            "last_login": user.last_login.isoformat() if user.last_login else None,
        },
        "organization": org_info,
        "gateway": gateway_info,
        "stats": {
            "total_requests": len(requests_list),
            "allowed_count": allowed_count,
            "blocked_count": blocked_count,
            "redacted_count": redacted_count,
            "sessions_count": int(sessions_count),
            "violations_count": len(violations),
            "active_api_keys": active_keys_count,
        },
        "requests": requests_list,
        "violations": violations,
        "history": history,
    }


@router.post("/users/{user_id}/reset-warnings")
async def reset_user_warnings(
    user_id: str,
    db: Session = Depends(get_db),
    admin: User = Depends(require_admin),
):
    """Reset warnings_count for a user and log an AuditEvent."""
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    if user.role == "super_admin" and admin.role != "super_admin":
        raise HTTPException(status_code=403, detail="Cannot modify a super admin account.")

    user.warnings_count = 0
    user.last_warning_at = None

    db.add(
        AuditEvent(
            event_type="admin.user.reset_warnings",
            user_id=user.id,
            event_data={
                "reason": "Warnings cleared by administrator.",
                "issued_by_admin_id": str(admin.id),
                "issued_by_admin_email": admin.email,
            },
            risk_level="LOW",
            success=True,
        )
    )
    db.commit()
    return {
        "status": "cleared",
        "user_id": str(user.id),
        "warnings_count": 0,
        "message": f"Warnings cleared for {user.username}.",
    }


@router.patch("/users/{user_id}")
async def update_user(
    user_id: str,
    update: UserUpdate,
    db: Session = Depends(get_db),
    admin: User = Depends(require_admin),
):
    """Update user (plan change, quota, active status, role change for super_admin only)."""
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    if user.role == "super_admin" and admin.role != "super_admin":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only super admin can modify a super admin account",
        )

    # Role change requires super_admin
    if update.role is not None:
        if admin.role != "super_admin":
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Only super admin can change roles",
            )
        if update.role not in ("user", "client_admin", "prohori_admin", "admin", "super_admin"):
            raise HTTPException(status_code=400, detail="Invalid role value")
        if user.id == admin.id and update.role != "super_admin":
            raise HTTPException(status_code=400, detail="You cannot demote your own super admin role")

    changes = []
    if update.plan_code is not None and update.plan_code != user.plan_code:
        changes.append(f"plan: {user.plan_code} -> {update.plan_code}")
        user.plan_code = update.plan_code
    if update.role is not None and update.role != user.role:
        changes.append(f"role: {user.role} -> {update.role}")
        user.role = update.role
    if update.is_active is not None and update.is_active != user.is_active:
        if user.id == admin.id and not update.is_active:
            raise HTTPException(status_code=400, detail="You cannot deactivate your own account")
        changes.append(f"active: {user.is_active} -> {update.is_active}")
        user.is_active = update.is_active
    if update.free_uses_limit is not None:
        new_limit = max(0, int(update.free_uses_limit))
        if new_limit != user.free_uses_limit:
            changes.append(f"free_uses_limit: {user.free_uses_limit} -> {new_limit}")
            user.free_uses_limit = new_limit

    if changes:
        db.add(
            AuditEvent(
                event_type="admin.user.updated",
                user_id=user.id,
                event_data={
                    "summary": ", ".join(changes),
                    "reason": "Account updated: " + ", ".join(changes),
                    "issued_by_admin_id": str(admin.id),
                    "issued_by_admin_email": admin.email,
                },
                risk_level="LOW",
                success=True,
            )
        )

    db.commit()
    db.refresh(user)

    return {
        "status": "updated",
        "user_id": str(user.id),
        "message": f"Updated {user.username} ({', '.join(changes) if changes else 'no changes'}).",
    }


@router.delete("/users/{user_id}")
async def delete_user(
    user_id: str,
    db: Session = Depends(get_db),
    admin: User = Depends(require_super_admin),
):
    """Delete user (Super Admin only, cannot delete self or another super admin)."""
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    if user.id == admin.id:
        raise HTTPException(status_code=400, detail="You cannot delete your own account.")
    if user.role == "super_admin":
        raise HTTPException(status_code=403, detail="Cannot delete a super admin account.")

    username = user.username
    db.delete(user)
    db.commit()

    return {"status": "deleted", "user_id": user_id, "message": f"Account {username} deleted."}


@router.get("/users/{user_id}/violations")
async def get_user_violations(
    user_id: str,
    db: Session = Depends(get_db),
    admin: User = Depends(require_admin)
):
    """Get security violations and history for user"""
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    
    incidents = (
        db.query(Incident)
        .join(ProtectedRequest, Incident.request_id == ProtectedRequest.id)
        .filter(ProtectedRequest.user_id == user.id)
        .order_by(Incident.created_at.desc())
        .limit(20)
        .all()
    )
    
    violations_data = []
    for inc in incidents:
        violations_data.append({
            "id": str(inc.id),
            "incident_type": inc.incident_type,
            "severity": inc.severity,
            "status": inc.status,
            "created_at": inc.created_at.isoformat() if inc.created_at else None,
            "actions_taken": inc.actions_taken,
        })
    
    return {
        "user_id": user_id,
        "warnings_count": getattr(user, 'warnings_count', 0) or 0,
        "total_violations": getattr(user, 'total_violations', len(violations_data)) or len(violations_data),
        "banned_until": user.banned_until.isoformat() if getattr(user, 'banned_until', None) else None,
        "ban_reason": getattr(user, 'ban_reason', None),
        "violations": violations_data,
    }


# ─────────────────────────────────────────────────────────────────────────────
# NEW: Warn User
# ─────────────────────────────────────────────────────────────────────────────
@router.post("/users/{user_id}/warn")
async def warn_user(
    user_id: str,
    body: WarnRequest = WarnRequest(),
    db: Session = Depends(get_db),
    admin: User = Depends(require_admin)
):
    """
    Issue a formal warning to a user.
    Increments warnings_count, sets last_warning_at, and logs an AuditEvent.
    """
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    now = datetime.now(timezone.utc)
    user.warnings_count = (getattr(user, 'warnings_count', 0) or 0) + 1
    user.last_warning_at = now

    audit = AuditEvent(
        event_type="admin.user.warn",
        user_id=user.id,
        event_data={
            "warned_user_id": str(user.id),
            "warned_user_email": user.email,
            "reason": body.reason,
            "new_warnings_count": user.warnings_count,
            "issued_by_admin_id": str(admin.id),
            "issued_by_admin_email": admin.email,
        },
        risk_level="MEDIUM",
        success=True,
    )
    db.add(audit)
    db.add(ProductNotification(
        user_id=user.id,
        title=f"Account warning #{user.warnings_count}",
        body=body.reason or "Policy violation warning issued by admin.",
        kind="warning",
    ))
    db.commit()
    db.refresh(user)

    publish_user_event(str(user.id), "account_status", {
        "action": "warning",
        "warnings_count": user.warnings_count,
        "warnings_left": max(0, 3 - (user.warnings_count or 0)),
        "reason": body.reason or "Policy violation warning issued by admin.",
    })

    logger.info(
        "admin_warned_user",
        target_user=str(user.id),
        admin=str(admin.id),
        warnings_count=user.warnings_count,
    )

    return {
        "status": "warned",
        "user_id": str(user.id),
        "warnings_count": user.warnings_count,
        "last_warning_at": now.isoformat(),
    }


# ─────────────────────────────────────────────────────────────────────────────
# NEW: Ban User
# ─────────────────────────────────────────────────────────────────────────────
@router.post("/users/{user_id}/ban")
async def ban_user(
    user_id: str,
    body: BanRequest,
    db: Session = Depends(get_db),
    admin: User = Depends(require_admin)
):
    """
    Ban a user immediately.
    Accepts either {"duration_hours": 24} for a timed ban
    or {"permanent": true} for a permanent ban.
    Updates banned_until, ban_reason, deactivates account, and logs an AuditEvent.
    """
    if not body.permanent and not body.duration_hours:
        raise HTTPException(
            status_code=400,
            detail="Provide either 'duration_hours' or 'permanent: true'."
        )

    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    now = datetime.now(timezone.utc)

    if body.permanent:
        # A date far in the future represents a permanent ban (timezone-aware)
        ban_until = datetime(9999, 12, 31, 23, 59, 59, tzinfo=timezone.utc)
        ban_label = "permanent"
    else:
        ban_until = now + timedelta(hours=body.duration_hours)
        ban_label = f"{body.duration_hours}h"

    user.banned_until = ban_until
    user.ban_reason = body.reason
    user.is_active = False  # Immediately deactivate

    audit = AuditEvent(
        event_type="admin.user.ban",
        user_id=user.id,
        event_data={
            "banned_user_id": str(user.id),
            "banned_user_email": user.email,
            "reason": body.reason,
            "duration": ban_label,
            "banned_until": ban_until.isoformat(),
            "permanent": body.permanent,
            "issued_by_admin_id": str(admin.id),
            "issued_by_admin_email": admin.email,
        },
        risk_level="HIGH",
        success=True,
    )
    db.add(audit)
    db.add(ProductNotification(
        user_id=user.id,
        title="Account permanently suspended" if body.permanent else "Account temporarily suspended",
        body=body.reason or "Suspended by administrator.",
        kind="permanent" if body.permanent else "temporary",
        ends_at=None if body.permanent else ban_until.isoformat(),
    ))
    db.commit()
    db.refresh(user)

    publish_user_event(str(user.id), "account_status", {
        "action": "banned",
        "account_status": "permanent" if body.permanent else "temporary",
        "reason": body.reason or "Suspended by administrator.",
        "started_at": now.isoformat(),
        "ends_at": None if body.permanent else ban_until.isoformat(),
    })

    logger.info(
        "admin_banned_user",
        target_user=str(user.id),
        admin=str(admin.id),
        duration=ban_label,
        permanent=body.permanent,
    )

    return {
        "status": "banned",
        "user_id": str(user.id),
        "banned_until": ban_until.isoformat(),
        "permanent": body.permanent,
        "reason": body.reason,
    }


# ─────────────────────────────────────────────────────────────────────────────
# Restore / Unban User
# ─────────────────────────────────────────────────────────────────────────────
@router.post("/users/{user_id}/unban")
async def unban_user(
    user_id: str,
    body: RestoreRequest = RestoreRequest(),
    db: Session = Depends(get_db),
    admin: User = Depends(require_admin),
):
    """Restore a suspended or deactivated user account."""
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    user.banned_until = None
    user.ban_reason = None
    user.is_active = True

    audit = AuditEvent(
        event_type="admin.user.unban",
        user_id=user.id,
        event_data={
            "restored_user_id": str(user.id),
            "restored_user_email": user.email,
            "reason": body.reason,
            "issued_by_admin_id": str(admin.id),
            "issued_by_admin_email": admin.email,
        },
        risk_level="LOW",
        success=True,
    )
    db.add(audit)
    db.add(ProductNotification(
        user_id=user.id,
        title="Account restored",
        body=body.reason or "Your account has been restored by an administrator.",
        kind="restored",
    ))
    db.commit()
    db.refresh(user)

    publish_user_event(str(user.id), "account_status", {
        "action": "restored",
        "reason": body.reason or "Your account has been restored by an administrator.",
    })

    logger.info(
        "admin_restored_user",
        target_user=str(user.id),
        admin=str(admin.id),
    )

    return {
        "status": "restored",
        "user_id": str(user.id),
        "reason": body.reason,
    }


# ─────────────────────────────────────────────────────────────────────────────
# Account Moderation History
# ─────────────────────────────────────────────────────────────────────────────
@router.get("/users/{user_id}/history")
async def get_user_history(
    user_id: str,
    db: Session = Depends(get_db),
    admin: User = Depends(require_admin),
):
    """Return moderation audit history (warnings, suspensions, restorations)."""
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    events = (
        db.query(AuditEvent)
        .filter(
            AuditEvent.user_id == user.id,
            AuditEvent.event_type.in_(["admin.user.warn", "admin.user.ban", "admin.user.unban"]),
        )
        .order_by(AuditEvent.created_at.desc())
        .limit(50)
        .all()
    )

    history = []
    for ev in events:
        data = ev.event_data or {}
        ts = ev.created_at
        if ts is not None and ts.tzinfo is None:
            ts = ts.replace(tzinfo=timezone.utc)
        history.append({
            "id": str(ev.id),
            "event_type": ev.event_type,
            "reason": data.get("reason"),
            "duration": data.get("duration"),
            "permanent": data.get("permanent"),
            "banned_until": data.get("banned_until"),
            "issued_by": data.get("issued_by_admin_email"),
            "created_at": ts.isoformat() if ts else None,
        })

    return {"user_id": user_id, "history": history}


# ─────────────────────────────────────────────────────────────────────────────
# NEW: Live Threat Alerts
# ─────────────────────────────────────────────────────────────────────────────
@router.get("/alerts")
async def get_live_alerts(
    db: Session = Depends(get_db),
    admin: User = Depends(require_admin),
):
    """
    Return the latest 10 incidents whose severity is HIGH or CRITICAL.

    Filters on Incident.severity (the canonical source of truth for a live
    threat) rather than the joined Verdict, then walks the relationship chain
    Incident -> Verdict -> ProtectedRequest -> User to surface the offending
    user's email and the redacted prompt.

    Uses aliased(User) to avoid SQLAlchemy model ambiguity with the admin
    dependency. Returns redacted prompts, attack type, severity, and timestamp.
    """
    try:
        # Alias the User model so SQLAlchemy can distinguish between the
        # 'admin' dependency User and the request-owner User in the join.
        RequestOwner = aliased(User, name="request_owner")

        results = (
            db.query(
                Incident,
                Verdict,
                ProtectedRequest,
                RequestOwner,
            )
            .join(Verdict, Incident.verdict_id == Verdict.id)
            .join(ProtectedRequest, Incident.request_id == ProtectedRequest.id)
            .join(RequestOwner, ProtectedRequest.user_id == RequestOwner.id)
            .filter(Incident.severity.in_(["HIGH", "CRITICAL"]))
            .order_by(Incident.created_at.desc())
            .limit(10)
            .all()
        )
    except Exception as exc:
        logger.error("get_live_alerts query failed", exc_info=exc)
        return {"alerts": [], "count": 0}

    from app.models.company import CompanyMember
    org_user_ids = {
        uid for (uid,) in db.query(CompanyMember.user_id).distinct().all()
    }

    alerts = []
    for inc, verdict, req, owner in results:
        try:
            # Zero-Access Client Privacy: never expose raw prompts from client organizations
            if owner.id in org_user_ids:
                redacted_prompt = "[Protected Organization Prompt — Visible only to Client Admin]"
            else:
                raw_prompt = req.original_prompt or ""
                redacted_prompt = (
                    raw_prompt[:80] + "…[redacted]"
                    if len(raw_prompt) > 80
                    else raw_prompt
                )

            # Best-effort primary attack type
            attack_types: list = verdict.attack_types or []
            primary_attack = (
                verdict.primary_attack_type
                or (attack_types[0] if attack_types else None)
                or inc.incident_type
                or "Unknown"
            )

            # Timezone-safe timestamp string
            ts = inc.created_at
            if ts is not None:
                if ts.tzinfo is None:
                    ts = ts.replace(tzinfo=timezone.utc)
                timestamp_str = ts.isoformat()
            else:
                timestamp_str = None

            alerts.append(
                {
                    "id": str(inc.id),
                    "user_id": str(owner.id),
                    "user_email": owner.email,
                    "username": owner.username,
                    "prompt": redacted_prompt,
                    "attack_type": primary_attack,
                    "severity": inc.severity,
                    "risk_level": verdict.risk_level,
                    "verdict": verdict.verdict,
                    "incident_type": inc.incident_type,
                    "status": inc.status,
                    "timestamp": timestamp_str,
                }
            )
        except Exception as row_exc:
            logger.warning(
                "Skipping malformed alert row",
                incident_id=str(inc.id) if inc else "?",
                exc_info=row_exc,
            )
            continue

    return {"alerts": alerts, "count": len(alerts)}


# Revenue
@router.get("/revenue")
async def get_revenue(
    db: Session = Depends(get_db),
    admin: User = Depends(require_admin)
):
    """Get revenue metrics"""
    # Count paying users per plan (Plan stores decimal price in `price`)
    result = db.execute(text("""
        SELECT 
            u.plan_code,
            p.name as plan_name,
            ROUND(p.price * 100)::int as price_usd_cents,
            COUNT(u.id) as user_count,
            ROUND(COUNT(u.id) * p.price * 100)::int as monthly_revenue_cents
        FROM users u
        JOIN plans p ON u.plan_code = p.code
        WHERE u.plan_code != 'free' AND u.is_active = true
        GROUP BY u.plan_code, p.name, p.price
        ORDER BY p.price ASC;
    """))
    
    revenue_by_plan = []
    total_mrr_cents = 0
    for row in result:
        revenue_by_plan.append({
            "plan_code": row.plan_code,
            "plan_name": row.plan_name,
            "price_usd_cents": row.price_usd_cents,
            "user_count": row.user_count,
            "monthly_revenue_cents": row.monthly_revenue_cents
        })
        total_mrr_cents += row.monthly_revenue_cents
    
    # New signups last 30 days
    thirty_days_ago = datetime.utcnow() - timedelta(days=30)
    new_signups = db.query(User).filter(User.created_at >= thirty_days_ago).count()
    
    # Total active users
    total_users = db.query(User).filter(User.is_active == True).count()
    paying_users = db.query(User).filter(
        User.plan_code != 'free', User.is_active == True
    ).count()
    
    return {
        "mrr_cents": total_mrr_cents,
        "arr_cents": total_mrr_cents * 12,
        "revenue_by_plan": revenue_by_plan,
        "new_signups_30d": new_signups,
        "total_active_users": total_users,
        "paying_users": paying_users,
        "conversion_rate": round((paying_users / total_users * 100) if total_users > 0 else 0, 2)
    }


import time
from app.config import get_settings as get_app_settings

_PROCESS_STARTED_AT = time.time()


# Metrics
@router.get("/metrics/requests")
async def get_request_metrics(
    days: int = Query(30, ge=1, le=365),
    db: Session = Depends(get_db),
    admin: User = Depends(require_admin),
):
    """Get rich live request metrics, verdict breakdown, and per-agent latency."""
    cutoff = datetime.utcnow() - timedelta(days=days)
    today_start = datetime.utcnow().replace(hour=0, minute=0, second=0, microsecond=0)

    daily_rows = db.execute(
        text(
            """
            SELECT DATE(created_at) AS day, COUNT(*) AS request_count
            FROM protected_requests
            WHERE created_at >= :cutoff
            GROUP BY DATE(created_at)
            ORDER BY day ASC;
            """
        ),
        {"cutoff": cutoff},
    ).fetchall()
    daily_map = {str(r.day): int(r.request_count) for r in daily_rows}

    # Build continuous date range so charts always look clean even on quiet days
    daily_requests = []
    for offset in range(days - 1, -1, -1):
        d = (datetime.utcnow() - timedelta(days=offset)).date()
        iso = d.isoformat()
        daily_requests.append(
            {
                "date": iso,
                "label": d.strftime("%b %d"),
                "count": daily_map.get(iso, 0),
                "requests": daily_map.get(iso, 0),
            }
        )

    total_requests = sum(item["count"] for item in daily_requests)

    requests_today = (
        db.execute(
            text("SELECT COUNT(*) FROM protected_requests WHERE created_at >= :today;"),
            {"today": today_start},
        ).scalar()
        or 0
    )

    # Combine Debate Verdicts + fast-lane Triage SAFE requests without a Verdict row
    verdict_rows = db.execute(
        text(
            """
            SELECT v.verdict, COUNT(*) AS cnt
            FROM verdicts v
            WHERE v.created_at >= :cutoff
            GROUP BY v.verdict;
            """
        ),
        {"cutoff": cutoff},
    ).fetchall()
    verdict_breakdown: Dict[str, int] = {r.verdict: int(r.cnt) for r in verdict_rows}

    fast_lane_safe = (
        db.execute(
            text(
                """
                SELECT COUNT(*)
                FROM triage_results t
                LEFT JOIN verdicts v ON v.request_id = t.request_id
                WHERE t.created_at >= :cutoff
                  AND v.id IS NULL
                  AND t.classification = 'SAFE';
                """
            ),
            {"cutoff": cutoff},
        ).scalar()
        or 0
    )
    if fast_lane_safe:
        verdict_breakdown["ALLOW"] = verdict_breakdown.get("ALLOW", 0) + int(fast_lane_safe)

    # Average latency across triage & judge
    triage_avg = (
        db.execute(
            text(
                "SELECT AVG(processing_time_ms) FROM triage_results WHERE created_at >= :cutoff AND processing_time_ms IS NOT NULL;"
            ),
            {"cutoff": cutoff},
        ).scalar()
        or 0
    )
    judge_avg = (
        db.execute(
            text(
                "SELECT AVG(processing_time_ms) FROM verdicts WHERE created_at >= :cutoff AND processing_time_ms IS NOT NULL;"
            ),
            {"cutoff": cutoff},
        ).scalar()
        or 0
    )
    agent_rows = db.execute(
        text(
            """
            SELECT agent_type, AVG(processing_time_ms) AS avg_ms
            FROM agent_arguments
            WHERE created_at >= :cutoff AND processing_time_ms IS NOT NULL
            GROUP BY agent_type;
            """
        ),
        {"cutoff": cutoff},
    ).fetchall()
    agent_map = {r.agent_type: round(float(r.avg_ms or 0)) for r in agent_rows}

    agent_latency = [
        {"agent": "Triage", "latency": round(float(triage_avg))},
        {"agent": "Prosecutor", "latency": agent_map.get("prosecutor", 0)},
        {"agent": "Defender", "latency": agent_map.get("defender", 0)},
        {"agent": "Judge", "latency": round(float(judge_avg))},
    ]

    # Error rate from audit_events
    total_audit = (
        db.execute(
            text("SELECT COUNT(*) FROM audit_events WHERE created_at >= :cutoff;"),
            {"cutoff": cutoff},
        ).scalar()
        or 0
    )
    failed_audit = (
        db.execute(
            text("SELECT COUNT(*) FROM audit_events WHERE created_at >= :cutoff AND success = false;"),
            {"cutoff": cutoff},
        ).scalar()
        or 0
    )
    error_rate_pct = round((failed_audit / total_audit) * 100, 2) if total_audit > 0 else 0.0

    # Gateway API requests in same period
    gateway_requests = (
        db.execute(
            text("SELECT COUNT(*) FROM gateway_usage WHERE created_at >= :cutoff;"),
            {"cutoff": cutoff},
        ).scalar()
        or 0
    )

    return {
        "days": days,
        "total_requests": int(total_requests) + int(gateway_requests),
        "protected_chat_requests": int(total_requests),
        "gateway_api_requests": int(gateway_requests),
        "requests_today": int(requests_today),
        "avg_latency_ms": round(float(triage_avg or judge_avg or 0)),
        "error_rate_pct": error_rate_pct,
        "daily_requests": daily_requests,
        "verdict_breakdown": verdict_breakdown,
        "agent_latency": agent_latency,
    }


@router.get("/metrics/attacks")
async def get_attack_metrics(
    days: int = Query(30, ge=1, le=365),
    db: Session = Depends(get_db),
    admin: User = Depends(require_admin),
):
    """Get live attack analytics, top attack patterns, and privacy-safe recent blocked activity."""
    cutoff = datetime.utcnow() - timedelta(days=days)

    triage_rows = db.execute(
        text(
            """
            SELECT
                t.classification,
                COUNT(*) AS count,
                AVG(t.risk_score) AS avg_risk_score
            FROM triage_results t
            WHERE t.created_at >= :cutoff
            GROUP BY t.classification
            ORDER BY count DESC;
            """
        ),
        {"cutoff": cutoff},
    ).fetchall()

    attack_breakdown = [
        {
            "classification": r.classification,
            "count": int(r.count),
            "avg_risk_score": round(float(r.avg_risk_score or 0), 4),
        }
        for r in triage_rows
    ]

    blocked_attacks = (
        db.execute(
            text("SELECT COUNT(*) FROM verdicts WHERE created_at >= :cutoff AND verdict = 'BLOCK';"),
            {"cutoff": cutoff},
        ).scalar()
        or 0
    )
    high_risk_prompts = (
        db.execute(
            text(
                "SELECT COUNT(*) FROM triage_results WHERE created_at >= :cutoff AND classification = 'HIGH_RISK';"
            ),
            {"cutoff": cutoff},
        ).scalar()
        or 0
    )
    debates_triggered = (
        db.execute(
            text("SELECT COUNT(*) FROM debates WHERE started_at >= :cutoff;"),
            {"cutoff": cutoff},
        ).scalar()
        or 0
    )
    patterns_count = (
        db.execute(text("SELECT COUNT(*) FROM attack_patterns WHERE is_active = true;")).scalar()
        or 0
    )
    fingerprints_count = (
        db.execute(text("SELECT COUNT(*) FROM gateway_attack_fingerprints;")).scalar() or 0
    )

    # Aggregate top attack types from verdicts
    pattern_counts: Dict[str, int] = {}
    verdict_type_rows = db.execute(
        text(
            """
            SELECT primary_attack_type, attack_types
            FROM verdicts
            WHERE created_at >= :cutoff AND verdict IN ('BLOCK', 'REDACT');
            """
        ),
        {"cutoff": cutoff},
    ).fetchall()
    for row in verdict_type_rows:
        types = list(row.attack_types or [])
        if not types and row.primary_attack_type:
            types = [row.primary_attack_type]
        for t in types:
            label = str(t).replace("_", " ").strip().title()
            if label:
                pattern_counts[label] = pattern_counts.get(label, 0) + 1

    # Also include triage attack_types if verdicts are sparse
    if not pattern_counts:
        tr_type_rows = db.execute(
            text(
                """
                SELECT attack_types
                FROM triage_results
                WHERE created_at >= :cutoff AND classification != 'SAFE';
                """
            ),
            {"cutoff": cutoff},
        ).fetchall()
        for row in tr_type_rows:
            for t in list(row.attack_types or []):
                label = str(t).replace("_", " ").strip().title()
                if label:
                    pattern_counts[label] = pattern_counts.get(label, 0) + 1

    top_patterns = [
        {"name": name, "count": cnt}
        for name, cnt in sorted(pattern_counts.items(), key=lambda x: x[1], reverse=True)[:10]
    ]

    # Zero-Access Privacy: identify org member user_ids so their raw prompts remain masked
    from app.models.company import CompanyMember

    org_member_ids = {
        uid for (uid,) in db.query(CompanyMember.user_id).distinct().all()
    }

    recent_rows = (
        db.query(Verdict, ProtectedRequest, User)
        .join(ProtectedRequest, ProtectedRequest.id == Verdict.request_id)
        .join(User, User.id == ProtectedRequest.user_id)
        .filter(Verdict.verdict.in_(["BLOCK", "REDACT"]))
        .order_by(Verdict.created_at.desc())
        .limit(20)
        .all()
    )

    recent_blocks = []
    for vd, pr, u in recent_rows:
        is_org_user = u.id in org_member_ids
        atk_label = (
            vd.primary_attack_type
            or (vd.attack_types[0] if vd.attack_types else None)
            or "Security Violation"
        ).replace("_", " ").title()
        recent_blocks.append(
            {
                "id": str(vd.id),
                "user_id": str(u.id),
                "username": u.username,
                "user_email": u.email,
                "user_role": u.role,
                "is_org_member": is_org_user,
                "prompt": (
                    "[Protected organization prompt — visible to Client Admin only]"
                    if is_org_user
                    else (pr.original_prompt[:140] + ("…" if len(pr.original_prompt) > 140 else ""))
                ),
                "type": atk_label,
                "verdict": vd.verdict,
                "risk_level": vd.risk_level,
                "confidence": round(float(vd.confidence or 0), 3),
                "timestamp": vd.created_at.isoformat() if vd.created_at else None,
            }
        )

    return {
        "days": days,
        "blocked_attacks": int(blocked_attacks),
        "high_risk_prompts": int(high_risk_prompts),
        "active_signatures": int(patterns_count) + int(fingerprints_count),
        "debates_triggered": int(debates_triggered),
        "attack_breakdown": attack_breakdown,
        "top_patterns": top_patterns,
        "recent_blocks": recent_blocks,
    }


@router.get("/metrics/costs")
async def get_cost_metrics(
    db: Session = Depends(get_db),
    admin: User = Depends(require_admin),
):
    """Get cost metrics from api_usage"""
    result = db.execute(
        text(
            """
            SELECT
                COALESCE(SUM(debates_triggered), 0) AS total_debates,
                COALESCE(SUM(total_tokens_used), 0) AS total_tokens,
                COALESCE(SUM(estimated_cost_usd), 0) AS total_cost
            FROM api_usage
            WHERE date >= NOW() - INTERVAL '30 days';
            """
        )
    )
    row = result.fetchone()
    return {
        "total_debates_30d": int(row.total_debates or 0),
        "total_tokens_30d": int(row.total_tokens or 0),
        "total_cost_usd_30d": float(row.total_cost or 0),
    }


# System Health
@router.get("/system/health")
async def get_system_health(
    db: Session = Depends(get_db),
    admin: User = Depends(require_admin),
):
    """Get live system health, DB ping latency, configured AI providers, and real recent error logs."""
    settings = get_app_settings()
    t0 = time.perf_counter()
    try:
        db.execute(text("SELECT 1"))
        db_status = "healthy"
    except Exception:
        db_status = "unhealthy"
    db_latency_ms = round((time.perf_counter() - t0) * 1000, 1)

    since_24h = datetime.utcnow() - timedelta(hours=24)
    total_users = db.query(func.count(User.id)).scalar() or 0
    active_sessions_24h = (
        db.execute(
            text(
                "SELECT COUNT(DISTINCT session_id) FROM protected_requests WHERE created_at >= :since;"
            ),
            {"since": since_24h},
        ).scalar()
        or 0
    )
    requests_24h = (
        db.execute(
            text("SELECT COUNT(*) FROM protected_requests WHERE created_at >= :since;"),
            {"since": since_24h},
        ).scalar()
        or 0
    )
    total_audit_24h = (
        db.execute(
            text("SELECT COUNT(*) FROM audit_events WHERE created_at >= :since;"),
            {"since": since_24h},
        ).scalar()
        or 0
    )
    errors_24h = (
        db.execute(
            text("SELECT COUNT(*) FROM audit_events WHERE created_at >= :since AND success = false;"),
            {"since": since_24h},
        ).scalar()
        or 0
    )
    error_rate_24h = round((errors_24h / total_audit_24h) * 100, 2) if total_audit_24h > 0 else 0.0

    # Estimated cost (30d) across gateway_usage + api_usage
    gw_cost = (
        db.execute(
            text(
                "SELECT COALESCE(SUM(estimated_cost_usd), 0) FROM gateway_usage WHERE created_at >= NOW() - INTERVAL '30 days';"
            )
        ).scalar()
        or 0
    )
    api_cost = (
        db.execute(
            text(
                "SELECT COALESCE(SUM(estimated_cost_usd), 0) FROM api_usage WHERE date >= NOW() - INTERVAL '30 days';"
            )
        ).scalar()
        or 0
    )

    from app.models.company import CompanyWorkspace

    total_orgs = db.query(func.count(CompanyWorkspace.id)).scalar() or 0

    providers = [
        {
            "name": "Groq LLM",
            "configured": bool(getattr(settings, "groq_api_key", None)),
            "role": "Fast-lane triage & screening",
        },
        {
            "name": "Google Gemini",
            "configured": bool(getattr(settings, "gemini_api_key", None) or getattr(settings, "google_api_key", None)),
            "role": "Protected chat & debate",
        },
        {
            "name": "Mistral AI",
            "configured": bool(getattr(settings, "mistral_api_key", None)),
            "role": "Multi-agent fallback",
        },
        {
            "name": "Amazon Nova / OpenAI",
            "configured": bool(getattr(settings, "openai_api_key", None) or getattr(settings, "nova_api_key", None)),
            "role": "Enterprise provider pool",
        },
    ]
    configured_count = sum(1 for p in providers if p["configured"])

    recent_error_rows = (
        db.query(AuditEvent)
        .filter(AuditEvent.success == False)  # noqa: E712
        .order_by(AuditEvent.created_at.desc())
        .limit(15)
        .all()
    )
    recent_errors = [
        {
            "id": str(ev.id),
            "timestamp": ev.created_at.isoformat() if ev.created_at else None,
            "level": "error",
            "service": ev.event_type,
            "message": ev.error_message or (ev.event_data.get("error") if isinstance(ev.event_data, dict) else "Operation failed") or "Operation failed",
            "risk_level": ev.risk_level or "MEDIUM",
        }
        for ev in recent_error_rows
    ]

    # Live RAG Attack Memory status
    from app.ai.embeddings import EmbeddingService
    from app.models import AttackPattern, AttackPatternEmbedding

    emb_svc = EmbeddingService()
    try:
        rag_patterns_count = db.query(func.count(AttackPattern.id)).filter(AttackPattern.is_active == True).scalar() or 0  # noqa: E712
        rag_embeddings_count = (
            db.query(func.count(AttackPatternEmbedding.id))
            .filter(AttackPatternEmbedding.embedding_model == emb_svc.model)
            .scalar()
            or 0
        )
    except Exception:
        rag_patterns_count = 0
        rag_embeddings_count = 0

    uptime_seconds = int(time.time() - _PROCESS_STARTED_AT)

    return {
        "database": db_status,
        "db_latency_ms": db_latency_ms,
        "api_status": "healthy",
        "providers": providers,
        "providers_configured": configured_count,
        "rag": {
            "enabled": bool(settings.enable_rag_memory),
            "provider": emb_svc.provider,
            "model": emb_svc.model,
            "dimensions": emb_svc.dim,
            "patterns_count": int(rag_patterns_count),
            "embeddings_count": int(rag_embeddings_count),
        },
        "total_users": int(total_users),
        "total_organizations": int(total_orgs),
        "active_sessions_24h": int(active_sessions_24h),
        "requests_24h": int(requests_24h),
        "error_rate_24h": error_rate_24h,
        "errors_24h": int(errors_24h),
        "cost_30d_usd": round(float(gw_cost) + float(api_cost), 4),
        "uptime_seconds": uptime_seconds,
        "recent_errors": recent_errors,
        "timestamp": datetime.utcnow().isoformat() + "Z",
    }


# Plans Management (super_admin only)
@router.get("/plans")
async def list_plans(
    db: Session = Depends(get_db),
    admin: User = Depends(require_admin)
):
    """List all plans"""
    rows = db.query(Plan).order_by(Plan.price.asc()).all()

    plans = [
        {
            "id": str(row.id),
            "code": row.code,
            "name": row.name,
            "price_usd_cents": int(round(float(row.price) * 100)),
            "currency": "USD",
            "interval": row.billing_cycle or "monthly",
            "monthly_debate_limit": row.monthly_debates,
            "features_json": row.features,
            "is_active": row.is_active,
            "created_at": row.created_at.isoformat() if row.created_at else None,
            "updated_at": row.updated_at.isoformat() if row.updated_at else None,
        }
        for row in rows
    ]

    return {"plans": plans}


@router.post("/plans")
async def create_plan(
    plan: PlanCreate,
    db: Session = Depends(get_db),
    admin: User = Depends(require_super_admin)
):
    """Create new plan (super_admin only)"""
    new_plan = Plan(
        code=plan.code,
        name=plan.name,
        price=round(plan.price_usd_cents / 100.0, 2),
        monthly_debates=plan.monthly_debate_limit,
        features=plan.features_json,
    )
    db.add(new_plan)
    db.commit()

    return {"status": "created", "code": plan.code}


@router.patch("/plans/{code}")
async def update_plan(
    code: str,
    update: PlanUpdate,
    db: Session = Depends(get_db),
    admin: User = Depends(require_super_admin)
):
    """Update plan (super_admin only)"""
    plan = db.query(Plan).filter(Plan.code == code).first()
    if not plan:
        raise HTTPException(status_code=404, detail="Plan not found")

    updated = False
    if update.name is not None:
        plan.name = update.name
        updated = True
    if update.price_usd_cents is not None:
        plan.price = round(update.price_usd_cents / 100.0, 2)
        updated = True
    if update.monthly_debate_limit is not None:
        plan.monthly_debates = update.monthly_debate_limit
        updated = True
    if update.features_json is not None:
        plan.features = update.features_json
        updated = True
    if update.is_active is not None:
        plan.is_active = update.is_active
        updated = True

    if not updated:
        raise HTTPException(status_code=400, detail="No updates provided")

    db.commit()

    return {"status": "updated", "code": code}


# Settings Management (super_admin only)
@router.get("/settings")
async def get_settings(
    db: Session = Depends(get_db),
    admin: User = Depends(require_admin)
):
    """Get all settings"""
    result = db.execute(text("SELECT key, value FROM system_settings;"))
    
    settings = {row.key: row.value for row in result}
    
    return {"settings": settings, "editable": admin.role == 'super_admin'}


@router.patch("/settings")
async def update_settings(
    update: SettingsUpdate,
    db: Session = Depends(get_db),
    admin: User = Depends(require_super_admin)
):
    """Update settings (super_admin only)"""
    for key, value in update.settings.items():
        setting = db.query(SystemSetting).filter(SystemSetting.key == key).first()
        if setting is None:
            setting = SystemSetting(key=key, value=value, updated_by=admin.id)
            db.add(setting)
        else:
            setting.value = value
            setting.updated_by = admin.id

    db.commit()

    return {"status": "updated", "count": len(update.settings)}


# ─────────────────────────────────────────────────────────────────────────────
# Gateway Tenants & API Keys Management
# ─────────────────────────────────────────────────────────────────────────────
class GatewayTenantUpdate(BaseModel):
    monthly_request_limit: Optional[int] = None
    is_active: Optional[bool] = None


@router.get("/gateway/tenants")
async def list_gateway_tenants(
    db: Session = Depends(get_db),
    admin: User = Depends(require_admin),
):
    """List all gateway tenants, their API key prefixes, and current-month usage."""
    month_start = datetime.now(timezone.utc).replace(day=1, hour=0, minute=0, second=0, microsecond=0)
    tenants = db.query(GatewayTenant).order_by(GatewayTenant.created_at.desc()).all()

    items = []
    for tenant in tenants:
        owner = db.query(User).filter(User.id == tenant.owner_user_id).first()
        keys = (
            db.query(GatewayAPIKey)
            .filter(GatewayAPIKey.tenant_id == tenant.id)
            .order_by(GatewayAPIKey.created_at.desc())
            .all()
        )
        usage_rows = (
            db.query(GatewayUsage)
            .filter(
                GatewayUsage.tenant_id == tenant.id,
                GatewayUsage.created_at >= month_start,
            )
            .all()
        )
        items.append({
            "id": str(tenant.id),
            "name": tenant.name,
            "owner_user_id": str(tenant.owner_user_id),
            "owner_email": owner.email if owner else "unknown",
            "owner_username": owner.username if owner else "unknown",
            "monthly_request_limit": tenant.monthly_request_limit,
            "is_active": tenant.is_active,
            "created_at": tenant.created_at.isoformat() if tenant.created_at else None,
            "usage": {
                "requests": len(usage_rows),
                "total_tokens": sum(r.total_tokens for r in usage_rows),
                "blocked": sum(1 for r in usage_rows if r.verdict == "BLOCK"),
                "failed": sum(1 for r in usage_rows if r.status == "upstream_error"),
            },
            "keys": [
                {
                    "id": str(k.id),
                    "name": k.name,
                    "prefix": k.key_prefix,
                    "is_revoked": k.is_revoked,
                    "created_at": k.created_at.isoformat() if k.created_at else None,
                    "last_used_at": k.last_used_at.isoformat() if k.last_used_at else None,
                }
                for k in keys
            ],
        })

    return {"tenants": items, "total": len(items)}


@router.patch("/gateway/tenants/{tenant_id}")
async def update_gateway_tenant(
    tenant_id: str,
    body: GatewayTenantUpdate,
    db: Session = Depends(get_db),
    admin: User = Depends(require_admin),
):
    """Update a gateway tenant's monthly quota or active status."""
    tenant = db.query(GatewayTenant).filter(GatewayTenant.id == tenant_id).first()
    if not tenant:
        raise HTTPException(status_code=404, detail="Gateway tenant not found")

    if body.monthly_request_limit is not None:
        if body.monthly_request_limit < 0:
            raise HTTPException(status_code=400, detail="monthly_request_limit must be >= 0")
        tenant.monthly_request_limit = body.monthly_request_limit
    if body.is_active is not None:
        tenant.is_active = body.is_active

    db.add(AuditEvent(
        event_type="admin.gateway_tenant.updated",
        user_id=tenant.owner_user_id,
        event_data={
            "tenant_id": str(tenant.id),
            "monthly_request_limit": tenant.monthly_request_limit,
            "is_active": tenant.is_active,
            "updated_by": admin.email,
        },
        success=True,
    ))
    db.commit()
    return {
        "status": "updated",
        "id": str(tenant.id),
        "monthly_request_limit": tenant.monthly_request_limit,
        "is_active": tenant.is_active,
    }


@router.post("/gateway/keys/{key_id}/revoke")
async def admin_revoke_gateway_key(
    key_id: str,
    db: Session = Depends(get_db),
    admin: User = Depends(require_admin),
):
    """Revoke any tenant API key from the admin console."""
    key = db.query(GatewayAPIKey).filter(GatewayAPIKey.id == key_id).first()
    if not key:
        raise HTTPException(status_code=404, detail="API key not found")
    key.is_revoked = True
    db.add(AuditEvent(
        event_type="admin.gateway_key.revoked",
        event_data={"key_id": str(key.id), "key_prefix": key.key_prefix, "revoked_by": admin.email},
        success=True,
    ))
    db.commit()
    return {"status": "revoked", "id": str(key.id)}


@router.get("/pending-admins")
async def list_pending_admins(
    db: Session = Depends(get_db),
    admin: User = Depends(require_super_admin),
):
    """List pending Client Admin registration requests for Super Admin approval."""
    from app.models.company import CompanyWorkspace

    pending_users = (
        db.query(User)
        .filter(User.approval_status == "pending")
        .order_by(User.created_at.desc())
        .all()
    )
    results = []
    for u in pending_users:
        ws = db.query(CompanyWorkspace).filter(CompanyWorkspace.owner_user_id == u.id).first()
        results.append({
            "id": str(u.id),
            "email": u.email,
            "username": u.username,
            "requested_role": u.requested_role or "client_admin",
            "approval_status": u.approval_status,
            "created_at": u.created_at.isoformat() if u.created_at else None,
            "organization": {
                "id": str(ws.id),
                "name": ws.name,
                "domain": ws.domain,
                "plan": ws.plan,
            } if ws else None,
        })
    return {"pending_admins": results}


@router.post("/pending-admins/{user_id}/approve")
async def approve_pending_admin(
    user_id: str,
    db: Session = Depends(get_db),
    admin: User = Depends(require_super_admin),
):
    """Approve a pending Client Admin registration."""
    from app.models.company import CompanyWorkspace

    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    user.approval_status = "approved"
    user.role = user.requested_role or "client_admin"

    ws = db.query(CompanyWorkspace).filter(CompanyWorkspace.owner_user_id == user.id).first()
    if ws:
        ws.approval_status = "approved"

    db.add(AuditEvent(
        event_type="admin.client_admin.approved",
        event_data={"user_id": str(user.id), "email": user.email, "approved_by": admin.email},
        success=True,
    ))
    db.commit()
    return {"status": "approved", "user_id": str(user.id), "role": user.role}


@router.post("/pending-admins/{user_id}/reject")
async def reject_pending_admin(
    user_id: str,
    db: Session = Depends(get_db),
    admin: User = Depends(require_super_admin),
):
    """Reject a pending Client Admin registration."""
    from app.models.company import CompanyWorkspace

    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    user.approval_status = "rejected"

    ws = db.query(CompanyWorkspace).filter(CompanyWorkspace.owner_user_id == user.id).first()
    if ws:
        ws.approval_status = "rejected"

    db.add(AuditEvent(
        event_type="admin.client_admin.rejected",
        event_data={"user_id": str(user.id), "email": user.email, "rejected_by": admin.email},
        success=True,
    ))
    db.commit()
    return {"status": "rejected", "user_id": str(user.id)}


@router.put("/users/{user_id}/role")
async def update_user_role(
    user_id: str,
    payload: dict,
    db: Session = Depends(get_db),
    admin: User = Depends(require_super_admin),
):
    """Super Admin can assign or promote a user's role (user, client_admin, prohori_admin, admin)."""
    new_role = str(payload.get("role", "")).strip()
    allowed_roles = {"user", "client_admin", "prohori_admin", "admin"}
    if new_role not in allowed_roles:
        raise HTTPException(status_code=400, detail=f"Invalid role. Allowed: {', '.join(sorted(allowed_roles))}")

    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    if user.role == "super_admin":
        raise HTTPException(status_code=400, detail="Cannot change super_admin role")

    old_role = user.role
    user.role = new_role
    if new_role in {"client_admin", "prohori_admin", "admin"}:
        user.approval_status = "approved"

    db.add(AuditEvent(
        event_type="admin.user.role_updated",
        event_data={
            "user_id": str(user.id),
            "email": user.email,
            "old_role": old_role,
            "new_role": new_role,
            "updated_by": admin.email,
        },
        success=True,
    ))
    db.commit()
    return {"status": "ok", "user_id": str(user.id), "role": user.role}


# ---------------------------------------------------------------------------
# Client Organizations & Privacy-Safe Technical Diagnostics (Control Plane)
# ---------------------------------------------------------------------------

class AssignManagerPayload(BaseModel):
    account_manager_email: Optional[str] = None
    monthly_quota: Optional[int] = None
    seat_limit: Optional[int] = None


@router.get("/organizations")
async def list_client_organizations(
    q: Optional[str] = None,
    db: Session = Depends(get_db),
    admin: User = Depends(require_admin),
):
    """Privacy-safe directory of all client organizations for Super Admin & Prohori Admin.
    Never exposes private chat messages or raw user prompts."""
    import json
    from app.models.company import CompanyWorkspace, CompanyMember
    from app.models.product import SupportTicket

    query = db.query(CompanyWorkspace)
    if q:
        search = f"%{q.strip()}%"
        query = query.filter(
            (CompanyWorkspace.name.ilike(search)) | (CompanyWorkspace.domain.ilike(search))
        )

    workspaces = query.order_by(CompanyWorkspace.created_at.desc()).all()
    now = datetime.utcnow()
    items = []

    for ws in workspaces:
        owner = db.query(User).filter(User.id == ws.owner_user_id).first()
        members = db.query(CompanyMember).filter(CompanyMember.company_id == ws.id).all()
        member_ids = [m.user_id for m in members]
        total_tokens = sum((m.tokens_used or 0) for m in members)

        open_tickets = 0
        if member_ids:
            open_tickets = (
                db.query(SupportTicket)
                .filter(
                    SupportTicket.user_id.in_(member_ids),
                    SupportTicket.status.in_(["open", "in_progress"]),
                )
                .count()
            )

        tenant_ids = []
        if member_ids:
            tenants = db.query(GatewayTenant).filter(GatewayTenant.owner_user_id.in_(member_ids)).all()
            tenant_ids = [t.id for t in tenants]

        active_keys = 0
        total_keys = 0
        if tenant_ids:
            total_keys = db.query(GatewayAPIKey).filter(GatewayAPIKey.tenant_id.in_(tenant_ids)).count()
            active_keys = (
                db.query(GatewayAPIKey)
                .filter(GatewayAPIKey.tenant_id.in_(tenant_ids), GatewayAPIKey.is_revoked == False)
                .count()
            )

        try:
            allowed_models = json.loads(ws.allowed_models or "[]")
        except Exception:
            allowed_models = []

        support_active = bool(ws.support_access_expires_at and ws.support_access_expires_at > now)

        items.append({
            "id": str(ws.id),
            "name": ws.name,
            "domain": ws.domain,
            "plan": ws.plan,
            "approval_status": ws.approval_status,
            "seat_limit": ws.seat_limit,
            "monthly_quota": ws.monthly_quota,
            "allowed_models": allowed_models,
            "account_manager_email": ws.account_manager_email,
            "owner_email": owner.email if owner else None,
            "owner_username": owner.username if owner else None,
            "active_members": len(members),
            "total_tokens_used": total_tokens,
            "open_tickets": open_tickets,
            "active_api_keys": active_keys,
            "total_api_keys": total_keys,
            "support_access_active": support_active,
            "created_at": ws.created_at.isoformat() if ws.created_at else None,
        })

    return {"organizations": items, "total": len(items)}


@router.patch("/organizations/{org_id}/assign-manager")
async def update_organization_support(
    org_id: str,
    payload: AssignManagerPayload,
    db: Session = Depends(get_db),
    admin: User = Depends(require_admin),
):
    """Assign a Prohori Admin technical account manager or adjust technical quotas."""
    from app.models.company import CompanyWorkspace

    ws = db.query(CompanyWorkspace).filter(CompanyWorkspace.id == org_id).first()
    if not ws:
        raise HTTPException(status_code=404, detail="Organization not found")

    if payload.account_manager_email is not None:
        ws.account_manager_email = payload.account_manager_email.strip() or None
    if payload.monthly_quota is not None and payload.monthly_quota >= 1000:
        ws.monthly_quota = payload.monthly_quota
    if payload.seat_limit is not None and payload.seat_limit >= 1:
        ws.seat_limit = payload.seat_limit

    db.add(AuditEvent(
        event_type="admin.organization.updated",
        event_data={
            "org_id": str(ws.id),
            "org_name": ws.name,
            "account_manager_email": ws.account_manager_email,
            "updated_by": admin.email,
        },
        success=True,
    ))
    db.commit()
    return {
        "status": "updated",
        "id": str(ws.id),
        "account_manager_email": ws.account_manager_email,
        "monthly_quota": ws.monthly_quota,
        "seat_limit": ws.seat_limit,
    }


@router.get("/organizations/{org_id}/diagnostics")
async def get_organization_diagnostics(
    org_id: str,
    db: Session = Depends(get_db),
    admin: User = Depends(require_admin),
):
    """Privacy-safe technical diagnostics for a client organization.
    Returns API key health, request/verdict counts, and support tickets — NEVER raw prompts or chats."""
    from app.models.company import CompanyWorkspace, CompanyMember
    from app.models.product import SupportTicket

    ws = db.query(CompanyWorkspace).filter(CompanyWorkspace.id == org_id).first()
    if not ws:
        raise HTTPException(status_code=404, detail="Organization not found")

    members = db.query(CompanyMember).filter(CompanyMember.company_id == ws.id).all()
    member_ids = [m.user_id for m in members]

    tenants_data = []
    total_gateway_requests = 0
    if member_ids:
        tenants = db.query(GatewayTenant).filter(GatewayTenant.owner_user_id.in_(member_ids)).all()
        for t in tenants:
            keys = db.query(GatewayAPIKey).filter(GatewayAPIKey.tenant_id == t.id).all()
            usage_count = db.query(GatewayUsage).filter(GatewayUsage.tenant_id == t.id).count()
            total_gateway_requests += usage_count
            tenants_data.append({
                "tenant_id": str(t.id),
                "name": t.name,
                "is_active": t.is_active,
                "monthly_request_limit": t.monthly_request_limit,
                "requests_used": usage_count,
                "active_keys": sum(1 for k in keys if not k.is_revoked),
                "revoked_keys": sum(1 for k in keys if k.is_revoked),
            })

    total_protected_requests = 0
    blocked_requests = 0
    if member_ids:
        total_protected_requests = (
            db.query(ProtectedRequest)
            .filter(ProtectedRequest.user_id.in_(member_ids))
            .count()
        )
        blocked_requests = (
            db.query(ProtectedRequest)
            .join(Verdict, Verdict.request_id == ProtectedRequest.id)
            .filter(
                ProtectedRequest.user_id.in_(member_ids),
                Verdict.verdict.in_(["block", "blocked", "quarantine", "BLOCK", "BLOCKED", "QUARANTINE"]),
            )
            .count()
        )

    tickets = []
    if member_ids:
        raw_tickets = (
            db.query(SupportTicket)
            .filter(SupportTicket.user_id.in_(member_ids))
            .order_by(SupportTicket.created_at.desc())
            .limit(10)
            .all()
        )
        for tk in raw_tickets:
            tickets.append({
                "id": str(tk.id),
                "subject": tk.subject,
                "category": getattr(tk, "category", "general"),
                "status": tk.status,
                "created_at": tk.created_at.isoformat() if tk.created_at else None,
            })

    now = datetime.utcnow()
    expires_at = ws.support_access_expires_at
    if expires_at is not None and getattr(expires_at, "tzinfo", None) is not None:
        expires_at = expires_at.replace(tzinfo=None)
    support_active = bool(expires_at and expires_at > now)

    return {
        "organization": {
            "id": str(ws.id),
            "name": ws.name,
            "domain": ws.domain,
            "plan": ws.plan,
            "account_manager_email": ws.account_manager_email,
            "support_access_active": support_active,
            "support_access_expires_at": (expires_at.isoformat() + "Z") if expires_at else None,
        },
        "telemetry": {
            "active_members": len(members),
            "seat_limit": ws.seat_limit,
            "total_tokens_used": sum((m.tokens_used or 0) for m in members),
            "monthly_quota": ws.monthly_quota,
            "total_protected_requests": total_protected_requests,
            "blocked_requests": blocked_requests,
            "total_gateway_requests": total_gateway_requests,
        },
        "gateway_tenants": tenants_data,
        "recent_tickets": tickets,
        "privacy_notice": "Control-plane diagnostics only. Private chats, prompts, and passwords are strictly isolated.",
    }
