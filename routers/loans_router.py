from decimal import Decimal, ROUND_HALF_UP
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from database import get_db, atomic_transaction
from models import Member, SavingsBalance, LoanApplication, AuditLog
from schemas import LoanApplyRequest, LoanDecisionRequest, LoanResponse
from auth import get_current_member, require_loan_officer_or_admin

router = APIRouter(prefix="/api/loans", tags=["Loans"])

FLAT_CHARGE_RATE = Decimal("5.00")  # 5% standard cooperative loan charge
ALLOWED_TENURE_MONTHS = {3, 8}


def calculate_monthly_repayment(amount: Decimal, duration_months: int, charge_rate: Decimal = FLAT_CHARGE_RATE) -> Decimal:
    """Computes total repayable (principal + 5% cooperative charge) divided by duration (3 or 8 months)."""
    total_charge = (amount * (charge_rate / Decimal(100))).quantize(
        Decimal("0.01"), rounding=ROUND_HALF_UP
    )
    total_repayable = amount + total_charge
    return (total_repayable / Decimal(duration_months)).quantize(
        Decimal("0.01"), rounding=ROUND_HALF_UP
    )


@router.post("/apply", response_model=LoanResponse, status_code=status.HTTP_201_CREATED)
def apply_for_loan(
    payload: LoanApplyRequest,
    db: Session = Depends(get_db),
    current_member: Member = Depends(get_current_member),
):
    """Allows any authenticated member to submit a new loan application."""
    savings = db.query(SavingsBalance).filter(SavingsBalance.member_id == current_member.id).first()
    if not savings:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Savings ledger not found.")

    if payload.duration_months not in ALLOWED_TENURE_MONTHS:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Loan repayment tenure must be either 3 months or 8 months.",
        )

    # Cooperative eligibility reference: 2x savings (applications above cap or <30% take-home go to Loan Manager for endorsement)
    eligible_limit = (savings.ordinary_savings + savings.special_savings) * Decimal("2.00")
    exceeds_cap = payload.amount > eligible_limit

    # Prevent duplicate pending applications
    pending_loan = (
        db.query(LoanApplication)
        .filter(LoanApplication.member_id == current_member.id, LoanApplication.status == "Pending")
        .first()
    )
    if pending_loan:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="You already have a pending loan application awaiting review.",
        )

    monthly_due = calculate_monthly_repayment(payload.amount, payload.duration_months, FLAT_CHARGE_RATE)
    endorsement_note = " [Flagged for Loan Manager Endorsement]" if (exceeds_cap or "ENDORSEMENT REQUIRED" in payload.purpose.upper()) else ""

    with atomic_transaction(db):
        loan = LoanApplication(
            member_id=current_member.id,
            amount=payload.amount,
            duration_months=payload.duration_months,
            interest_rate=FLAT_CHARGE_RATE,
            monthly_repayment=monthly_due,
            purpose=payload.purpose.strip(),
            status="Pending",
        )
        db.add(loan)
        db.flush()

        db.add(AuditLog(
            member_id=current_member.id,
            action_type="LOAN_APPLY",
            description=(
                f"Member {current_member.id} applied for loan #{loan.id} of {payload.amount} "
                f"({payload.duration_months} months, 5% charge, {monthly_due}/mo).{endorsement_note}"
            ),
        ))

    db.refresh(loan)
    return loan


@router.get("/my", response_model=List[LoanResponse])
def list_my_loans(
    db: Session = Depends(get_db),
    current_member: Member = Depends(get_current_member),
):
    """Returns all loan applications belonging to the logged-in member."""
    return (
        db.query(LoanApplication)
        .filter(LoanApplication.member_id == current_member.id)
        .order_by(LoanApplication.created_at.desc())
        .all()
    )


@router.get("/", response_model=List[LoanResponse])
def list_all_loans(
    status_filter: Optional[str] = Query(None, alias="status", description="Filter by Pending, Approved, Rejected, Active, Settled"),
    db: Session = Depends(get_db),
    officer: Member = Depends(require_loan_officer_or_admin),
):
    """Lists all member loan applications for Loan Officers and Admins."""
    query = db.query(LoanApplication)
    if status_filter:
        query = query.filter(LoanApplication.status == status_filter.strip().capitalize())
    return query.order_by(LoanApplication.created_at.desc()).all()


@router.patch("/{loan_id}/review", response_model=LoanResponse)
def review_loan_application(
    loan_id: int,
    payload: LoanDecisionRequest,
    db: Session = Depends(get_db),
    officer: Member = Depends(require_loan_officer_or_admin),
):
    """Approves, disburses (Active), or rejects a loan and updates outstanding_loans atomically."""
    decision = payload.status.strip().capitalize()
    if decision not in {"Approved", "Rejected", "Active"}:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Status must be 'Approved', 'Rejected', or 'Active'.",
        )

    loan = db.query(LoanApplication).filter(LoanApplication.id == loan_id).first()
    if not loan:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Loan application not found.")

    if loan.status in {"Rejected", "Active", "Settled"}:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Cannot review a loan that is already '{loan.status}'.",
        )

    savings = db.query(SavingsBalance).filter(SavingsBalance.member_id == loan.member_id).first()
    if not savings:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Member savings ledger not found.")

    with atomic_transaction(db):
        # When moving from Pending to Approved/Active, add total repayable principal + interest to outstanding_loans
        if loan.status == "Pending" and decision in {"Approved", "Active"}:
            total_repayable = (loan.monthly_repayment * Decimal(loan.duration_months)).quantize(
                Decimal("0.01"), rounding=ROUND_HALF_UP
            )
            savings.outstanding_loans = savings.outstanding_loans + total_repayable

        loan.status = decision
        loan.review_comments = payload.review_comments
        loan.reviewed_by = officer.id

        db.add(AuditLog(
            member_id=officer.id,
            action_type=f"LOAN_{decision.upper()}",
            description=f"{officer.id} marked loan #{loan.id} ({loan.member_id}) as {decision}.",
        ))

    db.refresh(loan)
    return loan