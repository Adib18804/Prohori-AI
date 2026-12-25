"""
Database session management
"""

from sqlalchemy import create_engine, text
from sqlalchemy.ext.declarative import declarative_base
from sqlalchemy.orm import sessionmaker, Session
from typing import Generator
import structlog

from app.config import get_settings

logger = structlog.get_logger(__name__)
settings = get_settings()

# Create database engine
engine = create_engine(
    settings.database_url,
    pool_pre_ping=True,
    pool_size=10,
    max_overflow=20,
    echo=settings.environment == "development",
)

# Create session factory
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

# Base class for models
Base = declarative_base()


def get_db() -> Generator[Session, None, None]:
    """
    Dependency for FastAPI to get database session
    """
    db = SessionLocal()
    try:
        yield db
    except Exception as e:
        logger.error("Database session error", exc_info=e)
        db.rollback()
        raise
    finally:
        db.close()


def init_db():
    """
    Initialize database - create all tables
    """
    try:
        # Import all models to ensure they're registered
        from app.models import models  # noqa: F401
        from app.models import product  # noqa: F401
        
        # Create all tables
        Base.metadata.create_all(bind=engine)

        # ``create_all`` creates missing tables but does not add columns to
        # existing ones. Keep this additive upgrade idempotent so databases
        # created before gateway cost metering can start safely.
        with engine.begin() as connection:
            connection.execute(text("ALTER TABLE product_notifications ADD COLUMN IF NOT EXISTS kind VARCHAR(20) NOT NULL DEFAULT 'info'"))
            connection.execute(text("ALTER TABLE product_notifications ADD COLUMN IF NOT EXISTS ends_at VARCHAR(40)"))
            connection.execute(text(
                "ALTER TABLE gateway_usage "
                "ADD COLUMN IF NOT EXISTS estimated_cost_usd NUMERIC(14, 8)"
            ))
            connection.execute(text("ALTER TABLE users ADD COLUMN IF NOT EXISTS approval_status VARCHAR(20) NOT NULL DEFAULT 'approved'"))
            connection.execute(text("ALTER TABLE users ADD COLUMN IF NOT EXISTS requested_role VARCHAR(30)"))
            connection.execute(text("ALTER TABLE users DROP CONSTRAINT IF EXISTS check_user_role"))
            connection.execute(text("ALTER TABLE users ADD CONSTRAINT check_user_role CHECK (role IN ('user', 'developer', 'admin', 'super_admin', 'prohori_admin', 'client_admin'))"))
            connection.execute(text("ALTER TABLE company_workspaces ADD COLUMN IF NOT EXISTS allowed_models JSONB"))
            connection.execute(text("ALTER TABLE company_workspaces ADD COLUMN IF NOT EXISTS default_token_limit INTEGER DEFAULT 100000"))
            connection.execute(text("ALTER TABLE company_workspaces ADD COLUMN IF NOT EXISTS approval_status VARCHAR(20) NOT NULL DEFAULT 'approved'"))
            connection.execute(text("ALTER TABLE company_workspaces ADD COLUMN IF NOT EXISTS support_access_expires_at TIMESTAMPTZ"))
            connection.execute(text("ALTER TABLE company_members ADD COLUMN IF NOT EXISTS monthly_token_limit INTEGER"))
            connection.execute(text("ALTER TABLE company_members ADD COLUMN IF NOT EXISTS tokens_used INTEGER NOT NULL DEFAULT 0"))
        logger.info("Database initialized successfully")
    except Exception as e:
        logger.error("Failed to initialize database", exc_info=e)
        raise
