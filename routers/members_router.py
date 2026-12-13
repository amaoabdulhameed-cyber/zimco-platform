from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session
from sqlalchemy import or_

from database import get_db, atomic_transaction
from models import Member, SavingsBalance, AuditLog
from schemas import MemberResponse, MemberUpdateRequest, SavingsAdjustmentRequest, SavingsResponse
from decimal import Decimal
from datetime import datetime
from pydantic import BaseModel, EmailStr, Field
from auth import get_current_member, get_current_staff, require_admin, require_bursary_or_admin, hash_password

router = APIRouter(prefix="/api/members", tags=["Members & Savings"])


@router.get("/", response_model=List[MemberResponse])
def list_members(
    search: Optional[str] = Query(None, description="Filter by Staff ID, name, or email"),
    role: Optional[str] = Query(None, description="Filter by role"),
    db: Session = Depends(get_db),
    current_staff = Depends(get_current_staff),
):
    """Lists all cooperative members for authorized staff portals (Admin, Bursary, Loan Officer, Stock Manager)."""
    query = db.query(Member)
    if search:
        term = f"%{search.strip()}%"
        query = query.filter(
            or_(
                Member.id.ilike(term),
                Member.full_name.ilike(term),
                Member.email.ilike(term),
            )
        )
    if role:
        query = query.filter(Member.role == role)
    return query.order_by(Member.created_at.desc()).all()


@router.get("/{member_id}", response_model=MemberResponse)
def get_member_by_id(
    member_id: str,
    db: Session = Depends(get_db),
    current_member: Member = Depends(get_current_member),
):
    """Fetches a specific member's profile and savings ledger."""
    clean_id = member_id.strip().upper()
    if current_member.role == "Member" and current_member.id != clean_id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Members can only view their own profile.",
        )

    member = db.query(Member).filter(Member.id == clean_id).first()
    if not member:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Member not found.")
    return member




class AdminMemberCreateRequest(BaseModel):
    id: Optional[str] = None
    full_name: str = Field(..., min_length=2, max_length=120)
    email: Optional[str] = None
    phone: Optional[str] = None
    department: Optional[str] = None
    password: str = Field(default="Password123", min_length=6)
    is_active: bool = True
    ordinary_savings: Decimal = Decimal("0.00")
    special_savings: Decimal = Decimal("0.00")
    investment_pool: Decimal = Decimal("0.00")
    commodity_purchase_balance: Decimal = Decimal("0.00")
    muslim_community_balance: Decimal = Decimal("0.00")


@router.post("/", response_model=MemberResponse, status_code=status.HTTP_201_CREATED)
def create_member_account(
    payload: AdminMemberCreateRequest,
    db: Session = Depends(get_db),
    admin_user = Depends(require_admin),
):
    """Registers a new cooperative member and initializes their 5-account savings ledger."""
    year = datetime.now().year
    if payload.id and payload.id.strip():
        clean_id = payload.id.strip().upper()
    else:
        existing_count = db.query(Member).filter(Member.id.like(f"ZIM-{year}-%")).count()
        clean_id = f"ZIM-{year}-{existing_count + 1:03d}"

    clean_email = (payload.email or f"{clean_id.lower()}@zimco.org").strip().lower()

    if db.query(Member).filter(or_(Member.id == clean_id, Member.email == clean_email)).first():
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Member with ID {clean_id} or email {clean_email} already exists.",
        )

    with atomic_transaction(db):
        new_member = Member(
            id=clean_id,
            full_name=payload.full_name.strip(),
            email=clean_email,
            phone=payload.phone,
            department=payload.department,
            password_hash=hash_password(payload.password),
            role="Member",
            is_active=payload.is_active,
        )
        db.add(new_member)
        db.flush()

        savings = SavingsBalance(
            member_id=clean_id,
            ordinary_savings=payload.ordinary_savings,
            special_savings=payload.special_savings,
            investment_pool=payload.investment_pool,
            commodity_purchase_balance=payload.commodity_purchase_balance,
            muslim_community_balance=payload.muslim_community_balance,
        )
        db.add(savings)
        db.add(AuditLog(
            member_id=admin_user.id,
            action_type="MEMBER_CREATE",
            description=f"{admin_user.id} registered member {clean_id} ({new_member.full_name}).",
        ))

    db.refresh(new_member)
    return new_member


@router.patch("/{member_id}", response_model=MemberResponse)
def update_member_account(
    member_id: str,
    payload: MemberUpdateRequest,
    db: Session = Depends(get_db),
    admin_user: Member = Depends(get_current_member),
):
    """Updates member details (Members can edit own phone/department; Admins can edit any field)."""
    clean_id = member_id.strip().upper()
    if admin_user.role == "Member" and admin_user.id != clean_id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Members can only update their own profile.")
    member = db.query(Member).filter(Member.id == clean_id).first()
    if not member:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Member not found.")

    updates = payload.model_dump(exclude_unset=True)
    if not updates:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="No fields provided for update.")

    with atomic_transaction(db):
        for field, value in updates.items():
            setattr(member, field, value)

        db.add(AuditLog(
            member_id=admin_user.id,
            action_type="MEMBER_UPDATE",
            description=f"Admin {admin_user.id} updated {member.id}: {list(updates.keys())}",
        ))

    db.refresh(member)
    return member


