"""
Configuration management for Prohori AI
"""
from pathlib import Path
from pydantic_settings import BaseSettings, SettingsConfigDict
from typing import Optional
from functools import lru_cache


# Resolve .env path relative to this file
# config.py is in backend/app/, .env is in project root (two levels up)
_ENV_FILE = Path(__file__).resolve().parent.parent.parent / ".env"


class Settings(BaseSettings):
    # Environment
    environment: str = "development"
    log_level: str = "INFO"
    cors_origins: str = "http://localhost:5173,http://127.0.0.1:5173,http://localhost:5174,http://127.0.0.1:5174"
    allowed_hosts: str = "*.prohori.ai,localhost,127.0.0.1"
    public_api_docs: bool = False
    
    # Database
    database_url: str = "postgresql://postgres:password@localhost:5432/prohori"
    
    # Authentication
    jwt_secret: str = "change_me_in_production"
    jwt_algorithm: str = "HS256"
    access_token_expire_minutes: int = 30
    refresh_token_expire_days: int = 7
    
    # AI Configuration (OpenAI)
    openai_api_key: Optional[str] = None
    anthropic_api_key: Optional[str] = None
    embedding_model: str = "text-embedding-v4"

    # Qwen / Alibaba Cloud Model Studio OpenAI-compatible API
    qwen_api_key: Optional[str] = None
    qwen_base_url: str = "https://dashscope-intl.aliyuncs.com/compatible-mode/v1"
    qwen_model: str = "qwen-plus"
    qwen_embedding_model: str = "qwen3.7-text-embedding"
    qwen_embedding_dimensions: int = 1536
    
    # AI Configuration (Groq — FREE primary)
    groq_api_key: Optional[str] = None
    groq_base_url: str = "https://api.groq.com/openai/v1"
    
    # AI Configuration (Mistral — FREE fallback)
    mistral_api_key: Optional[str] = None
    mistral_base_url: str = "https://api.mistral.ai/v1"

    # Optional fallback models and live threat intelligence.
    gemini_api_key: str = ""
    gemini_base_url: str = "https://generativelanguage.googleapis.com/v1beta/openai/"
    openrouter_api_key: str = ""
    openrouter_base_url: str = "https://openrouter.ai/api/v1"
    openrouter_model: str = "nvidia/nemotron-3-ultra-550b-a55b:free"
    serper_api_key: str = ""
    serper_base_url: str = "https://google.serper.dev/search"
    sambanova_api_key: str = ""
    sambanova_base_url: str = "https://api.sambanova.ai/v1"
    cohere_api_key: str = ""
    tavily_api_key: str = ""
    keenable_api_key: str = ""

    # Billing & Payment Gateways (Stripe & SSLCommerz)
    stripe_secret_key: str = ""
    stripe_webhook_secret: str = ""
    sslcommerz_store_id: str = ""
    sslcommerz_store_passwd: str = ""
    sslcommerz_is_sandbox: bool = True

    # AI Configuration (Nova — University AI gateway, PRIMARY)
    nova_api_key: Optional[str] = None
    nova_base_url: str = "https://nova.zohirrayhan.me/api/chat"
    # NOTE: 'nova_c' is currently disabled gateway-side (503 model_disabled).
    # 'nova_g' is the enabled model id. Override via NOVA_MODEL in .env.
    nova_model: str = "nova_g"
    
    # Model Selection
    triage_model: str = "openai/gpt-oss-20b"
    prosecutor_model: str = "openai/gpt-oss-120b"
    defender_model: str = "openai/gpt-oss-120b"
    judge_model: str = "openai/gpt-oss-120b"
    assistant_model: str = "openai/gpt-oss-120b"  # Protected LLM for user conversations
    
    # Security Thresholds
    max_prompt_length: int = 10000
    auto_block_threshold: float = 0.90
    debate_threshold: float = 0.70
    rag_similarity_threshold: float = 0.80
    
    # Rate Limiting
    requests_per_minute: int = 60
    debates_per_hour: int = 100
    # Gateway defaults. Price rates are USD per 1M tokens and must be supplied
    # from the actual provider contract; zero/empty means cost is unknown.
    gateway_monthly_request_limit: int = 1000
    gateway_provider_pricing_json: str = "{}"
    gateway_fingerprint_secret: Optional[str] = None
    
    # Features
    enable_ml_classifier: bool = False
    enable_rag_memory: bool = True
    enable_real_time_updates: bool = True
    
    # Vector Database
    vector_dimension: int = 1536

    # SMTP Email Configuration (Gmail / Standard SMTP)
    frontend_url: str = "https://prohori-ai.pages.dev"
    smtp_host: str = "smtp.gmail.com"
    smtp_port: int = 587
    smtp_user: Optional[str] = None
    smtp_password: Optional[str] = None
    smtp_from_email: Optional[str] = None
    smtp_from_name: str = "Prohori AI"
    smtp_use_tls: bool = True
    
    model_config = SettingsConfigDict(
        env_file=str(_ENV_FILE) if _ENV_FILE.exists() else ".env",
        env_file_encoding="utf-8",
        case_sensitive=False,
        extra="ignore",
    )


@lru_cache()
def get_settings():
    return Settings()
