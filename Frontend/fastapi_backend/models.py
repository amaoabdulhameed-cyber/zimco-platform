import enum
import uuid
from datetime import date, datetime
from decimal import Decimal
from typing import Optional

from sqlalchemy import (
    Boolean,
    CheckConstraint,
    Date,
    DateTime,
    Enum as SAEnum,
    ForeignKey,
    Index,
    Integer,
    Numeric,
    String,
    Text,
    UniqueConstraint,
    func,
)
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from database import Base


class MemberRole(str, enum.Enum):
    MEMBER = "Member"
    BURSARY_OFFICER = "BursaryOfficer"
    LOAN_OFFICER = "LoanOfficer"
    ADMIN = "Admin"


class LoanStatus(str, enum.Enum):
    PENDING = "Pending"
    APPROVED = "Approved"
    REJECTED = "Rejected"
    ACTIVE = "Active"
    SETTLED = "Settled"


class ReconciliationStatus(str, enum.Enum):
    PENDING = "Pending"
    RECONCILED = "Reconciled"
    ERROR = "Error"


def _enum_values(enum_cls: type[enum.Enum]) -> list[str]:
    return [member.value for member in enum_cls]


class Member(Base):
    __tablename__ = "members"

    id: Mapped[str] = mapped_column(String(25), primary_key=True)  # e.g., ZIM-2026-001
    full_name: Mapped[str] = mapped_column(String(150), nullable=False)
    email: Mapped[str] = mapped_column(String(150), unique=True, index=True, nullable=False)
    phone: Mapped[str] = mapped_column(String(30), nullable=False)
    dob: Mapped[date] = mapped_column(Date, nullable=False)
    department: Mapped[str] = mapped_column(String(100), nullable=False)
    password_hash: Mapped[str] = mapped_column(String(255), nullable=False)
    role: Mapped[MemberRole] = mapped_column(
        SAEnum(MemberRole, name="member_role", values_callable=_enum_values),
        default=MemberRole.MEMBER,
        server_default=MemberRole.MEMBER.value,
        nullable=False,
        index=True,
    )
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, server_default="true", nullable=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now(), nullable=False
    )

    savings_balance: Mapped[Optional["SavingsBalance"]] = relationship(
        back_populates="member",
        uselist=False,
        cascade="all, delete-orphan",
    )
    loan_applications: Mapped[list["LoanApplication"]] = relationship(
        back_populates="member",
        foreign_keys="LoanApplication.member_id",
        cascade="all, delete-orphan",
    )
    deduction_records: Mapped[list["DeductionRecord"]] = relationship(
        back_populates="member",
        foreign_keys="DeductionRecord.member_id",
        cascade="all, delete-orphan",
    )
    audit_logs: Mapped[list["AuditLog"]] = relationship(
        back_populates="member",
        foreign_keys="AuditLog.member_id",
    )


class SavingsBalance(Base):
    __tablename__ = "savings_balances"
    __table_args__ = (
        CheckConstraint("ordinary >= 0", name="ck_savings_ordinary_non_negative"),
        CheckConstraint("special >= 0", name="ck_savings_special_non_negative"),
        CheckConstraint("investment >= 0", name="ck_savings_investment_non_negative"),
        CheckConstraint("outstanding_loans >= 0", name="ck_savings_outstanding_loans_non_negative"),
    )

    member_id: Mapped[str] = mapped_column(
        String(25), ForeignKey("members.id", ondelete="CASCADE"), primary_key=True
    )
    ordinary: Mapped[Decimal] = mapped_column(
        Numeric(12, 2), default=Decimal("0.00"), server_default="0.00", nullable=False
    )
    special: Mapped[Decimal] = mapped_column(
        Numeric(12, 2), default=Decimal("0.00"), server_default="0.00", nullable=False
    )
    investment: Mapped[Decimal] = mapped_column(
        Numeric(12, 2), default=Decimal("0.00"), server_default="0.00", nullable=False
    )
    outstanding_loans: Mapped[Decimal] = mapped_column(
        Numeric(12, 2), default=Decimal("0.00"), server_default="0.00", nullable=False
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now(), nullable=False
    )

    member: Mapped["Member"] = relationship(back_populates="savings_balance")


