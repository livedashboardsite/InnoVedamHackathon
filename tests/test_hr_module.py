"""End-to-end tests for the HR Management module, central event logging, and RBAC."""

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
        mongodb_db_name="unwritten_process_hr_test",
        jwt_secret_key="test-secret-key-at-least-32-bytes-long-for-hs256",
        jwt_algorithm="HS256",
        jwt_access_token_expire_minutes=60,
        jwt_remember_me_expire_days=14,
        cors_origins=["http://localhost:5173"],
    )


@pytest.fixture()
def mock_db() -> Iterator[mongomock.Database]:
    client = mongomock.MongoClient()
    yield client["unwritten_process_hr_test"]
    client.close()


@pytest.fixture()
def client(
    mock_db: mongomock.Database, test_settings: Settings, tmp_path: Path
) -> Iterator[TestClient]:
    app = create_app(db=mock_db, settings=test_settings, upload_root=tmp_path)
    with TestClient(app) as test_client:
        yield test_client


def _bootstrap_org_and_users(client: TestClient, suffix: str = "a") -> dict:
    admin = client.post(
        "/api/auth/signup/create-organization",
        json={
            "full_name": f"Admin {suffix.upper()}",
            "email": f"admin_{suffix}@acme.io",
            "password": "Password123",
            "confirm_password": "Password123",
            "organization_name": f"Acme {suffix.upper()}",
            "industry": "Technology",
            "organization_size": "51-200",
        },
    ).json()
    admin_headers = {"Authorization": f"Bearer {admin['access_token']}"}

    def _invite_and_join(role: str, email: str, name: str) -> dict:
        inv = client.post(
            "/api/auth/invitations",
            headers=admin_headers,
            json={"role": role, "invited_email": email},
        ).json()
        joined = client.post(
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
            "user": joined["user"],
            "headers": {"Authorization": f"Bearer {joined['access_token']}"},
        }

    hr = _invite_and_join("hr_manager", f"hr_{suffix}@acme.io", f"HR {suffix.upper()}")
    emp1 = _invite_and_join("employee", f"emp1_{suffix}@acme.io", f"Emp One {suffix.upper()}")
    emp2 = _invite_and_join("employee", f"emp2_{suffix}@acme.io", f"Emp Two {suffix.upper()}")
    it = _invite_and_join("it_manager", f"it_{suffix}@acme.io", f"IT {suffix.upper()}")

    return {
        "org_id": admin["organization"]["id"],
        "admin_headers": admin_headers,
        "hr": hr,
        "emp1": emp1,
        "emp2": emp2,
        "it": it,
    }


def test_empty_analytics_and_overview(client: TestClient) -> None:
    admin = client.post(
        "/api/auth/signup/create-organization",
        json={
            "full_name": "Admin EMPTY",
            "email": "admin_empty@acme.io",
            "password": "Password123",
            "confirm_password": "Password123",
            "organization_name": "Acme EMPTY",
            "industry": "Technology",
            "organization_size": "51-200",
        },
    ).json()
    ov = client.get(
        "/api/hr/overview",
        headers={"Authorization": f"Bearer {admin['access_token']}"},
    )
    assert ov.status_code == 200
    assert ov.json()["total_employees"] == 0

    an = client.get(
        "/api/hr/analytics",
        headers={"Authorization": f"Bearer {admin['access_token']}"},
    )
    assert an.status_code == 200
    assert an.json()["onboarding_completion_rate"] == 0.0
    assert an.json()["task_completion_rate"] == 0.0


