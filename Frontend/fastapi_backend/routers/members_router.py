from decimal import Decimal

from fastapi import APIRouter, Depends, HTTPException, Query, Request, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session, selectinload

from auth import (
    get_current_user,
    record_audit_log,
    require_admin,
    require_bursary_or_admin,
    require_staff,
)
from database import atomic_transaction, get_db
from models import DeductionRecord, Member, SavingsBalance
from schemas import (
    BalanceAdjustmentRequest,
    DeductionRecordOut,
    MemberListResponse,
    MemberProfileOut,
    MemberRoleUpdateRequest,
    SavingsBalanceOut,
)

router = APIRouter(prefix="/api/members", tags=["Members"])


@router.get("/profile", response_model=MemberProfileOut)
def get_my_profile(
    current_user: Member = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> MemberProfileOut:
    """Fetch profile details and savings balances for the authenticated member."""
    member = db.execute(
        select(Member)
        .options(selectinload(Member.savings_balance))
        .where(Member.id == current_user.id)
    ).scalar_one_or_none()

    if member is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Member record not found.",
        )

    return MemberProfileOut.model_validate(member)


@router.get("/deductions", response_model=list[DeductionRecordOut])
def get_my_deduction_history(
    current_user: Member = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[DeductionRecordOut]:
    """Fetch historical monthly payroll deductions for the authenticated member."""
    records = (
        db.execute(
            select(DeductionRecord)
            .where(DeductionRecord.member_id == current_user.id)
            .order_by(DeductionRecord.created_at.desc())
        )
        .scalars()
        .all()
    )
    return [DeductionRecordOut.model_validate(r) for r in records]


@router.get("/list", response_model=MemberListResponse)
def list_all_members(
    skip: int = Query(default=0, ge=0),
    limit: int = Query(default=50, ge=1, le=200),
    _: Member = Depends(require_staff),
    db: Session = Depends(get_db),
) -> MemberListResponse:
    """Retrieve a paginated directory of all cooperative members (Staff only)."""
    total = db.execute(select(func.count()).select_from(Member)).scalar_one()
    members = (
        db.execute(
            select(Member)
            .options(selectinload(Member.savings_balance))
            .order_by(Member.created_at.desc())
            .offset(skip)
            .limit(limit)
        )
        .scalars()
        .all()
    )
    return MemberListResponse(
        total=total,
        members=[MemberProfileOut.model_validate(m) for m in members],
    )


@router.get("/{member_id}", response_model=MemberProfileOut)
def get_member_by_id(
    member_id: str,
    _: Member = Depends(require_staff),
    db: Session = Depends(get_db),
) -> MemberProfileOut:
    """Retrieve a specific member's profile and balances by Staff ID (Staff only)."""
    member = db.execute(
        select(Member)
        .options(selectinload(Member.savings_balance))
        .where(Member.id == member_id.strip().upper())
    ).scalar_one_or_none()

    if member is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Member '{member_id}' not found.",
        )

    return MemberProfileOut.model_validate(member)


@router.post("/{member_id}/balance-adjustment", response_model=SavingsBalanceOut)
def adjust_member_balance(
    member_id: str,
    payload: BalanceAdjustmentRequest,
    request: Request,
    operator: Member = Depends(require_bursary_or_admin),
    db: Session = Depends(get_db),
) -> SavingsBalanceOut:
    """
    ACID-safe credit or debit adjustment on a member's savings account.
    Acquires a row-level FOR UPDATE lock on savings_balances before mutating.
    """
    target_id = member_id.strip().upper()

    with atomic_transaction(db):
        balance = db.execute(
            select(SavingsBalance)
            .where(SavingsBalance.member_id == target_id)
            .with_for_update()
        ).scalar_one_or_none()

        if balance is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Savings balance record for member '{target_id}' not found.",
            )

        current_value: Decimal = getattr(balance, payload.account_type)
        if payload.operation == "credit":
            new_value = current_value + payload.amount
        else:
            if current_value < payload.amount:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail=(
                        f"Insufficient {payload.account_type} balance "
                        f"(available: {current_value:.2f}, requested debit: {payload.amount:.2f})."
                    ),
                )
            new_value = current_value - payload.amount

        setattr(balance, payload.account_type, new_value)

        record_audit_log(
            db=db,
            action_type="BALANCE_ADJUSTMENT",
            description=(
                f"{operator.id} performed {payload.operation.upper()} of {payload.amount:.2f} "
                f"on {target_id}.{payload.account_type} "
                f"({current_value:.2f} -> {new_value:.2f}). Reason: {payload.reason}"
            ),
            member_id=operator.id,
            request=request,
        )

    db.refresh(balance)
    return SavingsBalanceOut.model_validate(balance)


@router.patch("/{member_id}/role", response_model=MemberProfileOut)
def update_member_role_or_status(
    member_id: str,
    payload: MemberRoleUpdateRequest,
    request: Request,
    admin_user: Member = Depends(require_admin),
    db: Session = Depends(get_db),
) -> MemberProfileOut:
    """Update a member's role or active status inside an ACID transaction (Admin only)."""
    target_id = member_id.strip().upper()

    with atomic_transaction(db):
        member = db.execute(
            select(Member)
            .options(selectinload(Member.savings_balance))
            .where(Member.id == target_id)
            .with_for_update()
        ).scalar_one_or_none()

        if member is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Member '{target_id}' not found.",
            )

        changes: list[str] = []
        if payload.role is not None and payload.role != member.role:
            changes.append(f"role: {member.role.value} -> {payload.role.value}")
            member.role = payload.role
        if payload.is_active is not None and payload.is_active != member.is_active:
            changes.append(f"is_active: {member.is_active} -> {payload.is_active}")
            member.is_active = payload.is_active

        if not changes:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="No role or activation status changes provided.",
            )

        record_audit_log(
            db=db,
            action_type="MEMBER_ROLE_UPDATE",
            description=f"Admin {admin_user.id} updated {target_id}: {', '.join(changes)}.",
            member_id=admin_user.id,
            request=request,
        )

    db.refresh(member)
    return MemberProfileOut.model_validate(member)
