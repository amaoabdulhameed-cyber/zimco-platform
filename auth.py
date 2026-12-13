import os
from datetime import datetime, timedelta, timezone
from typing import Optional, Union
import jwt
from fastapi import Depends, HTTPException, status
from fastapi.security import OAuth2PasswordBearer
from passlib.context import CryptContext
from sqlalchemy.orm import Session
from dotenv import load_dotenv

from database import get_db
from models import Member, Staff

load_dotenv()

SECRET_KEY = os.getenv("JWT_SECRET_KEY") or os.getenv("JWT_SECRET") or "change-this-in-production"
ALGORITHM = os.getenv("JWT_ALGORITHM", "HS256")
ACCESS_TOKEN_EXPIRE_MINUTES = int(os.getenv("ACCESS_TOKEN_EXPIRE_MINUTES", "480"))

pwd_context = CryptContext(schemes=["bcrypt", "pbkdf2_sha256", "argon2"], deprecated="auto")
oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/api/auth/login")


def hash_password(plain_password: str) -> str:
    return pwd_context.hash(plain_password)


def verify_password(plain_password: str, hashed_password: str) -> bool:
    return pwd_context.verify(plain_password, hashed_password)


def create_access_token(
    subject_id: str,
    role: str,
    account_type: str = "member",
    expires_delta: Optional[timedelta] = None,
) -> str:
    expire = datetime.now(timezone.utc) + (expires_delta or timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES))
    payload = {
        "sub": subject_id,
        "role": role,
        "account_type": account_type,
        "exp": expire,
    }
    return jwt.encode(payload, SECRET_KEY, algorithm=ALGORITHM)


def get_current_principal(
    token: str = Depends(oauth2_scheme),
    db: Session = Depends(get_db),
) -> Union[Member, Staff]:
    """Resolves either an authenticated Staff officer or an authenticated Member from the JWT."""
    credentials_exception = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Could not validate authentication credentials.",
        headers={"WWW-Authenticate": "Bearer"},
    )
    try:
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        subject_id: Optional[str] = payload.get("sub")
        account_type: str = payload.get("account_type", "member")
        if subject_id is None:
            raise credentials_exception
    except jwt.PyJWTError:
        raise credentials_exception

    if account_type == "staff":
        staff = db.query(Staff).filter(Staff.id == subject_id).first()
        if staff is None or not staff.is_active:
            raise credentials_exception
        return staff

    member = db.query(Member).filter(Member.id == subject_id).first()
    if member is None or not member.is_active:
        raise credentials_exception
    return member


def get_current_member(
    principal: Union[Member, Staff] = Depends(get_current_principal),
) -> Union[Member, Staff]:
    return principal


def get_current_staff(
    token: str = Depends(oauth2_scheme),
    db: Session = Depends(get_db),
) -> Staff:
    """Strictly requires a valid Staff JWT token."""
    principal = get_current_principal(token=token, db=db)
    if not isinstance(principal, Staff):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Staff credentials required for this portal.",
        )
    return principal


def require_roles(*allowed_roles: str):
    """Enforces staff role-based access control (Admin always has global access)."""
    normalized_allowed = {r.lower() for r in allowed_roles}

    def role_checker(staff: Staff = Depends(get_current_staff)) -> Staff:
        role_low = staff.role.lower()
        if role_low == "admin" or role_low in normalized_allowed:
            return staff
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=f"Access denied. Required role(s): {', '.join(allowed_roles)}.",
        )

    return role_checker

require_admin = require_roles("Admin")
require_data_admin_or_admin = require_roles("Admin", "DataAdmin")
require_bursary_or_admin = require_roles("Admin", "Bursary", "DataAdmin")
require_loan_officer_or_admin = require_roles("Admin", "LoanOfficer", "Auditor")
require_stock_or_admin = require_roles("Admin", "StockManager")
require_auditor_or_admin = require_roles("Admin", "Auditor")

