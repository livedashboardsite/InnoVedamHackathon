"""FastAPI application entrypoint for InnoVedam - The Unwritten Process.

Run locally with:
`PYTHONPATH=src uvicorn unwritten_process.api:app --reload`
"""

from __future__ import annotations

from contextlib import asynccontextmanager
from pathlib import Path
from typing import Any, AsyncIterator, Dict, Optional

from .pipeline import analyze_logs

try:
    from fastapi import FastAPI, HTTPException, Request, status
    from fastapi.middleware.cors import CORSMiddleware
    from fastapi.responses import JSONResponse
    from pymongo.database import Database
    from pymongo.errors import PyMongoError

    from .auth import auth_router, dashboard_router
    from .config import Settings, get_settings
    from .db import DatabaseManager
    from .hr import hr_router
    from .it import it_router
    from .process_intelligence import pi_router
except ImportError:  # pragma: no cover - optional dependency for stdlib-only core
    FastAPI = None  # type: ignore
    HTTPException = Exception  # type: ignore
    Request = Any  # type: ignore
    status = None  # type: ignore
    CORSMiddleware = None  # type: ignore
    Database = Any  # type: ignore
    PyMongoError = Exception  # type: ignore
    auth_router = None  # type: ignore
    dashboard_router = None  # type: ignore
    Settings = Any  # type: ignore
    get_settings = None  # type: ignore
    DatabaseManager = None  # type: ignore


def create_app(
    db: Optional[Any] = None,
    settings: Optional[Any] = None,
    upload_root: Optional[Path] = None,
) -> Any:
    """Create and configure the FastAPI application instance."""
    if FastAPI is None:
        raise RuntimeError(
            "FastAPI is not installed. Install API dependencies with: "
            "pip install -r requirements.txt"
        )

    @asynccontextmanager
    async def lifespan(app_instance: FastAPI) -> AsyncIterator[None]:
        resolved_settings = settings or get_settings()
        app_instance.state.settings = resolved_settings
        if upload_root is not None:
            app_instance.state.upload_root = upload_root

        if db is not None:
            DatabaseManager.ensure_indexes(db)
            app_instance.state.db = db
            app_instance.state.db_manager = None
            yield
            return

        db_manager = DatabaseManager(resolved_settings)
        app_instance.state.db_manager = db_manager
        app_instance.state.db = db_manager.connect()
        try:
            yield
        finally:
            db_manager.close()

    resolved_cors = ["http://localhost:5173", "http://127.0.0.1:5173"]
    if settings is not None:
        resolved_cors = settings.cors_origins
    else:
        try:
            resolved_cors = get_settings().cors_origins
        except RuntimeError:
            pass

    app = FastAPI(
        title="InnoVedam - The Unwritten Process API",
        version="0.2.0",
        lifespan=lifespan,
    )

    app.add_middleware(
        CORSMiddleware,
        allow_origins=resolved_cors,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    @app.exception_handler(PyMongoError)
    def handle_pymongo_error(_request: Request, _exc: PyMongoError) -> JSONResponse:
        return JSONResponse(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            content={
                "detail": "Database is temporarily unavailable. Please verify MongoDB connectivity and retry."
            },
        )

    @app.get("/health")
    def health() -> Dict[str, str]:
        return {"status": "ok"}

    @app.get("/health/db")
    @app.get("/api/health/db")
    def database_health(request: Request) -> Dict[str, Any]:
        """Verify live MongoDB connectivity and return active database status."""
        active_db = getattr(request.app.state, "db", None)
        if active_db is None:
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail="Database connection has not been initialized.",
            )
        try:
            active_db.command("ping")
        except PyMongoError as exc:
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail=f"MongoDB ping failed: {exc}",
            ) from exc

        return {
            "status": "ok",
            "connected": True,
            "database": active_db.name,
        }

    @app.get("/analyze/sample")
    def analyze_sample(domain: str = "client_delivery") -> Dict[str, Any]:
        events_path = Path("data/sample") / f"{domain}_sample.csv"
        sop_path = Path("data/sops") / f"{domain}.json"
        if not events_path.exists() or not sop_path.exists():
            raise HTTPException(status_code=404, detail=f"Sample or SOP missing for {domain}")
        return analyze_logs(events_path, sop_path).to_dict()

    app.include_router(auth_router)
    app.include_router(dashboard_router)
    app.include_router(hr_router)
    app.include_router(it_router)
    app.include_router(pi_router)

    return app


app = create_app() if FastAPI is not None else None
