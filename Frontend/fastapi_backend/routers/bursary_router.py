import re
from decimal import Decimal
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query, Request, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from auth import record_audit_log, require_bursary_or_admin
from database import atomic_transaction, get_db
from models import (
    AuditLog,
    DeductionRecord,
    Member,
    ReconciliationStatus,
    SavingsBalance,
)
from schemas import (
    AuditLogOut,
    BatchDeductionUploadRequest,
    BatchUploadResultOut,
    CyclePostingResultOut,
    DeductionRecordOut,
    DeductionUpdateRequest,
)

router = APIRouter(prefix="/api/bursary", tags=["Bursary"])

STAFF_ID_PATTERN = re.compile(r"^ZIM-\d{4}-\d{3}$")
HIGH_VALUE_ORDINARY_THRESHOLD = Decimal("100000.00")


def _evaluate_row_diagnostics(
    member_id: str,
    ordinary: Decimal,
    special: Decimal,
    investment: Decimal,
    commodity: Decimal,
    loan_repayment: Decimal,
    declared_total: Decimal,
    member_exists: bool,
    outstanding_loans: Decimal,
) -> tuple[Decimal, ReconciliationStatus, str]:
    computed_total = ordinary + special + investment + commodity + loan_repayment

    if not STAFF_ID_PATTERN.match(member_id):
        return (
            computed_total,
            ReconciliationStatus.ERROR,
            "CRITICAL: Staff ID pattern unrecognized in cooperative registry.",
        )

    if not member_exists:
        return (
            computed_total,
            ReconciliationStatus.ERROR,
            f"CRITICAL: Staff ID '{member_id}' does not map to any registered member.",
        )

    if computed_total != declared_total:
        return (
            computed_total,
            ReconciliationStatus.ERROR,
            f"MATH MISMATCH: Itemized sum ({computed_total:.2f}) differs from declared total ({declared_total:.2f}).",
        )

    if loan_repayment > outstanding_loans:
        return (
            computed_total,
            ReconciliationStatus.ERROR,
            f"LIMIT ERROR: Loan repayment ({loan_repayment:.2f}) exceeds outstanding loan balance ({outstanding_loans:.2f}).",
        )

    if ordinary > HIGH_VALUE_ORDINARY_THRESHOLD:
        return (
            computed_total,
            ReconciliationStatus.PENDING,
            "WARN: Ordinary savings allocation exceeds typical monthly cooperative threshold.",
        )

    return (
        computed_total,
        ReconciliationStatus.RECONCILED,
        "Math allocations and Staff ID verified.",
    )


@router.get("/deductions", response_model=list[DeductionRecordOut])
def get_cycle_deductions(
    cycle: str = Query(..., min_length=4, max_length=30, description="Payroll cycle e.g. 'June 2026'"),
    _: Member = Depends(require_bursary_or_admin),
    db: Session = Depends(get_db),
) -> list[DeductionRecordOut]:
    """Retrieve all deduction worksheet records for a given payroll cycle."""
    records = (
        db.execute(
            select(DeductionRecord)
            .where(DeductionRecord.cycle_period == cycle.strip())
            .order_by(DeductionRecord.created_at.asc())
        )
        .scalars()
        .all()
    )
    return [DeductionRecordOut.model_validate(r) for r in records]


