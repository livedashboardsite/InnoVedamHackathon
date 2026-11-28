"""Tests for Phase A3: Advanced Bottleneck, Workload, Queue Accumulation, and Rework Impact."""

from __future__ import annotations

from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Any, Dict, Iterator, List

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
        mongodb_db_name="unwritten_process_a3_test",
        jwt_secret_key="test-secret-key-at-least-32-bytes-long-for-hs256",
        jwt_algorithm="HS256",
        jwt_access_token_expire_minutes=60,
        jwt_remember_me_expire_days=14,
        cors_origins=["http://localhost:5173"],
    )


@pytest.fixture()
def client(test_settings: Settings) -> Iterator[TestClient]:
    mc = mongomock.MongoClient()
    app = create_app(db=mc["unwritten_process_a3_test"], settings=test_settings)
    with TestClient(app) as c:
        yield c
    mc.close()


def _create_bottleneck_workbook(path: Path) -> None:
    t0 = datetime(2026, 11, 20, 9, 0, 0, tzinfo=timezone.utc)
    std = ["Orbital Intake", "Deep Processing", "Queue Gate", "Final Signoff"]

    sop_rows: List[List[Any]] = [["route", "sequence", "activity", "control"]]
    for idx, act in enumerate(std, start=1):
        sop_rows.append(["Standard", idx, act, "Required" if idx == 3 else "Standard"])

    cases_rows = [
        ["case_id", "priority", "complexity", "opened_at", "status", "route_authorization", "channel", "site"],
        ["B-1", "High", "High", t0.isoformat(), "Completed", "Standard", "Web", "North"],
        ["B-2", "High", "Medium", t0.isoformat(), "Completed", "Standard", "Web", "North"],
        ["B-3", "Low", "Low", t0.isoformat(), "In Progress", "Standard", "Web", "South"],
    ]
    emp_rows = [
        ["employee_id", "name", "department", "role"],
        ["R1", "Meera", "IntakeDept", "Analyst"],
        ["R2", "Kabir", "EngDept", "Specialist"],
        ["R3", "Zara", "ReviewDept", "Reviewer"],
    ]

    events_rows: List[List[Any]] = [
        ["event_id", "case_id", "activity", "lifecycle", "timestamp", "actor_id", "department", "system", "step_instance"]
    ]
    seq = 1

    def add_pair(cid: str, act: str, s_min: int, d_min: int, inst: str, actor: str, dept: str) -> None:
        nonlocal seq
        s = t0 + timedelta(minutes=s_min)
        c = s + timedelta(minutes=d_min)
        events_rows.append([f"E-{seq}", cid, act, "Start", s.isoformat(), actor, dept, "Core", inst])
        seq += 1
        events_rows.append([f"E-{seq}", cid, act, "Complete", c.isoformat(), actor, dept, "Core", inst])
        seq += 1

    # B-1:
    # - Orbital Intake: wait = 10m from opened_at, proc = 5m (9:10 -> 9:15)
    # - Deep Processing: wait = 0m (starts immediately at 9:15), long proc = 60m (9:15 -> 10:15) -> NOT a bottleneck!
    # - Queue Gate: long wait = 150m (10:15 -> 12:45), proc = 10m (12:45 -> 12:55) -> HIGH bottleneck!
    # - Final Signoff: wait = 5m (12:55 -> 13:00), proc = 5m (13:00 -> 13:05)
    add_pair("B-1", "Orbital Intake", 10, 5, "B1-1", "R1", "IntakeDept")
    add_pair("B-1", "Deep Processing", 15, 60, "B1-2", "R2", "EngDept")
    add_pair("B-1", "Queue Gate", 225, 10, "B1-3", "R3", "ReviewDept")
    add_pair("B-1", "Final Signoff", 240, 5, "B1-4", "R3", "ReviewDept")

    # B-2: overlaps B-1 in Queue Gate wait (concurrent backlog = 2!) + rework on Queue Gate
    # - Orbital Intake: wait = 20m, proc = 10m (9:20 -> 9:30)
    # - Deep Processing: wait = 0m, proc = 40m (9:30 -> 10:10)
    # - Queue Gate #1: wait = 140m (10:10 -> 12:30), proc = 15m (12:30 -> 12:45)
    # - Queue Gate #2 (rework): wait = 15m (12:45 -> 13:00), proc = 10m (13:00 -> 13:10)
    # - Final Signoff: wait = 5m (13:10 -> 13:15), proc = 5m (13:15 -> 13:20)
    add_pair("B-2", "Orbital Intake", 20, 10, "B2-1", "R1", "IntakeDept")
    add_pair("B-2", "Deep Processing", 30, 40, "B2-2", "R2", "EngDept")
    add_pair("B-2", "Queue Gate", 210, 15, "B2-3a", "R3", "ReviewDept")
    add_pair("B-2", "Queue Gate", 240, 10, "B2-3b", "R3", "ReviewDept")
    add_pair("B-2", "Final Signoff", 255, 5, "B2-4", "R3", "ReviewDept")

    # B-3: unmatched Start on Orbital Intake (excluded from processing duration!) + invalid timestamp row
    events_rows.append([f"E-{seq}", "B-3", "Orbital Intake", "Start", (t0 + timedelta(minutes=30)).isoformat(), "R1", "IntakeDept", "Core", "B3-1"])
    seq += 1
    events_rows.append([f"E-{seq}", "B-3", "Orbital Intake", "Complete", "invalid-ts", "R1", "IntakeDept", "Core", "B3-bad"])

    _build_minimal_xlsx(
        path,
        {
            "Readme": [["note"], ["Phase A3 bottleneck test"]],
            "Employees": emp_rows,
            "Cases": cases_rows,
            "Event_Log": events_rows,
            "SOP": sop_rows,
            "Policies": [["policy"], ["P1-P5"]],
        },
    )


