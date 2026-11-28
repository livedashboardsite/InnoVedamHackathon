"""Phase J: Multi-Organization Security, RBAC, Tenant Isolation & E2E Integration Tests."""

from __future__ import annotations

from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, Iterator, Tuple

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
        mongodb_db_name="unwritten_process_phase_j_test",
        jwt_secret_key="test-secret-key-at-least-32-bytes-long-for-hs256",
        jwt_algorithm="HS256",
        jwt_access_token_expire_minutes=60,
        jwt_remember_me_expire_days=14,
        cors_origins=["http://localhost:5173"],
    )


@pytest.fixture()
def db_and_client(test_settings: Settings) -> Iterator[Tuple[Any, TestClient]]:
    mc = mongomock.MongoClient()
    db = mc["unwritten_process_phase_j_test"]
    app = create_app(db=db, settings=test_settings)
    with TestClient(app) as c:
        yield db, c
    mc.close()


def _signup_org(client: TestClient, email: str, org_name: str) -> Dict[str, Any]:
    res = client.post(
        "/api/auth/signup/create-organization",
        json={
            "full_name": f"Admin {org_name}",
            "email": email,
            "password": "Password123",
            "confirm_password": "Password123",
            "organization_name": org_name,
            "industry": "Technology",
            "organization_size": "51-200",
        },
    )
    assert res.status_code == 201, res.text
    return res.json()


def _invite_and_join(
    client: TestClient, admin_headers: Dict[str, str], role: str, email: str
) -> Dict[str, Any]:
    inv = client.post(
        "/api/auth/invitations",
        headers=admin_headers,
        json={"role": role, "max_uses": 1, "expires_in_days": 7},
    )
    assert inv.status_code == 201, inv.text
    joined = client.post(
        "/api/auth/signup/join-organization",
        json={
            "full_name": f"{role} {email}",
            "email": email,
            "password": "Password123",
            "confirm_password": "Password123",
            "invitation_code": inv.json()["code"],
        },
    )
    assert joined.status_code == 201, joined.text
    return joined.json()


def test_multi_org_isolation_across_all_collections_and_endpoints(
    db_and_client: Tuple[Any, TestClient],
) -> None:
    _, client = db_and_client
    org_a = _signup_org(client, "admin@orga.io", "PhaseJ Org A")
    org_b = _signup_org(client, "admin@orgb.io", "PhaseJ Org B")
    h_a = {"Authorization": f"Bearer {org_a['access_token']}"}
    h_b = {"Authorization": f"Bearer {org_b['access_token']}"}

    emp_b = _invite_and_join(client, h_b, "employee", "emp@orgb.io")
    h_emp_b = {"Authorization": f"Bearer {emp_b['access_token']}"}

    # Org B creates HR employee, leave request, attendance, IT ticket, SOP
    hr_emp_b = client.post(
        "/api/hr/employees",
        headers=h_b,
        json={
            "full_name": "Secret Org B Staff",
            "work_email": "secret@orgb.io",
            "designation": "Analyst",
            "joining_date": "2026-01-15",
        },
    )
    assert hr_emp_b.status_code == 201
    emp_b_id = hr_emp_b.json()["id"]

    ticket_b = client.post(
        "/api/it/tickets",
        headers=h_emp_b,
        json={
            "title": "Org B Confidential Ticket",
            "description": "Internal Org B issue",
            "category": "Account Access",
            "priority": "high",
        },
    )
    assert ticket_b.status_code == 201
    ticket_b_id = ticket_b.json()["id"]

    sop_b = client.post(
        "/api/process-intelligence/sops",
        headers=h_b,
        json={
            "process_name": "IT Support",
            "sop_name": "Org B Secret SOP",
            "standard_path": ["IT_TICKET_CREATED", "IT_TICKET_RESOLVED"],
            "department": "Information Technology",
            "is_active": True,
        },
    )
    assert sop_b.status_code == 201
    sop_b_id = sop_b.json()["id"]

    # Org A must see zero Org B records in list endpoints
    assert all(m["organization_id"] == org_a["organization"]["id"] for m in client.get("/api/auth/members", headers=h_a).json())
    assert client.get("/api/hr/employees", headers=h_a).json()["total"] == 0
    assert client.get("/api/hr/leave/requests", headers=h_a).json() == []
    assert client.get("/api/hr/attendance", headers=h_a).json() == []
    assert client.get("/api/it/tickets", headers=h_a).json() == []
    assert client.get("/api/hr/events", headers=h_a).json() == []
    assert client.get("/api/process-intelligence/sops", headers=h_a).json() == []

    # Direct ID access across organizations must be rejected (404)
    assert client.get(f"/api/hr/employees/{emp_b_id}", headers=h_a).status_code == 404
    assert client.get(f"/api/process-intelligence/sops/{sop_b_id}", headers=h_a).status_code == 404
    assert (
        client.patch(
            f"/api/it/tickets/{ticket_b_id}",
            headers=h_a,
            json={"status": "Resolved"},
        ).status_code
        == 404
    )

    # Live Process Intelligence for Org A must have 0 events & 0 recommendations
    live_a = client.post("/api/process-intelligence/analyze/live", headers=h_a, json={}).json()
    assert live_a["organization_id"] == org_a["organization"]["id"]
    assert live_a["total_events"] == 0
    assert live_a["recommendations"] == []


