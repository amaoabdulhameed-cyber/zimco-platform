import re
from decimal import Decimal
from typing import Optional
from datetime import datetime
from pydantic import BaseModel, EmailStr, Field, field_validator, ConfigDict
from typing import List



# --- AUTH & MEMBER SCHEMAS ---
class MemberRegisterRequest(BaseModel):
    id: str = Field(..., examples=["ZIM-2026-001"])
    full_name: str = Field(..., min_length=2, max_length=120)
    email: EmailStr
    email: Optional[EmailStr] = None
    phone: Optional[str] = Field(None, max_length=30)
    alt_phone: Optional[str] = Field(None, max_length=30)
    address: Optional[str] = Field(None, max_length=500)
    next_of_kin_name: Optional[str] = Field(None, max_length=120)
    next_of_kin_relationship: Optional[str] = Field(None, max_length=60)
    next_of_kin_phone: Optional[str] = Field(None, max_length=30)
    next_of_kin_email: Optional[str] = Field(None, max_length=150)
    next_of_kin_address: Optional[str] = Field(None, max_length=500)
    notification_preferences: Optional[str] = None
    department: Optional[str] = Field(None, max_length=100)
    password: str = Field(..., min_length=6, max_length=128)
    role: str = Field(default="Member")

    @field_validator("id")
    @classmethod
    def validate_staff_id(cls, value: str) -> str:
        clean_id = value.strip().upper()
        if not re.match(r"^ZIM-\d{4}-\d{3,}$", clean_id):
            raise ValueError("Staff ID must match format ZIM-YYYY-XXX (e.g., ZIM-2026-001)")
        return clean_id

    @field_validator("role")
    @classmethod
    def validate_role(cls, value: str) -> str:
        allowed = {"Member", "BursaryOfficer", "LoanOfficer", "Admin"}
        if value not in allowed:
            raise ValueError(f"Role must be one of: {', '.join(allowed)}")
        return value


class MemberLoginRequest(BaseModel):
    identifier: str = Field(..., description="Staff ID (ZIM-2026-001) or Email address")
    password: str


class SavingsResponse(BaseModel):
    ordinary_savings: Decimal
    special_savings: Decimal
    investment_pool: Decimal
    commodity_purchase_balance: Decimal
    muslim_community_balance: Decimal
    outstanding_loans: Decimal

    model_config = ConfigDict(from_attributes=True)

class MemberResponse(BaseModel):
    id: str
    full_name: str
    email: EmailStr
    phone: Optional[str]
    alt_phone: Optional[str] = None
    address: Optional[str] = None
    next_of_kin_name: Optional[str] = None
    next_of_kin_relationship: Optional[str] = None
    next_of_kin_phone: Optional[str] = None
    next_of_kin_email: Optional[str] = None
    next_of_kin_address: Optional[str] = None
    notification_preferences: Optional[str] = None
    department: Optional[str]
    role: str
    is_active: bool
    has_transaction_pin: bool = False
    created_at: datetime
    savings: Optional[SavingsResponse] = None

    model_config = ConfigDict(from_attributes=True)


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    member_id: Optional[str] = None
    role: Optional[str] = None
    member: Optional[MemberResponse] = None


# --- LOAN SCHEMAS ---
class LoanApplyRequest(BaseModel):
    amount: Decimal = Field(..., gt=0, max_digits=12, decimal_places=2)
    duration_months: int = Field(..., ge=1, le=60)
    purpose: str = Field(..., min_length=5, max_length=500)


class LoanDecisionRequest(BaseModel):
    status: str = Field(..., description="Approved, Rejected, or Active")
    review_comments: Optional[str] = None


class LoanResponse(BaseModel):
    id: int
    member_id: str
    amount: Decimal
    duration_months: int
    interest_rate: Decimal
    monthly_repayment: Decimal
    purpose: str
    status: str
    review_comments: Optional[str]
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)



