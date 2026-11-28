"""End-to-end tests for Employee Self-Service Portal, IT Support Tickets, and Security."""

from __future__ import annotations

from pathlib import Path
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
        mongodb_db_name="unwritten_process_emp_test",
        jwt_secret_key="test-secret-key-at-least-32-bytes-long-for-hs256",
        jwt_algorithm="HS256",
        jwt_access_token_expire_minutes=60,
        jwt_remember_me_expire_days=14,
        cors_origins=["http://localhost:5173"],
    )


@pytest.fixture()
def mock_db() -> Iterator[mongomock.Database]:
    client = mongomock.MongoClient()
    yield client["unwritten_process_emp_test"]
    client.close()


@pytest.fixture()
def client(
    mock_db: mongomock.Database, test_settings: Settings, tmp_path: Path
) -> Iterator[TestClient]:
    app = create_app(db=mock_db, settings=test_settings, upload_root=tmp_path)
    with TestClient(app) as test_client:
        yield test_client


def _setup_org(client: TestClient, suffix: str) -> dict:
    admin = client.post(
        "/api/auth/signup/create-organization",
        json={
            "full_name": f"Admin {suffix}",
            "email": f"admin_{suffix}@corp.io",
            "password": "Password123",
            "confirm_password": "Password123",
            "organization_name": f"Corp {suffix}",
            "industry": "Technology",
            "organization_size": "51-200",
        },
    ).json()
    admin_h = {"Authorization": f"Bearer {admin['access_token']}"}

    def _join(role: str, email: str, name: str) -> dict:
        inv = client.post(
            "/api/auth/invitations",
            headers=admin_h,
            json={"role": role, "invited_email": email},
        ).json()
        res = client.post(
            "/api/auth/signup/join-organization",
            json={
                "full_name": name,
                "email": email,
                "password": "Password123",
                "confirm_password": "Password123",
                "invitation_code": inv["code"],
            },
        ).json()
        return {
            "user": res["user"],
            "headers": {"Authorization": f"Bearer {res['access_token']}"},
        }

    hr = _join("hr_manager", f"hr_{suffix}@corp.io", f"HR {suffix}")
    it = _join("it_manager", f"it_{suffix}@corp.io", f"IT {suffix}")
    emp1 = _join("employee", f"emp1_{suffix}@corp.io", f"Employee One {suffix}")
    emp2 = _join("employee", f"emp2_{suffix}@corp.io", f"Employee Two {suffix}")
    return {"org_id": admin["organization"]["id"], "hr": hr, "it": it, "emp1": emp1, "emp2": emp2}


