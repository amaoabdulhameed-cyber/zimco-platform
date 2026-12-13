from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from database import get_db
from models import AuditLog

router = APIRouter(prefix="/api", tags=["Profile & Notifications"])


@router.get("/members/{member_id}/notifications")
def get_member_notifications(member_id: str, db: Session = Depends(get_db)):
    """Returns recent audit/ledger notifications for the member."""
    logs = (
        db.query(AuditLog)
        .filter(AuditLog.member_id == member_id.strip().upper())
        .order_by(AuditLog.created_at.desc())
        .limit(15)
        .all()
    )
    return [
        {
            "id": str(log.id),
            "title": log.action_type.replace("_", " ").title(),
            "message": log.description,
            "timestamp": log.created_at.isoformat() if log.created_at else None,
            "read": False,
        }
        for log in logs
    ]


@router.get("/profile-photos/{user_id}")
def get_profile_photo(user_id: str):
    """Returns the profile photo URL placeholder for a member or staff account."""
    return {"userId": user_id.strip().upper(), "photoUrl": None}