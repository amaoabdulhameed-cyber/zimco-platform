from datetime import datetime, timezone
from typing import Union
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from sqlalchemy import or_

from database import get_db, atomic_transaction
from models import Member, Staff, SavingsBalance, AuditLog
from schemas import MemberRegisterRequest, MemberLoginRequest, MemberResponse, TokenResponse
from auth import (
    hash_password,
    verify_password,
    create_access_token,
    get_current_principal,
)

router = APIRouter(prefix="/api/auth", tags=["Authentication"])


@router.post("/register", response_model=MemberResponse, status_code=status.HTTP_201_CREATED)
def register_member(payload: MemberRegisterRequest, db: Session = Depends(get_db)):
    """Registers a new cooperative member and initializes a zero-balance savings ledger."""
    existing = db.query(Member).filter(
        or_(Member.id == payload.id, Member.email == payload.email.lower())
    ).first()
    if existing:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="A member with this Staff ID or Email already exists.",
        )

    with atomic_transaction(db):
        new_member = Member(
            id=payload.id,
            full_name=payload.full_name.strip(),
            email=payload.email.lower().strip(),
            phone=payload.phone,
            department=payload.department,
            password_hash=hash_password(payload.password),
            role="Member",
        )
        db.add(new_member)
        db.flush()

        ledger = SavingsBalance(member_id=new_member.id)
        db.add(ledger)

        db.add(AuditLog(
            member_id=new_member.id,
            action_type="MEMBER_REGISTER",
            description=f"Registered member {new_member.id} ({new_member.full_name}).",
        ))

    db.refresh(new_member)
    return new_member


@router.post("/login", response_model=TokenResponse)
def login_member(payload: MemberLoginRequest, db: Session = Depends(get_db)):
    """Authenticates a cooperative Member using either Member ID or Email + Password."""
    clean_id = payload.identifier.strip()
    member = db.query(Member).filter(
        or_(Member.id == clean_id.upper(), Member.email == clean_id.lower())
    ).first()

    if not member or not verify_password(payload.password, member.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid Member ID / Email or password.",
        )

    if not member.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Membership account is deactivated. Contact the Cooperative Admin.",
        )

    token = create_access_token(subject_id=member.id, role=member.role, account_type="member")

    with atomic_transaction(db):
        db.add(AuditLog(
            member_id=member.id,
            action_type="MEMBER_LOGIN",
            description=f"Member {member.id} logged in.",
        ))

    return TokenResponse(access_token=token, member_id=member.id, role=member.role, member=member)


@router.post("/staff-login", response_model=TokenResponse)
def login_staff(payload: MemberLoginRequest, db: Session = Depends(get_db)):
    """Authenticates a Staff Officer using either Role-Prefixed Staff ID or Email + Password."""
    clean_id = payload.identifier.strip()
    staff = db.query(Staff).filter(
        or_(Staff.id == clean_id.upper(), Staff.email == clean_id.lower())
    ).first()

    if not staff or not verify_password(payload.password, staff.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid Staff ID / Email or password.",
        )

    if not staff.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Staff account is suspended. Contact the Global Administrator.",
        )

    token = create_access_token(subject_id=staff.id, role=staff.role, account_type="staff")

    with atomic_transaction(db):
        staff.last_login = datetime.now(timezone.utc)
        db.add(AuditLog(
            member_id=staff.id,
            action_type="STAFF_LOGIN",
            description=f"Staff {staff.id} ({staff.role}) logged into admin portal.",
        ))

    return TokenResponse(access_token=token, member_id=staff.id, role=staff.role)


@router.get("/me")
def get_my_profile(principal: Union[Member, Staff] = Depends(get_current_principal)):
    """Returns the authenticated Member or Staff profile."""
    if isinstance(principal, Staff):
        return {
            "id": principal.id,
            "full_name": principal.full_name,
            "email": principal.email,
            "phone": principal.phone,
            "department": principal.department,
            "role": principal.role,
            "account_type": "staff",
            "is_active": principal.is_active,
            "last_login": principal.last_login,
            "created_at": principal.created_at,
        }

    resp = MemberResponse.model_validate(principal)
    resp.has_transaction_pin = bool(getattr(principal, "transaction_pin_hash", None))
    return resp

from pydantic import BaseModel, Field

class ChangePasswordRequest(BaseModel):
    current_password: str = Field(..., min_length=1)
    new_password: str = Field(..., min_length=6, max_length=128)


@router.post("/change-password")
def change_own_password(
    payload: ChangePasswordRequest,
    db: Session = Depends(get_db),
    principal: Union[Member, Staff] = Depends(get_current_principal),
):
    """Verifies current password and updates password_hash for the logged-in user."""
    if not verify_password(payload.current_password, principal.password_hash):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Current password is incorrect.",
        )

    with atomic_transaction(db):
        principal.password_hash = hash_password(payload.new_password)
        db.add(AuditLog(
            member_id=principal.id,
            action_type="PASSWORD_CHANGED",
            description=f"{principal.id} updated their account password.",
        ))

    return {"detail": "Password updated successfully."}


class TransactionPinRequest(BaseModel):
    current_pin: str | None = Field(None, max_length=6)
    new_pin: str = Field(..., min_length=4, max_length=6)


class VerifyPinRequest(BaseModel):
    pin: str = Field(..., min_length=4, max_length=6)


@router.post("/transaction-pin")
def set_or_change_transaction_pin(
    payload: TransactionPinRequest,
    db: Session = Depends(get_db),
    principal: Union[Member, Staff] = Depends(get_current_principal),
):
    """Sets or updates a 4-6 digit numeric transaction PIN in PostgreSQL."""
    if not isinstance(principal, Member):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Transaction PIN is for member accounts.")

    if not payload.new_pin.isdigit():
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Transaction PIN must contain only numeric digits.")

    if principal.transaction_pin_hash:
        if not payload.current_pin or not verify_password(payload.current_pin, principal.transaction_pin_hash):
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Current transaction PIN is incorrect.")

    with atomic_transaction(db):
        principal.transaction_pin_hash = hash_password(payload.new_pin)
        db.add(AuditLog(
            member_id=principal.id,
            action_type="TRANSACTION_PIN_UPDATED",
            description=f"Member {principal.id} updated their transaction PIN.",
        ))

    return {"detail": "Transaction PIN updated successfully.", "has_transaction_pin": True}


@router.post("/verify-pin")
def verify_transaction_pin(
    payload: VerifyPinRequest,
    principal: Union[Member, Staff] = Depends(get_current_principal),
):
    """Verifies the logged-in member's transaction PIN against PostgreSQL."""
    if not isinstance(principal, Member):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Invalid account type.")

    if not principal.transaction_pin_hash:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="No transaction PIN set. Please set your 4-6 digit Transaction PIN in Security & Sessions first.",
        )

    if not verify_password(payload.pin, principal.transaction_pin_hash):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Incorrect Transaction PIN.")

    return {"verified": True}
