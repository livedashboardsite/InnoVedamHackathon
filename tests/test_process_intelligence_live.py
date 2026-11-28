"""Tests for live MongoDB Process Intelligence analysis (`POST /api/process-intelligence/analyze/live`)."""

from __future__ import annotations

from datetime import datetime, timedelta, timezone
from typing import Iterator

import mongomock
import pytest
from fastapi.testclient import TestClient

from unwritten_process.api import create_app
from unwritten_process.config import Settings


@pytest.fixture()
def test_settings() -> Settings:
    return Settings(
        app_env="development",
        mongodb_uri="mongodb://localhost:27017",
        mongodb_db_name="unwritten_process_pi_test",
        jwt_secret_key="test-secret-key-at-least-32-bytes-long-for-hs256",
        jwt_algorithm="HS256",
        jwt_access_token_expire_minutes=60,
        jwt_remember_me_expire_days=14,
        cors_origins=["http://localhost:5173"],
    )


@pytest.fixture()
def mock_db() -> Iterator[mongomock.Database]:
    client = mongomock.MongoClient()
    yield client["unwritten_process_pi_test"]
    client.close()


@pytest.fixture()
def client(
    mock_db: mongomock.Database, test_settings: Settings
) -> Iterator[TestClient]:
    app = create_app(db=mock_db, settings=test_settings)
    with TestClient(app) as test_client:
        yield test_client


def _create_org_and_users(client: TestClient, suffix: str) -> dict:
    admin = client.post(
        "/api/auth/signup/create-organization",
        json={
            "full_name": f"Admin {suffix}",
            "email": f"admin_{suffix}@pi.io",
            "password": "Password123",
            "confirm_password": "Password123",
            "organization_name": f"PI Org {suffix}",
            "industry": "Technology",
            "organization_size": "51-200",
        },
    ).json()
    admin_h = {"Authorization": f"Bearer {admin['access_token']}"}

    inv_emp = client.post(
        "/api/auth/invitations",
        headers=admin_h,
        json={"role": "employee", "invited_email": f"emp_{suffix}@pi.io"},
    ).json()
    emp = client.post(
        "/api/auth/signup/join-organization",
        json={
            "full_name": f"Emp {suffix}",
            "email": f"emp_{suffix}@pi.io",
            "password": "Password123",
            "confirm_password": "Password123",
            "invitation_code": inv_emp["code"],
        },
    ).json()

    return {
        "org_id": admin["organization"]["id"],
        "admin_headers": admin_h,
        "emp_headers": {"Authorization": f"Bearer {emp['access_token']}"},
    }


def test_live_analysis_empty_logs(client: TestClient) -> None:
    admin = client.post(
        "/api/auth/signup/create-organization",
        json={
            "full_name": "Admin Empty",
            "email": "admin_empty_pi@pi.io",
            "password": "Password123",
            "confirm_password": "Password123",
            "organization_name": "PI Empty",
            "industry": "Technology",
            "organization_size": "51-200",
        },
    ).json()
    res = client.post(
        "/api/process-intelligence/analyze/live",
        headers={"Authorization": f"Bearer {admin['access_token']}"},
        json={},
    )
    assert res.status_code == 200, res.text
    body = res.json()
    assert body["organization_id"] == admin["organization"]["id"]
    assert body["total_cases"] == 0
    assert body["total_events"] == 0
    assert body["processing_time_supported"] is False
    assert body["deviations"] == []


def test_live_analysis_shuffled_multiple_cases_and_conformance(
    client: TestClient, mock_db: mongomock.Database
) -> None:
    org = _create_org_and_users(client, "multi")
    org_id = org["org_id"]
    base = datetime(2026, 11, 1, 9, 0, 0, tzinfo=timezone.utc)

    # Insert shuffled events for 2 cases into MongoDB event_logs
    shuffled_docs = [
        # Case 2 (inserted first, out of order, with repeat approval & missing control)
        {
            "_id": "e5",
            "organization_id": org_id,
            "case_id": "CASE-B",
            "process_id": "proc",
            "process_name": "Leave Management",
            "activity": "Approval",
            "timestamp": base + timedelta(minutes=180),
            "resource": "hr@pi.io",
            "actor_user_id": "u2",
            "department": "HR",
            "metadata": {"duration_minutes": 15},
        },
        {
            "_id": "e4",
            "organization_id": org_id,
            "case_id": "CASE-B",
            "process_id": "proc",
            "process_name": "Leave Management",
            "activity": "Approval",
            "timestamp": base + timedelta(minutes=20),
            "resource": "hr@pi.io",
            "actor_user_id": "u2",
            "department": "HR",
            "metadata": {"duration_minutes": 10},
        },
        {
            "_id": "e3",
            "organization_id": org_id,
            "case_id": "CASE-B",
            "process_id": "proc",
            "process_name": "Leave Management",
            "activity": "Submit",
            "timestamp": base,
            "resource": "emp@pi.io",
            "actor_user_id": "u1",
            "department": "HR",
            "metadata": {"duration_minutes": 5},
        },
        # Case 1 (standard path, shuffled order)
        {
            "_id": "e2",
            "organization_id": org_id,
            "case_id": "CASE-A",
            "process_id": "proc",
            "process_name": "Leave Management",
            "activity": "Notify",
            "timestamp": base + timedelta(minutes=60),
            "resource": "sys",
            "actor_user_id": "u2",
            "department": "HR",
            "metadata": {"duration_minutes": 5},
        },
        {
            "_id": "e1",
            "organization_id": org_id,
            "case_id": "CASE-A",
            "process_id": "proc",
            "process_name": "Leave Management",
            "activity": "Approval",
            "timestamp": base + timedelta(minutes=30),
            "resource": "hr@pi.io",
            "actor_user_id": "u2",
            "department": "HR",
            "metadata": {"duration_minutes": 10},
        },
        {
            "_id": "e0",
            "organization_id": org_id,
            "case_id": "CASE-A",
            "process_id": "proc",
            "process_name": "Leave Management",
            "activity": "Submit",
            "timestamp": base,
            "resource": "emp@pi.io",
            "actor_user_id": "u1",
            "department": "HR",
            "metadata": {"duration_minutes": 5},
        },
    ]
    mock_db["event_logs"].insert_many(shuffled_docs)

    res = client.post(
        "/api/process-intelligence/analyze/live",
        headers=org["admin_headers"],
        json={
            "process_name": "Leave Management",
            "start_date": "2026-11-01",
            "end_date": "2026-11-01",
            "sop": {
                "standard_path": ["Submit", "Approval", "Notify"],
                "mandatory_controls": ["Approval"],
                "approval_activities": ["Approval"],
                "terminal_activities": ["Notify"],
                "queue_delay_threshold_minutes": 120,
            },
        },
    )
    assert res.status_code == 200, res.text
    body = res.json()
    assert body["total_cases"] == 2
    assert body["total_events"] == 6
    assert body["sop_available"] is True
    assert body["processing_time_supported"] is True
    assert body["activity_frequencies"]["Approval"] == 3
    assert body["directly_follows_graph"]["Submit -> Approval"] == 2

    by_case = {c["case_id"]: c for c in body["cases"]}
    assert by_case["CASE-A"]["ordered_path"] == ["Submit", "Approval", "Notify"]
    assert by_case["CASE-B"]["ordered_path"] == ["Submit", "Approval", "Approval"]

    assert any(r["activity"] == "Approval" for r in body["repeated_activities"])
    assert len(body["waiting_time_metrics"]) >= 1
    assert len(body["processing_time_metrics"]) >= 1
    assert len(body["deviations"]) == 2
    assert len(body["recommendations"]) >= 1
    assert "CASE-B" in body["supporting_case_ids"]