def test_bottleneck_processing_waiting_workload_queue_and_rework(tmp_path: Path) -> None:
    wb = tmp_path / "PS03_bottleneck_test.xlsx"
    _create_bottleneck_workbook(wb)

    _, validation, discovery = ingest_and_discover_ps03_workbook(wb)
    assert validation.missing_or_invalid_timestamps == 1
    ba = discovery["bottleneck_analysis"]

    # 1. Processing time metrics (unmatched B3-1 excluded!)
    pt = ba["processing_time_metrics"]
    assert pt["paired_instances_count"] == 9
    assert pt["excluded_unmatched_pairs"] == 1
    assert pt["min_minutes"] == 5.0
    assert pt["max_minutes"] == 60.0

    # 2. Waiting time metrics (P2)
    wt = ba["waiting_time_metrics"]
    by_act_wait = {a["activity"]: a for a in wt["by_activity"]}
    # Orbital Intake first-activity waits: 10, 20, 30 -> avg 20.0
    assert by_act_wait["Orbital Intake"]["avg_wait_minutes"] == 20.0
    # Deep Processing had 0m wait in both B-1 and B-2
    assert by_act_wait["Deep Processing"]["avg_wait_minutes"] == 0.0

    # 3. Bottleneck identification: Queue Gate is High; Deep Processing (long proc, 0 wait) is NOT listed!
    b_map = {b["activity"]: b for b in ba["bottleneck_activities"]}
    assert "Queue Gate" in b_map
    assert b_map["Queue Gate"]["severity"] == "High"
    assert "Deep Processing" not in b_map

    # 4. Resource workload
    rw = ba["resource_workload"]
    assert "observation_note" in rw
    res_map = {r["resource"]: r for r in rw["by_resource"]}
    assert res_map["Meera (R1)"]["cases_handled"] == 3
    assert res_map["Zara (R3)"]["activities_handled"] == 5

    # 5. Queue accumulation
    qa = ba["queue_accumulation"]
    assert qa["peak_concurrent_cases"] == 3
    q_act_map = {q["activity"]: q for q in qa["peak_backlog_by_activity"]}
    assert q_act_map["Queue Gate"]["peak_queue_depth"] == 2

    # 6. Rework impact (strictly extra instance B2-3b: proc=10m, wait=15m; no double counting!)
    ri = ba["rework_impact"]
    assert ri["rework_cases_count"] == 1
    assert ri["rework_case_ids"] == ["B-2"]
    assert ri["total_repeated_instances"] == 1
    assert ri["additional_processing_minutes"] == 10.0
    assert ri["additional_waiting_minutes"] == 15.0

    # 7. Delayed cases & metadata
    assert len(ba["delayed_cases"]) == 2
    assert "severity_thresholds" in ba["calculation_metadata"]


