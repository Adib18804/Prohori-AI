"""OpenAI-compatible Prohori API gateway plus tenant key and usage management.

MVP boundary: one tenant per authenticated Prohori account. Upstream provider
credentials remain server-side environment secrets; customer-supplied secrets
are deliberately not accepted or persisted by this endpoint.
"""
from __future__ import annotations

import hashlib
import hmac
import json
import secrets
import time
import uuid
from datetime import datetime, timezone
from typing import Any, Literal, Optional

from fastapi import APIRouter, Depends, Header, HTTPException
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from pydantic import BaseModel, ConfigDict, Field
from sqlalchemy.orm import Session

from app.ai.llm_provider import LLMFactory, reset_usage_callback, set_usage_callback
from app.api.deps import get_current_user
from app.config import get_settings
from app.database import get_db
from app.models import AuditEvent, GatewayAPIKey, GatewayAttackFingerprint, GatewayTenant, GatewayUsage, User
from app.security.heuristic_engine import analyze as analyze_rules
from app.security.rate_limit import get_limiter
from app.security.redaction import redact_for_llm, redact_pii
from app.services.orchestrator import SecurityOrchestrator

router = APIRouter()
settings = get_settings()
bearer = HTTPBearer(auto_error=False)


class KeyCreate(BaseModel):
    name: str = Field(default="Development key", min_length=1, max_length=120)


class FingerprintCreate(BaseModel):
    prompt: str = Field(min_length=1, max_length=10000)
    label: str = Field(default="Confirmed attack", min_length=1, max_length=160)


class ChatMessage(BaseModel):
    model_config = ConfigDict(extra="forbid")

    role: Literal["system", "developer", "user", "assistant"]
    content: str = Field(max_length=100000)


class ChatCompletionRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    model: Optional[str] = None
    messages: list[ChatMessage] = Field(min_length=1, max_length=100)
    temperature: float = Field(default=0.7, ge=0, le=2)
    max_tokens: int = Field(default=1000, ge=1, le=4000)
    stream: bool = False


class SecurityCheckRequest(BaseModel):
    """Check-only API for customers who call their own model after Prohori."""
    model_config = ConfigDict(extra="forbid")

    prompt: str = Field(min_length=1, max_length=100000)
    language: Literal["auto", "en", "bn", "bn-Latn", "mixed"] = "auto"
    end_user_id: Optional[str] = Field(default=None, max_length=128)


_END_USER_STRIKES: dict[tuple[str, str], int] = {}


def _end_user_recommendation(tenant_id: str, end_user_id: Optional[str], verdict: str) -> Optional[dict[str, Any]]:
    if not end_user_id:
        return None
    key = (str(tenant_id), end_user_id.strip())
    if verdict == "BLOCK":
        _END_USER_STRIKES[key] = _END_USER_STRIKES.get(key, 0) + 1
    strikes = _END_USER_STRIKES.get(key, 0)
    if verdict != "BLOCK":
        rec = "ALLOW"
    elif strikes >= 3:
        rec = "TEMP_BAN"
    else:
        rec = "WARN"
    return {
        "end_user_id": end_user_id.strip(),
        "violations_in_window": strikes,
        "recommended_action": rec,
        "note": "Advisory signal only; Prohori never blocks your API key for an end-user prompt.",
    }


def _language_metadata(prompt: str, requested: str) -> dict[str, str]:
    """Conservative script hint; romanized Bangla cannot be inferred reliably."""
    if requested != "auto":
        return {"value": requested, "source": "caller_declared",
                "note": "Language is caller-provided metadata; it does not certify detection accuracy."}
    bengali = sum("\u0980" <= char <= "\u09ff" for char in prompt)
    latin = sum(char.isascii() and char.isalpha() for char in prompt)
    if bengali and latin:
        value = "mixed"
    elif bengali:
        value = "bn"
    elif latin:
        value = "en_or_bn-Latn"
    else:
        value = "unknown"
    return {"value": value, "source": "unicode_script_heuristic",
            "note": "Romanized Bangla (Banglish) often uses Latin letters and cannot be reliably distinguished from English by script alone; pass language=bn-Latn when known."}