def test_live_analysis_incomplete_events_and_no_fabricated_processing_time(
    client: TestClient, mock_db: mongomock.Database
) -> None:
    org = _create_org_and_users(client, "dirty")
    org_id = org["org_id"]
    now = datetime(2026, 11, 2, 10, 0, 0, tzinfo=timezone.utc)

    mock_db["event_logs"].insert_many(
        [
            # Valid events without duration/lifecycle start
            {
                "_id": "v1",
                "organization_id": org_id,
                "case_id": "C-1",
                "process_name": "Onboarding",
                "activity": "Step1",
                "timestamp": now,
                "resource": "hr@pi.io",
            },
            {
                "_id": "v2",
                "organization_id": org_id,
                "case_id": "C-1",
                "process_name": "Onboarding",
                "activity": "Step2",
                "timestamp": now + timedelta(minutes=30),
                "resource": "hr@pi.io",
            },
            # Incomplete/malformed events
            {"_id": "bad1", "organization_id": org_id, "process_name": "Onboarding", "activity": "Orphan"},
            {
                "_id": "bad2",
                "organization_id": org_id,
                "process_name": "Onboarding",
                "case_id": "C-2",
                "activity": "BadTime",
                "timestamp": "not-a-date",
            },
        ]
    )

    res = client.post(
        "/api/process-intelligence/analyze/live",
        headers=org["admin_headers"],
        json={"process_name": "Onboarding"},
    )
    assert res.status_code == 200
    body = res.json()
    assert body["total_cases"] == 1
    assert body["total_events"] == 2
    assert body["skipped_events"] == 2
    assert body["sop_available"] is False
    assert body["processing_time_supported"] is False
    assert body["processing_time_metrics"] == []
    assert body["deviations"] == []


def test_live_analysis_security_and_org_isolation(
    client: TestClient, mock_db: mongomock.Database
) -> None:
    org_a = _create_org_and_users(client, "isoa")
    org_b = _create_org_and_users(client, "isob")

    # Unauthenticated / invalid JWT
    assert client.post("/api/process-intelligence/analyze/live", json={}).status_code == 401
    assert (
        client.post(
            "/api/process-intelligence/analyze/live",
            headers={"Authorization": "Bearer invalid.jwt.token"},
            json={},
        ).status_code
        == 401
    )

    # Employee role forbidden
    assert (
        client.post(
            "/api/process-intelligence/analyze/live",
            headers=org_a["emp_headers"],
            json={},
        ).status_code
        == 403
    )

    # Reject organization_id in request body
    assert (
        client.post(
            "/api/process-intelligence/analyze/live",
            headers=org_b["admin_headers"],
            json={"organization_id": org_a["org_id"]},
        ).status_code
        == 422
    )

    # Org A has events; Org B sees 0 events
    mock_db["event_logs"].insert_one(
        {
            "_id": "org_a_ev",
            "organization_id": org_a["org_id"],
            "case_id": "SECRET-1",
            "process_name": "HR",
            "activity": "Created",
            "timestamp": datetime.now(timezone.utc),
            "resource": "admin_isoa@pi.io",
        }
    )

    res_b = client.post(
        "/api/process-intelligence/analyze/live",
        headers=org_b["admin_headers"],
        json={"process_name": "HR"},
    )
    assert res_b.status_code == 200
    assert res_b.json()["organization_id"] == org_b["org_id"]
    assert res_b.json()["total_cases"] == 0
    assert res_b.json()["total_events"] == 0
