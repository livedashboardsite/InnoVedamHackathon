"""Cryptographic helpers for bcrypt password hashing, JWT tokens, and codes."""

from __future__ import annotations

import hashlib
import secrets
from datetime import datetime, timedelta, timezone
from typing import Any, Dict, Tuple

import bcrypt
import jwt

from ..config import Settings

_INVITE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"


def hash_password(password: str) -> str:
    """Hash a plain-text password with bcrypt."""
    salt = bcrypt.gensalt(rounds=12)
    hashed = bcrypt.hashpw(password.encode("utf-8"), salt)
    return hashed.decode("utf-8")


def verify_password(password: str, password_hash: str) -> bool:
    """Verify a plain-text password against a stored bcrypt hash."""
    if not password or not password_hash:
        return False
    try:
        return bcrypt.checkpw(password.encode("utf-8"), password_hash.encode("utf-8"))
    except ValueError:
        return False


def create_access_token(
    user_id: str,
    organization_id: str,
    role: str,
    settings: Settings,
    remember_me: bool = False,
) -> Tuple[str, int]:
    """Generate a signed JWT access token and return (token, expires_in_seconds)."""
    now = datetime.now(timezone.utc)
    if remember_me:
        delta = timedelta(days=settings.jwt_remember_me_expire_days)
    else:
        delta = timedelta(minutes=settings.jwt_access_token_expire_minutes)

    expires_at = now + delta
    payload: Dict[str, Any] = {
        "sub": user_id,
        "org_id": organization_id,
        "role": role,
        "type": "access",
        "iat": int(now.timestamp()),
        "exp": int(expires_at.timestamp()),
    }
    token = jwt.encode(
        payload,
        settings.jwt_secret_key,
        algorithm=settings.jwt_algorithm,
    )
    return token, int(delta.total_seconds())


def decode_access_token(token: str, settings: Settings) -> Dict[str, Any]:
    """Decode and validate a JWT access token, raising jwt.PyJWTError on failure."""
    payload = jwt.decode(
        token,
        settings.jwt_secret_key,
        algorithms=[settings.jwt_algorithm],
        options={"require": ["sub", "org_id", "role", "exp"]},
    )
    if payload.get("type") != "access":
        raise jwt.InvalidTokenError("Invalid token type.")
    return payload


def generate_invitation_code() -> str:
    """Generate a readable, cryptographically random invitation code."""
    part1 = "".join(secrets.choice(_INVITE_ALPHABET) for _ in range(4))
    part2 = "".join(secrets.choice(_INVITE_ALPHABET) for _ in range(4))
    return f"INV-{part1}-{part2}"


def generate_reset_token() -> Tuple[str, str]:
    """Generate a URL-safe password reset token and its SHA-256 digest."""
    raw = secrets.token_urlsafe(32)
    digest = hash_reset_token(raw)
    return raw, digest


def hash_reset_token(raw_token: str) -> str:
    """Hash a raw password reset token for safe database lookup."""
    return hashlib.sha256(raw_token.encode("utf-8")).hexdigest()
