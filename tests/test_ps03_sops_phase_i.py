"""Phase I: Backend tests for Organization SOP Management and Live SOP Integration."""

from __future__ import annotations

from datetime import datetime, timedelta, timezone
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
        mongodb_db_name="unwritten_process_phase_i_test",
        jwt_secret_key="test-secret-key-at-least-32-bytes-long-for-hs256",
        jwt_algorithm="HS256",
        jwt_access_token_expire_minutes=60,
        jwt_remember_me_expire_days=14,
        cors_origins=["http://localhost:5173"],
    )


@pytest.fixture()
def db_and_client(test_settings: Settings) -> Iterator[tuple]:
    mc = mongomock.MongoClient()
    db = mc["unwritten_process_phase_i_test"]
    app = create_app(db=db, settings=test_settings)
    with TestClient(app) as c:
        yield db, c
    mc.close()


def _create_org_admin(client: TestClient, email: str, org_name: str) -> dict:
    return client.post(
        "/api/auth/signup/create-organization",
        json={
            "full_name": "Phase I Admin",
            "email": email,
            "password": "Password123",
            "confirm_password": "Password123",
            "organization_name": org_name,
            "industry": "Tech",
            "organization_size": "51-200",
        },
    ).json()


def _invite_and_join(client: TestClient, admin_headers: dict, role: str, email: str) -> dict:
    inv = client.post(
        "/api/auth/invitations",
        headers=admin_headers,
        json={"role": role, "max_uses": 1, "expires_in_days": 7},
    ).json()
    return client.post(
        "/api/auth/signup/join-organization",
        json={
            "full_name": f"{role} User",
            "email": email,
            "password": "Password123",
            "confirm_password": "Password123",
            "invitation_code": inv["code"],
        },
    ).json()


def test_sop_crud_versioning_validation_and_rbac(db_and_client: tuple) -> None:
    _, client = db_and_client
    org_a = _create_org_admin(client, "admin@a.io", "PhaseI Org A")
    org_b = _create_org_admin(client, "admin@b.io", "PhaseI Org B")
    h_a = {"Authorization": f"Bearer {org_a['access_token']}"}
    h_b = {"Authorization": f"Bearer {org_b['access_token']}"}

    hr_a = _invite_and_join(client, h_a, "hr_manager", "hr@a.io")
    it_a = _invite_and_join(client, h_a, "it_manager", "it@a.io")
    emp_a = _invite_and_join(client, h_a, "employee", "emp@a.io")

    h_hr = {"Authorization": f"Bearer {hr_a['access_token']}"}
    h_it = {"Authorization": f"Bearer {it_a['access_token']}"}
    h_emp = {"Authorization": f"Bearer {emp_a['access_token']}"}

    # 1. Invalid SOP (empty standard_path) -> 422 / 400
    bad_empty = client.post(
        "/api/process-intelligence/sops",
        headers=h_a,
        json={
            "process_name": "IT Support",
            "sop_name": "Bad SOP",
            "standard_path": [],
            "department": "Information Technology",
        },
    )
    assert bad_empty.status_code in (400, 422)

    # 2. Invalid alternative route (empty route) -> 400
    bad_alt = client.post(
        "/api/process-intelligence/sops",
        headers=h_a,
        json={
            "process_name": "IT Support",
            "sop_name": "Bad Alt",
            "standard_path": ["A", "B"],
            "authorized_alternatives": [[]],
            "department": "Information Technology",
        },
    )
    assert bad_alt.status_code == 400

    # 3. Create IT Support SOP and Leave Management SOP
    it_sop = client.post(
        "/api/process-intelligence/sops",
        headers=h_a,
        json={
            "process_name": "IT Support",
            "sop_name": "IT Incident SOP",
            "description": "Standard IT triage & resolution",
            "standard_path": ["IT_TICKET_CREATED", "IT_TICKET_ASSIGNED", "IT_TICKET_RESOLVED"],
            "mandatory_controls": ["IT_TICKET_ASSIGNED"],
            "authorized_alternatives": [["IT_TICKET_CREATED", "IT_TICKET_RESOLVED"]],
            "queue_delay_threshold_minutes": 90,
            "department": "Information Technology",
            "is_active": True,
        },
    )
    assert it_sop.status_code == 201, it_sop.text
    it_sop_data = it_sop.json()
    assert it_sop_data["version"] == 1
    assert it_sop_data["organization_id"] == org_a["organization"]["id"]

    hr_sop = client.post(
        "/api/process-intelligence/sops",
        headers=h_a,
        json={
            "process_name": "Leave Management",
            "sop_name": "Leave Approval SOP",
            "standard_path": ["LEAVE_APPLIED", "LEAVE_APPROVED"],
            "mandatory_controls": ["LEAVE_APPROVED"],
            "department": "Human Resources",
            "is_active": True,
        },
    )
    assert hr_sop.status_code == 201

    # 4. Duplicate active SOP for same process -> 409
    dup_active = client.post(
        "/api/process-intelligence/sops",
        headers=h_a,
        json={
            "process_name": "IT Support",
            "sop_name": "IT Incident SOP v2",
            "standard_path": ["IT_TICKET_CREATED", "IT_TICKET_RESOLVED"],
            "department": "Information Technology",
            "is_active": True,
        },
    )
    assert dup_active.status_code == 409

    # 5. Update increments version
    upd = client.patch(
        f"/api/process-intelligence/sops/{it_sop_data['id']}",
        headers=h_a,
        json={"queue_delay_threshold_minutes": 60},
    )
    assert upd.status_code == 200
    assert upd.json()["version"] == 2
    assert upd.json()["queue_delay_threshold_minutes"] == 60.0

    # 6. Deactivate & Activate
    deact = client.post(
        f"/api/process-intelligence/sops/{it_sop_data['id']}/deactivate",
        headers=h_a,
    )
    assert deact.status_code == 200
    assert deact.json()["is_active"] is False
    assert deact.json()["version"] == 3

    act = client.post(
        f"/api/process-intelligence/sops/{it_sop_data['id']}/activate",
        headers=h_a,
    )
    assert act.status_code == 200
    assert act.json()["is_active"] is True

    # 7. RBAC: HR sees Leave SOP, IT sees IT SOP, Employee gets 403, Org B gets 404
    hr_list = client.get("/api/process-intelligence/sops", headers=h_hr).json()
    assert [s["process_name"] for s in hr_list] == ["Leave Management"]

    it_list = client.get("/api/process-intelligence/sops", headers=h_it).json()
    assert [s["process_name"] for s in it_list] == ["IT Support"]

    assert client.get("/api/process-intelligence/sops", headers=h_emp).status_code == 403
    assert (
        client.post(
            "/api/process-intelligence/sops",
            headers=h_hr,
            json={"process_name": "X", "sop_name": "Y", "standard_path": ["A"]},
        ).status_code
        == 403
    )
    assert (
        client.get(
            f"/api/process-intelligence/sops/{it_sop_data['id']}",
            headers=h_b,
        ).status_code
        == 404
    )


