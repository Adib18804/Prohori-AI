"""
SMTP Email Service for Prohori AI.
Uses Python standard library smtplib + EmailMessage (STARTTLS on port 587 by default).
"""

import smtplib
from email.message import EmailMessage
from typing import Optional
import structlog

from app.config import get_settings

logger = structlog.get_logger(__name__)


def is_smtp_configured() -> bool:
    """Return True when minimum SMTP credentials are configured."""
    settings = get_settings()
    return bool(settings.smtp_host and settings.smtp_user and settings.smtp_password)


def send_email(
    to_email: str,
    subject: str,
    body_text: str,
    body_html: Optional[str] = None,
) -> bool:
    """
    Send an email via configured SMTP server.
    Returns True on success, False if unconfigured or sending fails.
    """
    settings = get_settings()
    if not is_smtp_configured():
        logger.warning("SMTP is not configured; skipping email send", to_email=to_email, subject=subject)
        return False

    from_email = settings.smtp_from_email or settings.smtp_user
    msg = EmailMessage()
    msg["Subject"] = subject
    msg["From"] = f"{settings.smtp_from_name} <{from_email}>"
    msg["To"] = to_email
    msg.set_content(body_text)
    if body_html:
        msg.add_alternative(body_html, subtype="html")

    try:
        with smtplib.SMTP(settings.smtp_host, settings.smtp_port, timeout=15) as server:
            if settings.smtp_use_tls:
                server.starttls()
            server.login(settings.smtp_user, settings.smtp_password)
            server.send_message(msg)
        logger.info("Email sent successfully", to_email=to_email, subject=subject)
        return True
    except Exception as exc:
        logger.error("Failed to send email via SMTP", to_email=to_email, subject=subject, error=str(exc))
        return False
