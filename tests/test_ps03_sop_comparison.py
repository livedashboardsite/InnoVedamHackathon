from __future__ import annotations

from pathlib import Path
from typing import Iterator

import mongomock
import pytest
from fastapi.testclient import TestClient

from test_ps03_datasets import _build_minimal_xlsx
from unwritten_process.api import create_app
from unwritten_process.config import Settings
from unwritten_process.ps03_workbook import ingest_and_discover_ps03_workbook


@pytest.fixture()
def test_settings() -> Settings:
    return Settings(
        app_env="development",
        mongodb_uri="mongodb://localhost:27017",
        mongodb_db_name="unwritten_process_sop_comp_test",
        jwt_secret_key="test-secret-key-at-least-32-bytes-long-for-hs256",
        jwt_algorithm="HS256",
        jwt_access_token_expire_minutes=60,
        jwt_remember_me_expire_days=14,
        cors_origins=["http://localhost:5173"],
    )


@pytest.fixture()
def client(test_settings: Settings) -> Iterator[TestClient]:
    mc = mongomock.MongoClient()
    app = create_app(db=mc["unwritten_process_sop_comp_test"], settings=test_settings)
    with TestClient(app) as c:
        yield c
    mc.close()


def _create_sop_comparison_workbook(path: Path) -> None:
    # Standard SOP: Submit -> Review -> Approve -> Close
    # Authorized Alternative: Submit -> FastTrack -> Close
    _build_minimal_xlsx(
        path,
        {
            "Readme": [["note"], ["SOP Comparison test"]],
            "Employees": [
                ["employee_id", "name", "department", "role"],
                ["E1", "Alice", "Ops", "Analyst"],
                ["E2", "Bob", "Finance", "Approver"],
            ],
            "Cases": [
                ["case_id", "opened_at", "status", "route_authorization"],
                ["C-STD", "2026-01-01T08:00:00", "Completed", "Standard"],
                ["C-ALT-OK", "2026-01-01T08:00:00", "Completed", "Approved"],
                ["C-ALT-BAD", "2026-01-01T08:00:00", "Completed", "Not Approved"],
                ["C-MISS", "2026-01-01T08:00:00", "Completed", "Standard"],
                ["C-ORDER", "2026-01-01T08:00:00", "Completed", "Standard"],
                ["C-REPEAT", "2026-01-01T08:00:00", "Completed", "Standard"],
                ["C-INPROG", "2026-01-01T08:00:00", "In Progress", "Standard"],
            ],
            "Event_Log": [
                ["event_id", "case_id", "activity", "lifecycle", "timestamp", "actor_id", "actor_name", "department", "step_instance"],
                # C-STD: Submit -> Review -> Approve -> Close
                ["E1", "C-STD", "Submit", "Start", "2026-01-01T08:05:00", "E1", "Alice", "Ops", "s1"],
                ["E2", "C-STD", "Submit", "Complete", "2026-01-01T08:10:00", "E1", "Alice", "Ops", "s1"],
                ["E3", "C-STD", "Review", "Start", "2026-01-01T08:15:00", "E1", "Alice", "Ops", "s2"],
                ["E4", "C-STD", "Review", "Complete", "2026-01-01T08:25:00", "E1", "Alice", "Ops", "s2"],
                ["E5", "C-STD", "Approve", "Start", "2026-01-01T08:30:00", "E2", "Bob", "Finance", "s3"],
                ["E6", "C-STD", "Approve", "Complete", "2026-01-01T08:40:00", "E2", "Bob", "Finance", "s3"],
                ["E7", "C-STD", "Close", "Start", "2026-01-01T08:45:00", "E1", "Alice", "Ops", "s4"],
                ["E8", "C-STD", "Close", "Complete", "2026-01-01T08:50:00", "E1", "Alice", "Ops", "s4"],
                # C-ALT-OK: Approved alternative Submit -> FastTrack -> Close
                ["E9", "C-ALT-OK", "Submit", "Start", "2026-01-01T09:00:00", "E1", "Alice", "Ops", "a1"],
                ["E10", "C-ALT-OK", "Submit", "Complete", "2026-01-01T09:05:00", "E1", "Alice", "Ops", "a1"],
                ["E11", "C-ALT-OK", "FastTrack", "Start", "2026-01-01T09:10:00", "E2", "Bob", "Finance", "a2"],
                ["E12", "C-ALT-OK", "FastTrack", "Complete", "2026-01-01T09:15:00", "E2", "Bob", "Finance", "a2"],
                ["E13", "C-ALT-OK", "Close", "Start", "2026-01-01T09:20:00", "E1", "Alice", "Ops", "a3"],
                ["E14", "C-ALT-OK", "Close", "Complete", "2026-01-01T09:25:00", "E1", "Alice", "Ops", "a3"],
                # C-ALT-BAD: Same alternative path, but route_authorization = Not Approved -> Harmful
                ["E15", "C-ALT-BAD", "Submit", "Start", "2026-01-01T10:00:00", "E1", "Alice", "Ops", "b1"],
                ["E16", "C-ALT-BAD", "Submit", "Complete", "2026-01-01T10:05:00", "E1", "Alice", "Ops", "b1"],
                ["E17", "C-ALT-BAD", "FastTrack", "Start", "2026-01-01T10:10:00", "E2", "Bob", "Finance", "b2"],
                ["E18", "C-ALT-BAD", "FastTrack", "Complete", "2026-01-01T10:15:00", "E2", "Bob", "Finance", "b2"],
                ["E19", "C-ALT-BAD", "Close", "Start", "2026-01-01T10:20:00", "E1", "Alice", "Ops", "b3"],
                ["E20", "C-ALT-BAD", "Close", "Complete", "2026-01-01T10:25:00", "E1", "Alice", "Ops", "b3"],
                # C-MISS: Missing Approve mandatory control
                ["E21", "C-MISS", "Submit", "Start", "2026-01-01T11:00:00", "E1", "Alice", "Ops", "m1"],
                ["E22", "C-MISS", "Submit", "Complete", "2026-01-01T11:05:00", "E1", "Alice", "Ops", "m1"],
                ["E23", "C-MISS", "Review", "Start", "2026-01-01T11:10:00", "E1", "Alice", "Ops", "m2"],
                ["E24", "C-MISS", "Review", "Complete", "2026-01-01T11:15:00", "E1", "Alice", "Ops", "m2"],
                ["E25", "C-MISS", "Close", "Start", "2026-01-01T11:20:00", "E1", "Alice", "Ops", "m3"],
                ["E26", "C-MISS", "Close", "Complete", "2026-01-01T11:25:00", "E1", "Alice", "Ops", "m3"],
                # C-ORDER: Out-of-order (Approve before Review)
                ["E27", "C-ORDER", "Submit", "Start", "2026-01-01T12:00:00", "E1", "Alice", "Ops", "o1"],
                ["E28", "C-ORDER", "Submit", "Complete", "2026-01-01T12:05:00", "E1", "Alice", "Ops", "o1"],
                ["E29", "C-ORDER", "Approve", "Start", "2026-01-01T12:10:00", "E2", "Bob", "Finance", "o2"],
                ["E30", "C-ORDER", "Approve", "Complete", "2026-01-01T12:15:00", "E2", "Bob", "Finance", "o2"],
                ["E31", "C-ORDER", "Review", "Start", "2026-01-01T12:20:00", "E1", "Alice", "Ops", "o3"],
                ["E32", "C-ORDER", "Review", "Complete", "2026-01-01T12:25:00", "E1", "Alice", "Ops", "o3"],
                ["E33", "C-ORDER", "Close", "Start", "2026-01-01T12:30:00", "E1", "Alice", "Ops", "o4"],
                ["E34", "C-ORDER", "Close", "Complete", "2026-01-01T12:35:00", "E1", "Alice", "Ops", "o4"],
                # C-REPEAT: Repeated Review (Policy P5 -> Requires investigation, not violation)
                ["E35", "C-REPEAT", "Submit", "Start", "2026-01-01T13:00:00", "E1", "Alice", "Ops", "r1"],
                ["E36", "C-REPEAT", "Submit", "Complete", "2026-01-01T13:05:00", "E1", "Alice", "Ops", "r1"],
                ["E37", "C-REPEAT", "Review", "Start", "2026-01-01T13:10:00", "E1", "Alice", "Ops", "r2"],
                ["E38", "C-REPEAT", "Review", "Complete", "2026-01-01T13:15:00", "E1", "Alice", "Ops", "r2"],
                ["E39", "C-REPEAT", "Review", "Start", "2026-01-01T13:20:00", "E1", "Alice", "Ops", "r2b"],
                ["E40", "C-REPEAT", "Review", "Complete", "2026-01-01T13:25:00", "E1", "Alice", "Ops", "r2b"],
                ["E41", "C-REPEAT", "Approve", "Start", "2026-01-01T13:30:00", "E2", "Bob", "Finance", "r3"],
                ["E42", "C-REPEAT", "Approve", "Complete", "2026-01-01T13:35:00", "E2", "Bob", "Finance", "r3"],
                ["E43", "C-REPEAT", "Close", "Start", "2026-01-01T13:40:00", "E1", "Alice", "Ops", "r4"],
                ["E44", "C-REPEAT", "Close", "Complete", "2026-01-01T13:45:00", "E1", "Alice", "Ops", "r4"],
                # C-INPROG: Incomplete (only Submit)
                ["E45", "C-INPROG", "Submit", "Start", "2026-01-01T14:00:00", "E1", "Alice", "Ops", "i1"],
                ["E46", "C-INPROG", "Submit", "Complete", "2026-01-01T14:05:00", "E1", "Alice", "Ops", "i1"],
            ],
            "SOP": [
                ["route", "sequence", "activity", "control"],
                ["Standard", 1, "Submit", "Standard"],
                ["Standard", 2, "Review", "Standard"],
                ["Standard", 3, "Approve", "Mandatory"],
                ["Standard", 4, "Close", "Standard"],
                ["FastTrack", 1, "Submit", "Alternative"],
                ["FastTrack", 2, "FastTrack", "Alternative"],
                ["FastTrack", 3, "Close", "Alternative"],
            ],
            "Policies": [
                ["policy_id", "description", "threshold_minutes"],
                ["P3", "queue_delay_threshold_minutes", 120],
            ],
        },
    )