def test_complete_rbac_matrix_across_all_four_roles(
    db_and_client: Tuple[Any, TestClient],
) -> None:
    _, client = db_and_client
    org = _signup_org(client, "admin@rbac.io", "RBAC Org")
    h_adm = {"Authorization": f"Bearer {org['access_token']}"}
    hr = _invite_and_join(client, h_adm, "hr_manager", "hr@rbac.io")
    it = _invite_and_join(client, h_adm, "it_manager", "it@rbac.io")
    emp = _invite_and_join(client, h_adm, "employee", "emp@rbac.io")

    headers = {
        "org_admin": h_adm,
        "hr_manager": {"Authorization": f"Bearer {hr['access_token']}"},
        "it_manager": {"Authorization": f"Bearer {it['access_token']}"},
        "employee": {"Authorization": f"Bearer {emp['access_token']}"},
    }

    # Dashboard entry endpoints
    assert client.get("/api/dashboards/admin", headers=headers["org_admin"]).status_code == 200
    assert client.get("/api/dashboards/admin", headers=headers["hr_manager"]).status_code == 403
    assert client.get("/api/dashboards/hr", headers=headers["hr_manager"]).status_code == 200
    assert client.get("/api/dashboards/hr", headers=headers["it_manager"]).status_code == 403
    assert client.get("/api/dashboards/it", headers=headers["it_manager"]).status_code == 200
    assert client.get("/api/dashboards/it", headers=headers["employee"]).status_code == 403
    assert client.get("/api/dashboards/employee", headers=headers["employee"]).status_code == 200
    assert client.get("/api/dashboards/employee", headers=headers["org_admin"]).status_code == 403

    # Invitations & Members
    assert client.get("/api/auth/invitations", headers=headers["hr_manager"]).status_code == 403
    assert client.get("/api/auth/members", headers=headers["hr_manager"]).status_code == 200
    assert client.get("/api/auth/members", headers=headers["it_manager"]).status_code == 403

    # HR & IT Endpoints
    assert client.get("/api/hr/employees", headers=headers["it_manager"]).status_code == 403
    assert client.get("/api/hr/employees", headers=headers["hr_manager"]).status_code == 200
    assert client.get("/api/it/tickets", headers=headers["hr_manager"]).status_code == 403
    assert client.get("/api/it/tickets", headers=headers["it_manager"]).status_code == 200

    # SOP Management & Live PI
    for role in ("org_admin", "hr_manager", "it_manager"):
        assert client.get("/api/process-intelligence/sops", headers=headers[role]).status_code == 200
        assert (
            client.post(
                "/api/process-intelligence/analyze/live",
                headers=headers[role],
                json={},
            ).status_code
            == 200
        )
    assert client.get("/api/process-intelligence/sops", headers=headers["employee"]).status_code == 403
    assert (
        client.post(
            "/api/process-intelligence/analyze/live",
            headers=headers["employee"],
            json={},
        ).status_code
        == 403
    )


