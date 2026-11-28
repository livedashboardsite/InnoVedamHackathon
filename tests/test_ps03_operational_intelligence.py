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
        mongodb_db_name="unwritten_process_oi_test",
        jwt_secret_key="test-secret-key-at-least-32-bytes-long-for-hs256",
        jwt_algorithm="HS256",
        jwt_access_token_expire_minutes=60,
        jwt_remember_me_expire_days=14,
        cors_origins=["http://localhost:5173"],
    )


@pytest.fixture()
def client(test_settings: Settings) -> Iterator[TestClient]:
    mc = mongomock.MongoClient()
    app = create_app(db=mc["unwritten_process_oi_test"], settings=test_settings)
    with TestClient(app) as c:
        yield c
    mc.close()


def _create_oi_workbook(path: Path) -> None:
    _build_minimal_xlsx(
        path,
        {
            "Readme": [["note"], ["Operational Intelligence test"]],
            "Employees": [
                ["employee_id", "name", "department", "role"],
                ["E1", "Alice", "Ops", "Analyst"],
                ["E2", "Bob", "Finance", "Approver"],
            ],
            "Cases": [
                ["case_id", "opened_at", "status", "route_authorization"],
                ["C-STD", "2026-01-01T08:00:00", "Completed", "Standard"],
                ["C-DELAY", "2026-01-01T08:00:00", "Completed", "Standard"],
                ["C-MISS", "2026-01-01T08:55:00", "Completed", "Standard"],
                ["C-REPEAT", "2026-01-01T09:55:00", "Completed", "Standard"],
                ["C-ALT-OK", "2026-01-01T10:55:00", "Completed", "Approved"],
                ["C-ALT-BAD", "2026-01-01T11:55:00", "Completed", "Not Approved"],
                ["C-INPROG", "2026-01-01T12:55:00", "In Progress", "Standard"],
            ],
            "Event_Log": [
                ["event_id", "case_id", "activity", "lifecycle", "timestamp", "actor_id", "actor_name", "department", "step_instance"],
                # C-STD (40m elapsed)
                ["E1", "C-STD", "Submit", "Start", "2026-01-01T08:05:00", "E1", "Alice", "Ops", "s1"],
                ["E2", "C-STD", "Submit", "Complete", "2026-01-01T08:10:00", "E1", "Alice", "Ops", "s1"],
                ["E3", "C-STD", "Approve", "Start", "2026-01-01T08:15:00", "E2", "Bob", "Finance", "s2"],
                ["E4", "C-STD", "Approve", "Complete", "2026-01-01T08:30:00", "E2", "Bob", "Finance", "s2"],
                ["E5", "C-STD", "Close", "Start", "2026-01-01T08:35:00", "E1", "Alice", "Ops", "s3"],
                ["E6", "C-STD", "Close", "Complete", "2026-01-01T08:40:00", "E1", "Alice", "Ops", "s3"],
                # C-DELAY (150m wait at Approve)
                ["E7", "C-DELAY", "Submit", "Start", "2026-01-01T08:05:00", "E1", "Alice", "Ops", "d1"],
                ["E8", "C-DELAY", "Submit", "Complete", "2026-01-01T08:10:00", "E1", "Alice", "Ops", "d1"],
                ["E9", "C-DELAY", "Approve", "Start", "2026-01-01T10:40:00", "E2", "Bob", "Finance", "d2"],
                ["E10", "C-DELAY", "Approve", "Complete", "2026-01-01T10:50:00", "E2", "Bob", "Finance", "d2"],
                ["E11", "C-DELAY", "Close", "Start", "2026-01-01T10:55:00", "E1", "Alice", "Ops", "d3"],
                ["E12", "C-DELAY", "Close", "Complete", "2026-01-01T11:00:00", "E1", "Alice", "Ops", "d3"],
                # C-MISS (skips Approve)
                ["E13", "C-MISS", "Submit", "Start", "2026-01-01T09:00:00", "E1", "Alice", "Ops", "m1"],
                ["E14", "C-MISS", "Submit", "Complete", "2026-01-01T09:05:00", "E1", "Alice", "Ops", "m1"],
                ["E15", "C-MISS", "Close", "Start", "2026-01-01T09:10:00", "E1", "Alice", "Ops", "m2"],
                ["E16", "C-MISS", "Close", "Complete", "2026-01-01T09:15:00", "E1", "Alice", "Ops", "m2"],
                # C-REPEAT (repeated Approve)
                ["E17", "C-REPEAT", "Submit", "Start", "2026-01-01T10:00:00", "E1", "Alice", "Ops", "r1"],
                ["E18", "C-REPEAT", "Submit", "Complete", "2026-01-01T10:05:00", "E1", "Alice", "Ops", "r1"],
                ["E19", "C-REPEAT", "Approve", "Start", "2026-01-01T10:10:00", "E2", "Bob", "Finance", "r2"],
                ["E20", "C-REPEAT", "Approve", "Complete", "2026-01-01T10:15:00", "E2", "Bob", "Finance", "r2"],
                ["E21", "C-REPEAT", "Approve", "Start", "2026-01-01T10:20:00", "E2", "Bob", "Finance", "r2b"],
                ["E22", "C-REPEAT", "Approve", "Complete", "2026-01-01T10:25:00", "E2", "Bob", "Finance", "r2b"],
                ["E23", "C-REPEAT", "Close", "Start", "2026-01-01T10:30:00", "E1", "Alice", "Ops", "r3"],
                ["E24", "C-REPEAT", "Close", "Complete", "2026-01-01T10:35:00", "E1", "Alice", "Ops", "r3"],
                # C-ALT-OK (Approved alternative, 25m)
                ["E25", "C-ALT-OK", "Submit", "Start", "2026-01-01T11:00:00", "E1", "Alice", "Ops", "a1"],
                ["E26", "C-ALT-OK", "Submit", "Complete", "2026-01-01T11:05:00", "E1", "Alice", "Ops", "a1"],
                ["E27", "C-ALT-OK", "FastTrack", "Start", "2026-01-01T11:10:00", "E2", "Bob", "Finance", "a2"],
                ["E28", "C-ALT-OK", "FastTrack", "Complete", "2026-01-01T11:15:00", "E2", "Bob", "Finance", "a2"],
                ["E29", "C-ALT-OK", "Close", "Start", "2026-01-01T11:20:00", "E1", "Alice", "Ops", "a3"],
                ["E30", "C-ALT-OK", "Close", "Complete", "2026-01-01T11:25:00", "E1", "Alice", "Ops", "a3"],
                # C-ALT-BAD (Not Approved alternative)
                ["E31", "C-ALT-BAD", "Submit", "Start", "2026-01-01T12:00:00", "E1", "Alice", "Ops", "b1"],
                ["E32", "C-ALT-BAD", "Submit", "Complete", "2026-01-01T12:05:00", "E1", "Alice", "Ops", "b1"],
                ["E33", "C-ALT-BAD", "FastTrack", "Start", "2026-01-01T12:10:00", "E2", "Bob", "Finance", "b2"],
                ["E34", "C-ALT-BAD", "FastTrack", "Complete", "2026-01-01T12:15:00", "E2", "Bob", "Finance", "b2"],
                ["E35", "C-ALT-BAD", "Close", "Start", "2026-01-01T12:20:00", "E1", "Alice", "Ops", "b3"],
                ["E36", "C-ALT-BAD", "Close", "Complete", "2026-01-01T12:25:00", "E1", "Alice", "Ops", "b3"],
                # C-INPROG (Incomplete)
                ["E37", "C-INPROG", "Submit", "Start", "2026-01-01T13:00:00", "E1", "Alice", "Ops", "i1"],
                ["E38", "C-INPROG", "Submit", "Complete", "2026-01-01T13:05:00", "E1", "Alice", "Ops", "i1"],
            ],
            "SOP": [
                ["route", "sequence", "activity", "control"],
                ["Standard", 1, "Submit", "Standard"],
                ["Standard", 2, "Approve", "Mandatory"],
                ["Standard", 3, "Close", "Standard"],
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


def test_operational_intelligence_findings_rca_and_recommendations(tmp_path: Path) -> None:
    wb = tmp_path / "PS03_oi.xlsx"
    _create_oi_workbook(wb)

    _, _, discovery = ingest_and_discover_ps03_workbook(wb)
    oi = discovery["operational_intelligence"]

    categories = {f["category"]: f for f in oi["findings"]}
    high_wait_by_act = {
        f["affected_activity"]: f
        for f in oi["findings"]
        if f["category"] == "high_waiting_time"
    }
    assert "Approve" in high_wait_by_act
    assert "C-DELAY" in high_wait_by_act["Approve"]["affected_case_ids"]

    assert "missing_control" in categories
    assert set(categories["missing_control"]["affected_case_ids"]) == {"C-ALT-BAD", "C-MISS"}

    assert "repeated_activity" in categories
    assert categories["repeated_activity"]["affected_case_ids"] == ["C-REPEAT"]
    assert categories["repeated_activity"]["classification"] == "Requires investigation (P5)"

    assert "unauthorized_alternative" in categories
    assert categories["unauthorized_alternative"]["affected_case_ids"] == ["C-ALT-BAD"]

    assert "authorized_alternative" in categories
    assert categories["authorized_alternative"]["affected_case_ids"] == ["C-ALT-OK"]

    assert "incomplete_cases" in categories
    assert categories["incomplete_cases"]["affected_case_ids"] == ["C-INPROG"]
    assert categories["incomplete_cases"]["severity"] == "Info"

    # Every finding must have A/B/C RCA, timestamps, and non-causal safeguard
    for f in oi["findings"]:
        assert f["finding_id"].startswith("OI-")
        assert "observed_facts" in f["root_cause_analysis"]
        assert "possible_contributing_factors" in f["root_cause_analysis"]
        assert "hypotheses_requiring_investigation" in f["root_cause_analysis"]
        assert len(f["supporting_event_evidence"]) > 0
        assert len(f["relevant_timestamps"]) > 0

    assert "Correlation is not causation" in oi["safeguards"]["non_causal_statement"]

    # Recommendations must include assumptions and human_approval_required
    assert len(oi["recommendations"]) >= 1
    for rec in oi["recommendations"]:
        assert rec["human_approval_required"] is True
        assert len(rec["assumptions_and_limitations"]) >= 1
        assert len(rec["evidence_supporting"]) >= 1


def test_datasets_analyze_api_returns_operational_intelligence(
    client: TestClient, tmp_path: Path
) -> None:
    admin = client.post(
        "/api/auth/signup/create-organization",
        json={
            "full_name": "OI Admin",
            "email": "oi@org.io",
            "password": "Password123",
            "confirm_password": "Password123",
            "organization_name": "OI Org",
            "industry": "Tech",
            "organization_size": "51-200",
        },
    ).json()
    headers = {"Authorization": f"Bearer {admin['access_token']}"}

    wb = tmp_path / "PS03_oi_api.xlsx"
    _create_oi_workbook(wb)

    with wb.open("rb") as fh:
        res = client.post(
            "/api/process-intelligence/datasets/analyze",
            headers=headers,
            files={
                "file": (
                    "PS03_oi_api.xlsx",
                    fh,
                    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
                )
            },
        )
    assert res.status_code == 200, res.text
    body = res.json()
    assert "operational_intelligence" in body
    assert body["operational_intelligence"]["summary"]["total_findings"] >= 5
