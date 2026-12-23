"""Product notifications, preferences and support conversations."""
import uuid
from sqlalchemy import Column, String, Text, Boolean, DateTime, ForeignKey
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.sql import func
from app.database.session import Base


class ProductNotification(Base):
    __tablename__ = 'product_notifications'
    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id = Column(UUID(as_uuid=True), ForeignKey('users.id', ondelete='CASCADE'), nullable=False, index=True)
    title = Column(String(160), nullable=False)
    body = Column(Text, nullable=False)
    read = Column(Boolean, nullable=False, default=False)
    kind = Column(String(20), nullable=False, default='info', server_default='info')
    ends_at = Column(String(40))
    created_at = Column(DateTime(timezone=True), server_default=func.now())


class ProductPreference(Base):
    __tablename__ = 'product_preferences'
    user_id = Column(UUID(as_uuid=True), ForeignKey('users.id', ondelete='CASCADE'), primary_key=True)
    language = Column(String(12), nullable=False, default='en')
    notification_updates = Column(Boolean, nullable=False, default=True)


class SupportTicket(Base):
    __tablename__ = 'support_tickets'
    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id = Column(UUID(as_uuid=True), ForeignKey('users.id', ondelete='CASCADE'), nullable=False, index=True)
    subject = Column(String(160), nullable=False)
    message = Column(Text, nullable=False)
    status = Column(String(20), nullable=False, default='open')
    reply = Column(Text)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