@router.post("/deductions/batch", response_model=BatchUploadResultOut, status_code=status.HTTP_201_CREATED)
def upload_deductions_batch(
    payload: BatchDeductionUploadRequest,
    request: Request,
    officer: Member = Depends(require_bursary_or_admin),
    db: Session = Depends(get_db),
) -> BatchUploadResultOut:
    """
    Validate and upsert a batch of monthly salary deduction records inside an ACID transaction.
    Already-posted records for the cycle are protected against accidental overwrite.
    """
    cycle = payload.cycle_period.strip()
    saved_records: list[DeductionRecord] = []
    reconciled_count = 0
    pending_count = 0
    error_count = 0

    with atomic_transaction(db):
        for row in payload.rows:
            target_id = row.member_id.strip().upper()
            member_row = db.execute(
                select(Member, SavingsBalance)
                .outerjoin(SavingsBalance, Member.id == SavingsBalance.member_id)
                .where(Member.id == target_id)
            ).first()

            member_exists = member_row is not None
            outstanding_loans = (
                member_row[1].outstanding_loans
                if member_row and member_row[1] is not None
                else Decimal("0.00")
            )

            computed_total, diag_status, diag_message = _evaluate_row_diagnostics(
                member_id=target_id,
                ordinary=row.ordinary_allocated,
                special=row.special_allocated,
                investment=row.investment_allocated,
                commodity=row.commodity_deduction,
                loan_repayment=row.loan_repayment_deduction,
                declared_total=row.declared_total,
                member_exists=member_exists,
                outstanding_loans=outstanding_loans,
            )

            if not member_exists:
                error_count += 1
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail=diag_message,
                )

            existing_record = db.execute(
                select(DeductionRecord)
                .where(
                    DeductionRecord.cycle_period == cycle,
                    DeductionRecord.member_id == target_id,
                )
                .with_for_update()
            ).scalar_one_or_none()

            if existing_record is not None:
                if existing_record.is_posted:
                    raise HTTPException(
                        status_code=status.HTTP_409_CONFLICT,
                        detail=(
                            f"Deduction record for {target_id} in cycle '{cycle}' "
                            "has already been posted to member balances and is immutable."
                        ),
                    )
                existing_record.ordinary_allocated = row.ordinary_allocated
                existing_record.special_allocated = row.special_allocated
                existing_record.investment_allocated = row.investment_allocated
                existing_record.commodity_deduction = row.commodity_deduction
                existing_record.loan_repayment_deduction = row.loan_repayment_deduction
                existing_record.calculated_total = computed_total
                existing_record.reconciliation_status = diag_status
                existing_record.error_log = diag_message
                existing_record.uploaded_by = officer.id
                record = existing_record
            else:
                record = DeductionRecord(
                    cycle_period=cycle,
                    member_id=target_id,
                    ordinary_allocated=row.ordinary_allocated,
                    special_allocated=row.special_allocated,
                    investment_allocated=row.investment_allocated,
                    commodity_deduction=row.commodity_deduction,
                    loan_repayment_deduction=row.loan_repayment_deduction,
                    calculated_total=computed_total,
                    reconciliation_status=diag_status,
                    error_log=diag_message,
                    uploaded_by=officer.id,
                )
                db.add(record)

            if diag_status == ReconciliationStatus.RECONCILED:
                reconciled_count += 1
            elif diag_status == ReconciliationStatus.PENDING:
                pending_count += 1
            else:
                error_count += 1

            saved_records.append(record)

        db.flush()

        record_audit_log(
            db=db,
            action_type="DEDUCTION_UPLOAD",
            description=(
                f"Officer {officer.id} uploaded {len(saved_records)} deduction rows "
                f"for cycle '{cycle}'."
            ),
            member_id=officer.id,
            request=request,
        )

    for rec in saved_records:
        db.refresh(rec)

    return BatchUploadResultOut(
        message=f"Payroll batch for '{cycle}' processed successfully.",
        cycle_period=cycle,
        processed_count=len(saved_records),
        reconciled_count=reconciled_count,
        pending_count=pending_count,
        error_count=error_count,
        records=[DeductionRecordOut.model_validate(r) for r in saved_records],
    )


@router.post("/deductions/reconcile/{cycle_period}", response_model=CyclePostingResultOut)
def post_reconciled_cycle_to_balances(
    cycle_period: str,
    request: Request,
    officer: Member = Depends(require_bursary_or_admin),
    db: Session = Depends(get_db),
) -> CyclePostingResultOut:
    """
    Atomically post all unposted Reconciled deduction rows for a payroll cycle
    into members' savings_balances (crediting ordinary/special/investment and
    reducing outstanding_loans) using FOR UPDATE row locks.
    """
    cycle = cycle_period.strip()
    total_posted = Decimal("0.00")

    with atomic_transaction(db):
        records = (
            db.execute(
                select(DeductionRecord)
                .where(
                    DeductionRecord.cycle_period == cycle,
                    DeductionRecord.reconciliation_status == ReconciliationStatus.RECONCILED,
                    DeductionRecord.is_posted.is_(False),
                )
                .order_by(DeductionRecord.member_id.asc())
                .with_for_update()
            )
            .scalars()
            .all()
        )

        if not records:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"No unposted reconciled deduction records found for cycle '{cycle}'.",
            )

        for rec in records:
            balance = db.execute(
                select(SavingsBalance)
                .where(SavingsBalance.member_id == rec.member_id)
                .with_for_update()
            ).scalar_one_or_none()

            if balance is None:
                raise HTTPException(
                    status_code=status.HTTP_404_NOT_FOUND,
                    detail=f"Savings balance missing for member {rec.member_id}.",
                )

            if rec.loan_repayment_deduction > balance.outstanding_loans:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail=(
                        f"Cannot post cycle '{cycle}': loan repayment for {rec.member_id} "
                        f"({rec.loan_repayment_deduction:.2f}) exceeds current outstanding "
                        f"loans ({balance.outstanding_loans:.2f})."
                    ),
                )

            balance.ordinary = balance.ordinary + rec.ordinary_allocated
            balance.special = balance.special + rec.special_allocated
            balance.investment = balance.investment + rec.investment_allocated
            balance.outstanding_loans = balance.outstanding_loans - rec.loan_repayment_deduction

            rec.is_posted = True
            total_posted += rec.calculated_total

        record_audit_log(
            db=db,
            action_type="DEDUCTION_CYCLE_POST",
            description=(
                f"Officer {officer.id} atomically posted {len(records)} reconciled rows "
                f"for '{cycle}' totaling {total_posted:.2f} into member balances."
            ),
            member_id=officer.id,
            request=request,
        )

    return CyclePostingResultOut(
        message=f"Successfully posted reconciled deductions for '{cycle}' to member balances.",
        cycle_period=cycle,
        posted_records=len(records),
        total_amount_posted=total_posted,
    )


