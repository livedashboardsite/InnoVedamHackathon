"""Authentication, RBAC, invitation, and organization isolation tests."""

from __future__ import annotations

from datetime import datetime, timedelta, timezone
from typing import Iterator

import jwt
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
        mongodb_db_name="unwritten_process_test",
        jwt_secret_key="test-secret-key-at-least-32-bytes-long-for-hs256",
        jwt_algorithm="HS256",
        jwt_access_token_expire_minutes=60,
        jwt_remember_me_expire_days=14,
        cors_origins=["http://localhost:5173"],
    )


@pytest.fixture()
def mock_db() -> Iterator[mongomock.Database]:
    client = mongomock.MongoClient()
    yield client["unwritten_process_test"]
    client.close()


@pytest.fixture()
def client(
    mock_db: mongomock.Database, test_settings: Settings
) -> Iterator[TestClient]:
    app = create_app(db=mock_db, settings=test_settings)
    with TestClient(app) as test_client:
        yield test_client


def _create_org(
    client: TestClient,
    email: str = "admin@acme.io",
    org_name: str = "Acme Operations",
    password: str = "SecurePass123",
) -> dict:
    res = client.post(
        "/api/auth/signup/create-organization",
        json={
            "full_name": "Alex Morgan",
            "email": email,
            "password": password,
            "confirm_password": password,
            "organization_name": org_name,
            "industry": "Technology",
            "organization_size": "51-200",
        },
    )
    assert res.status_code == 201, res.text
    return res.json()


def test_health_and_sample_endpoint_preserved(client: TestClient) -> None:
    health = client.get("/health")
    assert health.status_code == 200
    assert health.json() == {"status": "ok"}

    db_health = client.get("/health/db")
    assert db_health.status_code == 200
    assert db_health.json()["status"] == "ok"
    assert db_health.json()["connected"] is True
    assert db_health.json()["database"] == "unwritten_process_test"

    api_db_health = client.get("/api/health/db")
    assert api_db_health.status_code == 200
    assert api_db_health.json()["connected"] is True

    sample = client.get("/analyze/sample")
    assert sample.status_code == 200
    assert sample.json()["domain"] == "client_delivery"


def test_create_organization_hashes_password_and_assigns_org_admin(
    client: TestClient, mock_db: mongomock.Database
) -> None:
    data = _create_org(client)
    assert data["user"]["role"] == "org_admin"
    assert data["organization"]["name"] == "Acme Operations"
    assert "access_token" in data

    stored_user = mock_db["users"].find_one({"email": "admin@acme.io"})
    assert stored_user is not None
    assert stored_user["password_hash"] != "SecurePass123"
    assert stored_user["password_hash"].startswith("$2")
    assert stored_user["organization_id"] == data["organization"]["id"]

    # Duplicate email and duplicate org rejected
    dup = client.post(
        "/api/auth/signup/create-organization",
        json={
            "full_name": "Second Admin",
            "email": "admin@acme.io",
            "password": "SecurePass123",
            "confirm_password": "SecurePass123",
            "organization_name": "Other Org",
            "industry": "Finance",
            "organization_size": "11-50",
        },
    )
    assert dup.status_code == 409


