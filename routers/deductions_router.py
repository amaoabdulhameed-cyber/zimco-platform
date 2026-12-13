from decimal import Decimal, InvalidOperation
from io import BytesIO
from typing import List, Optional
import openpyxl
from fastapi import APIRouter, Depends, File, HTTPException, Query, UploadFile, status
from sqlalchemy.orm import Session
import re
from pydantic import BaseModel
from typing import Optional, Dict, Any
from models import Member, Staff, SavingsBalance, DeductionRecord, AuditLog
from auth import get_db, require_admin, require_bursary_or_admin, require_auditor_or_admin

from database import get_db, atomic_transaction
from schemas import (
    DeductionBatchUploadRequest,
    DeductionRecordUpdateRequest,
    DeductionRecordResponse,
    ExcelImportSummaryResponse,
    AuditLogResponse,
)
from auth import get_current_member, require_bursary_or_admin, require_admin, hash_password

router = APIRouter(prefix="/api/bursary", tags=["Bursary & Audit"])


def compute_deduction_total(rec: DeductionRecord) -> Decimal:
    return (
        rec.ordinary_savings_allocated
        + rec.special_savings_allocated
        + rec.investment_allocated
        + rec.commodity_purchase_deduction
        + rec.muslim_community_allocated
        + rec.loan_repayment_deduction
    )


@router.post("/deductions/stage", response_model=List[DeductionRecordResponse], status_code=status.HTTP_201_CREATED)
def stage_monthly_deductions(
    payload: DeductionBatchUploadRequest,
    db: Session = Depends(get_db),
    officer: Member = Depends(require_bursary_or_admin),
):
    """Stages a monthly payroll deduction batch across all 5 accounts + loan repayment."""
    cycle = payload.cycle_period.strip()
    staged_rows: List[DeductionRecord] = []

    with atomic_transaction(db):
        for item in payload.records:
            existing = (
                db.query(DeductionRecord)
                .filter(DeductionRecord.cycle_period == cycle, DeductionRecord.member_id == item.member_id)
                .first()
            )
            if existing and existing.is_posted:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail=f"Deduction for {item.member_id} in '{cycle}' is already posted. Use PATCH /deductions/{{id}} to edit.",
                )

            member = db.query(Member).filter(Member.id == item.member_id).first()
            if not member:
                raise HTTPException(
                    status_code=status.HTTP_404_NOT_FOUND,
                    detail=f"Staff ID '{item.member_id}' does not exist in the member registry.",
                )

            total = (
                item.ordinary_savings_allocated
                + item.special_savings_allocated
                + item.investment_allocated
                + item.commodity_purchase_deduction
                + item.muslim_community_allocated
                + item.loan_repayment_deduction
            )

            if existing:
                existing.ordinary_savings_allocated = item.ordinary_savings_allocated
                existing.special_savings_allocated = item.special_savings_allocated
                existing.investment_allocated = item.investment_allocated
                existing.commodity_purchase_deduction = item.commodity_purchase_deduction
                existing.muslim_community_allocated = item.muslim_community_allocated
                existing.loan_repayment_deduction = item.loan_repayment_deduction
                existing.calculated_total = total
                existing.reconciliation_status = "Reconciled"
                existing.error_log = None
                existing.uploaded_by = officer.id
                staged_rows.append(existing)
            else:
                record = DeductionRecord(
                    cycle_period=cycle,
                    member_id=item.member_id,
                    ordinary_savings_allocated=item.ordinary_savings_allocated,
                    special_savings_allocated=item.special_savings_allocated,
                    investment_allocated=item.investment_allocated,
                    commodity_purchase_deduction=item.commodity_purchase_deduction,
                    muslim_community_allocated=item.muslim_community_allocated,
                    loan_repayment_deduction=item.loan_repayment_deduction,
                    calculated_total=total,
                    reconciliation_status="Reconciled",
                    is_posted=False,
                    uploaded_by=officer.id,
                )
                db.add(record)
                staged_rows.append(record)

        db.add(AuditLog(
            member_id=officer.id,
            action_type="BURSARY_STAGE",
            description=f"{officer.id} staged {len(staged_rows)} deduction records for cycle '{cycle}'.",
        ))

    for row in staged_rows:
        db.refresh(row)
    return staged_rows


