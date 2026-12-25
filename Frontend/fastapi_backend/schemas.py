import re
import uuid
from datetime import date, datetime
from decimal import Decimal
from typing import Annotated, Literal, Optional

from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator

from models import LoanStatus, MemberRole, ReconciliationStatus

MoneyAmount = Annotated[Decimal, Field(ge=Decimal("0.00"), max_digits=12, decimal_places=2)]
PositiveMoneyAmount = Annotated[Decimal, Field(gt=Decimal("0.00"), max_digits=12, decimal_places=2)]

STAFF_ID_PATTERN = re.compile(r"^ZIM-\d{4}-\d{3}$")


# ---------------------------------------------------------------------------
# Auth Schemas
# ---------------------------------------------------------------------------
class MemberRegisterRequest(BaseModel):
    full_name: str = Field(..., min_length=2, max_length=150)
    email: EmailStr
    phone: str = Field(..., min_length=7, max_length=30)
    dob: date
    department: str = Field(..., min_length=2, max_length=100)
    password: str = Field(..., min_length=8, max_length=128)
    staff_id: Optional[str] = Field(default=None, max_length=25)
    auto_generate_id: bool = True
    ordinary: MoneyAmount = Decimal("20000.00")
    special: MoneyAmount = Decimal("10000.00")
    investment: MoneyAmount = Decimal("0.00")

    @field_validator("staff_id")
    @classmethod
    def validate_staff_id(cls, value: Optional[str]) -> Optional[str]:
        if value is not None:
            cleaned = value.strip().upper()
            if not STAFF_ID_PATTERN.match(cleaned):
                raise ValueError("Staff ID must match format ZIM-YYYY-XXX (e.g. ZIM-2026-105).")
            return cleaned
        return value


class LoginRequest(BaseModel):
    credential: str = Field(..., min_length=3, max_length=150, description="Member Staff ID or Email")
    password: str = Field(..., min_length=1, max_length=128)


class PasswordChangeRequest(BaseModel):
    current_password: str = Field(..., min_length=1, max_length=128)
    new_password: str = Field(..., min_length=8, max_length=128)


class MemberSummary(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    full_name: str
    email: EmailStr
    role: MemberRole
    is_active: bool


class TokenResponse(BaseModel):
    message: str
    access_token: str
    token_type: str = "bearer"
    member: MemberSummary


# ---------------------------------------------------------------------------
# Member & Balance Schemas
# ---------------------------------------------------------------------------
class SavingsBalanceOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    ordinary: MoneyAmount
    special: MoneyAmount
    investment: MoneyAmount
    outstanding_loans: MoneyAmount
    updated_at: Optional[datetime] = None

    @property
    def total_savings(self) -> Decimal:
        return self.ordinary + self.special + self.investment


class MemberProfileOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    full_name: str
    email: EmailStr
    phone: str
    dob: date
    department: str
    role: MemberRole
    is_active: bool
    created_at: datetime
    savings_balance: Optional[SavingsBalanceOut] = None


class MemberListResponse(BaseModel):
    total: int
    members: list[MemberProfileOut]


class BalanceAdjustmentRequest(BaseModel):
    account_type: Literal["ordinary", "special", "investment"]
    operation: Literal["credit", "debit"]
    amount: PositiveMoneyAmount
    reason: str = Field(..., min_length=5, max_length=300)


class MemberRoleUpdateRequest(BaseModel):
    role: Optional[MemberRole] = None
    is_active: Optional[bool] = None


# ---------------------------------------------------------------------------
# Loan Schemas
# ---------------------------------------------------------------------------
class LoanApplyRequest(BaseModel):
    amount: PositiveMoneyAmount
    duration_months: int = Field(..., ge=1, le=60)
    purpose: str = Field(..., min_length=5, max_length=500)


class LoanDecisionRequest(BaseModel):
    decision: Literal["Approved", "Rejected"]
    comments: Optional[str] = Field(default=None, max_length=500)


class LoanRepaymentRequest(BaseModel):
    amount: PositiveMoneyAmount
    notes: Optional[str] = Field(default=None, max_length=300)


class LoanOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    member_id: str
    amount: Decimal
    duration_months: int
    interest_rate: Decimal
    monthly_repayment: Decimal
    purpose: str
    status: LoanStatus
    review_comments: Optional[str] = None
    reviewed_by: Optional[str] = None
    created_at: datetime
    updated_at: datetime


class LoanEligibilityOut(BaseModel):
    member_id: str
    ordinary_savings: Decimal
    special_savings: Decimal
    total_qualifying_savings: Decimal
    outstanding_loans: Decimal
    max_borrowing_limit: Decimal


# ---------------------------------------------------------------------------
# Bursary & Deductions Schemas
# ---------------------------------------------------------------------------
class DeductionRowIn(BaseModel):
    member_id: str = Field(..., min_length=3, max_length=25)
    ordinary_allocated: MoneyAmount = Decimal("0.00")
    special_allocated: MoneyAmount = Decimal("0.00")
    investment_allocated: MoneyAmount = Decimal("0.00")
    commodity_deduction: MoneyAmount = Decimal("0.00")
    loan_repayment_deduction: MoneyAmount = Decimal("0.00")
    declared_total: MoneyAmount = Decimal("0.00")


class BatchDeductionUploadRequest(BaseModel):
    cycle_period: str = Field(..., min_length=4, max_length=30, examples=["June 2026"])
    rows: list[DeductionRowIn] = Field(..., min_length=1)


class DeductionUpdateRequest(BaseModel):
    ordinary_allocated: MoneyAmount = Decimal("0.00")
    special_allocated: MoneyAmount = Decimal("0.00")
    investment_allocated: MoneyAmount = Decimal("0.00")
    commodity_deduction: MoneyAmount = Decimal("0.00")
    loan_repayment_deduction: MoneyAmount = Decimal("0.00")
    declared_total: MoneyAmount = Decimal("0.00")


class DeductionRecordOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    cycle_period: str
    member_id: str
    ordinary_allocated: Decimal
    special_allocated: Decimal
    investment_allocated: Decimal
    commodity_deduction: Decimal
    loan_repayment_deduction: Decimal
    calculated_total: Decimal
    reconciliation_status: ReconciliationStatus
    is_posted: bool
    error_log: Optional[str] = None
    uploaded_by: Optional[str] = None
    created_at: datetime
    updated_at: datetime


class BatchUploadResultOut(BaseModel):
    message: str
    cycle_period: str
    processed_count: int
    reconciled_count: int
    pending_count: int
    error_count: int
    records: list[DeductionRecordOut]


class CyclePostingResultOut(BaseModel):
    message: str
    cycle_period: str
    posted_records: int
    total_amount_posted: Decimal


# ---------------------------------------------------------------------------
# Audit Log Schemas
# ---------------------------------------------------------------------------
class AuditLogOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    member_id: Optional[str] = None
    action_type: str
    description: str
    ip_address: Optional[str] = None
    user_agent: Optional[str] = None
    created_at: datetime