def test_e2e_it_support_workflow_to_live_sop_process_intelligence(
    db_and_client: Tuple[Any, TestClient],
) -> None:
    db, client = db_and_client
    org = _signup_org(client, "admin@e2e.io", "E2E Ops Org")
    h_adm = {"Authorization": f"Bearer {org['access_token']}"}
    org_id = org["organization"]["id"]

    it = _invite_and_join(client, h_adm, "it_manager", "it@e2e.io")
    emp = _invite_and_join(client, h_adm, "employee", "emp@e2e.io")
    h_it = {"Authorization": f"Bearer {it['access_token']}"}
    h_emp = {"Authorization": f"Bearer {emp['access_token']}"}

    # Employee creates IT ticket 1 (full compliant flow)
    t1 = client.post(
        "/api/it/tickets",
        headers=h_emp,
        json={
            "title": "Laptop VPN Setup",
            "description": "Need VPN certificate",
            "category": "Network",
            "priority": "medium",
        },
    ).json()
    t1_id = t1["id"]

    # IT Manager assigns & resolves ticket 1; Employee confirms resolution
    assert (
        client.post(
            f"/api/it/tickets/{t1_id}/assign", headers=h_it, json={}
        ).status_code
        == 200
    )
    assert (
        client.patch(
            f"/api/it/tickets/{t1_id}",
            headers=h_it,
            json={"status": "In Progress"},
        ).status_code
        == 200
    )
    assert (
        client.patch(
            f"/api/it/tickets/{t1_id}",
            headers=h_it,
            json={"status": "Resolved", "resolution_notes": "Cert installed"},
        ).status_code
        == 200
    )
    assert (
        client.post(
            f"/api/it/tickets/{t1_id}/confirm-resolution", headers=h_emp
        ).status_code
        == 200
    )

    # Verify event_logs entries for ticket 1
    events = list(
        db["event_logs"].find({"organization_id": org_id, "case_id": t1_id})
    )
    assert len(events) >= 4
    assert all(ev["organization_id"] == org_id for ev in events)
    assert all(ev["process_name"] == "IT Support" for ev in events)
    assert all(isinstance(ev["timestamp"], datetime) for ev in events)

    # Live analysis before SOP -> sop_available is False
    pre_sop = client.post(
        "/api/process-intelligence/analyze/live",
        headers=h_adm,
        json={"process_name": "IT Support"},
    ).json()
    assert pre_sop["sop_available"] is False
    assert "IT Support" in pre_sop["available_processes"]

    # Create IT Support SOP requiring IT_TICKET_ASSIGNED
    sop_res = client.post(
        "/api/process-intelligence/sops",
        headers=h_adm,
        json={
            "process_name": "IT Support",
            "sop_name": "IT Incident Governance",
            "standard_path": [
                "IT_TICKET_CREATED",
                "IT_TICKET_ASSIGNED",
                "IT_TICKET_UPDATED",
                "IT_TICKET_RESOLVED",
                "TICKET_RESOLUTION_CONFIRMED",
            ],
            "mandatory_controls": ["IT_TICKET_ASSIGNED"],
            "department": "Information Technology",
            "is_active": True,
        },
    )
    assert sop_res.status_code == 201
    sop_id = sop_res.json()["id"]

    # Create ticket 2 skipping assignment -> straight to Resolved & Closed (completed, missing mandatory control)
    t2 = client.post(
        "/api/it/tickets",
        headers=h_emp,
        json={
            "title": "Urgent Shortcut",
            "description": "Bypassed assignment",
            "category": "Software",
            "priority": "high",
        },
    ).json()
    client.patch(
        f"/api/it/tickets/{t2['id']}",
        headers=h_it,
        json={"status": "Resolved", "resolution_notes": "Quick fix"},
    )
    client.post(f"/api/it/tickets/{t2['id']}/confirm-resolution", headers=h_emp)

    # Run live analysis against persisted SOP
    post_sop = client.post(
        "/api/process-intelligence/analyze/live",
        headers=h_adm,
        json={"process_name": "IT Support"},
    ).json()
    assert post_sop["sop_available"] is True
    assert post_sop["sop_source"] == "persisted"
    assert post_sop["sop_version"] == 1
    assert post_sop["sop_comparison"]["summary"]["potentially_harmful_deviation"] >= 1

    # Deactivate SOP -> excluded from live analysis
    client.post(f"/api/process-intelligence/sops/{sop_id}/deactivate", headers=h_adm)
    after_deact = client.post(
        "/api/process-intelligence/analyze/live",
        headers=h_adm,
        json={"process_name": "IT Support"},
    ).json()
    assert after_deact["sop_available"] is False


def test_e2e_hr_leave_attendance_events_and_excel_regression(
    db_and_client: Tuple[Any, TestClient], tmp_path: Path
) -> None:
    db, client = db_and_client
    org = _signup_org(client, "admin@hrflow.io", "HR Flow Org")
    h_adm = {"Authorization": f"Bearer {org['access_token']}"}
    hr = _invite_and_join(client, h_adm, "hr_manager", "hr@hrflow.io")
    emp = _invite_and_join(client, h_adm, "employee", "emp@hrflow.io")
    h_hr = {"Authorization": f"Bearer {hr['access_token']}"}
    h_emp = {"Authorization": f"Bearer {emp['access_token']}"}
    org_id = org["organization"]["id"]

    # Employee requests attendance correction & applies for leave
    att = client.post(
        "/api/hr/me/attendance/corrections",
        headers=h_emp,
        json={"date": "2026-05-01", "requested_status": "Present", "reason": "Forgot badge"},
    )
    assert att.status_code in (200, 201), att.text

    lv = client.post(
        "/api/hr/me/leave/requests",
        headers=h_emp,
        json={
            "leave_type": "annual",
            "start_date": "2026-05-01",
            "end_date": "2026-05-02",
            "reason": "Family trip",
        },
    )
    assert lv.status_code == 201, lv.text
    leave_id = lv.json()["id"]

    dec = client.post(
        f"/api/hr/leave/requests/{leave_id}/decision",
        headers=h_hr,
        json={"action": "approve", "comment": "Enjoy"},
    )
    assert dec.status_code == 200, dec.text

    # Verify HR/Employee events logged in MongoDB event_logs
    live_all = client.post(
        "/api/process-intelligence/analyze/live",
        headers=h_hr,
        json={},
    ).json()
    assert live_all["total_events"] >= 4
    assert "Leave Management" in live_all["available_processes"]
    assert db["event_logs"].count_documents({"organization_id": org_id}) >= 4

    # Regression: Excel upload mode still works cleanly
    wb = tmp_path / "PS03_reg.xlsx"
    _build_minimal_xlsx(
        wb,
        {
            "Readme": [["note"], ["Regression"]],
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
        xl = client.post(
            "/api/process-intelligence/datasets/analyze",
            headers=h_adm,
            files={
                "file": (
                    "PS03_reg.xlsx",
                    fh,
                    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
                )
            },
        )
    assert xl.status_code == 200
    assert "sop_comparison" in xl.json()
    assert "process_optimization" in xl.json()
