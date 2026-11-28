"""Minimal API starter for connecting a frontend dashboard.

Install optional dependencies (`pip install fastapi uvicorn python-multipart`)
and run: `PYTHONPATH=src uvicorn unwritten_process.api:app --reload`
"""

from pathlib import Path
from typing import Any, Dict

from .pipeline import analyze_logs

try:
    from fastapi import FastAPI, HTTPException
except ImportError:  # pragma: no cover - optional dependency for skeleton
    FastAPI = None  # type: ignore
    HTTPException = Exception  # type: ignore


def create_app() -> Any:
    if FastAPI is None:
        raise RuntimeError(
            "FastAPI is not installed. Install optional API dependencies with: "
            "pip install fastapi uvicorn"
        )

    app = FastAPI(title="The Unwritten Process API", version="0.1.0")

    @app.get("/health")
    def health() -> Dict[str, str]:
        return {"status": "ok"}

    @app.get("/analyze/sample")
    def analyze_sample(domain: str = "client_delivery") -> Dict[str, Any]:
        events_path = Path("data/sample") / f"{domain}_sample.csv"
        sop_path = Path("data/sops") / f"{domain}.json"
        if not events_path.exists() or not sop_path.exists():
            raise HTTPException(status_code=404, detail=f"Sample or SOP missing for {domain}")
        return analyze_logs(events_path, sop_path).to_dict()

    return app


app = create_app() if FastAPI is not None else None