@router.patch("/deductions/{record_id}", response_model=DeductionRecordResponse)
def edit_monthly_deduction_record(
    record_id: int,
    payload: DeductionRecordUpdateRequest,
    db: Session = Depends(get_db),
    officer: Member = Depends(require_bursary_or_admin),
):
    """Edits a member's monthly deduction or account split and safely adjusts ledgers if already posted."""
    rec = db.query(DeductionRecord).filter(DeductionRecord.id == record_id).first()
    if not rec:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Deduction record not found.")

    updates = payload.model_dump(exclude_unset=True, exclude={"edit_reason"})
    if not updates:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="No split fields provided to update.")

    with atomic_transaction(db):
        # Capture old values so we can apply exact deltas if is_posted is True
        old_vals = {
            "ordinary_savings_allocated": rec.ordinary_savings_allocated,
            "special_savings_allocated": rec.special_savings_allocated,
            "investment_allocated": rec.investment_allocated,
            "commodity_purchase_deduction": rec.commodity_purchase_deduction,
            "muslim_community_allocated": rec.muslim_community_allocated,
            "loan_repayment_deduction": rec.loan_repayment_deduction,
        }

        for field, val in updates.items():
            setattr(rec, field, val)

        rec.calculated_total = compute_deduction_total(rec)

        if rec.is_posted:
            savings = db.query(SavingsBalance).filter(SavingsBalance.member_id == rec.member_id).first()
            if not savings:
                raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Savings ledger not found.")

            deltas = {
                "ordinary_savings": rec.ordinary_savings_allocated - old_vals["ordinary_savings_allocated"],
                "special_savings": rec.special_savings_allocated - old_vals["special_savings_allocated"],
                "investment_pool": rec.investment_allocated - old_vals["investment_allocated"],
                "commodity_purchase_balance": rec.commodity_purchase_deduction - old_vals["commodity_purchase_deduction"],
                "muslim_community_balance": rec.muslim_community_allocated - old_vals["muslim_community_allocated"],
            }

            for col, delta in deltas.items():
                new_bal = getattr(savings, col) + delta
                if new_bal < Decimal("0.00"):
                    raise HTTPException(
                        status_code=status.HTTP_400_BAD_REQUEST,
                        detail=f"Edit rejected: resulting {col} balance would be negative ({new_bal}).",
                    )
                setattr(savings, col, new_bal)

            loan_delta = rec.loan_repayment_deduction - old_vals["loan_repayment_deduction"]
            savings.outstanding_loans = max(Decimal("0.00"), savings.outstanding_loans - loan_delta)

        db.add(AuditLog(
            member_id=officer.id,
            action_type="BURSARY_RECORD_EDIT",
            description=(
                f"{officer.id} edited deduction #{rec.id} ({rec.member_id}, {rec.cycle_period}). "
                f"New total: {rec.calculated_total}. Reason: {payload.edit_reason}"
            ),
        ))

    db.refresh(rec)
    return rec


@router.post("/deductions/post/{cycle_period}")
def post_cycle_to_ledgers(
    cycle_period: str,
    db: Session = Depends(get_db),
    officer: Member = Depends(require_bursary_or_admin),
):
    """Posts all unposted reconciled deductions for a cycle into all 5 member ledgers + loan balance."""
    cycle = cycle_period.strip()
    records = (
        db.query(DeductionRecord)
        .filter(
            DeductionRecord.cycle_period == cycle,
            DeductionRecord.is_posted.is_(False),
            DeductionRecord.reconciliation_status == "Reconciled",
        )
        .all()
    )
    if not records:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"No unposted reconciled deductions found for '{cycle}'.",
        )

    with atomic_transaction(db):
        for rec in records:
            savings = db.query(SavingsBalance).filter(SavingsBalance.member_id == rec.member_id).first()
            if not savings:
                raise HTTPException(
                    status_code=status.HTTP_404_NOT_FOUND,
                    detail=f"Savings ledger missing for member {rec.member_id}.",
                )

            savings.ordinary_savings += rec.ordinary_savings_allocated
            savings.special_savings += rec.special_savings_allocated
            savings.investment_pool += rec.investment_allocated
            savings.commodity_purchase_balance += rec.commodity_purchase_deduction
            savings.muslim_community_balance += rec.muslim_community_allocated

            new_loan_balance = savings.outstanding_loans - rec.loan_repayment_deduction
            savings.outstanding_loans = max(Decimal("0.00"), new_loan_balance)

            rec.is_posted = True

        db.add(AuditLog(
            member_id=officer.id,
            action_type="BURSARY_POST",
            description=f"{officer.id} posted {len(records)} deduction records for '{cycle}' to member ledgers.",
        ))

    return {"cycle_period": cycle, "posted_count": len(records), "status": "posted"}


