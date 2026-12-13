import os
from datetime import datetime, timedelta, timezone
from typing import Callable

import jwt
from dotenv import load_dotenv
from fastapi import Depends, HTTPException, Request, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from pwdlib import PasswordHash
from sqlalchemy import select
from sqlalchemy.orm import Session

from database import get_db
from models import AuditLog, Member, MemberRole

load_dotenv()

JWT_SECRET_KEY = os.getenv("JWT_SECRET_KEY", "dev-insecure-change-me-in-production")
JWT_ALGORITHM = os.getenv("JWT_ALGORITHM", "HS256")
JWT_EXPIRE_MINUTES = int(os.getenv("JWT_EXPIRE_MINUTES", "10080"))  # Default: 7 days

# Argon2 password hasher via pwdlib[argon2]
password_hasher = PasswordHash.recommended()

bearer_scheme = HTTPBearer(auto_error=True)


def hash_password(password: str) -> str:
    """Hash a plaintext password using Argon2."""
    return password_hasher.hash(password)


def verify_password(plain_password: str, hashed_password: str) -> bool:
    """Verify a plaintext password against a stored Argon2 hash."""
    return password_hasher.verify(plain_password, hashed_password)


def create_access_token(
    member_id: str,
    email: str,
    role: MemberRole,
    expires_delta: timedelta | None = None,
) -> str:
    """Generate a signed JWT access token containing subject, email, and role."""
    now = datetime.now(timezone.utc)
    expire = now + (expires_delta or timedelta(minutes=JWT_EXPIRE_MINUTES))
    payload = {
        "sub": member_id,
        "email": email,
        "role": role.value,
        "iat": int(now.timestamp()),
        "exp": int(expire.timestamp()),
        "type": "access",
    }
    return jwt.encode(payload, JWT_SECRET_KEY, algorithm=JWT_ALGORITHM)


def decode_access_token(token: str) -> dict:
    """Decode and validate a JWT access token."""
    try:
        payload = jwt.decode(token, JWT_SECRET_KEY, algorithms=[JWT_ALGORITHM])
        if payload.get("type") != "access" or not payload.get("sub"):
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid authentication token payload.",
                headers={"WWW-Authenticate": "Bearer"},
            )
        return payload
    except jwt.ExpiredSignatureError as exc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication token has expired.",
            headers={"WWW-Authenticate": "Bearer"},
        ) from exc
    except jwt.InvalidTokenError as exc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Could not validate authentication credentials.",
            headers={"WWW-Authenticate": "Bearer"},
        ) from exc


def get_current_user(
    credentials: HTTPAuthorizationCredentials = Depends(bearer_scheme),
    db: Session = Depends(get_db),
) -> Member:
    """Resolve and validate the currently authenticated active Member from Bearer JWT."""
    payload = decode_access_token(credentials.credentials)
    member_id: str = payload["sub"]

    member = db.execute(select(Member).where(Member.id == member_id)).scalar_one_or_none()
    if member is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Member account no longer exists.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    if not member.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Cooperative account is currently deactivated.",
        )

    return member


def require_roles(*allowed_roles: MemberRole) -> Callable[[Member], Member]:
    """Dependency factory enforcing role-based access control (RBAC)."""

    def role_checker(current_user: Member = Depends(get_current_user)) -> Member:
        if current_user.role not in allowed_roles:
            allowed_names = ", ".join(r.value for r in allowed_roles)
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"Insufficient permissions. Required role(s): {allowed_names}.",
            )
        return current_user

    return role_checker


require_admin = require_roles(MemberRole.ADMIN)
require_bursary_or_admin = require_roles(MemberRole.BURSARY_OFFICER, MemberRole.ADMIN)
require_loan_officer_or_admin = require_roles(MemberRole.LOAN_OFFICER, MemberRole.ADMIN)
require_staff = require_roles(
    MemberRole.BURSARY_OFFICER,
    MemberRole.LOAN_OFFICER,
    MemberRole.ADMIN,
)


def record_audit_log(
    db: Session,
    action_type: str,
    description: str,
    member_id: str | None = None,
    request: Request | None = None,
) -> AuditLog:
    """Append an AuditLog entry inside the caller's active database transaction."""
    ip_address = request.client.host if request and request.client else None
    user_agent = request.headers.get("user-agent") if request else None
    entry = AuditLog(
        member_id=member_id,
        action_type=action_type,
        description=description,
        ip_address=ip_address,
        user_agent=user_agent,
    )
    db.add(entry)
    return entry