def test_join_organization_flow_and_privilege_escalation_blocked(
    client: TestClient,
) -> None:
    admin_auth = _create_org(client)
    admin_headers = {"Authorization": f"Bearer {admin_auth['access_token']}"}

    # Admin creates an invitation for an HR Manager
    inv_res = client.post(
        "/api/auth/invitations",
        headers=admin_headers,
        json={"role": "hr_manager", "max_uses": 1, "expires_in_days": 7},
    )
    assert inv_res.status_code == 201, inv_res.text
    invite_code = inv_res.json()["code"]

    # Validate code preview
    preview = client.get(f"/api/auth/invitations/validate/{invite_code}")
    assert preview.status_code == 200
    assert preview.json()["assigned_role"] == "hr_manager"
    assert preview.json()["organization_name"] == "Acme Operations"

    # Attempt to supply role="org_admin" from frontend payload is rejected
    tampered = client.post(
        "/api/auth/signup/join-organization",
        json={
            "full_name": "Malicious User",
            "email": "tamper@acme.io",
            "password": "SecurePass123",
            "confirm_password": "SecurePass123",
            "invitation_code": invite_code,
            "role": "org_admin",
        },
    )
    assert tampered.status_code == 422

    # Valid join assigns role strictly from the invitation
    join_res = client.post(
        "/api/auth/signup/join-organization",
        json={
            "full_name": "Priya Nair",
            "email": "priya@acme.io",
            "password": "SecurePass123",
            "confirm_password": "SecurePass123",
            "invitation_code": invite_code,
        },
    )
    assert join_res.status_code == 201, join_res.text
    joined = join_res.json()
    assert joined["user"]["role"] == "hr_manager"
    assert joined["user"]["organization_id"] == admin_auth["organization"]["id"]

    # Single-use invitation cannot be reused
    reuse = client.post(
        "/api/auth/signup/join-organization",
        json={
            "full_name": "Another User",
            "email": "other@acme.io",
            "password": "SecurePass123",
            "confirm_password": "SecurePass123",
            "invitation_code": invite_code,
        },
    )
    assert reuse.status_code == 400


def test_expired_and_email_restricted_invitations(
    client: TestClient, mock_db: mongomock.Database
) -> None:
    admin_auth = _create_org(client)
    admin_headers = {"Authorization": f"Bearer {admin_auth['access_token']}"}

    # Email-restricted invite
    inv_res = client.post(
        "/api/auth/invitations",
        headers=admin_headers,
        json={
            "role": "it_manager",
            "invited_email": "it.lead@acme.io",
            "max_uses": 1,
            "expires_in_days": 3,
        },
    )
    code = inv_res.json()["code"]

    wrong_email = client.post(
        "/api/auth/signup/join-organization",
        json={
            "full_name": "Wrong Person",
            "email": "someone@acme.io",
            "password": "SecurePass123",
            "confirm_password": "SecurePass123",
            "invitation_code": code,
        },
    )
    assert wrong_email.status_code == 403

    # Force expiry in DB and verify rejection
    mock_db["invitations"].update_one(
        {"code": code},
        {"$set": {"expires_at": datetime.now(timezone.utc) - timedelta(hours=1)}},
    )
    expired = client.post(
        "/api/auth/signup/join-organization",
        json={
            "full_name": "IT Lead",
            "email": "it.lead@acme.io",
            "password": "SecurePass123",
            "confirm_password": "SecurePass123",
            "invitation_code": code,
        },
    )
    assert expired.status_code == 400