@router.post("/import-excel", response_model=ExcelImportSummaryResponse)
async def bulk_import_members_excel(
    file: UploadFile = File(..., description="Excel (.xlsx) file with member details and 5 account balances"),
    db: Session = Depends(get_db),
    officer: Member = Depends(require_bursary_or_admin),
):
    """
    Bulk-imports members and their 5 account balances from an .xlsx spreadsheet.
    Expected columns (case-insensitive header row):
    staff_id | full_name | email | phone | department | ordinary_savings | special_savings | investment_pool | commodity_purchase | muslim_community | outstanding_loans
    """
    if not file.filename.lower().endswith(".xlsx"):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Only .xlsx Excel files are supported.")

    raw_bytes = await file.read()
    try:
        wb = openpyxl.load_workbook(BytesIO(raw_bytes), data_only=True)
        sheet = wb.active
    except Exception as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=f"Invalid Excel file: {exc}")

    rows = list(sheet.iter_rows(values_only=True))
    if len(rows) < 2:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Excel sheet has no data rows.")

    headers = [str(cell).strip().lower().replace(" ", "_") if cell is not None else "" for cell in rows[0]]
    col_map = {name: idx for idx, name in enumerate(headers) if name}

    if "staff_id" not in col_map or "full_name" not in col_map:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Missing required columns: 'staff_id' and 'full_name'.",
        )

    def parse_decimal(row_vals, key: str) -> Decimal:
        idx = col_map.get(key)
        if idx is None or idx >= len(row_vals) or row_vals[idx] is None or str(row_vals[idx]).strip() == "":
            return Decimal("0.00")
        try:
            return Decimal(str(row_vals[idx]).strip().replace(",", ""))
        except InvalidOperation:
            return Decimal("0.00")

    def parse_str(row_vals, key: str) -> Optional[str]:
        idx = col_map.get(key)
        if idx is None or idx >= len(row_vals) or row_vals[idx] is None:
            return None
        val = str(row_vals[idx]).strip()
        return val if val else None

    created_count = 0
    updated_count = 0
    skipped: List[str] = []

    with atomic_transaction(db):
        for row_num, row_vals in enumerate(rows[1:], start=2):
            raw_id = parse_str(row_vals, "staff_id")
            full_name = parse_str(row_vals, "full_name")
            if not raw_id or not full_name:
                skipped.append(f"Row {row_num}: Missing staff_id or full_name")
                continue

            staff_id = raw_id.upper()
            email = (parse_str(row_vals, "email") or f"{staff_id.lower()}@zimco.org").lower()
            phone = parse_str(row_vals, "phone")
            department = parse_str(row_vals, "department")

            member = db.query(Member).filter(Member.id == staff_id).first()
            if not member:
                member = Member(
                    id=staff_id,
                    full_name=full_name,
                    email=email,
                    phone=phone,
                    department=department,
                    password_hash=hash_password("Zimco@2026"),  # Default initial password for imported members
                    role="Member",
                )
                db.add(member)
                db.flush()
                savings = SavingsBalance(member_id=staff_id)
                db.add(savings)
                created_count += 1
            else:
                if phone:
                    member.phone = phone
                if department:
                    member.department = department
                savings = db.query(SavingsBalance).filter(SavingsBalance.member_id == staff_id).first()
                if not savings:
                    savings = SavingsBalance(member_id=staff_id)
                    db.add(savings)
                updated_count += 1

            savings.ordinary_savings = parse_decimal(row_vals, "ordinary_savings")
            savings.special_savings = parse_decimal(row_vals, "special_savings")
            savings.investment_pool = parse_decimal(row_vals, "investment_pool")
            savings.commodity_purchase_balance = parse_decimal(row_vals, "commodity_purchase")
            savings.muslim_community_balance = parse_decimal(row_vals, "muslim_community")
            savings.outstanding_loans = parse_decimal(row_vals, "outstanding_loans")

        db.add(AuditLog(
            member_id=officer.id,
            action_type="BULK_EXCEL_IMPORT",
            description=f"{officer.id} imported '{file.filename}': {created_count} created, {updated_count} updated.",
        ))

    return ExcelImportSummaryResponse(
        filename=file.filename,
        created_members=created_count,
        updated_balances=updated_count,
        skipped_rows=skipped,
    )


@router.get("/deductions", response_model=List[DeductionRecordResponse])
def list_deduction_records(
    cycle_period: Optional[str] = Query(None, description="Filter by cycle, e.g., November 2026"),
    db: Session = Depends(get_db),
    current_member: Member = Depends(get_current_member),
):
    """Lists deduction records (Members see their own; Staff/Admin see all)."""
    query = db.query(DeductionRecord)
    if current_member.role == "Member":
        query = query.filter(DeductionRecord.member_id == current_member.id)
    if cycle_period:
        query = query.filter(DeductionRecord.cycle_period == cycle_period.strip())
    return query.order_by(DeductionRecord.created_at.desc()).all()



class AuditLogCreateRequest(BaseModel):
    action: str
    staffId: Optional[str] = None
    memberId: Optional[str] = None
    details: str
    portal: Optional[str] = None
    category: Optional[str] = None
    amount: Optional[float] = None
    severity: Optional[str] = None


