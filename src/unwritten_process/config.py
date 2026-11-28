"""Application settings loaded from environment variables."""

from __future__ import annotations

import os
from dataclasses import dataclass
from typing import List

from dotenv import load_dotenv

load_dotenv()


@dataclass(frozen=True)
class Settings:
    """Runtime configuration for API, MongoDB, and JWT authentication."""

    app_env: str
    mongodb_uri: str
    mongodb_db_name: str
    jwt_secret_key: str
    jwt_algorithm: str
    jwt_access_token_expire_minutes: int
    jwt_remember_me_expire_days: int
    cors_origins: List[str]


def get_settings() -> Settings:
    """Load and validate required runtime settings from environment variables."""
    jwt_secret = os.getenv("JWT_SECRET_KEY", "").strip()
    if not jwt_secret:
        raise RuntimeError(
            "JWT_SECRET_KEY environment variable is required. "
            "Set it in your environment or .env file (see .env.example)."
        )

    cors_raw = os.getenv(
        "CORS_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173"
    )
    cors_origins = [origin.strip() for origin in cors_raw.split(",") if origin.strip()]

    return Settings(
        app_env=os.getenv("APP_ENV", "development").strip().lower(),
        mongodb_uri=os.getenv("MONGODB_URI", "mongodb://127.0.0.1:27017").strip(),
        mongodb_db_name=os.getenv("MONGODB_DB_NAME", "InnoVedamHackathon").strip(),
        jwt_secret_key=jwt_secret,
        jwt_algorithm=os.getenv("JWT_ALGORITHM", "HS256").strip(),
        jwt_access_token_expire_minutes=int(
            os.getenv("JWT_ACCESS_TOKEN_EXPIRE_MINUTES", "2880")
        ),
        jwt_remember_me_expire_days=int(
            os.getenv("JWT_REMEMBER_ME_EXPIRE_DAYS", "14")
        ),
        cors_origins=cors_origins,
    )
