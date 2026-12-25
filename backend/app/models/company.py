"""Multi-tenant Company Workspace & Invitation models."""

from datetime import datetime
import uuid
from sqlalchemy import Column, DateTime, ForeignKey, Integer, String, Text
from sqlalchemy.dialects.postgresql import UUID
from app.database import Base


class CompanyWorkspace(Base):
    __tablename__ = "company_workspaces"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    name = Column(String(200), nullable=False)
    domain = Column(String(200), nullable=True)
    plan = Column(String(50), default="team", nullable=False)
    seat_limit = Column(Integer, default=25, nullable=False)
    monthly_quota = Column(Integer, default=50000, nullable=False)
    allowed_models = Column(Text, default='["nova-lite","groq-llama3","gemini-flash","gpt-4o"]', nullable=False)
    default_token_limit = Column(Integer, default=100000, nullable=False)
    approval_status = Column(String(30), default="approved", nullable=False)  # approved | pending | rejected
    support_access_expires_at = Column(DateTime, nullable=True)
    owner_user_id = Column(UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    account_manager_email = Column(String(255), nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)


class CompanyMember(Base):
    __tablename__ = "company_members"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    company_id = Column(UUID(as_uuid=True), ForeignKey("company_workspaces.id", ondelete="CASCADE"), nullable=False, index=True)
    user_id = Column(UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    role = Column(String(50), default="company_member", nullable=False)  # company_admin | company_member
    monthly_token_limit = Column(Integer, nullable=True)
    tokens_used = Column(Integer, default=0, nullable=False)
    joined_at = Column(DateTime, default=datetime.utcnow, nullable=False)


class CompanyInvite(Base):
    __tablename__ = "company_invites"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    company_id = Column(UUID(as_uuid=True), ForeignKey("company_workspaces.id", ondelete="CASCADE"), nullable=False, index=True)
    email = Column(String(255), nullable=False, index=True)
    role = Column(String(50), default="company_member", nullable=False)
    token = Column(String(128), nullable=False, unique=True, index=True)
    status = Column(String(30), default="pending", nullable=False)  # pending | accepted | revoked
    invited_by_id = Column(UUID(as_uuid=True), ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)
