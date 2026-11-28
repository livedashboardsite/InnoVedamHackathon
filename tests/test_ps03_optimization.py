from __future__ import annotations

from copy import deepcopy
from pathlib import Path
from typing import Iterator

import mongomock
import pytest
from fastapi.testclient import TestClient

from test_ps03_datasets import _build_minimal_xlsx
from unwritten_process.api import create_app
from unwritten_process.config import Settings
from unwritten_process.optimizer import simulate_wait_reduction
from unwritten_process.ps03_workbook import ingest_and_discover_ps03_workbook


@pytest.fixture()
def test_settings() -> Settings:
    return Settings(
        app_env="development",
        mongodb_uri="mongodb://localhost:27017",
        mongodb_db_name="unwritten_process_opt_test",
        jwt_secret_key="test-secret-key-at-least-32-bytes-long-for-hs256",
        jwt_algorithm="HS256",
        jwt_access_token_expire_minutes=60,
        jwt_remember_me_expire_days=14,
        cors_origins=["http://localhost:5173"],
    )


@pytest.fixture()
def client(test_settings: Settings) -> Iterator[TestClient]:
    mc = mongomock.MongoClient()
    app = create_app(db=mc["unwritten_process_opt_test"], settings=test_settings)
    with TestClient(app) as c:
        yield c
    mc.close()


