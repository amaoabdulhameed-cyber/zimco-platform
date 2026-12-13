import secrets
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, Request, status
from sqlalchemy import or_, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from auth import (
    create_access_token,
    get_current_user,
    hash_password,
    record_audit_log,
    verify_password,
)
from database import atomic_transaction, get_db
from models import Member, MemberRole, SavingsBalance
from schemas import (
    LoginRequest,
    MemberRegisterRequest,
    MemberSummary,
    PasswordChangeRequest,
    TokenResponse,
)

router = APIRouter(prefix="/api/auth", tags=["Authentication"])


def _generate_unique_staff_id(db: Session) -> str:
    year = datetime.now(timezone.utc).year
    for _ in range(25):
        suffix = secrets.randbelow(900) + 100  # 100 - 999
        candidate = f"ZIM-{year}-{suffix}"
        exists = db.execute(select(Member.id).where(Member.id == candidate)).scalar_one_or_none()
        if exists is None:
            return candidate
    raise HTTPException(
        status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
        detail="Unable to allocate a unique cooperative Staff ID. Please retry.",
    )


@router.post("/register", response_model=TokenResponse, status_code=status.HTTP_201_CREATED)
def register_member(
    payload: MemberRegisterRequest,
    request: Request,
    db: Session = Depends(get_db),
) -> TokenResponse:
    """Register a new cooperative member and initialize their savings ledger atomically."""
    normalized_email = payload.email.lower().strip()

    existing_email = db.execute(
        select(Member.id).where(Member.email == normalized_email)
    ).scalar_one_or_none()
    if existing_email is not None:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Email address is already associated with a member account.",
        )

    if payload.auto_generate_id or not payload.staff_id:
        assigned_id = _generate_unique_staff_id(db)
    else:
        assigned_id = payload.staff_id
        existing_id = db.execute(
            select(Member.id).where(Member.id == assigned_id)
        ).scalar_one_or_none()
        if existing_id is not None:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="A member with this Staff ID already exists.",
            )

    password_hash = hash_password(payload.password)

    try:
        with atomic_transaction(db):
            new_member = Member(
                id=assigned_id,
                full_name=payload.full_name.strip(),
                email=normalized_email,
                phone=payload.phone.strip(),
                dob=payload.dob,
                department=payload.department.strip(),
                password_hash=password_hash,
                role=MemberRole.MEMBER,
                is_active=True,
            )
            db.add(new_member)
            db.flush()

            initial_balance = SavingsBalance(
                member_id=assigned_id,
                ordinary=payload.ordinary,
                special=payload.special,
                investment=payload.investment,
            )
            db.add(initial_balance)

            record_audit_log(
                db=db,
                action_type="AUTH_REGISTER",
                description=f"Member registered via portal. Assigned ID: {assigned_id}",
                member_id=assigned_id,
                request=request,
            )
    except IntegrityError as exc:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Duplicate email or Staff ID detected during registration.",
        ) from exc

    access_token = create_access_token(
        member_id=new_member.id,
        email=new_member.email,
        role=new_member.role,
    )

    return TokenResponse(
        message="Cooperative member registration completed successfully.",
        access_token=access_token,
        member=MemberSummary.model_validate(new_member),
    )


@router.post("/login", response_model=TokenResponse)
def login_member(
    payload: LoginRequest,
    request: Request,
    db: Session = Depends(get_db),
) -> TokenResponse:
    """Authenticate a member or officer using Staff ID or email and Argon2 password."""
    identifier = payload.credential.strip()

    member = db.execute(
        select(Member).where(
            or_(Member.id == identifier.upper(), Member.email == identifier.lower())
        )
    ).scalar_one_or_none()

    if member is None or not verify_password(payload.password, member.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid cooperative credentials.",
        )

    if not member.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="This cooperative account is currently deactivated.",
        )

    with atomic_transaction(db):
        record_audit_log(
            db=db,
            action_type="AUTH_LOGIN",
            description=f"Member {member.id} ({member.role.value}) signed in.",
            member_id=member.id,
            request=request,
        )

    access_token = create_access_token(
        member_id=member.id,
        email=member.email,
        role=member.role,
    )

    return TokenResponse(
        message="Portal authentication successful.",
        access_token=access_token,
        member=MemberSummary.model_validate(member),
    )


@router.get("/me", response_model=MemberSummary)
def get_authenticated_me(current_user: Member = Depends(get_current_user)) -> MemberSummary:
    """Return summary metadata for the currently authenticated member."""
    return MemberSummary.model_validate(current_user)


@router.post("/change-password", status_code=status.HTTP_200_OK)
def change_password(
    payload: PasswordChangeRequest,
    request: Request,
    current_user: Member = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict[str, str]:
    """Update the authenticated user's password after verifying their current Argon2 hash."""
    if not verify_password(payload.current_password, current_user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Current password is incorrect.",
        )

    with atomic_transaction(db):
        locked_member = db.execute(
            select(Member).where(Member.id == current_user.id).with_for_update()
        ).scalar_one()
        locked_member.password_hash = hash_password(payload.new_password)

        record_audit_log(
            db=db,
            action_type="AUTH_PASSWORD_CHANGE",
            description=f"Member {current_user.id} updated their account password.",
            member_id=current_user.id,
            request=request,
        )

    return {"message": "Password updated successfully."}