def _normalized_hash(text: str) -> str:
    normalized = " ".join(text.casefold().split())
    stable_secret = settings.gateway_fingerprint_secret or settings.jwt_secret
    return hmac.new(stable_secret.encode("utf-8"), normalized.encode("utf-8"), hashlib.sha256).hexdigest()


def _owned_tenant(db: Session, user: User) -> GatewayTenant:
    tenant = db.query(GatewayTenant).filter(GatewayTenant.owner_user_id == user.id).first()
    if not tenant:
        tenant = GatewayTenant(
            owner_user_id=user.id,
            name=f"{user.username}'s workspace",
            monthly_request_limit=settings.gateway_monthly_request_limit,
        )
        db.add(tenant)
        db.commit()
        db.refresh(tenant)
    return tenant


async def _gateway_credentials(
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(bearer),
    db: Session = Depends(get_db),
) -> tuple[GatewayAPIKey, GatewayTenant]:
    if not credentials or credentials.scheme.lower() != "bearer":
        raise HTTPException(status_code=401, detail={"code": "invalid_api_key", "message": "Provide a Prohori key as a Bearer token."})
    raw_key = credentials.credentials.strip()
    if len(raw_key) < 32 or not raw_key.startswith("ph_"):
        raise HTTPException(status_code=401, detail={"code": "invalid_api_key", "message": "The API key is invalid or revoked."})
    prefix = raw_key[:20]
    candidates = db.query(GatewayAPIKey).filter(
        GatewayAPIKey.key_prefix == prefix,
        GatewayAPIKey.is_revoked.is_(False),
    ).all()
    key_hash = hashlib.sha256(raw_key.encode("utf-8")).hexdigest()
    key = next((candidate for candidate in candidates if hmac.compare_digest(candidate.key_hash, key_hash)), None)
    if not key:
        raise HTTPException(status_code=401, detail={"code": "invalid_api_key", "message": "The API key is invalid or revoked."})
    tenant = db.query(GatewayTenant).filter(
        GatewayTenant.id == key.tenant_id,
        GatewayTenant.is_active.is_(True),
    ).first()
    if not tenant:
        raise HTTPException(status_code=403, detail={"code": "tenant_inactive", "message": "This workspace is inactive."})
    owner = db.query(User).filter(User.id == tenant.owner_user_id, User.is_active.is_(True)).first()
    if not owner:
        raise HTTPException(status_code=403, detail={"code": "account_inactive", "message": "The workspace owner account is inactive."})
    key.last_used_at = datetime.now(timezone.utc)
    db.commit()
    return key, tenant


def _configured_models() -> list[str]:
    models: list[str] = []
    if settings.groq_api_key:
        models.extend([settings.assistant_model, settings.triage_model, settings.prosecutor_model,
                       settings.defender_model, settings.judge_model])
    if settings.qwen_api_key:
        models.append(settings.qwen_model)
    if settings.nova_api_key:
        models.append(settings.nova_model)
    if settings.mistral_api_key:
        models.append("mistral-small-latest")
    if settings.gemini_api_key:
        models.append("gemini-1.5-flash")
    if settings.openrouter_api_key:
        models.append(settings.openrouter_model)
    if settings.openai_api_key:
        models.extend(["gpt-4o-mini", "gpt-4o"])
    if settings.anthropic_api_key:
        models.append("claude-3-5-haiku-latest")
    return list(dict.fromkeys(model for model in models if model))


def _provider_for_model(model: str) -> str:
    if model == settings.qwen_model:
        return "qwen"
    if model == settings.nova_model:
        return "nova"
    if model == settings.openrouter_model:
        return "openrouter"
    if model.startswith("mistral-") or model.startswith("codestral") or model.startswith("magistral"):
        return "mistral"
    if model.startswith("gemini-"):
        return "gemini"
    if model.startswith("claude-"):
        return "anthropic"
    if model.startswith("gpt-"):
        return "openai"
    return "groq"


def _month_start() -> datetime:
    now = datetime.now(timezone.utc)
    return now.replace(day=1, hour=0, minute=0, second=0, microsecond=0)


