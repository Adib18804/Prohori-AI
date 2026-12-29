"""Production-ready subscription & billing endpoints with Stripe, SSLCommerz, and Pilot fallback."""
import hashlib
import hmac
import uuid
from datetime import datetime, timedelta, timezone
from typing import Any, Dict, List, Optional

import httpx
from fastapi import APIRouter, Depends, Header, HTTPException, Request
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.config import get_settings
from app.database import get_db
from app.models import AttackPattern, Plan, Subscription, User
from app.models.company import CompanyMember, CompanyWorkspace

router = APIRouter()

ACADEMIC_DOMAINS = (".edu", ".edu.bd", ".ac.uk", ".ac.bd", ".edu.au", ".ac.in")


class CheckoutRequest(BaseModel):
    plan_id: Optional[str] = None
    plan_code: Optional[str] = None
    billing_cycle: str = "monthly"  # monthly | yearly
    gateway: str = "auto"  # auto | stripe | sslcommerz | simulated
    success_url: Optional[str] = None
    cancel_url: Optional[str] = None


class WebhookRequest(BaseModel):
    event: str = "payment_success"
    session_id: str
    client_secret: str


class BillingPortalRequest(BaseModel):
    return_url: Optional[str] = None


class UsageResponse(BaseModel):
    user_id: str
    plan_code: str
    plan_name: str
    monthly_debates: int
    debates_used: int
    debates_remaining: int
    usage_percent: float
    reset_date: Optional[datetime]
    alert_level: str = "ok"
    academic_eligible: bool = False
    organization: Optional[Dict[str, Any]] = None


def _is_academic_email(email: Optional[str]) -> bool:
    if not email or "@" not in email:
        return False
    domain = email.split("@", 1)[1].lower().strip()
    return any(domain.endswith(sfx) for sfx in ACADEMIC_DOMAINS)


def _compute_effective_price(base_price: float, billing_cycle: str, academic: bool) -> float:
    price = float(base_price)
    if billing_cycle == "yearly":
        price = price * 12 * 0.80  # 20% annual discount
    if academic:
        price = price * 0.75  # 25% academic discount
    return round(price, 2)


def _checkout_secret(session_id: str, user_id: str, plan_id: str) -> str:
    key = get_settings().jwt_secret.encode("utf-8")
    message = f"{session_id}:{user_id}:{plan_id}".encode("utf-8")
    return hmac.new(key, message, hashlib.sha256).hexdigest()


def _sync_organization_quota(db: Session, user: User, plan_code: str, plan_debates: int) -> None:
    """Propagate plan upgrades/cancellations to the user's owned or administered CompanyWorkspace."""
    workspace = db.query(CompanyWorkspace).filter(CompanyWorkspace.owner_user_id == user.id).first()
    if not workspace:
        membership = (
            db.query(CompanyMember)
            .filter(CompanyMember.user_id == user.id, CompanyMember.role == "company_admin")
            .first()
        )
        if membership:
            workspace = db.query(CompanyWorkspace).filter(CompanyWorkspace.id == membership.company_id).first()

    if not workspace:
        return

    if plan_code == "free":
        workspace.plan = "free"
        workspace.seat_limit = 5
        workspace.monthly_quota = 5000
    elif "enterprise" in plan_code:
        workspace.plan = "enterprise"
        workspace.seat_limit = 250
        workspace.monthly_quota = max(500000, plan_debates * 100)
    else:
        workspace.plan = "team"
        workspace.seat_limit = max(25, workspace.seat_limit or 25)
        workspace.monthly_quota = max(50000, plan_debates * 100)


@router.get("/pattern-stats")
async def get_pattern_stats(db: Session = Depends(get_db)):
    """Return total learned attack patterns for the Live RAG Pattern Counter."""
    try:
        total = db.query(AttackPattern).count()
    except Exception:
        total = 0
    return {"learned_patterns": total}