def test_persisted_sop_priority_live_comparison_and_fallback(
    db_and_client: tuple, tmp_path: Path
) -> None:
    db, client = db_and_client
    org = _create_org_admin(client, "live@sop.io", "LiveSOP Org")
    h = {"Authorization": f"Bearer {org['access_token']}"}
    org_id = org["organization"]["id"]

    # Create persisted SOP for IT Support
    sop_res = client.post(
        "/api/process-intelligence/sops",
        headers=h,
        json={
            "process_name": "IT Support",
            "sop_name": "IT Governance SOP",
            "standard_path": ["IT_TICKET_CREATED", "IT_TICKET_ASSIGNED", "IT_TICKET_RESOLVED"],
            "mandatory_controls": ["IT_TICKET_ASSIGNED"],
            "authorized_alternatives": [],
            "department": "Information Technology",
            "is_active": True,
        },
    )
    assert sop_res.status_code == 201

    t0 = datetime(2026, 3, 1, 9, 0, 0, tzinfo=timezone.utc)
    # Insert live events: T-1 compliant, T-2 missing IT_TICKET_ASSIGNED (harmful)
    db["event_logs"].insert_many(
        [
            {
                "_id": "e1",
                "organization_id": org_id,
                "case_id": "T-1",
                "process_id": "it_support",
                "process_name": "IT Support",
                "activity": "IT_TICKET_CREATED",
                "timestamp": t0,
                "resource": "Alice",
                "actor_user_id": "u1",
                "department": "IT",
            },
            {
                "_id": "e2",
                "organization_id": org_id,
                "case_id": "T-1",
                "process_id": "it_support",
                "process_name": "IT Support",
                "activity": "IT_TICKET_ASSIGNED",
                "timestamp": t0 + timedelta(minutes=10),
                "resource": "Bob",
                "actor_user_id": "u2",
                "department": "IT",
            },
            {
                "_id": "e3",
                "organization_id": org_id,
                "case_id": "T-1",
                "process_id": "it_support",
                "process_name": "IT Support",
                "activity": "IT_TICKET_RESOLVED",
                "timestamp": t0 + timedelta(minutes=25),
                "resource": "Bob",
                "actor_user_id": "u2",
                "department": "IT",
            },
            {
                "_id": "e4",
                "organization_id": org_id,
                "case_id": "T-2",
                "process_id": "it_support",
                "process_name": "IT Support",
                "activity": "IT_TICKET_CREATED",
                "timestamp": t0 + timedelta(minutes=30),
                "resource": "Alice",
                "actor_user_id": "u1",
                "department": "IT",
            },
            {
                "_id": "e5",
                "organization_id": org_id,
                "case_id": "T-2",
                "process_id": "it_support",
                "process_name": "IT Support",
                "activity": "IT_TICKET_RESOLVED",
                "timestamp": t0 + timedelta(minutes=45),
                "resource": "Bob",
                "actor_user_id": "u2",
                "department": "IT",
            },
        ]
    )

    # Even if manual fallback SOP is passed, persisted SOP takes strict priority
    live_res = client.post(
        "/api/process-intelligence/analyze/live",
        headers=h,
        json={
            "process_name": "IT Support",
            "sop": {
                "domain": "IT Support",
                "standard_path": ["IT_TICKET_CREATED", "IT_TICKET_RESOLVED"],
            },
        },
    )
    assert live_res.status_code == 200, live_res.text
    body = live_res.json()
    assert body["sop_available"] is True
    assert body["sop_source"] == "persisted"
    assert body["sop_name"] == "IT Governance SOP"
    assert body["sop_version"] == 1
    assert body["sop_comparison"]["summary"]["standard_compliant"] == 1
    assert body["sop_comparison"]["summary"]["potentially_harmful_deviation"] == 1

    # When no persisted SOP exists for another process, manual fallback works
    db["event_logs"].insert_one(
        {
            "_id": "e6",
            "organization_id": org_id,
            "case_id": "HR-1",
            "process_id": "hr_onboard",
            "process_name": "Onboarding",
            "activity": "STEP_1",
            "timestamp": t0,
            "resource": "HR",
            "actor_user_id": "u3",
            "department": "HR",
        }
    )
    fallback_res = client.post(
        "/api/process-intelligence/analyze/live",
        headers=h,
        json={
            "process_name": "Onboarding",
            "sop": {"domain": "Onboarding", "standard_path": ["STEP_1", "STEP_2"]},
        },
    )
    assert fallback_res.status_code == 200
    fb_body = fallback_res.json()
    assert fb_body["sop_available"] is True
    assert fb_body["sop_source"] == "manual_fallback"

    # Missing SOP returns sop_available=False without fabricating deviations
    no_sop_res = client.post(
        "/api/process-intelligence/analyze/live",
        headers=h,
        json={"process_name": "Onboarding"},
    )
    assert no_sop_res.status_code == 200
    ns_body = no_sop_res.json()
    assert ns_body["sop_available"] is False
    assert ns_body["sop_source"] == "none"
    assert ns_body["deviations"] == []
    assert ns_body["sop_comparison"] is None

    # Excel mode remains unaffected
    wb = tmp_path / "PS03_check.xlsx"
    _build_minimal_xlsx(
        wb,
        {
            "Readme": [["note"], ["Excel intact"]],
            "Employees": [["employee_id", "name"], ["E1", "Alice"]],
            "Cases": [["case_id", "opened_at", "status"], ["C1", "2026-01-01T08:00:00", "Completed"]],
            "Event_Log": [
                ["event_id", "case_id", "activity", "lifecycle", "timestamp", "actor_id", "step_instance"],
                ["EV1", "C1", "Submit", "Start", "2026-01-01T08:05:00", "E1", "s1"],
                ["EV2", "C1", "Submit", "Complete", "2026-01-01T08:10:00", "E1", "s1"],
            ],
            "SOP": [["route", "sequence", "activity", "control"], ["Standard", 1, "Submit", "Standard"]],
            "Policies": [["policy_id", "description", "threshold_minutes"], ["P3", "queue_delay_threshold_minutes", 120]],
        },
    )
    with wb.open("rb") as fh:
        xl_res = client.post(
            "/api/process-intelligence/datasets/analyze",
            headers=h,
            files={
                "file": (
                    "PS03_check.xlsx",
                    fh,
                    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
                )
            },
        )
    assert xl_res.status_code == 200