def test_login_me_expired_jwt_and_rbac_across_all_four_roles(
    client: TestClient, test_settings: Settings
) -> None:
    admin_auth = _create_org(client)
    admin_token = admin_auth["access_token"]
    admin_headers = {"Authorization": f"Bearer {admin_token}"}

    # Create employee, hr_manager, it_manager users
    role_tokens = {"org_admin": admin_token}
    for role, email in [
        ("employee", "emp@acme.io"),
        ("hr_manager", "hr@acme.io"),
        ("it_manager", "it@acme.io"),
    ]:
        inv = client.post(
            "/api/auth/invitations",
            headers=admin_headers,
            json={"role": role, "max_uses": 1, "expires_in_days": 7},
        ).json()
        joined = client.post(
            "/api/auth/signup/join-organization",
            json={
                "full_name": f"User {role}",
                "email": email,
                "password": "SecurePass123",
                "confirm_password": "SecurePass123",
                "invitation_code": inv["code"],
            },
        )
        assert joined.status_code == 201
        role_tokens[role] = joined.json()["access_token"]

    # Wrong password rejected
    bad_login = client.post(
        "/api/auth/login",
        json={"email": "emp@acme.io", "password": "WrongPassword99"},
    )
    assert bad_login.status_code == 401

    # Valid login with remember_me extends token TTL
    short_login = client.post(
        "/api/auth/login",
        json={"email": "emp@acme.io", "password": "SecurePass123", "remember_me": False},
    ).json()
    long_login = client.post(
        "/api/auth/login",
        json={"email": "emp@acme.io", "password": "SecurePass123", "remember_me": True},
    ).json()
    assert long_login["expires_in"] > short_login["expires_in"]

    # /me returns verified user and org
    me_res = client.get(
        "/api/auth/me",
        headers={"Authorization": f"Bearer {short_login['access_token']}"},
    )
    assert me_res.status_code == 200
    assert me_res.json()["user"]["role"] == "employee"

    # Unauthenticated /me rejected
    assert client.get("/api/auth/me").status_code == 401

    # Expired token rejected
    expired_token = jwt.encode(
        {
            "sub": admin_auth["user"]["id"],
            "org_id": admin_auth["organization"]["id"],
            "role": "org_admin",
            "type": "access",
            "iat": 1000,
            "exp": 1001,
        },
        test_settings.jwt_secret_key,
        algorithm=test_settings.jwt_algorithm,
    )
    assert (
        client.get(
            "/api/auth/me",
            headers={"Authorization": f"Bearer {expired_token}"},
        ).status_code
        == 401
    )

    # Strict RBAC across all 4 dashboard routes
    route_by_role = {
        "employee": "/api/dashboards/employee",
        "hr_manager": "/api/dashboards/hr",
        "it_manager": "/api/dashboards/it",
        "org_admin": "/api/dashboards/admin",
    }
    for user_role, token in role_tokens.items():
        headers = {"Authorization": f"Bearer {token}"}
        for target_role, endpoint in route_by_role.items():
            resp = client.get(endpoint, headers=headers)
            if user_role == target_role:
                assert resp.status_code == 200, f"{user_role} failed on {endpoint}"
            else:
                assert resp.status_code == 403, f"{user_role} unexpectedly accessed {endpoint}"


def test_organization_isolation_and_password_reset(client: TestClient) -> None:
    org_a = _create_org(client, email="admin@orga.io", org_name="Org Alpha")
    org_b = _create_org(client, email="admin@orgb.io", org_name="Org Beta")

    headers_a = {"Authorization": f"Bearer {org_a['access_token']}"}
    headers_b = {"Authorization": f"Bearer {org_b['access_token']}"}

    inv_a = client.post(
        "/api/auth/invitations",
        headers=headers_a,
        json={"role": "employee"},
    ).json()

    # Org B admin cannot see or revoke Org A's invitation
    list_b = client.get("/api/auth/invitations", headers=headers_b).json()
    assert all(inv["id"] != inv_a["id"] for inv in list_b)

    revoke_cross = client.delete(
        f"/api/auth/invitations/{inv_a['id']}", headers=headers_b
    )
    assert revoke_cross.status_code == 404

    # Forgot & reset password flow
    forgot = client.post(
        "/api/auth/forgot-password", json={"email": "admin@orga.io"}
    )
    assert forgot.status_code == 200
    reset_token = forgot.json()["dev_reset_token"]

    reset = client.post(
        "/api/auth/reset-password",
        json={
            "token": reset_token,
            "new_password": "NewStrongPass456",
            "confirm_password": "NewStrongPass456",
        },
    )
    assert reset.status_code == 200

    # Old password fails, new password succeeds
    old_login = client.post(
        "/api/auth/login",
        json={"email": "admin@orga.io", "password": "SecurePass123"},
    )
    assert old_login.status_code == 401

    new_login = client.post(
        "/api/auth/login",
        json={"email": "admin@orga.io", "password": "NewStrongPass456"},
    )
    assert new_login.status_code == 200
