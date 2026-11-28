"""Phase G: Final Product Readiness error handling and end-to-end API tests."""

from __future__ import annotations

import io
from pathlib import Path
from typing import Iterator

import mongomock
import pytest
from fastapi.testclient import TestClient

from test_ps03_datasets import _build_minimal_xlsx
from unwritten_process.api import create_app
from unwritten_process.config import Settings


@pytest.fixture()
def test_settings() -> Settings:
    return Settings(
        app_env="development",
        mongodb_uri="mongodb://localhost:27017",
        mongodb_db_name="unwritten_process_readiness_test",
        jwt_secret_key="test-secret-key-at-least-32-bytes-long-for-hs256",
        jwt_algorithm="HS256",
        jwt_access_token_expire_minutes=60,
        jwt_remember_me_expire_days=14,
        cors_origins=["http://localhost:5173"],
    )


@pytest.fixture()
def client(test_settings: Settings) -> Iterator[TestClient]:
    mc = mongomock.MongoClient()
    app = create_app(db=mc["unwritten_process_readiness_test"], settings=test_settings)
    with TestClient(app) as c:
        yield c
    mc.close()


def _admin_headers(client: TestClient) -> dict:
    admin = client.post(
        "/api/auth/signup/create-organization",
        json={
            "full_name": "Readiness Admin",
            "email": "ready@org.io",
            "password": "Password123",
            "confirm_password": "Password123",
            "organization_name": "Readiness Org",
            "industry": "Tech",
            "organization_size": "51-200",
        },
    ).json()
    return {"Authorization": f"Bearer {admin['access_token']}"}


def test_analyze_rejects_corrupted_empty_and_invalid_workbooks(
    client: TestClient, tmp_path: Path
) -> None:
    headers = _admin_headers(client)

    # 1. Unauthenticated -> 401
    unauth = client.post(
        "/api/process-intelligence/datasets/analyze",
        files={"file": ("test.xlsx", io.BytesIO(b"abc"), "application/octet-stream")},
    )
    assert unauth.status_code == 401

    # 2. Invalid file extension -> 400
    bad_ext = client.post(
        "/api/process-intelligence/datasets/analyze",
        headers=headers,
        files={"file": ("notes.txt", io.BytesIO(b"hello"), "text/plain")},
    )
    assert bad_ext.status_code == 400
    assert ".xlsx" in bad_ext.json()["detail"]

    # 3. Empty 0-byte .xlsx -> 400
    empty_file = client.post(
        "/api/process-intelligence/datasets/analyze",
        headers=headers,
        files={
            "file": (
                "empty.xlsx",
                io.BytesIO(b""),
                "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
            )
        },
    )
    assert empty_file.status_code == 400
    assert "empty" in empty_file.json()["detail"].lower()

    # 4. Corrupted .xlsx bytes -> 400 (never 500)
    corrupted = client.post(
        "/api/process-intelligence/datasets/analyze",
        headers=headers,
        files={
            "file": (
                "corrupted.xlsx",
                io.BytesIO(b"not-a-valid-zip-excel-file"),
                "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
            )
        },
    )
    assert corrupted.status_code == 400
    assert "corrupted" in corrupted.json()["detail"].lower()

    # 5. Missing required Event_Log sheet -> 400
    missing_sheet_wb = tmp_path / "missing_sheet.xlsx"
    _build_minimal_xlsx(
        missing_sheet_wb,
        {
            "Readme": [["note"], ["Missing Event_Log"]],
            "Cases": [["case_id", "status"]],
        },
    )
    with missing_sheet_wb.open("rb") as fh:
        missing_res = client.post(
            "/api/process-intelligence/datasets/analyze",
            headers=headers,
            files={
                "file": (
                    "missing_sheet.xlsx",
                    fh,
                    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
                )
            },
        )
    assert missing_res.status_code == 400