def test_bottleneck_empty_dataset(tmp_path: Path) -> None:
    empty_wb = tmp_path / "PS03_empty_a3.xlsx"
    _build_minimal_xlsx(
        empty_wb,
        {
            "Readme": [["note"], ["Empty"]],
            "Employees": [["employee_id", "name"]],
            "Cases": [["case_id", "status"]],
            "Event_Log": [["event_id", "case_id", "activity", "lifecycle", "timestamp"]],
            "SOP": [["route", "sequence", "activity", "control"]],
            "Policies": [["policy"]],
        },
    )
    _, _, discovery = ingest_and_discover_ps03_workbook(empty_wb)
    ba = discovery["bottleneck_analysis"]
    assert ba["processing_time_metrics"]["paired_instances_count"] == 0
    assert ba["processing_time_metrics"]["avg_minutes"] is None
    assert ba["bottleneck_activities"] == []
    assert ba["delayed_cases"] == []
    assert ba["rework_impact"]["rework_cases_count"] == 0


def test_datasets_analyze_api_returns_bottleneck_analysis(
    client: TestClient, tmp_path: Path
) -> None:
    admin = client.post(
        "/api/auth/signup/create-organization",
        json={
            "full_name": "A3 Admin",
            "email": "admin@a3.io",
            "password": "Password123",
            "confirm_password": "Password123",
            "organization_name": "A3 Org",
            "industry": "Tech",
            "organization_size": "51-200",
        },
    ).json()
    headers = {"Authorization": f"Bearer {admin['access_token']}"}

    wb = tmp_path / "PS03_api_a3.xlsx"
    _create_bottleneck_workbook(wb)

    with wb.open("rb") as fh:
        res = client.post(
            "/api/process-intelligence/datasets/analyze",
            headers=headers,
            files={
                "file": (
                    "PS03_api_a3.xlsx",
                    fh,
                    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
                )
            },
        )
    assert res.status_code == 200, res.text
    body = res.json()
    assert "validation" in body
    assert "process_discovery" in body
    assert "bottleneck_analysis" in body
    assert "analysis" in body
    for key in (
        "processing_time_metrics",
        "waiting_time_metrics",
        "bottleneck_activities",
        "resource_workload",
        "queue_accumulation",
        "rework_impact",
        "delayed_cases",
        "cumulative_wait_cases",
        "incomplete_waiting_cases",
        "waiting_cases_summary",
        "calculation_metadata",
    ):
        assert key in body["bottleneck_analysis"]