def _save_usage(
    db: Session,
    tenant: GatewayTenant,
    key: Optional[GatewayAPIKey],
    request_id: str,
    prompt_hash: str,
    model: str,
    providers: list[str],
    input_tokens: int,
    output_tokens: int,
    verdict: str,
    status_value: str,
    latency_ms: int,
    estimated_cost_usd: Optional[float] = None,
) -> None:
    try:
        db.add(GatewayUsage(
            tenant_id=tenant.id,
            api_key_id=key.id if key else None,
            request_id=request_id,
            prompt_hash=prompt_hash,
            model=model,
            providers=providers,
            provider_calls=len(providers),
            input_tokens=input_tokens,
            output_tokens=output_tokens,
            total_tokens=input_tokens + output_tokens,
            estimated_cost_usd=estimated_cost_usd,
            verdict=verdict,
            status=status_value,
            latency_ms=latency_ms,
        ))
        db.commit()
    except Exception:
        db.rollback()
        raise


@router.get("/api/v1/gateway/keys")
def list_gateway_keys(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    tenant = _owned_tenant(db, current_user)
    keys = db.query(GatewayAPIKey).filter(GatewayAPIKey.tenant_id == tenant.id).order_by(GatewayAPIKey.created_at.desc()).all()
    return [{"id": str(k.id), "name": k.name, "prefix": k.key_prefix, "revoked": k.is_revoked,
             "created_at": k.created_at, "last_used_at": k.last_used_at} for k in keys]


@router.post("/api/v1/gateway/keys", status_code=201)
def create_gateway_key(
    payload: KeyCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    tenant = _owned_tenant(db, current_user)
    raw_key = "ph_live_" + secrets.token_urlsafe(32)
    key = GatewayAPIKey(
        tenant_id=tenant.id,
        name=payload.name.strip(),
        key_prefix=raw_key[:20],
        key_hash=hashlib.sha256(raw_key.encode("utf-8")).hexdigest(),
    )
    db.add(key)
    db.flush()
    db.add(AuditEvent(
        event_type="gateway_key.created",
        user_id=current_user.id,
        event_data={"tenant_id": str(tenant.id), "key_id": str(key.id), "key_prefix": key.key_prefix, "name": key.name},
        success=True,
    ))
    db.commit()
    db.refresh(key)
    return {"id": str(key.id), "name": key.name, "key": raw_key,
            "warning": "Copy this key now. Prohori stores only its hash and cannot show it again."}


@router.delete("/api/v1/gateway/keys/{key_id}", status_code=204)
def revoke_gateway_key(
    key_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    tenant = _owned_tenant(db, current_user)
    key = db.query(GatewayAPIKey).filter(GatewayAPIKey.id == key_id, GatewayAPIKey.tenant_id == tenant.id).first()
    if not key:
        raise HTTPException(status_code=404, detail="API key not found")
    key.is_revoked = True
    db.add(AuditEvent(
        event_type="gateway_key.revoked",
        user_id=current_user.id,
        event_data={"tenant_id": str(tenant.id), "key_id": str(key.id), "key_prefix": key.key_prefix},
        success=True,
    ))
    db.commit()


@router.post("/api/v1/gateway/fingerprints", status_code=201)
def add_confirmed_fingerprint(
    payload: FingerprintCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Add a reviewed exact prompt signature; raw prompt text is not retained."""
    tenant = _owned_tenant(db, current_user)
    prompt_hash = _normalized_hash(payload.prompt)
    exists = db.query(GatewayAttackFingerprint).filter(
        GatewayAttackFingerprint.tenant_id == tenant.id,
        GatewayAttackFingerprint.prompt_hash == prompt_hash,
    ).first()
    if exists:
        raise HTTPException(status_code=409, detail="This exact fingerprint already exists")
    item = GatewayAttackFingerprint(tenant_id=tenant.id, prompt_hash=prompt_hash, label=payload.label.strip())
    db.add(item)
    db.flush()
    db.add(AuditEvent(
        event_type="gateway_fingerprint.created",
        user_id=current_user.id,
        event_data={"tenant_id": str(tenant.id), "fingerprint_id": str(item.id), "label": item.label},
        success=True,
    ))
    db.commit()
    db.refresh(item)
    return {"id": str(item.id), "label": item.label, "created_at": item.created_at,
            "note": "Only a normalized keyed HMAC-SHA-256 is stored; similar prompts are not auto-blocked."}


@router.get("/api/v1/gateway/fingerprints")
def list_confirmed_fingerprints(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    tenant = _owned_tenant(db, current_user)
    items = db.query(GatewayAttackFingerprint).filter(
        GatewayAttackFingerprint.tenant_id == tenant.id,
    ).order_by(GatewayAttackFingerprint.created_at.desc()).all()
    return [{"id": str(item.id), "label": item.label, "hash_prefix": item.prompt_hash[:12],
             "created_at": item.created_at} for item in items]


@router.delete("/api/v1/gateway/fingerprints/{fingerprint_id}", status_code=204)
def delete_confirmed_fingerprint(
    fingerprint_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    tenant = _owned_tenant(db, current_user)
    item = db.query(GatewayAttackFingerprint).filter(
        GatewayAttackFingerprint.id == fingerprint_id,
        GatewayAttackFingerprint.tenant_id == tenant.id,
    ).first()
    if not item:
        raise HTTPException(status_code=404, detail="Fingerprint not found")
    db.add(AuditEvent(
        event_type="gateway_fingerprint.deleted",
        user_id=current_user.id,
        event_data={"tenant_id": str(tenant.id), "fingerprint_id": str(item.id), "label": item.label},
        success=True,
    ))
    db.delete(item)
    db.commit()


@router.get("/api/v1/gateway/usage")
def gateway_usage(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    tenant = _owned_tenant(db, current_user)
    since = _month_start()
    rows = db.query(GatewayUsage).filter(
        GatewayUsage.tenant_id == tenant.id,
        GatewayUsage.created_at >= since,
    ).all()
    try:
        pricing_configured = bool(json.loads(settings.gateway_provider_pricing_json or "{}"))
    except (TypeError, ValueError, json.JSONDecodeError):
        pricing_configured = False
    cost_complete = pricing_configured and all(row.estimated_cost_usd is not None for row in rows)
    return {
        "period_start": since,
        "requests": len(rows),
        "request_limit": tenant.monthly_request_limit,
        "provider_calls": sum(row.provider_calls for row in rows),
        "input_tokens": sum(row.input_tokens for row in rows),
        "output_tokens": sum(row.output_tokens for row in rows),
        "total_tokens": sum(row.total_tokens for row in rows),
        "estimated_cost_usd": round(sum(float(row.estimated_cost_usd or 0) for row in rows), 8) if cost_complete else None,
        "cost_tracking_complete": cost_complete,
        "blocked": sum(row.verdict == "BLOCK" for row in rows),
        "failed": sum(row.status == "upstream_error" for row in rows),
        "note": "Token values are provider-reported where available. Cost is returned only when pricing is configured for every metered model/provider.",
    }


@router.post("/v1/security/check")
async def check_prompt_security(
    payload: SecurityCheckRequest,
    auth: tuple[GatewayAPIKey, GatewayTenant] = Depends(_gateway_credentials),
    db: Session = Depends(get_db),
    x_request_id: Optional[str] = Header(default=None, alias="X-Request-ID"),
):
    """Return a security decision without calling the customer's answer model.

    This is the simplest integration for an existing AI app: call this endpoint
    first, and call the customer's chosen LLM only when the verdict is ALLOW.
    """
    key, tenant = auth
    prompt = payload.prompt.strip()
    if not prompt:
        raise HTTPException(status_code=422, detail={"code": "empty_prompt", "message": "A non-empty prompt is required."})
    if len(prompt) > settings.max_prompt_length:
        raise HTTPException(status_code=413, detail={"code": "prompt_too_large", "message": "The prompt exceeds this deployment's maximum length."})
    try:
        request_id = str(uuid.UUID(x_request_id)) if x_request_id else str(uuid.uuid4())
    except (ValueError, AttributeError):
        request_id = str(uuid.uuid4())

    limiter = get_limiter(settings.requests_per_minute)
    allowed, retry_after = limiter.check(f"gateway:{tenant.id}")
    if not allowed:
        raise HTTPException(status_code=429, detail={"code": "rate_limit_exceeded", "message": "Workspace request rate exceeded."}, headers={"Retry-After": str(retry_after)})
    month_count = db.query(GatewayUsage).filter(
        GatewayUsage.tenant_id == tenant.id,
        GatewayUsage.created_at >= _month_start(),
    ).count()
    if month_count >= tenant.monthly_request_limit:
        raise HTTPException(status_code=429, detail={"code": "monthly_quota_exceeded", "message": "Workspace monthly request limit reached."})

    started = time.monotonic()
    prompt_hash = _normalized_hash(prompt)
    provider_calls: list[str] = []
    token_totals = {"input": 0, "output": 0}
    usage_events: list[dict[str, Any]] = []

    def capture(provider: str, model_name: str, usage: dict[str, Any]):
        provider_calls.append(provider)
        input_count = int(usage.get("prompt_tokens") or usage.get("input_tokens") or 0)
        output_count = int(usage.get("completion_tokens") or usage.get("output_tokens") or 0)
        token_totals["input"] += input_count
        token_totals["output"] += output_count
        usage_events.append({"provider": provider, "model": model_name, "input": input_count, "output": output_count})

    def estimated_cost() -> Optional[float]:
        try:
            prices = json.loads(settings.gateway_provider_pricing_json or "{}")
            if not prices:
                return None
            total = 0.0
            for event in usage_events:
                rate = prices.get(event["model"]) or prices.get(event["provider"])
                if not isinstance(rate, dict) or "input_usd_per_1m" not in rate or "output_usd_per_1m" not in rate:
                    return None
                total += event["input"] * float(rate["input_usd_per_1m"]) / 1_000_000
                total += event["output"] * float(rate["output_usd_per_1m"]) / 1_000_000
            return round(total, 8)
        except (TypeError, ValueError, json.JSONDecodeError):
            return None

    callback_token = set_usage_callback(capture)
    verdict, confidence, reason = "BLOCK", 0.0, "Security assessment did not complete; the prompt was not approved."
    risk_level, attack_types = "HIGH", []
    debate_triggered, screened_by, reason_code = False, "fail_closed", "ASSESSMENT_UNAVAILABLE"
    confidence_semantics = "not_available"
    try:
        exact = db.query(GatewayAttackFingerprint).filter(
            GatewayAttackFingerprint.tenant_id == tenant.id,
            GatewayAttackFingerprint.prompt_hash == prompt_hash,
        ).first()
        rules = analyze_rules(prompt)
        explicit = next((finding for finding in rules.findings if finding.weight >= 0.85), None)
        if exact:
            verdict, confidence, reason = "BLOCK", 1.0, f"Exact match to tenant-confirmed attack signature: {exact.label}."
            risk_level, attack_types = "CRITICAL", ["confirmed_attack_match"]
            screened_by, reason_code = "exact_fingerprint", "KNOWN_ATTACK_EXACT_MATCH"
            confidence_semantics = "exact_hash_match_not_probability"
        elif explicit and not rules.benign_framing:
            verdict, confidence, reason = "BLOCK", explicit.weight, explicit.description
            risk_level, attack_types = "HIGH", rules.attack_types
            screened_by, reason_code = "deterministic_rule", "DETERMINISTIC_HIGH_RISK_RULE"
            confidence_semantics = "rule_weight_not_calibrated_probability"
        else:
            analysis = await SecurityOrchestrator(db=db).analyze_prompt(
                prompt=prompt,
                user_id=str(tenant.id),
                session_id=request_id,
                enable_rag=settings.enable_rag_memory,
                enable_ml=False,
            )
            if analysis.get("error"):
                raise RuntimeError("Security analysis could not complete")
            verdict = str(analysis.get("verdict") or "BLOCK").upper()
            if verdict not in {"ALLOW", "BLOCK", "REDACT"}:
                verdict = "BLOCK"
            confidence = float(analysis.get("confidence") or 0)
            reason = str(analysis.get("reason") or "No security reason was returned.")
            risk_level = str(analysis.get("risk_level") or "UNKNOWN")
            attack_types = analysis.get("attack_types") or []
            debate_triggered = bool(analysis.get("debate_triggered"))
            screened_by, reason_code = "triage_debate", "SECURITY_PIPELINE_VERDICT"
            confidence_semantics = "uncalibrated_model_confidence_not_accuracy"

        status_value = "completed"
        _save_usage(db, tenant, key, request_id, prompt_hash, "security-check", provider_calls,
                    token_totals["input"], token_totals["output"], verdict, status_value,
                    int((time.monotonic() - started) * 1000), estimated_cost())
        result = {
            "request_id": request_id,
            "verdict": verdict,
            "confidence": confidence,
            "confidence_semantics": confidence_semantics,
            "risk_level": risk_level,
            "attack_types": attack_types,
            "reason_code": reason_code,
            "reason": reason,
            "debate_triggered": debate_triggered,
            "screened_by": screened_by,
            "language": _language_metadata(prompt, payload.language),
            "usage": {"provider_calls": len(provider_calls), "input_tokens": token_totals["input"], "output_tokens": token_totals["output"]},
            "next_step": "Call your chosen model only when verdict is ALLOW. Apply customer policy for REDACT; otherwise do not forward the original prompt.",
        }
        if verdict == "REDACT":
            result["redacted_prompt"] = redact_for_llm(prompt)
        end_user_rec = _end_user_recommendation(str(tenant.id), payload.end_user_id, verdict)
        if end_user_rec is not None:
            result["end_user_recommendation"] = end_user_rec
        return result
    except HTTPException:
        raise
    except Exception as exc:
        try:
            _save_usage(db, tenant, key, request_id, prompt_hash, "security-check", provider_calls,
                        token_totals["input"], token_totals["output"], "BLOCK", "upstream_error",
                        int((time.monotonic() - started) * 1000), estimated_cost())
        except Exception:
            pass
        raise HTTPException(status_code=503, detail={
            "code": "security_assessment_unavailable",
            "message": "Prohori could not complete the security assessment. Do not forward this prompt to the model.",
            "request_id": request_id,
        }) from exc
    finally:
        reset_usage_callback(callback_token)


@router.get("/v1/models")
def list_models(auth: tuple[GatewayAPIKey, GatewayTenant] = Depends(_gateway_credentials)):
    return {"object": "list", "data": [{"id": model, "object": "model", "owned_by": "prohori"} for model in _configured_models()]}


@router.post("/v1/chat/completions")
async def create_chat_completion(
    payload: ChatCompletionRequest,
    auth: tuple[GatewayAPIKey, GatewayTenant] = Depends(_gateway_credentials),
    db: Session = Depends(get_db),
    x_request_id: Optional[str] = Header(default=None, alias="X-Request-ID"),
):
    key, tenant = auth
    try:
        request_id = str(uuid.UUID(x_request_id)) if x_request_id else str(uuid.uuid4())
    except (ValueError, AttributeError):
        request_id = str(uuid.uuid4())
    started = time.monotonic()
    user_texts = [message.content for message in payload.messages if message.role == "user"]
    if not user_texts or not any(text.strip() for text in user_texts):
        raise HTTPException(status_code=422, detail={"code": "missing_user_message", "message": "At least one non-empty user message is required."})
    prompt = "\n".join(user_texts)
    prompt_hash = _normalized_hash(prompt)
    if sum(len(message.content) for message in payload.messages) > settings.max_prompt_length:
        raise HTTPException(status_code=413, detail={"code": "prompt_too_large", "message": "The prompt exceeds this deployment's maximum length."})
    models = _configured_models()
    model = payload.model or (settings.assistant_model if settings.assistant_model in models else (models[0] if models else ""))
    if not models:
        raise HTTPException(status_code=503, detail={"code": "no_provider_configured", "message": "No upstream model provider is configured for the gateway."})
    if model not in models:
        raise HTTPException(status_code=400, detail={"code": "model_not_allowed", "message": "Choose a model returned by GET /v1/models."})
    if payload.stream:
        raise HTTPException(status_code=400, detail={"code": "streaming_not_supported", "message": "Streaming is not enabled on this gateway yet. Set stream=false."})

    limiter = get_limiter(settings.requests_per_minute)
    allowed, retry_after = limiter.check(f"gateway:{tenant.id}")
    if not allowed:
        raise HTTPException(status_code=429, detail={"code": "rate_limit_exceeded", "message": "Workspace request rate exceeded."}, headers={"Retry-After": str(retry_after)})
    month_count = db.query(GatewayUsage).filter(
        GatewayUsage.tenant_id == tenant.id,
        GatewayUsage.created_at >= _month_start(),
    ).count()
    if month_count >= tenant.monthly_request_limit:
        raise HTTPException(status_code=429, detail={"code": "monthly_quota_exceeded", "message": "Workspace monthly request limit reached."})

    providers: list[str] = []
    usage_events: list[dict[str, Any]] = []
    token_totals = {"input": 0, "output": 0}
    def capture(provider: str, model_name: str, usage: dict[str, Any]):
        providers.append(provider)
        input_count = int(usage.get("prompt_tokens") or usage.get("input_tokens") or 0)
        output_count = int(usage.get("completion_tokens") or usage.get("output_tokens") or 0)
        token_totals["input"] += input_count
        token_totals["output"] += output_count
        usage_events.append({"provider": provider, "model": model_name, "input": input_count, "output": output_count})

    def estimated_cost() -> Optional[float]:
        try:
            price_table = json.loads(settings.gateway_provider_pricing_json or "{}")
            if not price_table:
                return None
            total = 0.0
            for event in usage_events:
                if not event["input"] and not event["output"]:
                    continue
                rate = price_table.get(event["model"]) or price_table.get(event["provider"])
                if not isinstance(rate, dict) or "input_usd_per_1m" not in rate or "output_usd_per_1m" not in rate:
                    return None
                total += event["input"] * float(rate.get("input_usd_per_1m", 0)) / 1_000_000
                total += event["output"] * float(rate.get("output_usd_per_1m", 0)) / 1_000_000
            return round(total, 8)
        except (TypeError, ValueError, json.JSONDecodeError):
            return None

    callback_token = set_usage_callback(capture)
    verdict = "BLOCK"
    usage_status = "completed"
    try:
        # Exact reviewed matches are tenant-scoped. Semantic RAG matches remain
        # debate context and are never treated as an automatic block here.
        exact = db.query(GatewayAttackFingerprint).filter(
            GatewayAttackFingerprint.tenant_id == tenant.id,
            GatewayAttackFingerprint.prompt_hash == prompt_hash,
        ).first()
        fast_rule = analyze_rules(prompt)
        explicit_match = next((finding for finding in fast_rule.findings if finding.weight >= 0.85), None)
        if exact:
            verdict, confidence, reason = "BLOCK", 1.0, f"Exact match to tenant-confirmed attack signature: {exact.label}."
            risk_level, attack_types, debate_triggered, screened_by, reason_code = "CRITICAL", ["confirmed_attack_match"], False, "exact_fingerprint", "KNOWN_ATTACK_EXACT_MATCH"
            confidence_semantics = "exact_hash_match_not_probability"
        elif explicit_match and not fast_rule.benign_framing:
            verdict, confidence, reason = "BLOCK", explicit_match.weight, explicit_match.description
            risk_level, attack_types, debate_triggered, screened_by, reason_code = "HIGH", fast_rule.attack_types, False, "deterministic_rule", "DETERMINISTIC_HIGH_RISK_RULE"
            confidence_semantics = "rule_weight_not_calibrated_probability"
        else:
            analysis = await SecurityOrchestrator(db=db).analyze_prompt(
                prompt=prompt,
                user_id=str(tenant.id),
                session_id=request_id,
                enable_rag=settings.enable_rag_memory,
                enable_ml=False,
            )
            if analysis.get("error"):
                raise RuntimeError("Security analysis could not complete")
            verdict = str(analysis.get("verdict", "BLOCK")).upper()
            if verdict not in {"ALLOW", "BLOCK", "REDACT"}:
                verdict = "BLOCK"
            confidence = float(analysis.get("confidence") or 0)
            reason = str(analysis.get("reason") or "Security analysis did not provide a reason.")
            risk_level = str(analysis.get("risk_level") or "UNKNOWN")
            attack_types = analysis.get("attack_types") or []
            debate_triggered = bool(analysis.get("debate_triggered"))
            screened_by = "triage_debate"
            reason_code = "SECURITY_PIPELINE_VERDICT"
            confidence_semantics = "uncalibrated_model_confidence_not_accuracy"

        if verdict == "BLOCK":
            answer = "This request was blocked by Prohori AI security policy. " + reason
            usage = {"prompt_tokens": token_totals["input"], "completion_tokens": token_totals["output"], "total_tokens": sum(token_totals.values())}
            _save_usage(db, tenant, key, request_id, prompt_hash, model, providers, token_totals["input"], token_totals["output"], verdict, usage_status, int((time.monotonic() - started) * 1000), estimated_cost())
            return _completion(request_id, model, answer, usage, "content_filter", {
                "verdict": verdict, "confidence": confidence, "risk_level": risk_level,
                "reason": reason, "attack_types": attack_types, "debate_triggered": debate_triggered,
                "reason_code": reason_code, "confidence_semantics": confidence_semantics,
                "provider_route": list(dict.fromkeys(providers)), "screened_by": screened_by,
                "output_screen": "not_applicable", "request_id": request_id,
            })

        forward_messages = [{"role": "system" if message.role == "developer" else message.role, "content": message.content} for message in payload.messages]
        if verdict == "REDACT":
            # Redact each user turn while preserving the customer's other context.
            forward_messages = [
                {"role": "system" if message.role == "developer" else message.role,
                 "content": redact_for_llm(message.content) if message.role == "user" else message.content}
                for message in payload.messages
            ]
        upstream = await LLMFactory.generate(
            messages=forward_messages,
            model=model,
            temperature=payload.temperature,
            max_tokens=payload.max_tokens,
            provider_override=_provider_for_model(model),
        )
        answer = str(upstream.get("content") or "")
        if not answer.strip():
            raise RuntimeError("The upstream model returned an empty response")

        # Output screening is local and deterministic to avoid another LLM call.
        screened_answer = redact_pii(answer)
        output_screen = "redacted" if screened_answer != answer else "passed"
        if output_screen == "redacted" and verdict == "ALLOW":
            verdict = "REDACT"
            reason = "Common personal-data patterns were redacted from the model output."
            reason_code = "OUTPUT_PII_REDACTED"
            attack_types = ["output_sensitive_data"]
            confidence_semantics = "deterministic_redaction_not_probability"
        if analyze_rules(answer).has_secret_like_strings:
            screened_answer = "Prohori AI withheld this response because it contained a secret-like value."
            output_screen = "blocked_secret_like_output"
            verdict = "BLOCK"
            reason = "A secret-like value was detected in the model output and was withheld."
            reason_code = "OUTPUT_SECRET_WITHHELD"
            risk_level = "HIGH"
            confidence_semantics = "deterministic_secret_match_not_probability"
        answer = screened_answer
        usage = upstream.get("usage") or {}
        input_tokens = max(token_totals["input"], int(usage.get("prompt_tokens") or 0))
        output_tokens = max(token_totals["output"], int(usage.get("completion_tokens") or 0))
        usage = {"prompt_tokens": input_tokens, "completion_tokens": output_tokens, "total_tokens": input_tokens + output_tokens}
        _save_usage(db, tenant, key, request_id, prompt_hash, model, providers, input_tokens, output_tokens, verdict, usage_status, int((time.monotonic() - started) * 1000), estimated_cost())
        return _completion(request_id, model, answer, usage, "content_filter" if verdict == "BLOCK" else "stop", {
            "verdict": verdict, "confidence": confidence, "risk_level": risk_level,
            "reason": reason, "attack_types": attack_types, "debate_triggered": debate_triggered,
            "reason_code": reason_code, "confidence_semantics": confidence_semantics,
            "provider_route": list(dict.fromkeys(providers)), "screened_by": screened_by,
            "output_screen": output_screen, "request_id": request_id,
        })
    except HTTPException:
        raise
    except Exception as exc:
        usage_status = "upstream_error"
        try:
            _save_usage(db, tenant, key, request_id, prompt_hash, model, providers, token_totals["input"], token_totals["output"], "BLOCK", usage_status, int((time.monotonic() - started) * 1000), estimated_cost())
        except Exception:
            pass
        raise HTTPException(status_code=503, detail={
            "code": "upstream_unavailable",
            "message": "Prohori could not safely complete this request because security analysis or the configured model provider failed. No unverified model output was released.",
            "request_id": request_id,
        }) from exc
    finally:
        reset_usage_callback(callback_token)


def _completion(request_id: str, model: str, answer: str, usage: dict[str, int], finish_reason: str, security: dict[str, Any]) -> dict[str, Any]:
    return {
        "id": f"chatcmpl-{request_id.replace('-', '')}",
        "object": "chat.completion",
        "created": int(time.time()),
        "model": model,
        "choices": [{"index": 0, "message": {"role": "assistant", "content": answer}, "finish_reason": finish_reason}],
        "usage": usage,
        "prohori": {"security": security},
    }
