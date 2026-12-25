import uuid
from decimal import Decimal, ROUND_HALF_UP
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query, Request, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from auth import (
    get_current_user,
    record_audit_log,
    require_loan_officer_or_admin,
    require_roles,
)
from database import atomic_transaction, get_db
from models import LoanApplication, LoanStatus, Member, MemberRole, SavingsBalance
from schemas import (
    LoanApplyRequest,
    LoanDecisionRequest,
    LoanEligibilityOut,
    LoanOut,
    LoanRepaymentRequest,
)

router = APIRouter(prefix="/api/loans", tags=["Loans"])

FLAT_INTEREST_RATE = Decimal("6.00")
SAVINGS_MULTIPLIER = Decimal("3")
TWO_PLACES = Decimal("0.01")


@router.get("/eligibility", response_model=LoanEligibilityOut)
def check_loan_eligibility(
    current_user: Member = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> LoanEligibilityOut:
    """Compute the member's 3x qualifying savings borrowing limit."""
    balance = db.execute(
        select(SavingsBalance).where(SavingsBalance.member_id == current_user.id)
    ).scalar_one_or_none()

    if balance is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Member savings balance record is not initialized.",
        )

    total_qualifying = balance.ordinary + balance.special
    if balance.outstanding_loans > Decimal("0.00"):
        max_limit = Decimal("0.00")
    else:
        max_limit = max(
            Decimal("0.00"),
            (total_qualifying * SAVINGS_MULTIPLIER) - balance.outstanding_loans,
        ).quantize(TWO_PLACES, rounding=ROUND_HALF_UP)

    return LoanEligibilityOut(
        member_id=current_user.id,
        ordinary_savings=balance.ordinary,
        special_savings=balance.special,
        total_qualifying_savings=total_qualifying,
        outstanding_loans=balance.outstanding_loans,
        max_borrowing_limit=max_limit,
    )


@router.post("/apply", response_model=LoanOut, status_code=status.HTTP_201_CREATED)
def apply_for_loan(
    payload: LoanApplyRequest,
    request: Request,
    current_user: Member = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> LoanOut:
    """
    Submit a cooperative loan application inside an ACID transaction.
    Locks the member's savings_balances row to enforce eligibility consistently.
    """
    with atomic_transaction(db):
        balance = db.execute(
            select(SavingsBalance)
            .where(SavingsBalance.member_id == current_user.id)
            .with_for_update()
        ).scalar_one_or_none()

        if balance is None:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Member savings balance sheet is not initialized.",
            )

        if balance.outstanding_loans > Decimal("0.00"):
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail=(
                    f"You cannot apply for a new loan while you have an outstanding balance "
                    f"({balance.outstanding_loans:.2f}). Please clear your existing debt first."
                ),
            )

        existing_open = db.execute(
            select(LoanApplication.id).where(
                LoanApplication.member_id == current_user.id,
                LoanApplication.status.in_([LoanStatus.PENDING, LoanStatus.ACTIVE]),
            )
        ).scalar_one_or_none()

        if existing_open is not None:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="You already have an active or pending loan application. Please settle or resolve it before applying again.",
            )

        total_qualifying_savings = balance.ordinary + balance.special
        max_borrowing_limit = (total_qualifying_savings * SAVINGS_MULTIPLIER) - balance.outstanding_loans

        if payload.amount > max_borrowing_limit:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=(
                    f"Requested amount ({payload.amount:.2f}) exceeds maximum eligible borrowing "
                    f"limit ({max(Decimal('0.00'), max_borrowing_limit):.2f})."
                ),
            )

        total_interest = (payload.amount * (FLAT_INTEREST_RATE / Decimal("100"))).quantize(
            TWO_PLACES, rounding=ROUND_HALF_UP
        )
        total_repayable = payload.amount + total_interest
        monthly_repayment = (total_repayable / Decimal(payload.duration_months)).quantize(
            TWO_PLACES, rounding=ROUND_HALF_UP
        )

        new_loan = LoanApplication(
            member_id=current_user.id,
            amount=payload.amount,
            duration_months=payload.duration_months,
            interest_rate=FLAT_INTEREST_RATE,
            monthly_repayment=monthly_repayment,
            purpose=payload.purpose.strip(),
            status=LoanStatus.PENDING,
        )
        db.add(new_loan)
        db.flush()

        record_audit_log(
            db=db,
            action_type="LOAN_APPLY",
            description=(
                f"Member {current_user.id} applied for loan {new_loan.id} of "
                f"{payload.amount:.2f} over {payload.duration_months} months."
            ),
            member_id=current_user.id,
            request=request,
        )

    db.refresh(new_loan)
    return LoanOut.model_validate(new_loan)