def test_full_hr_workflows_and_event_logging(
    client: TestClient, mock_db: mongomock.Database
) -> None:
    org = _bootstrap_org_and_users(client, "full")
    hr_h = org["hr"]["headers"]
    emp1_h = org["emp1"]["headers"]

    # 1. Department creation & validation
    dept_res = client.post(
        "/api/hr/departments",
        headers=hr_h,
        json={"name": "Engineering", "code": "ENG", "description": "Core R&D"},
    )
    assert dept_res.status_code == 201, dept_res.text
    dept_id = dept_res.json()["id"]

    # 2. Auto-synced employee exists; HR can also create a new employee, prevent duplicates, edit, restrict salary, export CSV
    emp1_prof = client.get("/api/hr/me/profile", headers=emp1_h).json()
    emp1_id = emp1_prof["id"]
    assert emp1_prof["salary"] is None

    # HR updates emp1 with department, salary, and designation
    client.patch(
        f"/api/hr/employees/{emp1_id}",
        headers=hr_h,
        json={"department_id": dept_id, "designation": "Software Engineer", "salary": 120000},
    )

    # Duplicate email rejected
    dup_emp = client.post(
        "/api/hr/employees",
        headers=hr_h,
        json={
            "full_name": "Dup",
            "work_email": "emp1_full@acme.io",
            "designation": "Engineer",
            "joining_date": "2026-11-20",
        },
    )
    assert dup_emp.status_code == 409

    # Employee's own profile hides salary
    my_prof = client.get("/api/hr/me/profile", headers=emp1_h)
    assert my_prof.status_code == 200
    assert my_prof.json()["id"] == emp1_id
    assert my_prof.json()["salary"] is None

    # Cannot deactivate department with active employee
    deact_dept = client.patch(
        f"/api/hr/departments/{dept_id}",
        headers=hr_h,
        json={"is_active": False},
    )
    assert deact_dept.status_code == 400

    # Edit employee & export CSV
    edit_emp = client.patch(
        f"/api/hr/employees/{emp1_id}",
        headers=hr_h,
        json={"designation": "Senior Software Engineer"},
    )
    assert edit_emp.status_code == 200
    assert edit_emp.json()["designation"] == "Senior Software Engineer"

    csv_emp = client.get("/api/hr/employees/export", headers=hr_h)
    assert csv_emp.status_code == 200
    assert "emp1_full@acme.io" in csv_emp.text

    # 3. Onboarding lifecycle + Document upload/verify + Tasks + Completion guard
    onb_res = client.post(
        "/api/hr/onboarding/cases",
        headers=hr_h,
        json={"employee_id": emp1_id, "joining_date": "2026-12-01"},
    )
    assert onb_res.status_code == 201, onb_res.text
    case_id = onb_res.json()["id"]

    doc_req = client.post(
        f"/api/hr/onboarding/cases/{case_id}/documents",
        headers=hr_h,
        json={"title": "Government ID", "doc_type": "government_id", "mandatory": True},
    )
    assert doc_req.status_code == 201
    doc_id = doc_req.json()["id"]

    # Cannot complete onboarding before doc verified
    premature = client.post(
        f"/api/hr/onboarding/cases/{case_id}/complete",
        headers=hr_h,
        json={"exception_approved": False},
    )
    assert premature.status_code == 400

    # Employee uploads document
    upload_res = client.post(
        f"/api/hr/onboarding/documents/{doc_id}/upload",
        headers=emp1_h,
        files={"file": ("passport.pdf", b"%PDF-1.4 sample content", "application/pdf")},
    )
    assert upload_res.status_code == 200, upload_res.text
    assert upload_res.json()["status"] == "submitted"

    # HR downloads & verifies document
    dl_res = client.get(f"/api/hr/onboarding/documents/{doc_id}/download", headers=hr_h)
    assert dl_res.status_code == 200
    assert b"%PDF-1.4" in dl_res.content

    ver_res = client.post(
        f"/api/hr/onboarding/documents/{doc_id}/verify",
        headers=hr_h,
        json={"action": "verify"},
    )
    assert ver_res.status_code == 200
    assert ver_res.json()["status"] == "verified"

    # HR assigns onboarding task, Employee completes it
    task_res = client.post(
        "/api/hr/tasks",
        headers=hr_h,
        json={
            "title": "Sign NDA",
            "assigned_to_employee_id": emp1_id,
            "due_date": "2026-12-05",
            "priority": "high",
            "related_case_id": case_id,
        },
    )
    assert task_res.status_code == 201
    task_id = task_res.json()["id"]

    complete_task = client.patch(
        f"/api/hr/tasks/{task_id}",
        headers=emp1_h,
        json={"status": "Completed"},
    )
    assert complete_task.status_code == 200
    assert complete_task.json()["status"] == "Completed"

    # Complete onboarding now succeeds
    comp_res = client.post(
        f"/api/hr/onboarding/cases/{case_id}/complete",
        headers=hr_h,
        json={"exception_approved": False},
    )
    assert comp_res.status_code == 200
    assert comp_res.json()["stage"] == "completed"
    assert comp_res.json()["progress_percent"] == 100

    # 4. Leave management: apply, validation, approve, balance deduction, double-approval guard, cancel
    bad_dates = client.post(
        "/api/hr/me/leave/requests",
        headers=emp1_h,
        json={
            "leave_type": "annual",
            "start_date": "2026-12-10",
            "end_date": "2026-12-08",
            "reason": "Invalid range",
        },
    )
    assert bad_dates.status_code == 400

    lv1 = client.post(
        "/api/hr/me/leave/requests",
        headers=emp1_h,
        json={
            "leave_type": "annual",
            "start_date": "2026-12-10",
            "end_date": "2026-12-12",
            "reason": "Family vacation",
        },
    )
    assert lv1.status_code == 201, lv1.text
    lv1_id = lv1.json()["id"]
    assert lv1.json()["days_count"] == 3

    # Overlapping leave rejected
    lv_overlap = client.post(
        "/api/hr/me/leave/requests",
        headers=emp1_h,
        json={
            "leave_type": "annual",
            "start_date": "2026-12-11",
            "end_date": "2026-12-13",
            "reason": "Overlap",
        },
    )
    assert lv_overlap.status_code == 409

    # HR approves leave -> deducts balance
    app_res = client.post(
        f"/api/hr/leave/requests/{lv1_id}/decision",
        headers=hr_h,
        json={"action": "approve", "comment": "Enjoy!"},
    )
    assert app_res.status_code == 200
    assert app_res.json()["status"] == "approved"

    # Double approval prevented
    double_app = client.post(
        f"/api/hr/leave/requests/{lv1_id}/decision",
        headers=hr_h,
        json={"action": "approve"},
    )
    assert double_app.status_code == 400

    bal = client.get("/api/hr/me/leave/balance", headers=emp1_h).json()
    assert bal["annual_used"] == 3
    assert bal["annual_remaining"] == 15

    # Apply second leave and cancel it
    lv2 = client.post(
        "/api/hr/me/leave/requests",
        headers=emp1_h,
        json={
            "leave_type": "casual",
            "start_date": "2026-12-20",
            "end_date": "2026-12-20",
            "reason": "Personal errand",
        },
    ).json()
    cancel_res = client.post(f"/api/hr/me/leave/requests/{lv2['id']}/cancel", headers=emp1_h)
    assert cancel_res.status_code == 200
    assert cancel_res.json()["status"] == "cancelled"

    # 5. Attendance mark, duplicate guard, audit correction, CSV export
    att1 = client.post(
        "/api/hr/attendance",
        headers=hr_h,
        json={"employee_id": emp1_id, "date": "2026-11-28", "status": "Present"},
    )
    assert att1.status_code == 201
    att_id = att1.json()["id"]

    att_dup = client.post(
        "/api/hr/attendance",
        headers=hr_h,
        json={"employee_id": emp1_id, "date": "2026-11-28", "status": "Absent"},
    )
    assert att_dup.status_code == 409

    att_corr = client.patch(
        f"/api/hr/attendance/{att_id}/correct",
        headers=hr_h,
        json={"status": "Half Day", "correction_reason": "Approved half-day shift"},
    )
    assert att_corr.status_code == 200
    assert att_corr.json()["status"] == "Half Day"
    assert att_corr.json()["correction_reason"] == "Approved half-day shift"

    # 6. Overview, Analytics, Notifications & Central Event Logs verification
    ov = client.get("/api/hr/overview", headers=hr_h).json()
    assert ov["total_employees"] == 4
    assert ov["active_employees"] == 4

    an = client.get("/api/hr/analytics", headers=hr_h).json()
    assert an["onboarding_completion_rate"] == 100.0
    assert an["task_completion_rate"] == 100.0

    notifs = client.get("/api/hr/notifications", headers=emp1_h).json()
    assert len(notifs) >= 3
    mark = client.post(f"/api/hr/notifications/{notifs[0]['id']}/read", headers=emp1_h)
    assert mark.status_code == 200

    events = list(mock_db["event_logs"].find({"organization_id": org["org_id"]}))
    activities = {e["activity"] for e in events}
    expected_activities = {
        "DEPARTMENT_CREATED",
        "EMPLOYEE_CREATED",
        "EMPLOYEE_UPDATED",
        "ONBOARDING_CREATED",
        "DOCUMENT_REQUESTED",
        "DOCUMENT_SUBMITTED",
        "DOCUMENT_VERIFIED",
        "TASK_CREATED",
        "TASK_ASSIGNED",
        "TASK_COMPLETED",
        "ONBOARDING_COMPLETED",
        "LEAVE_APPLIED",
        "LEAVE_APPROVED",
        "LEAVE_CANCELLED",
        "ATTENDANCE_MARKED",
        "ATTENDANCE_CORRECTED",
    }
    assert expected_activities.issubset(activities)
    for ev in events:
        assert ev["organization_id"] == org["org_id"]
        assert ev["timestamp"] is not None
        assert ev["resource"]
        assert ev["case_id"]
        assert ev["process_name"]