def _classify_audit_entry(
    log: AuditLog,
    staff_map: Dict[str, Staff],
    member_map: Dict[str, Member],
) -> Dict[str, Any]:
    action_up = (log.action_type or "EVENT").upper()
    desc = log.description or ""
    raw_id = (log.member_id or "").strip().upper()

    # Extract actor ID from member_id or description (e.g., ADM-2026-001, BUR-..., STK-..., ZIM-...)
    actor_id = raw_id
    id_match = re.search(r"\b((?:ADM|BUR|LOA|STK|AUD|STF|ZIM)-\d{4}-\d{2,})\b", f"{raw_id} {desc}".upper())
    if not actor_id and id_match:
        actor_id = id_match.group(1)
    if not actor_id:
        actor_id = "SYSTEM"

    actor_name = actor_id
    actor_role = "System"
    if actor_id in staff_map:
        actor_name = staff_map[actor_id].full_name
        actor_role = staff_map[actor_id].role
    elif actor_id in member_map:
        actor_name = member_map[actor_id].full_name
        actor_role = "Member"
    elif actor_id == "SYSTEM":
        actor_name = "System Process"

    # Infer Portal & Category
    if any(k in action_up for k in ("LOAN", "REPAYMENT")):
        portal, category = "Loans", "loan"
    elif any(k in action_up for k in ("BURSARY", "DEDUCTION", "EXCEL", "SAVINGS", "ADJUST")):
        portal, category = "Bursary", "financial"
    elif any(k in action_up for k in ("STOCK", "COMMODITY", "INVENTORY", "RESTOCK", "SALE")):
        portal, category = "Stock", "stock"
    elif any(k in action_up for k in ("LOGIN", "PASSWORD", "PIN", "AUTH", "STAFF")):
        portal, category = "Auth", "security"
    elif any(k in action_up for k in ("MEMBER", "PROFILE", "NOK")):
        portal, category = "Members", "directory"
    else:
        portal, category = "Auth", "security"

    # Extract Naira amount if present in description (e.g., ₦45,000.00 or NGN 45000)
    amount: Optional[float] = None
    amt_match = re.search(r"(?:₦|NGN\s?)([\d,]+(?:\.\d{1,2})?)", desc)
    if amt_match:
        try:
            amount = float(amt_match.group(1).replace(",", ""))
        except ValueError:
            amount = None

    # Infer Severity
    if any(k in action_up for k in ("FAIL", "REJECT", "SUSPEND", "DELETE", "ERROR", "DENIED")):
        severity = "critical"
    elif any(k in action_up for k in ("OVERRIDE", "WARN", "RESET", "ADJUST", "EDIT")):
        severity = "warning"
    elif any(k in action_up for k in ("POST", "APPROVE", "DISBURSE", "SALE", "RESTOCK", "VERIF")):
        severity = "verified"
    else:
        severity = "info"

    ts_iso = log.created_at.isoformat() if log.created_at else ""
    ts_display = (
        log.created_at.strftime("%d %b %Y, %H:%M:%S")
        if log.created_at
        else "Unknown"
    )

    return {
        "id": f"AUD-{log.id}",
        "timestamp": ts_display,
        "dateISO": ts_iso[:10] if ts_iso else "",
        "actorId": actor_id,
        "actorName": actor_name,
        "actorRole": actor_role,
        "portal": portal,
        "category": category,
        "action": log.action_type,
        "targetEntity": raw_id if raw_id else f"{portal} Record",
        "targetId": raw_id or None,
        "amount": amount,
        "summary": desc,
        "severity": severity,
    }


@router.get("/audit-logs")
def list_audit_logs(
    limit: int = Query(250, ge=1, le=1000),
    db: Session = Depends(get_db),
    current_staff: Staff = Depends(require_auditor_or_admin),
):
    """Returns enriched system security and financial audit logs (Auditor & Admin)."""
    logs = db.query(AuditLog).order_by(AuditLog.created_at.desc()).limit(limit).all()
    staff_map = {s.id.upper(): s for s in db.query(Staff).all()}
    member_map = {m.id.upper(): m for m in db.query(Member).all()}
    return [_classify_audit_entry(item, staff_map, member_map) for item in logs]


@router.post("/audit-logs", status_code=201)
def create_audit_log(
    payload: AuditLogCreateRequest,
    db: Session = Depends(get_db),
):
    """Persists frontend-initiated audit events (e.g., POS sales, restocks) into PostgreSQL."""
    actor = (payload.staffId or payload.memberId or "").strip().upper() or None
    entry = AuditLog(
        member_id=actor,
        action_type=payload.action[:50],
        description=payload.details,
    )
    db.add(entry)
    db.commit()
    db.refresh(entry)
    return {"id": entry.id, "status": "logged"}