def test_delayed_cases_threshold_and_incomplete_policy_p4(tmp_path: Path) -> None:
    wb = tmp_path / "PS03_delay_audit.xlsx"
    # Threshold = 120m
    # C-34: Completed, single wait = 34m (<120m) -> waiting only, not delayed
    # C-34-MULTI: Completed, 4 waits of 34m (longest=34m, total=136m >=120m) -> cumulative_wait_cases only
    # C-120: Completed, single wait = 120m (==120m) -> delayed_cases
    # C-150: Completed, single wait = 150m (>120m) -> delayed_cases
    # C-INPROG: In Progress, single wait = 180m (>120m) -> incomplete_waiting_cases, NOT delayed_cases (P4)
    _build_minimal_xlsx(
        wb,
        {
            "Readme": [["note"], ["Delay audit test"]],
            "Employees": [["employee_id", "name", "department"], ["E1", "Alice", "Ops"]],
            "Cases": [
                ["case_id", "opened_at", "status"],
                ["C-34", "2026-01-01T08:00:00", "Completed"],
                ["C-34-MULTI", "2026-01-01T08:00:00", "Completed"],
                ["C-120", "2026-01-01T08:00:00", "Completed"],
                ["C-150", "2026-01-01T08:00:00", "Completed"],
                ["C-INPROG", "2026-01-01T08:00:00", "In Progress"],
            ],
            "Event_Log": [
                ["event_id", "case_id", "activity", "lifecycle", "timestamp", "actor_id", "actor_name", "department", "step_instance"],
                # C-34: 34m wait
                ["EV1", "C-34", "Step A", "Start", "2026-01-01T08:34:00", "E1", "Alice", "Ops", "s1"],
                ["EV2", "C-34", "Step A", "Complete", "2026-01-01T08:44:00", "E1", "Alice", "Ops", "s1"],
                # C-34-MULTI: 4 steps x 34m wait = 136m cumulative, longest = 34m
                ["EV3", "C-34-MULTI", "Step A", "Start", "2026-01-01T08:34:00", "E1", "Alice", "Ops", "m1"],
                ["EV4", "C-34-MULTI", "Step A", "Complete", "2026-01-01T08:44:00", "E1", "Alice", "Ops", "m1"],
                ["EV5", "C-34-MULTI", "Step B", "Start", "2026-01-01T09:18:00", "E1", "Alice", "Ops", "m2"],
                ["EV6", "C-34-MULTI", "Step B", "Complete", "2026-01-01T09:28:00", "E1", "Alice", "Ops", "m2"],
                ["EV7", "C-34-MULTI", "Step C", "Start", "2026-01-01T10:02:00", "E1", "Alice", "Ops", "m3"],
                ["EV8", "C-34-MULTI", "Step C", "Complete", "2026-01-01T10:12:00", "E1", "Alice", "Ops", "m3"],
                ["EV9", "C-34-MULTI", "Step D", "Start", "2026-01-01T10:46:00", "E1", "Alice", "Ops", "m4"],
                ["EV10", "C-34-MULTI", "Step D", "Complete", "2026-01-01T10:56:00", "E1", "Alice", "Ops", "m4"],
                # C-120: exact 120m wait
                ["EV11", "C-120", "Step A", "Start", "2026-01-01T10:00:00", "E1", "Alice", "Ops", "e1"],
                ["EV12", "C-120", "Step A", "Complete", "2026-01-01T10:10:00", "E1", "Alice", "Ops", "e1"],
                # C-150: 150m wait
                ["EV13", "C-150", "Step A", "Start", "2026-01-01T10:30:00", "E1", "Alice", "Ops", "o1"],
                ["EV14", "C-150", "Step A", "Complete", "2026-01-01T10:40:00", "E1", "Alice", "Ops", "o1"],
                # C-INPROG: 180m wait, In Progress (incomplete)
                ["EV15", "C-INPROG", "Step A", "Start", "2026-01-01T11:00:00", "E1", "Alice", "Ops", "i1"],
                ["EV16", "C-INPROG", "Step A", "Complete", "2026-01-01T11:10:00", "E1", "Alice", "Ops", "i1"],
            ],
            "SOP": [
                ["route", "sequence", "activity", "control"],
                ["Standard", 1, "Step A", "Standard"],
            ],
            "Policies": [
                ["policy_id", "description", "threshold_minutes"],
                ["P3", "queue_delay_threshold_minutes", 120],
            ],
        },
    )

    _, _, discovery = ingest_and_discover_ps03_workbook(wb)
    ba = discovery["bottleneck_analysis"]

    delayed_ids = [d["case_id"] for d in ba["delayed_cases"]]
    assert delayed_ids == ["C-150", "C-120"]

    cum_ids = [d["case_id"] for d in ba["cumulative_wait_cases"]]
    assert cum_ids == ["C-34-MULTI"]
    assert ba["cumulative_wait_cases"][0]["longest_wait_minutes"] == 34.0
    assert ba["cumulative_wait_cases"][0]["total_wait_minutes"] == 136.0

    inprog_ids = [d["case_id"] for d in ba["incomplete_waiting_cases"]]
    assert inprog_ids == ["C-INPROG"]
    assert ba["incomplete_waiting_cases"][0]["is_incomplete"] is True
    assert ba["incomplete_waiting_cases"][0]["exceeds_step_threshold"] is True
    assert ba["incomplete_waiting_cases"][0]["classified_as_violation"] is False

    summary = ba["waiting_cases_summary"]
    assert summary["queue_delay_threshold_minutes"] == 120.0
    assert summary["total_cases"] == 5
    assert summary["total_waiting_cases"] == 5
    assert summary["threshold_delayed_completed_cases"] == 2
    assert summary["cumulative_wait_only_cases"] == 1
    assert summary["incomplete_waiting_cases"] == 1