def test_employee_portal_end_to_end(
    client: TestClient, mock_db: mongomock.Database
) -> None:
    org = _setup_org(client, "e2e")
    hr_h = org["hr"]["headers"]
    it_h = org["it"]["headers"]
    emp1_h = org["emp1"]["headers"]
    emp2_h = org["emp2"]["headers"]

    # emp1 was auto-synced to employees on invitation acceptance; HR updates designation & salary
    emp1_prof = client.get("/api/hr/me/profile", headers=emp1_h).json()
    emp1_id = emp1_prof["id"]
    client.patch(
        f"/api/hr/employees/{emp1_id}",
        headers=hr_h,
        json={"designation": "Product Analyst", "salary": 95000},
    )

    # 1 & 2. Employee login + profile access (salary hidden)
    login_res = client.post(
        "/api/auth/login",
        json={"email": "emp1_e2e@corp.io", "password": "Password123"},
    )
    assert login_res.status_code == 200
    prof = client.get("/api/hr/me/profile", headers=emp1_h).json()
    assert prof["salary"] is None

    # 3. Profile update (permitted personal fields only) + restricted field rejected + password change
    forbidden_upd = client.patch(
        "/api/hr/me/profile",
        headers=emp1_h,
        json={"salary": 200000},
    )
    assert forbidden_upd.status_code == 422

    upd_prof = client.patch(
        "/api/hr/me/profile",
        headers=emp1_h,
        json={
            "phone": "+1-555-0199",
            "address": "42 Innovation Way",
            "emergency_contact": "Jane Doe +1-555-0100",
        },
    )
    assert upd_prof.status_code == 200
    assert upd_prof.json()["address"] == "42 Innovation Way"

    pwd_res = client.post(
        "/api/auth/change-password",
        headers=emp1_h,
        json={
            "current_password": "Password123",
            "new_password": "NewPassword456",
            "confirm_password": "NewPassword456",
        },
    )
    assert pwd_res.status_code == 200
    assert (
        client.post(
            "/api/auth/login",
            json={"email": "emp1_e2e@corp.io", "password": "NewPassword456"},
        ).status_code
        == 200
    )

    # 4. Personal My Documents upload, download, replace
    personal_doc = client.post(
        "/api/hr/me/documents/upload",
        headers=emp1_h,
        data={"category": "Identity Proof", "title": "National ID"},
        files={"file": ("id_card.pdf", b"%PDF-1.4 id", "application/pdf")},
    )
    assert personal_doc.status_code == 201
    pdoc_id = personal_doc.json()["id"]

    replaced_doc = client.post(
        "/api/hr/me/documents/upload",
        headers=emp1_h,
        data={
            "category": "Identity Proof",
            "title": "National ID v2",
            "replace_doc_id": pdoc_id,
        },
        files={"file": ("id_card_v2.pdf", b"%PDF-1.4 id v2", "application/pdf")},
    )
    assert replaced_doc.status_code == 201
    assert replaced_doc.json()["file_name"] == "id_card_v2.pdf"

    # Emp 2 cannot download Emp 1's personal document
    assert (
        client.get(f"/api/hr/me/documents/{pdoc_id}/download", headers=emp2_h).status_code
        == 403
    )

    # 5 & 6. Onboarding document reject -> replace -> verify, and HR-controlled task
    onb_case = client.post(
        "/api/hr/onboarding/cases",
        headers=hr_h,
        json={"employee_id": emp1_id, "joining_date": "2026-12-01"},
    ).json()
    req_doc = client.post(
        f"/api/hr/onboarding/cases/{onb_case['id']}/documents",
        headers=hr_h,
        json={"title": "Signed Contract", "doc_type": "signed_offer"},
    ).json()

    client.post(
        f"/api/hr/onboarding/documents/{req_doc['id']}/upload",
        headers=emp1_h,
        files={"file": ("contract_v1.pdf", b"%PDF-1.4 v1", "application/pdf")},
    )
    client.post(
        f"/api/hr/onboarding/documents/{req_doc['id']}/verify",
        headers=hr_h,
        json={"action": "reject", "reason": "Missing signature on page 2"},
    )
    client.post(
        f"/api/hr/onboarding/documents/{req_doc['id']}/upload",
        headers=emp1_h,
        files={"file": ("contract_v2.pdf", b"%PDF-1.4 v2", "application/pdf")},
    )
    client.post(
        f"/api/hr/onboarding/documents/{req_doc['id']}/verify",
        headers=hr_h,
        json={"action": "verify"},
    )

    hr_task = client.post(
        "/api/hr/tasks",
        headers=hr_h,
        json={
            "title": "Complete Policy Quiz",
            "assigned_to_employee_id": emp1_id,
            "due_date": "2026-12-05",
            "priority": "high",
            "related_case_id": onb_case["id"],
            "requires_hr_review": True,
        },
    ).json()

    # Employee cannot directly complete HR-controlled task
    assert (
        client.patch(
            f"/api/hr/tasks/{hr_task['id']}",
            headers=emp1_h,
            json={"status": "Completed"},
        ).status_code
        == 403
    )
    assert (
        client.patch(
            f"/api/hr/tasks/{hr_task['id']}",
            headers=emp1_h,
            json={"status": "In Progress"},
        ).status_code
        == 200
    )
    assert (
        client.patch(
            f"/api/hr/tasks/{hr_task['id']}",
            headers=emp1_h,
            json={"status": "Under Review"},
        ).status_code
        == 200
    )
    assert (
        client.post(
            f"/api/hr/tasks/{hr_task['id']}/comments",
            headers=emp1_h,
            json={"comment": "Quiz completed, ready for HR signoff."},
        ).status_code
        == 200
    )

    # 7, 8, 9. Leave apply, approve, reject
    lv_ok = client.post(
        "/api/hr/me/leave/requests",
        headers=emp1_h,
        json={
            "leave_type": "annual",
            "start_date": "2026-12-10",
            "end_date": "2026-12-11",
            "reason": "Winter break",
        },
    ).json()
    assert (
        client.post(
            f"/api/hr/leave/requests/{lv_ok['id']}/decision",
            headers=hr_h,
            json={"action": "approve"},
        ).status_code
        == 200
    )
    lv_rej = client.post(
        "/api/hr/me/leave/requests",
        headers=emp1_h,
        json={
            "leave_type": "casual",
            "start_date": "2026-12-15",
            "end_date": "2026-12-15",
            "reason": "Day off",
        },
    ).json()
    assert (
        client.post(
            f"/api/hr/leave/requests/{lv_rej['id']}/decision",
            headers=hr_h,
            json={"action": "reject", "comment": "Critical release day"},
        ).status_code
        == 200
    )

    # 10 & 11. Attendance viewing & correction request + HR approval
    corr = client.post(
        "/api/hr/me/attendance/corrections",
        headers=emp1_h,
        json={
            "date": "2026-11-27",
            "requested_status": "Present",
            "reason": "Worked remotely during client workshop",
        },
    )
    assert corr.status_code == 201
    corr_id = corr.json()["id"]

    dec = client.post(
        f"/api/hr/attendance/corrections/{corr_id}/decision",
        headers=hr_h,
        json={"action": "approve", "comment": "Verified with manager"},
    )
    assert dec.status_code == 200
    assert dec.json()["status"] == "approved"

    my_att = client.get("/api/hr/me/attendance?month=2026-11", headers=emp1_h).json()
    assert any(r["date"] == "2026-11-27" and r["status"] == "Present" for r in my_att)

    # 13, 14, 15, 16. IT ticket creation, attachment, assignment, comments, resolution, confirm, reopen
    tkt = client.post(
        "/api/it/tickets",
        headers=emp1_h,
        json={
            "title": "Laptop Docker permission error",
            "category": "Software",
            "description": "Docker desktop fails to start daemon",
            "priority": "high",
        },
    )
    assert tkt.status_code == 201
    tkt_id = tkt.json()["id"]

    att_up = client.post(
        f"/api/it/tickets/{tkt_id}/attachment",
        headers=emp1_h,
        files={"file": ("error.log", b"daemon error", "text/plain")},
    )
    assert att_up.status_code == 200

    # Emp 2 cannot view, comment, or download Emp 1's ticket
    assert (
        client.post(
            f"/api/it/tickets/{tkt_id}/comments",
            headers=emp2_h,
            json={"comment": "Snooping"},
        ).status_code
        == 403
    )
    assert client.get(f"/api/it/tickets/{tkt_id}/attachment", headers=emp2_h).status_code == 403

    # IT Manager sees ticket, assigns, comments, resolves
    org_tickets = client.get("/api/it/tickets", headers=it_h).json()
    assert any(t["id"] == tkt_id for t in org_tickets)

    assert (
        client.post(
            f"/api/it/tickets/{tkt_id}/assign",
            headers=it_h,
            json={},
        ).status_code
        == 200
    )
    assert (
        client.post(
            f"/api/it/tickets/{tkt_id}/comments",
            headers=it_h,
            json={"comment": "Resetting docker socket permissions."},
        ).status_code
        == 200
    )
    res_tkt = client.patch(
        f"/api/it/tickets/{tkt_id}",
        headers=it_h,
        json={"status": "Resolved", "resolution_notes": "Updated user docker group."},
    )
    assert res_tkt.status_code == 200
    assert res_tkt.json()["status"] == "Resolved"

    # Employee confirms resolution -> Closed, then reopens -> Open
    conf = client.post(f"/api/it/tickets/{tkt_id}/confirm-resolution", headers=emp1_h)
    assert conf.status_code == 200
    assert conf.json()["status"] == "Closed"

    reopen = client.post(
        f"/api/it/tickets/{tkt_id}/reopen",
        headers=emp1_h,
        json={"reason": "Issue recurred after reboot"},
    )
    assert reopen.status_code == 200
    assert reopen.json()["status"] == "Open"

    # 17. Notifications & Mark all read
    notifs = client.get("/api/hr/notifications", headers=emp1_h).json()
    assert len(notifs) >= 4
    assert client.post("/api/hr/notifications/read-all", headers=emp1_h).status_code == 200

    # 18. Event logging verification
    events = list(mock_db["event_logs"].find({"organization_id": org["org_id"]}))
    activities = {e["activity"] for e in events}
    for expected in [
        "EMPLOYEE_PROFILE_UPDATED",
        "DOCUMENT_SUBMITTED",
        "DOCUMENT_REPLACED",
        "ONBOARDING_TASK_STARTED",
        "ONBOARDING_TASK_SUBMITTED",
        "TASK_COMMENT_ADDED",
        "LEAVE_APPLIED",
        "ATTENDANCE_CORRECTION_REQUESTED",
        "IT_TICKET_CREATED",
        "IT_TICKET_ASSIGNED",
        "IT_TICKET_COMMENT_ADDED",
        "IT_TICKET_RESOLVED",
        "TICKET_RESOLUTION_CONFIRMED",
        "IT_TICKET_REOPEN_REQUESTED",
    ]:
        assert expected in activities, f"Missing event: {expected}"


def test_employee_portal_cross_org_isolation(client: TestClient) -> None:
    org_a = _setup_org(client, "isoa")
    org_b = _setup_org(client, "isob")

    tkt_a = client.post(
        "/api/it/tickets",
        headers=org_a["emp1"]["headers"],
        json={
            "title": "Org A secret ticket",
            "category": "Network",
            "description": "Internal VPN issue",
            "priority": "medium",
        },
    ).json()

    # Org B IT Manager cannot see or touch Org A's ticket
    org_b_tickets = client.get("/api/it/tickets", headers=org_b["it"]["headers"]).json()
    assert all(t["id"] != tkt_a["id"] for t in org_b_tickets)
    assert (
        client.post(
            f"/api/it/tickets/{tkt_a['id']}/assign",
            headers=org_b["it"]["headers"],
            json={},
        ).status_code
        == 404
    )
