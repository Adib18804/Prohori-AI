"""Account preferences, notifications and support tickets."""
from typing import Literal
from uuid import UUID
from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import StreamingResponse
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session
from app.database import get_db
from app.api.deps import (
    get_current_user,
    get_current_admin,
    get_current_user_allow_suspended,
    get_current_user_from_header_or_query,
)
from app.models import User
from app.models.product import ProductNotification, ProductPreference, SupportTicket
from app.services.realtime import event_stream, publish_user_event

router = APIRouter()


class Preferences(BaseModel):
    language: Literal['en', 'bn'] = 'en'
    notification_updates: bool = True


class TicketCreate(BaseModel):
    subject: str = Field(min_length=3, max_length=160)
    message: str = Field(min_length=10, max_length=4000)


class TicketReply(BaseModel):
    reply: str = Field(min_length=1, max_length=4000)
    status: Literal['open', 'resolved'] = 'resolved'


class Announcement(BaseModel):
    title: str = Field(min_length=3, max_length=160)
    body: str = Field(min_length=5, max_length=4000)


class AccountNotice(Announcement):
    kind: Literal['info', 'warning', 'temporary', 'permanent', 'restored'] = 'info'
    ends_at: str | None = Field(default=None, max_length=40)


@router.post('/admin/users/{user_id}/notices', status_code=201)
def send_account_notice(user_id: UUID, data: AccountNotice, user: User = Depends(get_current_admin), db: Session = Depends(get_db)):
    recipient = db.get(User, user_id)
    if not recipient:
        raise HTTPException(404, 'User not found')
    db.add(ProductNotification(user_id=user_id, title=data.title, body=data.body,
                               kind=data.kind, ends_at=data.ends_at))
    db.commit()
    publish_user_event(str(user_id), 'notification', {
        'title': data.title, 'body': data.body, 'kind': data.kind, 'ends_at': data.ends_at,
    })
    return {'ok': True}


@router.post('/admin/announcements', status_code=201)
def announce(data: Announcement, user: User = Depends(get_current_admin), db: Session = Depends(get_db)):
    recipients = db.query(User.id).filter(User.is_active.is_(True)).all()
    for (user_id,) in recipients:
        preference = db.get(ProductPreference, user_id)
        if preference is None or preference.notification_updates:
            db.add(ProductNotification(user_id=user_id, title=data.title, body=data.body))
            publish_user_event(str(user_id), 'notification', {
                'title': data.title, 'body': data.body, 'kind': 'info',
            })
    db.commit()
    return {'ok': True}


@router.get('/stream')
async def stream_events(user: User = Depends(get_current_user_from_header_or_query)):
    """Real-time SSE stream for warnings, suspensions, restorations, and notifications."""
    return StreamingResponse(
        event_stream(str(user.id)),
        media_type='text/event-stream',
        headers={
            'Cache-Control': 'no-cache',
            'Connection': 'keep-alive',
            'X-Accel-Buffering': 'no',
        },
    )


def ticket_data(ticket):
    return {'id': str(ticket.id), 'subject': ticket.subject, 'message': ticket.message,
            'status': ticket.status, 'reply': ticket.reply, 'created_at': ticket.created_at,
            'user_id': str(ticket.user_id)}


@router.get('/preferences')
def get_preferences(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    item = db.get(ProductPreference, user.id)
    return Preferences(language=item.language, notification_updates=item.notification_updates) if item else Preferences()


@router.put('/preferences')
def update_preferences(data: Preferences, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    item = db.get(ProductPreference, user.id)
    if not item:
        item = ProductPreference(user_id=user.id)
        db.add(item)
    item.language, item.notification_updates = data.language, data.notification_updates
    db.commit()
    return data


@router.get('/notifications')
def notifications(user: User = Depends(get_current_user_allow_suspended), db: Session = Depends(get_db)):
    rows = db.query(ProductNotification).filter_by(user_id=user.id).order_by(ProductNotification.created_at.desc()).limit(100).all()
    return [{'id': str(n.id), 'title': n.title, 'body': n.body, 'read': n.read, 'created_at': n.created_at, 'kind': n.kind, 'ends_at': n.ends_at} for n in rows]


@router.post('/notifications/{notification_id}/read')
def read_notification(notification_id: UUID, user: User = Depends(get_current_user_allow_suspended), db: Session = Depends(get_db)):
    item = db.query(ProductNotification).filter_by(id=notification_id, user_id=user.id).first()
    if not item:
        raise HTTPException(404, 'Notification not found')
    item.read = True
    db.commit()
    return {'ok': True}


@router.get('/support/tickets')
def my_tickets(user: User = Depends(get_current_user_allow_suspended), db: Session = Depends(get_db)):
    return [ticket_data(t) for t in db.query(SupportTicket).filter_by(user_id=user.id).order_by(SupportTicket.created_at.desc()).limit(100).all()]


@router.post('/support/tickets', status_code=201)
def create_ticket(data: TicketCreate, user: User = Depends(get_current_user_allow_suspended), db: Session = Depends(get_db)):
    ticket = SupportTicket(user_id=user.id, subject=data.subject, message=data.message)
    db.add(ticket)
    db.commit()
    db.refresh(ticket)
    return ticket_data(ticket)


@router.get('/admin/support/tickets')
def all_tickets(user: User = Depends(get_current_admin), db: Session = Depends(get_db)):
    return [ticket_data(t) for t in db.query(SupportTicket).order_by(SupportTicket.created_at.desc()).limit(200).all()]


@router.put('/admin/support/tickets/{ticket_id}')
def reply_ticket(ticket_id: UUID, data: TicketReply, user: User = Depends(get_current_admin), db: Session = Depends(get_db)):
    ticket = db.get(SupportTicket, ticket_id)
    if not ticket:
        raise HTTPException(404, 'Ticket not found')
    ticket.reply, ticket.status = data.reply, data.status
    title = 'Support reply: ' + ticket.subject[:140]
    db.add(ProductNotification(user_id=ticket.user_id, title=title, body=data.reply))
    db.commit()
    publish_user_event(str(ticket.user_id), 'notification', {
        'title': title, 'body': data.reply, 'kind': 'info',
    })
    return {'ok': True}