class LoanApplication(Base):
    __tablename__ = "loan_applications"
    __table_args__ = (
        CheckConstraint("amount > 0", name="ck_loan_amount_positive"),
        CheckConstraint("duration_months > 0 AND duration_months <= 60", name="ck_loan_duration_range"),
        CheckConstraint("monthly_repayment > 0", name="ck_loan_monthly_repayment_positive"),
        Index("idx_loans_member_status", "member_id", "status"),
    )

    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), primary_key=True, default=uuid.uuid4
    )
    member_id: Mapped[str] = mapped_column(
        String(25), ForeignKey("members.id", ondelete="CASCADE"), nullable=False, index=True
    )
    amount: Mapped[Decimal] = mapped_column(Numeric(12, 2), nullable=False)
    duration_months: Mapped[int] = mapped_column(Integer, nullable=False)
    interest_rate: Mapped[Decimal] = mapped_column(
        Numeric(5, 2), default=Decimal("6.00"), server_default="6.00", nullable=False
    )
    monthly_repayment: Mapped[Decimal] = mapped_column(Numeric(12, 2), nullable=False)
    purpose: Mapped[str] = mapped_column(Text, nullable=False)
    status: Mapped[LoanStatus] = mapped_column(
        SAEnum(LoanStatus, name="loan_status", values_callable=_enum_values),
        default=LoanStatus.PENDING,
        server_default=LoanStatus.PENDING.value,
        nullable=False,
        index=True,
    )
    review_comments: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    reviewed_by: Mapped[Optional[str]] = mapped_column(
        String(25), ForeignKey("members.id", ondelete="SET NULL"), nullable=True
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now(), nullable=False
    )

    member: Mapped["Member"] = relationship(
        back_populates="loan_applications", foreign_keys=[member_id]
    )
    reviewer: Mapped[Optional["Member"]] = relationship(foreign_keys=[reviewed_by])


class DeductionRecord(Base):
    __tablename__ = "deduction_records"
    __table_args__ = (
        UniqueConstraint("cycle_period", "member_id", name="uq_deduction_cycle_member"),
        CheckConstraint("ordinary_allocated >= 0", name="ck_deduction_ordinary_non_negative"),
        CheckConstraint("special_allocated >= 0", name="ck_deduction_special_non_negative"),
        CheckConstraint("investment_allocated >= 0", name="ck_deduction_investment_non_negative"),
        CheckConstraint("commodity_deduction >= 0", name="ck_deduction_commodity_non_negative"),
        CheckConstraint("loan_repayment_deduction >= 0", name="ck_deduction_loan_repayment_non_negative"),
        CheckConstraint("calculated_total >= 0", name="ck_deduction_total_non_negative"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    cycle_period: Mapped[str] = mapped_column(String(30), nullable=False, index=True)
    member_id: Mapped[str] = mapped_column(
        String(25), ForeignKey("members.id", ondelete="CASCADE"), nullable=False, index=True
    )
    ordinary_allocated: Mapped[Decimal] = mapped_column(
        Numeric(12, 2), default=Decimal("0.00"), server_default="0.00", nullable=False
    )
    special_allocated: Mapped[Decimal] = mapped_column(
        Numeric(12, 2), default=Decimal("0.00"), server_default="0.00", nullable=False
    )
    investment_allocated: Mapped[Decimal] = mapped_column(
        Numeric(12, 2), default=Decimal("0.00"), server_default="0.00", nullable=False
    )
    commodity_deduction: Mapped[Decimal] = mapped_column(
        Numeric(12, 2), default=Decimal("0.00"), server_default="0.00", nullable=False
    )
    loan_repayment_deduction: Mapped[Decimal] = mapped_column(
        Numeric(12, 2), default=Decimal("0.00"), server_default="0.00", nullable=False
    )
    calculated_total: Mapped[Decimal] = mapped_column(
        Numeric(12, 2), default=Decimal("0.00"), server_default="0.00", nullable=False
    )
    reconciliation_status: Mapped[ReconciliationStatus] = mapped_column(
        SAEnum(ReconciliationStatus, name="reconciliation_status", values_callable=_enum_values),
        default=ReconciliationStatus.PENDING,
        server_default=ReconciliationStatus.PENDING.value,
        nullable=False,
    )
    is_posted: Mapped[bool] = mapped_column(Boolean, default=False, server_default="false", nullable=False)
    error_log: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    uploaded_by: Mapped[Optional[str]] = mapped_column(
        String(25), ForeignKey("members.id", ondelete="SET NULL"), nullable=True
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now(), nullable=False
    )

    member: Mapped["Member"] = relationship(
        back_populates="deduction_records", foreign_keys=[member_id]
    )
    uploader: Mapped[Optional["Member"]] = relationship(foreign_keys=[uploaded_by])


class AuditLog(Base):
    __tablename__ = "audit_logs"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    member_id: Mapped[Optional[str]] = mapped_column(
        String(25), ForeignKey("members.id", ondelete="SET NULL"), nullable=True, index=True
    )
    action_type: Mapped[str] = mapped_column(String(60), nullable=False, index=True)
    description: Mapped[str] = mapped_column(Text, nullable=False)
    ip_address: Mapped[Optional[str]] = mapped_column(String(45), nullable=True)
    user_agent: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False, index=True
    )

    member: Mapped[Optional["Member"]] = relationship(
        back_populates="audit_logs", foreign_keys=[member_id]
    )