@router.post("/create-checkout-session")
@router.post("/checkout-session")
async def create_checkout_session(
    request: CheckoutRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    settings = get_settings()
    query = db.query(Plan).filter(Plan.is_active.is_(True))
    if request.plan_id:
        plan = query.filter(Plan.id == request.plan_id).first()
    elif request.plan_code:
        plan = query.filter(Plan.code == request.plan_code).first()
    else:
        raise HTTPException(status_code=422, detail="plan_id or plan_code is required")

    if not plan:
        raise HTTPException(status_code=404, detail="Plan not found")
    if float(plan.price) <= 0:
        raise HTTPException(status_code=400, detail="The free plan does not require checkout")

    academic = _is_academic_email(current_user.email)
    billing_cycle = "yearly" if request.billing_cycle == "yearly" else "monthly"
    effective_price = _compute_effective_price(float(plan.price), billing_cycle, academic)

    # 1. Real Stripe Checkout if configured
    if settings.stripe_secret_key and request.gateway in ("auto", "stripe"):
        success_url = request.success_url or "http://localhost:5173/billing?success=true"
        cancel_url = request.cancel_url or "http://localhost:5173/pricing"
        form_data = {
            "mode": "subscription",
            "success_url": success_url,
            "cancel_url": cancel_url,
            "customer_email": current_user.email,
            "line_items[0][price_data][currency]": "usd",
            "line_items[0][price_data][unit_amount]": str(int(round(effective_price * 100))),
            "line_items[0][price_data][recurring][interval]": "year" if billing_cycle == "yearly" else "month",
            "line_items[0][price_data][product_data][name]": f"Prohori AI — {plan.name}",
            "line_items[0][quantity]": "1",
            "metadata[user_id]": str(current_user.id),
            "metadata[plan_id]": str(plan.id),
            "metadata[plan_code]": plan.code,
            "metadata[billing_cycle]": billing_cycle,
        }
        async with httpx.AsyncClient(timeout=15.0) as client:
            res = await client.post(
                "https://api.stripe.com/v1/checkout/sessions",
                headers={"Authorization": f"Bearer {settings.stripe_secret_key}"},
                data=form_data,
            )
        if res.status_code >= 400:
            raise HTTPException(status_code=502, detail=f"Stripe checkout error: {res.text[:200]}")
        stripe_session = res.json()
        return {
            "session_id": stripe_session["id"],
            "checkout_url": stripe_session.get("url"),
            "gateway": "stripe",
            "academic_discount_applied": academic,
            "effective_price": effective_price,
            "billing_cycle": billing_cycle,
            "plan": {"id": str(plan.id), "name": plan.name, "price": effective_price, "billing_cycle": billing_cycle},
        }

    # 2. Real SSLCommerz Checkout (BDT) if configured
    if settings.sslcommerz_store_id and settings.sslcommerz_store_passwd and request.gateway == "sslcommerz":
        tran_id = f"prohori_{uuid.uuid4().hex[:16]}"
        bdt_amount = round(effective_price * 120, 2)
        base_url = (
            "https://sandbox.sslcommerz.com/gwprocess/v4/api.php"
            if settings.sslcommerz_is_sandbox
            else "https://securepay.sslcommerz.com/gwprocess/v4/api.php"
        )
        payload = {
            "store_id": settings.sslcommerz_store_id,
            "store_passwd": settings.sslcommerz_store_passwd,
            "total_amount": str(bdt_amount),
            "currency": "BDT",
            "tran_id": tran_id,
            "success_url": request.success_url or "http://localhost:5173/billing?success=true",
            "fail_url": request.cancel_url or "http://localhost:5173/pricing?error=payment_failed",
            "cancel_url": request.cancel_url or "http://localhost:5173/pricing",
            "cus_name": current_user.name or current_user.email,
            "cus_email": current_user.email,
            "cus_add1": "Dhaka",
            "cus_city": "Dhaka",
            "cus_country": "Bangladesh",
            "cus_phone": "01700000000",
            "shipping_method": "NO",
            "product_name": f"Prohori AI {plan.name}",
            "product_category": "SaaS",
            "product_profile": "non-physical-goods",
        }
        async with httpx.AsyncClient(timeout=15.0) as client:
            res = await client.post(base_url, data=payload)
        data = res.json()
        if data.get("status") != "SUCCESS" or not data.get("GatewayPageURL"):
            raise HTTPException(status_code=502, detail="SSLCommerz session creation failed")
        return {
            "session_id": tran_id,
            "checkout_url": data["GatewayPageURL"],
            "gateway": "sslcommerz",
            "academic_discount_applied": academic,
            "effective_price": bdt_amount,
            "currency": "BDT",
            "billing_cycle": billing_cycle,
            "plan": {"id": str(plan.id), "name": plan.name, "price": effective_price, "billing_cycle": billing_cycle},
        }

    # 3. Pilot / Simulated Checkout fallback
    session_id = f"sim_{uuid.uuid4().hex}"
    return {
        "session_id": session_id,
        "client_secret": _checkout_secret(session_id, str(current_user.id), str(plan.id)),
        "gateway": "simulated",
        "academic_discount_applied": academic,
        "effective_price": effective_price,
        "billing_cycle": billing_cycle,
        "plan": {"id": str(plan.id), "name": plan.name, "price": effective_price, "billing_cycle": billing_cycle},
    }


@router.post("/webhook")
async def payment_webhook(
    request: WebhookRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Confirm pilot/simulated checkout and activate user + organization subscription."""
    if request.event != "payment_success" or not request.session_id.startswith("sim_"):
        raise HTTPException(status_code=400, detail="Unsupported simulated payment event")

    plans = db.query(Plan).filter(Plan.is_active.is_(True), Plan.price > 0).all()
    plan = next(
        (
            p
            for p in plans
            if hmac.compare_digest(
                _checkout_secret(request.session_id, str(current_user.id), str(p.id)),
                request.client_secret,
            )
        ),
        None,
    )
    if plan is None:
        raise HTTPException(status_code=400, detail="Invalid checkout confirmation")

    duplicate = db.query(Subscription).filter(Subscription.stripe_subscription_id == request.session_id).first()
    if duplicate:
        if duplicate.user_id != current_user.id:
            raise HTTPException(status_code=409, detail="Checkout session already used")
        return {"status": "already_processed", "plan_code": current_user.plan_code}

    now = datetime.now(timezone.utc)
    period_end = now + (timedelta(days=365) if plan.billing_cycle == "yearly" else timedelta(days=30))

    db.query(Subscription).filter(
        Subscription.user_id == current_user.id, Subscription.status == "active"
    ).update({Subscription.status: "canceled"}, synchronize_session="fetch")

    subscription = Subscription(
        user_id=current_user.id,
        plan_id=plan.id,
        status="active",
        stripe_subscription_id=request.session_id,
        current_period_end=period_end,
    )
    current_user.plan_code = plan.code
    _sync_organization_quota(db, current_user, plan.code, plan.monthly_debates)
    db.add(subscription)
    db.commit()
    return {"status": "active", "plan_code": plan.code, "current_period_end": period_end.isoformat()}


@router.post("/stripe-webhook")
async def stripe_webhook(
    request: Request,
    stripe_signature: Optional[str] = Header(default=None, alias="Stripe-Signature"),
    db: Session = Depends(get_db),
):
    """Verify and process live Stripe webhook events when STRIPE_WEBHOOK_SECRET is configured."""
    settings = get_settings()
    if not settings.stripe_webhook_secret:
        raise HTTPException(status_code=501, detail="Stripe webhook secret is not configured")

    raw_body = await request.body()
    if not stripe_signature:
        raise HTTPException(status_code=400, detail="Missing Stripe-Signature header")

    # Verify Stripe v1 signature
    parts = dict(item.split("=", 1) for item in stripe_signature.split(",") if "=" in item)
    timestamp = parts.get("t", "")
    v1_sig = parts.get("v1", "")
    signed_payload = f"{timestamp}.{raw_body.decode('utf-8')}".encode("utf-8")
    expected_sig = hmac.new(settings.stripe_webhook_secret.encode("utf-8"), signed_payload, hashlib.sha256).hexdigest()
    if not hmac.compare_digest(expected_sig, v1_sig):
        raise HTTPException(status_code=400, detail="Invalid Stripe signature")

    event = await request.json()
    event_type = event.get("type")
    obj = (event.get("data") or {}).get("object") or {}

    if event_type == "checkout.session.completed":
        meta = obj.get("metadata") or {}
        user_id = meta.get("user_id")
        plan_id = meta.get("plan_id")
        sub_id = obj.get("subscription") or obj.get("id")
        user = db.query(User).filter(User.id == user_id).first()
        plan = db.query(Plan).filter(Plan.id == plan_id).first()
        if user and plan and sub_id:
            now = datetime.now(timezone.utc)
            period_end = now + (timedelta(days=365) if meta.get("billing_cycle") == "yearly" else timedelta(days=30))
            db.query(Subscription).filter(
                Subscription.user_id == user.id, Subscription.status == "active"
            ).update({Subscription.status: "canceled"}, synchronize_session="fetch")
            db.add(
                Subscription(
                    user_id=user.id,
                    plan_id=plan.id,
                    status="active",
                    stripe_subscription_id=str(sub_id),
                    current_period_end=period_end,
                )
            )
            user.plan_code = plan.code
            _sync_organization_quota(db, user, plan.code, plan.monthly_debates)
            db.commit()

    elif event_type == "customer.subscription.deleted":
        sub_id = obj.get("id")
        sub = db.query(Subscription).filter(Subscription.stripe_subscription_id == sub_id).first()
        if sub:
            sub.status = "canceled"
            user = db.query(User).filter(User.id == sub.user_id).first()
            if user:
                user.plan_code = "free"
                _sync_organization_quota(db, user, "free", 100)
            db.commit()

    return {"received": True, "type": event_type}


@router.get("/me")
async def get_my_subscription(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    settings = get_settings()
    subscription = (
        db.query(Subscription).filter(Subscription.user_id == current_user.id, Subscription.status == "active")
        .order_by(Subscription.created_at.desc()).first()
    )
    plan = db.query(Plan).filter(Plan.code == (current_user.plan_code or "free")).first()
    gateway = "stripe" if settings.stripe_secret_key else ("sslcommerz" if settings.sslcommerz_store_id else "simulated")
    return {
        "plan_code": current_user.plan_code or "free",
        "plan_name": plan.name if plan else "Free",
        "status": subscription.status if subscription else "free",
        "current_period_end": subscription.current_period_end.isoformat() if subscription else None,
        "subscription_id": str(subscription.id) if subscription else None,
        "gateway": gateway,
        "academic_eligible": _is_academic_email(current_user.email),
    }


@router.get("/invoices")
async def get_billing_invoices(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    """Return billing history and printable invoice records for the current user."""
    subs = (
        db.query(Subscription)
        .filter(Subscription.user_id == current_user.id)
        .order_by(Subscription.created_at.desc())
        .limit(20)
        .all()
    )
    academic = _is_academic_email(current_user.email)
    invoices: List[Dict[str, Any]] = []
    for sub in subs:
        plan = sub.plan
        base_price = float(plan.price) if plan else 0.0
        cycle = plan.billing_cycle if plan else "monthly"
        amount = _compute_effective_price(base_price, cycle, academic)
        is_sim = (sub.stripe_subscription_id or "").startswith("sim_")
        invoices.append(
            {
                "id": str(sub.id),
                "invoice_number": f"INV-{str(sub.id)[:8].upper()}",
                "date": sub.created_at.isoformat() if sub.created_at else None,
                "period_end": sub.current_period_end.isoformat() if sub.current_period_end else None,
                "plan_name": plan.name if plan else "Plan",
                "plan_code": plan.code if plan else "free",
                "amount": amount,
                "currency": "USD",
                "status": "Paid" if sub.status == "active" else "Canceled",
                "gateway": "Pilot / Simulated" if is_sim else "Stripe",
            }
        )
    return {"invoices": invoices}


@router.post("/cancel")
async def cancel_subscription(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    subscription = (
        db.query(Subscription).filter(Subscription.user_id == current_user.id, Subscription.status == "active")
        .order_by(Subscription.created_at.desc()).first()
    )
    if not subscription:
        raise HTTPException(status_code=404, detail="No active subscription found")
    subscription.status = "canceled"
    current_user.plan_code = "free"
    _sync_organization_quota(db, current_user, "free", 100)
    db.commit()
    return {"status": "canceled", "plan_code": "free"}


@router.post("/portal")
async def create_billing_portal(request: BillingPortalRequest, current_user: User = Depends(get_current_user)):
    return {"url": request.return_url or "/billing", "gateway": "simulated"}


@router.get("/usage", response_model=UsageResponse)
async def get_usage(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    plan = db.query(Plan).filter(Plan.code == (current_user.plan_code or "free")).first()
    plan_name = plan.name if plan else "Free"
    monthly_debates = plan.monthly_debates if plan else 100
    debates_used = current_user.monthly_debate_count or 0
    debates_remaining = max(0, monthly_debates - debates_used)
    usage_percent = debates_used / monthly_debates * 100 if monthly_debates > 0 else 0

    alert_level = "limit_100" if usage_percent >= 100 else ("warning_80" if usage_percent >= 80 else "ok")

    org_info = None
    workspace = db.query(CompanyWorkspace).filter(CompanyWorkspace.owner_user_id == current_user.id).first()
    if workspace:
        org_info = {
            "name": workspace.name,
            "plan": workspace.plan,
            "seat_limit": workspace.seat_limit,
            "monthly_quota": workspace.monthly_quota,
        }

    return UsageResponse(
        user_id=str(current_user.id),
        plan_code=current_user.plan_code or "free",
        plan_name=plan_name,
        monthly_debates=monthly_debates,
        debates_used=debates_used,
        debates_remaining=debates_remaining,
        usage_percent=round(usage_percent, 2),
        reset_date=current_user.monthly_reset_at,
        alert_level=alert_level,
        academic_eligible=_is_academic_email(current_user.email),
        organization=org_info,
    )