@router.put("/deductions/{cycle_period}/{member_id}", response_model=DeductionRecordOut)
def update_deduction_row(
    cycle_period: str,
    member_id: str,
    payload: DeductionUpdateRequest,
    request: Request,
    officer: Member = Depends(require_bursary_or_admin),
    db: Session = Depends(get_db),
) -> DeductionRecordOut:
    """Edit an unposted deduction row and re-run diagnostics inside an ACID transaction."""
    cycle = cycle_period.strip()
    target_id = member_id.strip().upper()

    with atomic_transaction(db):
        record = db.execute(
            select(DeductionRecord)
            .where(
                DeductionRecord.cycle_period == cycle,
                DeductionRecord.member_id == target_id,
            )
            .with_for_update()
        ).scalar_one_or_none()

        if record is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Deduction record for {target_id} in '{cycle}' not found.",
            )

        if record.is_posted:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Cannot modify a deduction record that has already been posted to balances.",
            )

        balance = db.execute(
            select(SavingsBalance).where(SavingsBalance.member_id == target_id)
        ).scalar_one_or_none()
        outstanding_loans = balance.outstanding_loans if balance is not None else Decimal("0.00")

        computed_total, diag_status, diag_message = _evaluate_row_diagnostics(
            member_id=target_id,
            ordinary=payload.ordinary_allocated,
            special=payload.special_allocated,
            investment=payload.investment_allocated,
            commodity=payload.commodity_deduction,
            loan_repayment=payload.loan_repayment_deduction,
            declared_total=payload.declared_total,
            member_exists=True,
            outstanding_loans=outstanding_loans,
        )

        record.ordinary_allocated = payload.ordinary_allocated
        record.special_allocated = payload.special_allocated
        record.investment_allocated = payload.investment_allocated
        record.commodity_deduction = payload.commodity_deduction
        record.loan_repayment_deduction = payload.loan_repayment_deduction
        record.calculated_total = computed_total
        record.reconciliation_status = diag_status
        record.error_log = diag_message
        record.uploaded_by = officer.id

        record_audit_log(
            db=db,
            action_type="DEDUCTION_EDIT",
            description=f"Officer {officer.id} edited deduction row for {target_id} in '{cycle}'.",
            member_id=officer.id,
            request=request,
        )

    db.refresh(record)
    return DeductionRecordOut.model_validate(record)


@router.delete("/deductions/{cycle_period}/{member_id}", status_code=status.HTTP_200_OK)
def delete_deduction_row(
    cycle_period: str,
    member_id: str,
    request: Request,
    officer: Member = Depends(require_bursary_or_admin),
    db: Session = Depends(get_db),
) -> dict[str, str]:
    """Delete an unposted deduction row inside an ACID transaction."""
    cycle = cycle_period.strip()
    target_id = member_id.strip().upper()

    with atomic_transaction(db):
        record = db.execute(
            select(DeductionRecord)
            .where(
                DeductionRecord.cycle_period == cycle,
                DeductionRecord.member_id == target_id,
            )
            .with_for_update()
        ).scalar_one_or_none()

        if record is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Deduction record for {target_id} in '{cycle}' not found.",
            )

        if record.is_posted:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Cannot delete a deduction record that has already been posted to balances.",
            )

        db.delete(record)

        record_audit_log(
            db=db,
            action_type="DEDUCTION_ROW_DELETE",
            description=f"Officer {officer.id} deleted deduction row for {target_id} in '{cycle}'.",
            member_id=officer.id,
            request=request,
        )

    return {"message": f"Deduction row for {target_id} in '{cycle}' deleted successfully."}


@router.get("/audit-logs", response_model=list[AuditLogOut])
def get_audit_logs(
    limit: int = Query(default=100, ge=1, le=500),
    action_type: Optional[str] = Query(default=None),
    _: Member = Depends(require_bursary_or_admin),
    db: Session = Depends(get_db),
) -> list[AuditLogOut]:
    """Retrieve compliance audit logs for financial operations."""
    stmt = select(AuditLog).order_by(AuditLog.created_at.desc()).limit(limit)
    if action_type:
        stmt = stmt.where(AuditLog.action_type == action_type.strip())
    logs = db.execute(stmt).scalars().all()
    return [AuditLogOut.model_validate(entry) for entry in logs]