def test_hr_security_rbac_and_cross_org_isolation(client: TestClient) -> None:
    org_a = _bootstrap_org_and_users(client, "orga")
    org_b = _bootstrap_org_and_users(client, "orgb")

    # Role restrictions: Employee & IT Manager cannot access HR management endpoints
    assert client.get("/api/hr/overview", headers=org_a["emp1"]["headers"]).status_code == 403
    assert client.get("/api/hr/employees", headers=org_a["it"]["headers"]).status_code == 403
    assert (
        client.post(
            "/api/hr/departments",
            headers=org_a["emp1"]["headers"],
            json={"name": "Unauthorized"},
        ).status_code
        == 403
    )

    # Create employee & onboarding & document in Org A
    emp_a = client.post(
        "/api/hr/employees",
        headers=org_a["hr"]["headers"],
        json={
            "full_name": "Alice OrgA",
            "work_email": "alice_extra_orga@acme.io",
            "designation": "Analyst",
            "joining_date": "2026-11-25",
        },
    ).json()
    emp1_a = client.get("/api/hr/me/profile", headers=org_a["emp1"]["headers"]).json()
    case_a = client.post(
        "/api/hr/onboarding/cases",
        headers=org_a["hr"]["headers"],
        json={"employee_id": emp1_a["id"], "joining_date": "2026-12-01"},
    ).json()
    doc_a = client.post(
        f"/api/hr/onboarding/cases/{case_a['id']}/documents",
        headers=org_a["hr"]["headers"],
        json={"title": "ID Proof", "doc_type": "government_id"},
    ).json()

    # Employee 2 in Org A cannot upload to Employee 1's document
    emp2_upload = client.post(
        f"/api/hr/onboarding/documents/{doc_a['id']}/upload",
        headers=org_a["emp2"]["headers"],
        files={"file": ("hack.pdf", b"%PDF-1.4", "application/pdf")},
    )
    assert emp2_upload.status_code == 403

    # Org B HR Manager cannot access Org A's employee or document or events
    assert (
        client.get(
            f"/api/hr/employees/{emp_a['id']}", headers=org_b["hr"]["headers"]
        ).status_code
        == 404
    )
    assert (
        client.post(
            f"/api/hr/onboarding/documents/{doc_a['id']}/verify",
            headers=org_b["hr"]["headers"],
            json={"action": "verify"},
        ).status_code
        == 404
    )
    org_b_events = client.get("/api/hr/events", headers=org_b["hr"]["headers"]).json()
    assert all(ev["organization_id"] == org_b["org_id"] for ev in org_b_events)


