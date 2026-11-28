"""Phase H: Backend tests for Live Organization Process Intelligence integration."""

from __future__ import annotations

from typing import Iterator

import mongomock
import pytest
from fastapi.testclient import TestClient

from unwritten_process.api import create_app
from unwritten_process.config import Settings
from unwritten_process.events import EventLogger


@pytest.fixture()
def test_settings() -> Settings:
    return Settings(
        app_env="development",
        mongodb_uri="mongodb://localhost:27017",
        mongodb_db_name="unwritten_process_phase_h_test",
        jwt_secret_key="test-secret-key-at-least-32-bytes-long-for-hs256",
        jwt_algorithm="HS256",
        jwt_access_token_expire_minutes=60,
        jwt_remember_me_expire_days=14,
        cors_origins=["http://localhost:5173"],
    )


@pytest.fixture()
def db_and_client(test_settings: Settings) -> Iterator[tuple]:
    mc = mongomock.MongoClient()
    db = mc["unwritten_process_phase_h_test"]
    app = create_app(db=db, settings=test_settings)
    with TestClient(app) as c:
        yield db, c
    mc.close()


def _create_org_admin(client: TestClient, email: str, org_name: str) -> dict:
    return client.post(
        "/api/auth/signup/create-organization",
        json={
            "full_name": "Phase H Admin",
            "email": email,
            "password": "Password123",
            "confirm_password": "Password123",
            "organization_name": org_name,
            "industry": "Tech",
            "organization_size": "51-200",
        },
    ).json()


def test_live_available_processes_discovery_and_org_isolation(
    db_and_client: tuple,
) -> None:
    db, client = db_and_client
    org_a = _create_org_admin(client, "a@phaseh.io", "PhaseH Org A")
    org_b = _create_org_admin(client, "b@phaseh.io", "PhaseH Org B")

    logger = EventLogger(db)
    logger.log_event(
        organization_id=org_a["organization"]["id"],
        case_id="IT-1",
        process_id="it_support",
        process_name="IT Support",
        activity="IT_TICKET_CREATED",
        resource="Alice",
        actor_user_id=org_a["user"]["id"],
        department="IT",
    )
    logger.log_event(
        organization_id=org_a["organization"]["id"],
        case_id="LV-1",
        process_id="leave_mgmt",
        process_name="Leave Management",
        activity="LEAVE_APPLIED",
        resource="Alice",
        actor_user_id=org_a["user"]["id"],
        department="HR",
    )
    logger.log_event(
        organization_id=org_b["organization"]["id"],
        case_id="ORG-B-1",
        process_id="secret_proc",
        process_name="Secret Org B Process",
        activity="SECRET_STEP",
        resource="Bob",
        actor_user_id=org_b["user"]["id"],
        department="Ops",
    )

    headers_a = {"Authorization": f"Bearer {org_a['access_token']}"}
    res_a = client.post("/api/process-intelligence/analyze/live", headers=headers_a, json={})
    assert res_a.status_code == 200, res_a.text
    body_a = res_a.json()
    assert body_a["organization_id"] == org_a["organization"]["id"]
    assert body_a["available_processes"] == ["IT Support", "Leave Management"]
    assert "Secret Org B Process" not in body_a["available_processes"]
    assert body_a["sop_available"] is False
    assert body_a["deviations"] == []

    # Arbitrary organization_id in request body must be rejected (extra="forbid")
    forbid_res = client.post(
        "/api/process-intelligence/analyze/live",
        headers=headers_a,
        json={"organization_id": org_b["organization"]["id"]},
    )
    assert forbid_res.status_code == 422


def test_live_analyze_rejects_employee_role(db_and_client: tuple) -> None:
    _, client = db_and_client
    org = _create_org_admin(client, "admin@empcheck.io", "EmpCheck Org")
    admin_headers = {"Authorization": f"Bearer {org['access_token']}"}
    inv = client.post(
        "/api/auth/invitations",
        headers=admin_headers,
        json={"role": "employee", "max_uses": 1, "expires_in_days": 7},
    ).json()
    emp = client.post(
        "/api/auth/signup/join-organization",
        json={
            "full_name": "Emp User",
            "email": "emp@empcheck.io",
            "password": "Password123",
            "confirm_password": "Password123",
            "invitation_code": inv["code"],
        },
    ).json()

    emp_headers = {"Authorization": f"Bearer {emp['access_token']}"}
    res = client.post("/api/process-intelligence/analyze/live", headers=emp_headers, json={})
    assert res.status_code == 403