def test_sop_comparison_classifications_and_timestamped_evidence(tmp_path: Path) -> None:
    wb = tmp_path / "PS03_sop_comp.xlsx"
    _create_sop_comparison_workbook(wb)

    _, _, discovery = ingest_and_discover_ps03_workbook(wb)
    comp = discovery["sop_comparison"]

    assert comp["documented_standard_sop"] == ["Submit", "Review", "Approve", "Close"]
    assert comp["authorized_alternative_routes"] == [["Submit", "FastTrack", "Close"]]
    assert comp["summary"] == {
        "standard_compliant": 1,
        "authorized_alternative": 1,
        "potentially_harmful_deviation": 3,
        "requires_investigation": 1,
        "incomplete": 1,
    }

    by_case = {c["case_id"]: c for c in comp["case_comparisons"]}

    assert by_case["C-STD"]["classification"] == "Standard compliant"
    assert by_case["C-STD"]["is_violation"] is False
    assert by_case["C-STD"]["event_evidence"][0]["start_timestamp"] is not None
    assert by_case["C-STD"]["event_evidence"][0]["complete_timestamp"] is not None

    assert by_case["C-ALT-OK"]["classification"] == "Authorized alternative (P3)"
    assert by_case["C-ALT-OK"]["is_violation"] is False

    assert by_case["C-ALT-BAD"]["classification"] == "Potentially harmful deviation"
    assert by_case["C-ALT-BAD"]["is_violation"] is True

    assert by_case["C-MISS"]["classification"] == "Potentially harmful deviation"
    assert by_case["C-MISS"]["missing_activities"] == ["Approve"]

    assert by_case["C-ORDER"]["classification"] == "Potentially harmful deviation"
    assert by_case["C-ORDER"]["out_of_order_activities"][0]["activity"] == "Review"

    assert by_case["C-REPEAT"]["classification"] == "Requires investigation (P5)"
    assert by_case["C-REPEAT"]["is_violation"] is False
    assert by_case["C-REPEAT"]["needs_investigation"] is True
    assert by_case["C-REPEAT"]["repeated_activities"][0]["activity"] == "Review"

    assert by_case["C-INPROG"]["classification"] == "Incomplete (P4)"
    assert by_case["C-INPROG"]["is_violation"] is False


def test_datasets_analyze_api_returns_sop_comparison(
    client: TestClient, tmp_path: Path
) -> None:
    admin = client.post(
        "/api/auth/signup/create-organization",
        json={
            "full_name": "SOP Admin",
            "email": "sop@org.io",
            "password": "Password123",
            "confirm_password": "Password123",
            "organization_name": "SOP Org",
            "industry": "Tech",
            "organization_size": "51-200",
        },
    ).json()
    headers = {"Authorization": f"Bearer {admin['access_token']}"}

    wb = tmp_path / "PS03_sop_api.xlsx"
    _create_sop_comparison_workbook(wb)

    with wb.open("rb") as fh:
        res = client.post(
            "/api/process-intelligence/datasets/analyze",
            headers=headers,
            files={
                "file": (
                    "PS03_sop_api.xlsx",
                    fh,
                    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
                )
            },
        )
    assert res.status_code == 200, res.text
    body = res.json()
    assert "sop_comparison" in body
    assert body["sop_comparison"]["summary"]["authorized_alternative"] == 1
    assert body["sop_comparison"]["summary"]["incomplete"] == 1