def test_invitation_sync_to_hr_directory_and_employee_portal(
    client: TestClient, mock_db: mongomock.Database
) -> None:
    org = _bootstrap_org_and_users(client, "sync")

    # 1. Admin invites a new employee
    inv = client.post(
        "/api/auth/invitations",
        headers=org["admin_headers"],
        json={"role": "employee", "invited_email": "newjoiner@acme.io"},
    )
    assert inv.status_code == 201
    code = inv.json()["code"]

    # 2. Employee accepts invitation and registers
    joined = client.post(
        "/api/auth/signup/join-organization",
        json={
            "full_name": "Priya Nair",
            "email": "newjoiner@acme.io",
            "password": "Password123",
            "confirm_password": "Password123",
            "invitation_code": code,
        },
    )
    assert joined.status_code == 201, joined.text
    emp_token = joined.json()["access_token"]
    emp_user_id = joined.json()["user"]["id"]

    # 3. Verify users and employees collections both have linked records
    user_doc = mock_db["users"].find_one({"_id": emp_user_id})
    emp_doc = mock_db["employees"].find_one(
        {"organization_id": org["org_id"], "work_email": "newjoiner@acme.io"}
    )
    assert user_doc is not None
    assert emp_doc is not None
    assert emp_doc["user_id"] == emp_user_id
    assert emp_doc["organization_id"] == org["org_id"]
    assert emp_doc["employee_code"].startswith("EMP-")

    # 4. HR logs in and sees the employee in HR Directory
    directory = client.get("/api/hr/employees", headers=org["hr"]["headers"]).json()
    emails = [e["work_email"] for e in directory["items"]]
    assert "newjoiner@acme.io" in emails

    # 5. Employee logs in and sees their linked profile
    profile = client.get(
        "/api/hr/me/profile",
        headers={"Authorization": f"Bearer {emp_token}"},
    )
    assert profile.status_code == 200
    assert profile.json()["user_id"] == emp_user_id
    assert profile.json()["work_email"] == "newjoiner@acme.io"

    # 6. Pre-created HR employee links user_id on join without creating duplicate
    pre = client.post(
        "/api/hr/employees",
        headers=org["hr"]["headers"],
        json={
            "full_name": "Precreated User",
            "work_email": "precreated@acme.io",
            "designation": "QA Lead",
            "joining_date": "2026-12-01",
        },
    )
    assert pre.status_code == 201
    pre_id = pre.json()["id"]

    inv2 = client.post(
        "/api/auth/invitations",
        headers=org["admin_headers"],
        json={"role": "employee", "invited_email": "precreated@acme.io"},
    ).json()
    joined2 = client.post(
        "/api/auth/signup/join-organization",
        json={
            "full_name": "Precreated User",
            "email": "precreated@acme.io",
            "password": "Password123",
            "confirm_password": "Password123",
            "invitation_code": inv2["code"],
        },
    ).json()

    matching = list(
        mock_db["employees"].find(
            {"organization_id": org["org_id"], "work_email": "precreated@acme.io"}
        )
    )
    assert len(matching) == 1
    assert matching[0]["_id"] == pre_id
    assert matching[0]["user_id"] == joined2["user"]["id"]
