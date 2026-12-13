from datetime import datetime
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, EmailStr, Field, ConfigDict
from sqlalchemy.orm import Session
from sqlalchemy import or_

from database import get_db, atomic_transaction
from models import Staff, AuditLog
from auth import hash_password, require_admin, get_current_staff

router = APIRouter(prefix="/api/staff", tags=["Staff Management"])

ROLE_PREFIX_MAP = {
    "Admin": "ADM",
    "DataAdmin": "DAT",
    "Bursary": "BUR",
    "LoanOfficer": "LOA",
    "StockManager": "STK",
    "Auditor": "AUD",
}


class StaffCreateRequest(BaseModel):
    id: Optional[str] = Field(None, examples=["ADM-2026-001"])
    full_name: str = Field(..., min_length=2, max_length=120)
    email: EmailStr
    phone: Optional[str] = None
    department: Optional[str] = None
    role: str = Field(..., description="Admin, DataAdmin, Bursary, LoanOfficer, StockManager, or Auditor")
    password: str = Field(..., min_length=6)


class StaffUpdateRequest(BaseModel):
    full_name: Optional[str] = None
    phone: Optional[str] = None
    department: Optional[str] = None
    role: Optional[str] = None
    is_active: Optional[bool] = None
    new_password: Optional[str] = Field(None, min_length=6)


class StaffResponse(BaseModel):
    id: str
    full_name: str
    email: str
    phone: Optional[str]
    department: Optional[str]
    role: str
    is_active: bool
    last_login: Optional[datetime]
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


def generate_role_prefixed_id(db: Session, role: str) -> str:
    prefix = ROLE_PREFIX_MAP.get(role, "STF")
    year = datetime.now().year
    pattern = f"{prefix}-{year}-%"
    count = db.query(Staff).filter(Staff.id.like(pattern)).count()
    return f"{prefix}-{year}-{count + 1:03d}"


@router.get("/", response_model=List[StaffResponse])
def list_all_staff(
    db: Session = Depends(get_db),
    current_staff: Staff = Depends(get_current_staff),
):
    return db.query(Staff).order_by(Staff.id.asc()).all()


@router.post("/", response_model=StaffResponse, status_code=status.HTTP_201_CREATED)
def create_staff_account(
    payload: StaffCreateRequest,
    db: Session = Depends(get_db),
    admin: Staff = Depends(require_admin),
):
    if payload.role not in ROLE_PREFIX_MAP:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Invalid role '{payload.role}'. Allowed: {', '.join(ROLE_PREFIX_MAP.keys())}.",
        )

    staff_id = payload.id.strip().upper() if payload.id else generate_role_prefixed_id(db, payload.role)
    clean_email = payload.email.lower().strip()

    if db.query(Staff).filter(or_(Staff.id == staff_id, Staff.email == clean_email)).first():
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="A staff account with this Staff ID or Email already exists.",
        )

    with atomic_transaction(db):
        new_staff = Staff(
            id=staff_id,
            full_name=payload.full_name.strip(),
            email=clean_email,
            phone=payload.phone,
            department=payload.department,
            password_hash=hash_password(payload.password),
            role=payload.role,
        )
        db.add(new_staff)
        db.add(AuditLog(
            member_id=admin.id,
            action_type="STAFF_CREATE",
            description=f"{admin.id} created staff account {new_staff.id} ({new_staff.role}).",
        ))

    db.refresh(new_staff)
    return new_staff


@router.patch("/{staff_id}", response_model=StaffResponse)
def update_staff_account(
    staff_id: str,
    payload: StaffUpdateRequest,
    db: Session = Depends(get_db),
    admin: Staff = Depends(require_admin),
):
    staff = db.query(Staff).filter(Staff.id == staff_id.strip().upper()).first()
    if not staff:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Staff record not found.")

    updates = payload.model_dump(exclude_unset=True)
    with atomic_transaction(db):
        if "new_password" in updates:
            staff.password_hash = hash_password(updates.pop("new_password"))
        for key, val in updates.items():
            setattr(staff, key, val)

        db.add(AuditLog(
            member_id=admin.id,
            action_type="STAFF_UPDATE",
            description=f"{admin.id} updated staff {staff.id} ({', '.join(updates.keys())}).",
        ))

    db.refresh(staff)
    return staff