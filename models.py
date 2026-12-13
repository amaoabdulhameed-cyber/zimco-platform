from sqlalchemy import (
    Column,
    Integer,
    String,
    Numeric,
    Boolean,
    DateTime,
    ForeignKey,
    Text,
    CheckConstraint,
    UniqueConstraint,
)
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
from database import Base


class Member(Base):
    __tablename__ = "members"

    id = Column(String(20), primary_key=True, index=True)  # e.g., ZIM-2026-001
    full_name = Column(String(120), nullable=False)
    email = Column(String(150), unique=True, index=True, nullable=False)
    phone = Column(String(30), nullable=True)
    alt_phone = Column(String(30), nullable=True)
    address = Column(Text, nullable=True)
    next_of_kin_name = Column(String(120), nullable=True)
    next_of_kin_relationship = Column(String(60), nullable=True)
    next_of_kin_phone = Column(String(30), nullable=True)
    next_of_kin_email = Column(String(150), nullable=True)
    next_of_kin_address = Column(Text, nullable=True)
    notification_preferences = Column(Text, nullable=True)
    department = Column(String(100), nullable=True)
    password_hash = Column(String(255), nullable=False)
    transaction_pin_hash = Column(String(255), nullable=True)
    role = Column(String(30), default="Member", nullable=False)  # Member, BursaryOfficer, LoanOfficer, Admin
    is_active = Column(Boolean, default=True, nullable=False)
    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())

    savings = relationship("SavingsBalance", back_populates="member", uselist=False, cascade="all, delete-orphan")
    loans = relationship("LoanApplication", back_populates="member", foreign_keys="LoanApplication.member_id")
    deductions = relationship("DeductionRecord", back_populates="member", foreign_keys="DeductionRecord.member_id")

class Staff(Base):
    __tablename__ = "staff"

    id = Column(String(20), primary_key=True, index=True)  # e.g., ADM-2026-001, BUR-2026-001, STK-2026-001
    full_name = Column(String(120), nullable=False)
    email = Column(String(150), unique=True, index=True, nullable=False)
    phone = Column(String(30), nullable=True)
    department = Column(String(100), nullable=True)
    password_hash = Column(String(255), nullable=False)
    transaction_pin_hash = Column(String(255), nullable=True)
    role = Column(
        String(30),
        default="Admin",
        nullable=False,
    )  # Admin, DataAdmin, Bursary, LoanOfficer, StockManager, Auditor
    is_active = Column(Boolean, default=True, nullable=False)
    last_login = Column(DateTime(timezone=True), nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())


class SavingsBalance(Base):
    __tablename__ = "savings_balances"

    id = Column(Integer, primary_key=True, index=True)
    member_id = Column(String(20), ForeignKey("members.id", ondelete="CASCADE"), unique=True, nullable=False)
    ordinary_savings = Column(Numeric(12, 2), default=0.00, nullable=False)
    special_savings = Column(Numeric(12, 2), default=0.00, nullable=False)
    investment_pool = Column(Numeric(12, 2), default=0.00, nullable=False)
    commodity_purchase_balance = Column(Numeric(12, 2), default=0.00, nullable=False)
    muslim_community_balance = Column(Numeric(12, 2), default=0.00, nullable=False)
    outstanding_loans = Column(Numeric(12, 2), default=0.00, nullable=False)
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())

    __table_args__ = (
        CheckConstraint("ordinary_savings >= 0", name="ck_ordinary_non_negative"),
        CheckConstraint("special_savings >= 0", name="ck_special_non_negative"),
        CheckConstraint("investment_pool >= 0", name="ck_investment_non_negative"),
        CheckConstraint("muslim_community_balance >= 0", name="ck_muslim_comm_non_negative"),
        CheckConstraint("outstanding_loans >= 0", name="ck_loans_non_negative"),
    )

    member = relationship("Member", back_populates="savings")