@router.get("/my", response_model=list[LoanOut])
def get_my_loans(
    current_user: Member = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[LoanOut]:
    """Retrieve all loan applications submitted by the authenticated member."""
    loans = (
        db.execute(
            select(LoanApplication)
            .where(LoanApplication.member_id == current_user.id)
            .order_by(LoanApplication.created_at.desc())
        )
        .scalars()
        .all()
    )
    return [LoanOut.model_validate(loan) for loan in loans]


@router.get("/list", response_model=list[LoanOut])
def list_all_loans(
    status_filter: Optional[LoanStatus] = Query(default=None, alias="status"),
    _: Member = Depends(require_loan_officer_or_admin),
    db: Session = Depends(get_db),
) -> list[LoanOut]:
    """List all cooperative loan applications (LoanOfficer and Admin only)."""
    stmt = select(LoanApplication).order_by(LoanApplication.created_at.desc())
    if status_filter is not None:
        stmt = stmt.where(LoanApplication.status == status_filter)
    loans = db.execute(stmt).scalars().all()
    return [LoanOut.model_validate(loan) for loan in loans]


@router.put("/{loan_id}/decision", response_model=LoanOut)
def decide_loan_application(
    loan_id: uuid.UUID,
    payload: LoanDecisionRequest,
    request: Request,
    reviewer: Member = Depends(require_loan_officer_or_admin),
    db: Session = Depends(get_db),
) -> LoanOut:
    """
    Approve or reject a pending loan application atomically.
    Acquires row-level FOR UPDATE locks on both loan_applications and savings_balances
    so approved principal is added to outstanding_loans in the exact same transaction.
    """
    with atomic_transaction(db):
        loan = db.execute(
            select(LoanApplication)
            .where(LoanApplication.id == loan_id)
            .with_for_update()
        ).scalar_one_or_none()

        if loan is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Loan application not found.",
            )

        if loan.status != LoanStatus.PENDING:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Loan application has already been processed (status: {loan.status.value}).",
            )

        balance = db.execute(
            select(SavingsBalance)
            .where(SavingsBalance.member_id == loan.member_id)
            .with_for_update()
        ).scalar_one_or_none()

        if balance is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Member savings balance record missing.",
            )

        if payload.decision == "Approved":
            if balance.outstanding_loans > Decimal("0.00"):
                raise HTTPException(
                    status_code=status.HTTP_409_CONFLICT,
                    detail=(
                        f"Cannot approve: member still has an outstanding loan balance "
                        f"({balance.outstanding_loans:.2f}). Existing debt must be cleared first."
                    ),
                )
            # Re-verify credit ceiling under row lock before disbursement
            max_limit = ((balance.ordinary + balance.special) * SAVINGS_MULTIPLIER) - balance.outstanding_loans
            if loan.amount > max_limit:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail=(
                        f"Cannot approve: requested amount ({loan.amount:.2f}) now exceeds "
                        f"member's available credit limit ({max(Decimal('0.00'), max_limit):.2f})."
                    ),
                )
            final_status = LoanStatus.ACTIVE
            balance.outstanding_loans = balance.outstanding_loans + loan.amount
        else:
            final_status = LoanStatus.REJECTED

        loan.status = final_status
        loan.review_comments = payload.comments.strip() if payload.comments else None
        loan.reviewed_by = reviewer.id

        record_audit_log(
            db=db,
            action_type="LOAN_DECISION",
            description=(
                f"Officer {reviewer.id} set loan {loan.id} for member {loan.member_id} "
                f"to {final_status.value}."
            ),
            member_id=reviewer.id,
            request=request,
        )

    db.refresh(loan)
    return LoanOut.model_validate(loan)


@router.post("/{loan_id}/repay", response_model=LoanOut)
def record_loan_repayment(
    loan_id: uuid.UUID,
    payload: LoanRepaymentRequest,
    request: Request,
    operator: Member = Depends(
        require_roles(MemberRole.LOAN_OFFICER, MemberRole.BURSARY_OFFICER, MemberRole.ADMIN)
    ),
    db: Session = Depends(get_db),
) -> LoanOut:
    """
    Record a loan repayment inside an ACID transaction, decrementing outstanding_loans
    under FOR UPDATE locking and marking the loan Settled when fully repaid.
    """
    with atomic_transaction(db):
        loan = db.execute(
            select(LoanApplication)
            .where(LoanApplication.id == loan_id)
            .with_for_update()
        ).scalar_one_or_none()

        if loan is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Loan application not found.",
            )

        if loan.status != LoanStatus.ACTIVE:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Repayments can only be posted against Active loans (current: {loan.status.value}).",
            )

        balance = db.execute(
            select(SavingsBalance)
            .where(SavingsBalance.member_id == loan.member_id)
            .with_for_update()
        ).scalar_one_or_none()

        if balance is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Member savings balance record missing.",
            )

        if payload.amount > balance.outstanding_loans:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=(
                    f"Repayment ({payload.amount:.2f}) exceeds outstanding loan balance "
                    f"({balance.outstanding_loans:.2f})."
                ),
            )

        balance.outstanding_loans = balance.outstanding_loans - payload.amount
        if balance.outstanding_loans == Decimal("0.00"):
            loan.status = LoanStatus.SETTLED

        record_audit_log(
            db=db,
            action_type="LOAN_REPAYMENT",
            description=(
                f"Officer {operator.id} posted repayment of {payload.amount:.2f} "
                f"for loan {loan.id} (member {loan.member_id}). "
                f"Remaining liability: {balance.outstanding_loans:.2f}."
            ),
            member_id=operator.id,
            request=request,
        )

    db.refresh(loan)
    return LoanOut.model_validate(loan)