def _create_opt_workbook(path: Path) -> None:
    _build_minimal_xlsx(
        path,
        {
            "Readme": [["note"], ["Optimization test"]],
            "Employees": [
                ["employee_id", "name", "department", "role"],
                ["E1", "Alice", "Ops", "Analyst"],
                ["E2", "Bob", "Finance", "Approver"],
            ],
            "Cases": [
                ["case_id", "opened_at", "status", "route_authorization"],
                ["C-STD", "2026-01-01T08:00:00", "Completed", "Standard"],
                ["C-WAIT", "2026-01-01T08:00:00", "Completed", "Standard"],
                ["C-REWORK", "2026-01-01T09:55:00", "Completed", "Standard"],
                ["C-ALT", "2026-01-01T10:55:00", "Completed", "Approved"],
                ["C-INPROG", "2026-01-01T11:55:00", "In Progress", "Standard"],
            ],
            "Event_Log": [
                ["event_id", "case_id", "activity", "lifecycle", "timestamp", "actor_id", "actor_name", "department", "step_instance"],
                # C-STD: 0m wait at Submit (starts at 08:00), 10m wait at Approve
                ["E1", "C-STD", "Submit", "Start", "2026-01-01T08:00:00", "E1", "Alice", "Ops", "s1"],
                ["E2", "C-STD", "Submit", "Complete", "2026-01-01T08:10:00", "E1", "Alice", "Ops", "s1"],
                ["E3", "C-STD", "Approve", "Start", "2026-01-01T08:20:00", "E2", "Bob", "Finance", "s2"],
                ["E4", "C-STD", "Approve", "Complete", "2026-01-01T08:30:00", "E2", "Bob", "Finance", "s2"],
                ["E5", "C-STD", "Close", "Start", "2026-01-01T08:30:00", "E1", "Alice", "Ops", "s3"],
                ["E6", "C-STD", "Close", "Complete", "2026-01-01T08:40:00", "E1", "Alice", "Ops", "s3"],
                # C-WAIT: 140m wait at Approve
                ["E7", "C-WAIT", "Submit", "Start", "2026-01-01T08:00:00", "E1", "Alice", "Ops", "w1"],
                ["E8", "C-WAIT", "Submit", "Complete", "2026-01-01T08:10:00", "E1", "Alice", "Ops", "w1"],
                ["E9", "C-WAIT", "Approve", "Start", "2026-01-01T10:30:00", "E2", "Bob", "Finance", "w2"],
                ["E10", "C-WAIT", "Approve", "Complete", "2026-01-01T10:40:00", "E2", "Bob", "Finance", "w2"],
                ["E11", "C-WAIT", "Close", "Start", "2026-01-01T10:40:00", "E1", "Alice", "Ops", "w3"],
                ["E12", "C-WAIT", "Close", "Complete", "2026-01-01T10:50:00", "E1", "Alice", "Ops", "w3"],
                # C-REWORK: repeated Approve
                ["E13", "C-REWORK", "Submit", "Start", "2026-01-01T10:00:00", "E1", "Alice", "Ops", "r1"],
                ["E14", "C-REWORK", "Submit", "Complete", "2026-01-01T10:05:00", "E1", "Alice", "Ops", "r1"],
                ["E15", "C-REWORK", "Approve", "Start", "2026-01-01T10:15:00", "E2", "Bob", "Finance", "r2"],
                ["E16", "C-REWORK", "Approve", "Complete", "2026-01-01T10:20:00", "E2", "Bob", "Finance", "r2"],
                ["E17", "C-REWORK", "Approve", "Start", "2026-01-01T10:25:00", "E2", "Bob", "Finance", "r2b"],
                ["E18", "C-REWORK", "Approve", "Complete", "2026-01-01T10:30:00", "E2", "Bob", "Finance", "r2b"],
                ["E19", "C-REWORK", "Close", "Start", "2026-01-01T10:30:00", "E1", "Alice", "Ops", "r3"],
                ["E20", "C-REWORK", "Close", "Complete", "2026-01-01T10:35:00", "E1", "Alice", "Ops", "r3"],
                # C-ALT: Approved alternative
                ["E21", "C-ALT", "Submit", "Start", "2026-01-01T11:00:00", "E1", "Alice", "Ops", "a1"],
                ["E22", "C-ALT", "Submit", "Complete", "2026-01-01T11:05:00", "E1", "Alice", "Ops", "a1"],
                ["E23", "C-ALT", "FastTrack", "Start", "2026-01-01T11:05:00", "E2", "Bob", "Finance", "a2"],
                ["E24", "C-ALT", "FastTrack", "Complete", "2026-01-01T11:10:00", "E2", "Bob", "Finance", "a2"],
                ["E25", "C-ALT", "Close", "Start", "2026-01-01T11:10:00", "E1", "Alice", "Ops", "a3"],
                ["E26", "C-ALT", "Close", "Complete", "2026-01-01T11:15:00", "E1", "Alice", "Ops", "a3"],
                # C-INPROG: Incomplete with 200m wait (excluded from completed baseline)
                ["E27", "C-INPROG", "Submit", "Start", "2026-01-01T15:15:00", "E1", "Alice", "Ops", "i1"],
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


def test_optimization_opportunities_simulation_and_safeguards(tmp_path: Path) -> None:
    wb = tmp_path / "PS03_opt.xlsx"
    _create_opt_workbook(wb)

    report, _, discovery = ingest_and_discover_ps03_workbook(wb)
    opt = discovery["process_optimization"]

    cats = {o["category"] for o in opt["opportunities"]}
    assert "high_waiting_time" in cats
    assert "repeated_approval_loop" in cats
    assert "authorized_alternative" in cats

    # Baseline preservation: original cases must not be mutated by simulation
    before_snapshot = deepcopy(report.cases)

    sim_0 = simulate_wait_reduction(report.cases, "Approve", 0)
    sim_50 = simulate_wait_reduction(report.cases, "Approve", 50)
    sim_100 = simulate_wait_reduction(report.cases, "Approve", 100)

    assert report.cases == before_snapshot
    assert sim_0["total_estimated_minutes_saved"] == 0.0
    assert sim_0["projected_avg_cycle_minutes"] == sim_0["baseline_avg_cycle_minutes"]
    assert sim_50["total_estimated_minutes_saved"] > 0.0
    assert sim_100["total_estimated_minutes_saved"] == sim_50["total_estimated_minutes_saved"] * 2
    assert sim_50["incomplete_cases_excluded"] == 1
    assert sim_50["is_simulated"] is True
    assert len(sim_50["assumptions"]) >= 1

    # Zero waiting time / missing timing evidence handled gracefully
    sim_zero = simulate_wait_reduction(report.cases, "Close", 50)
    assert sim_zero["affected_case_count"] == 0
    assert sim_zero["total_estimated_minutes_saved"] == 0.0
    assert sim_zero["has_sufficient_timing_evidence"] is False

    sim_missing = simulate_wait_reduction(report.cases, "NonExistentStep", 50)
    assert sim_missing["affected_case_count"] == 0
    assert sim_missing["has_sufficient_timing_evidence"] is False


def test_datasets_analyze_api_returns_process_optimization(
    client: TestClient, tmp_path: Path
) -> None:
    admin = client.post(
        "/api/auth/signup/create-organization",
        json={
            "full_name": "Opt Admin",
            "email": "opt@org.io",
            "password": "Password123",
            "confirm_password": "Password123",
            "organization_name": "Opt Org",
            "industry": "Tech",
            "organization_size": "51-200",
        },
    ).json()
    headers = {"Authorization": f"Bearer {admin['access_token']}"}

    wb = tmp_path / "PS03_opt_api.xlsx"
    _create_opt_workbook(wb)

    with wb.open("rb") as fh:
        res = client.post(
            "/api/process-intelligence/datasets/analyze",
            headers=headers,
            files={
                "file": (
                    "PS03_opt_api.xlsx",
                    fh,
                    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
                )
            },
        )
    assert res.status_code == 200, res.text
    body = res.json()
    assert "process_optimization" in body
    assert body["process_optimization"]["summary"]["total_opportunities"] >= 3