class LoanApplication(Base):
    __tablename__ = "loan_applications"

    id = Column(Integer, primary_key=True, index=True)
    member_id = Column(String(20), ForeignKey("members.id", ondelete="CASCADE"), nullable=False, index=True)
    amount = Column(Numeric(12, 2), nullable=False)
    duration_months = Column(Integer, nullable=False)
    interest_rate = Column(Numeric(5, 2), default=6.00, nullable=False)
    monthly_repayment = Column(Numeric(12, 2), nullable=False)
    purpose = Column(Text, nullable=False)
    status = Column(String(20), default="Pending", nullable=False)  # Pending, Approved, Rejected, Active, Settled
    review_comments = Column(Text, nullable=True)
    reviewed_by = Column(String(20), nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())

    __table_args__ = (
        CheckConstraint("amount > 0", name="ck_loan_amount_positive"),
        CheckConstraint("duration_months >= 1", name="ck_loan_duration_positive"),
    )

    member = relationship("Member", back_populates="loans", foreign_keys=[member_id])


class DeductionRecord(Base):
    __tablename__ = "deduction_records"

    id = Column(Integer, primary_key=True, index=True)
    cycle_period = Column(String(30), nullable=False, index=True)  # e.g., "November 2026"
    member_id = Column(String(20), ForeignKey("members.id", ondelete="CASCADE"), nullable=False, index=True)
    ordinary_savings_allocated = Column(Numeric(12, 2), default=0.00, nullable=False)
    special_savings_allocated = Column(Numeric(12, 2), default=0.00, nullable=False)
    investment_allocated = Column(Numeric(12, 2), default=0.00, nullable=False)
    commodity_purchase_deduction = Column(Numeric(12, 2), default=0.00, nullable=False)
    muslim_community_allocated = Column(Numeric(12, 2), default=0.00, nullable=False)
    loan_repayment_deduction = Column(Numeric(12, 2), default=0.00, nullable=False)
    calculated_total = Column(Numeric(12, 2), default=0.00, nullable=False)
    reconciliation_status = Column(String(20), default="Pending", nullable=False)  # Pending, Reconciled, Error
    is_posted = Column(Boolean, default=False, nullable=False)
    error_log = Column(Text, nullable=True)
    uploaded_by = Column(String(20), nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)

    __table_args__ = (
        UniqueConstraint("cycle_period", "member_id", name="uq_cycle_member"),
    )

    member = relationship("Member", back_populates="deductions", foreign_keys=[member_id])


class StockItem(Base):
    __tablename__ = "stock_items"

    id = Column(String(60), primary_key=True, index=True)  # Matches frontend STK-... IDs
    name = Column(String(120), nullable=False)
    category = Column(String(80), default="Other Goods", nullable=False)
    image_url = Column(Text, nullable=True)
    buying_unit = Column(String(40), default="carton", nullable=False)
    units_per_buying_unit = Column(Integer, default=1, nullable=False)
    selling_unit = Column(String(40), default="pack", nullable=False)
    quantity_bought_in_buying_units = Column(Integer, default=0, nullable=False)
    quantity_bought = Column(Integer, default=0, nullable=False)
    quantity_sold = Column(Integer, default=0, nullable=False)
    buying_price = Column(Numeric(12, 2), default=0.00, nullable=False)
    selling_price = Column(Numeric(12, 2), default=0.00, nullable=False)
    low_stock_threshold = Column(Integer, default=10, nullable=False)
    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())

    __table_args__ = (
        CheckConstraint("buying_price >= 0", name="ck_stock_buy_price_non_negative"),
        CheckConstraint("selling_price >= 0", name="ck_stock_sell_price_non_negative"),
        CheckConstraint("quantity_bought >= 0", name="ck_stock_qty_bought_non_negative"),
        CheckConstraint("quantity_sold >= 0", name="ck_stock_qty_sold_non_negative"),
    )


class StockTransaction(Base):
    __tablename__ = "stock_transactions"

    id = Column(Integer, primary_key=True, index=True)
    stock_item_id = Column(String(60), ForeignKey("stock_items.id", ondelete="CASCADE"), nullable=False, index=True)
    member_id = Column(String(20), ForeignKey("members.id"), nullable=True)  # Populated on member purchase
    transaction_type = Column(String(20), nullable=False)  # RESTOCK, PURCHASE, ADJUSTMENT
    quantity_change = Column(Integer, nullable=False)
    total_value = Column(Numeric(12, 2), default=0.00, nullable=False)
    notes = Column(Text, nullable=True)
    performed_by = Column(String(60), default="SYSTEM", nullable=False)
    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)

class AuditLog(Base):
    __tablename__ = "audit_logs"

    id = Column(Integer, primary_key=True, index=True)
    member_id = Column(String(20), nullable=True, index=True)
    action_type = Column(String(50), nullable=False)
    description = Column(Text, nullable=False)
    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)