# --- MEMBER MANAGEMENT & SAVINGS SCHEMAS ---
class MemberUpdateRequest(BaseModel):
    full_name: Optional[str] = Field(None, min_length=2, max_length=120)
    email: Optional[EmailStr] = None
    phone: Optional[str] = Field(None, max_length=30)
    alt_phone: Optional[str] = Field(None, max_length=30)
    address: Optional[str] = Field(None, max_length=500)
    next_of_kin_name: Optional[str] = Field(None, max_length=120)
    next_of_kin_relationship: Optional[str] = Field(None, max_length=60)
    next_of_kin_phone: Optional[str] = Field(None, max_length=30)
    next_of_kin_email: Optional[str] = Field(None, max_length=150)
    next_of_kin_address: Optional[str] = Field(None, max_length=500)
    notification_preferences: Optional[str] = None
    department: Optional[str] = Field(None, max_length=100)
    role: Optional[str] = None
    is_active: Optional[bool] = None

    @field_validator("role")
    @classmethod
    def validate_optional_role(cls, value: Optional[str]) -> Optional[str]:
        if value is None:
            return value
        allowed = {"Member", "BursaryOfficer", "LoanOfficer", "Admin"}
        if value not in allowed:
            raise ValueError(f"Role must be one of: {', '.join(allowed)}")
        return value


class SavingsAdjustmentRequest(BaseModel):
    account_type: str = Field(
        ...,
        description="ordinary_savings, special_savings, investment_pool, commodity_purchase_balance, or muslim_community_balance",
    )
    amount: Decimal = Field(..., gt=0, max_digits=12, decimal_places=2)
    transaction_type: str = Field(..., description="deposit or withdrawal")
    narration: Optional[str] = Field(default="Manual ledger adjustment", max_length=255)



# --- BURSARY DEDUCTION, EDIT & EXCEL IMPORT SCHEMAS ---
class DeductionItemInput(BaseModel):
    member_id: str = Field(..., examples=["ZIM-2026-001"])
    ordinary_savings_allocated: Decimal = Field(default=Decimal("0.00"), ge=0, max_digits=12, decimal_places=2)
    special_savings_allocated: Decimal = Field(default=Decimal("0.00"), ge=0, max_digits=12, decimal_places=2)
    investment_allocated: Decimal = Field(default=Decimal("0.00"), ge=0, max_digits=12, decimal_places=2)
    commodity_purchase_deduction: Decimal = Field(default=Decimal("0.00"), ge=0, max_digits=12, decimal_places=2)
    muslim_community_allocated: Decimal = Field(default=Decimal("0.00"), ge=0, max_digits=12, decimal_places=2)
    loan_repayment_deduction: Decimal = Field(default=Decimal("0.00"), ge=0, max_digits=12, decimal_places=2)

    @field_validator("member_id")
    @classmethod
    def clean_member_id(cls, value: str) -> str:
        return value.strip().upper()


class DeductionBatchUploadRequest(BaseModel):
    cycle_period: str = Field(..., min_length=4, max_length=30, examples=["November 2026"])
    records: List[DeductionItemInput] = Field(..., min_length=1)


class DeductionRecordUpdateRequest(BaseModel):
    ordinary_savings_allocated: Optional[Decimal] = Field(None, ge=0, max_digits=12, decimal_places=2)
    special_savings_allocated: Optional[Decimal] = Field(None, ge=0, max_digits=12, decimal_places=2)
    investment_allocated: Optional[Decimal] = Field(None, ge=0, max_digits=12, decimal_places=2)
    commodity_purchase_deduction: Optional[Decimal] = Field(None, ge=0, max_digits=12, decimal_places=2)
    muslim_community_allocated: Optional[Decimal] = Field(None, ge=0, max_digits=12, decimal_places=2)
    loan_repayment_deduction: Optional[Decimal] = Field(None, ge=0, max_digits=12, decimal_places=2)
    edit_reason: Optional[str] = Field(default="Bursary manual split adjustment", max_length=255)


class DeductionRecordResponse(BaseModel):
    id: int
    cycle_period: str
    member_id: str
    ordinary_savings_allocated: Decimal
    special_savings_allocated: Decimal
    investment_allocated: Decimal
    commodity_purchase_deduction: Decimal
    muslim_community_allocated: Decimal
    loan_repayment_deduction: Decimal
    calculated_total: Decimal
    reconciliation_status: str
    is_posted: bool
    error_log: Optional[str]
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class ExcelImportSummaryResponse(BaseModel):
    filename: str
    created_members: int
    updated_balances: int
    skipped_rows: List[str]

class AuditLogResponse(BaseModel):
    id: int
    member_id: Optional[str]
    action_type: str
    description: str
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)