@router.post("/{member_id}/savings/adjust", response_model=SavingsResponse)
def adjust_member_savings(
    member_id: str,
    payload: SavingsAdjustmentRequest,
    db: Session = Depends(get_db),
    staff_user: Member = Depends(get_current_member),
):
    """Credits (deposit) or debits (withdrawal) a member's savings account safely."""
    clean_id = member_id.strip().upper()
    if staff_user.role == "Member" and staff_user.id != clean_id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Members can only adjust their own savings.")
    allowed_accounts = {
    "ordinary_savings",
    "special_savings",
    "investment_pool",
    "commodity_purchase_balance",
    "muslim_community_balance"}
    if payload.account_type not in allowed_accounts:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"account_type must be one of: {', '.join(allowed_accounts)}",
        )

    tx_type = payload.transaction_type.strip().lower()
    if tx_type not in {"deposit", "withdrawal"}:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="transaction_type must be 'deposit' or 'withdrawal'.",
        )

    savings = db.query(SavingsBalance).filter(SavingsBalance.member_id == clean_id).first()
    if not savings:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Savings ledger not found.")

    current_balance = getattr(savings, payload.account_type)
    if tx_type == "withdrawal" and current_balance < payload.amount:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Insufficient balance in {payload.account_type} (Available: {current_balance}).",
        )

    with atomic_transaction(db):
        new_balance = (
            current_balance + payload.amount
            if tx_type == "deposit"
            else current_balance - payload.amount
        )
        setattr(savings, payload.account_type, new_balance)

        db.add(AuditLog(
            member_id=staff_user.id,
            action_type=f"SAVINGS_{tx_type.upper()}",
            description=(
                f"{staff_user.id} processed {tx_type} of {payload.amount} on "
                f"{clean_id}'s {payload.account_type}. Narration: {payload.narration}"
            ),
        ))

    db.refresh(savings)
    return savings


@router.get("/{member_id}/notifications")
def list_member_notifications(
    member_id: str,
    db: Session = Depends(get_db),
    current_user: Member = Depends(get_current_member),
):
    """Returns member-relevant notifications (deductions, savings, loans, commodity orders, announcements) using the member's registered name."""
    import json
    import re
    clean_id = member_id.strip().upper()
    if current_user.role == "Member" and current_user.id != clean_id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Members can only view their own notifications.")

    member = db.query(Member).filter(Member.id == clean_id).first()
    member_name = (member.full_name.strip() if member and member.full_name else clean_id)

    prefs = {"deductionAlerts": True, "loanDecisions": True, "orderUpdates": True, "announcements": True}
    if member and member.notification_preferences:
        try:
            prefs.update(json.loads(member.notification_preferences))
        except Exception:
            pass

    logs = (
        db.query(AuditLog)
        .filter(
            (AuditLog.member_id == clean_id) |
            (AuditLog.description.ilike(f"%{clean_id}%")) |
            (AuditLog.action_type == "ANNOUNCEMENT")
        )
        .order_by(AuditLog.created_at.desc())
        .limit(50)
        .all()
    )

    account_labels = {
        "ordinary_savings": "Ordinary Savings",
        "special_savings": "Special Savings",
        "investment_pool": "Investment Pool",
        "commodity_purchase_balance": "Commodity Purchase Account",
        "muslim_community_balance": "Muslim Community Account",
    }

    items = []
    for log in logs:
        atype = (log.action_type or "").upper()

        # Exclude internal/unnecessary audit events (logins, profile edits, session/staff noise)
        if any(skip in atype for skip in ("LOGIN", "LOGOUT", "PROFILE", "PASSWORD", "PIN", "SESSION", "STAFF", "CREATE_MEMBER", "UPDATE_MEMBER")):
            continue

        if any(k in atype for k in ("DEDUCTION", "SAVINGS", "TOPUP", "WITHDRAWAL", "DEPOSIT")):
            category = "deduction"
            if not prefs.get("deductionAlerts", True):
                continue
            title = "Ledger & Savings Update"
        elif "LOAN" in atype:
            category = "loan"
            if not prefs.get("loanDecisions", True):
                continue
            title = "Loan Facility Update"
        elif any(k in atype for k in ("COMMODITY", "ORDER")):
            category = "general"
            if not prefs.get("orderUpdates", True):
                continue
            title = "Commodity Order Update"
        elif "ANNOUNCEMENT" in atype:
            category = "general"
            if not prefs.get("announcements", True):
                continue
            title = "Society Announcement"
        else:
            # Skip any other internal audit log not meant for member notifications
            continue

        msg = log.description or ""
        # Replace member's ZIMCO ID with their registered full name
        msg = re.sub(re.escape(clean_id), member_name, msg, flags=re.IGNORECASE)
        # Replace raw snake_case ledger names with readable titles
        for raw_key, label in account_labels.items():
            msg = msg.replace(raw_key, label)

        items.append({
            "id": f"audit_{log.id}",
            "memberId": clean_id,
            "title": title,
            "message": msg,
            "category": category,
            "channels": {"sms": False, "email": False, "inApp": True},
            "smsDelivered": "n/a",
            "emailDelivered": "n/a",
            "isRead": False,
            "timestamp": log.created_at.isoformat() if log.created_at else "",
            "reference": f"LOG-{log.id}",
        })

    return items
