"""Tests for Phase A2: Process Discovery (variants, DFG, loops/rework, ProcessMapSvg data, API)."""

from __future__ import annotations

from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Any, Dict, Iterator, List

import mongomock
import pytest
from fastapi.testclient import TestClient

from unwritten_process.api import create_app
from unwritten_process.config import Settings
from unwritten_process.ps03_workbook import ingest_and_discover_ps03_workbook
from test_ps03_datasets import _build_minimal_xlsx


@pytest.fixture()
def test_settings() -> Settings:
    return Settings(
        app_env="development",
        mongodb_uri="mongodb://localhost:27017",
        mongodb_db_name="unwritten_process_a2_test",
        jwt_secret_key="test-secret-key-at-least-32-bytes-long-for-hs256",
        jwt_algorithm="HS256",
        jwt_access_token_expire_minutes=60,
        jwt_remember_me_expire_days=14,
        cors_origins=["http://localhost:5173"],
    )


@pytest.fixture()
def client(test_settings: Settings) -> Iterator[TestClient]:
    mc = mongomock.MongoClient()
    app = create_app(db=mc["unwritten_process_a2_test"], settings=test_settings)
    with TestClient(app) as c:
        yield c
    mc.close()


def _create_unseen_ps03_xlsx(path: Path) -> None:
    """Create a PS03 workbook using arbitrary unseen activity names."""
    t0 = datetime(2026, 11, 15, 8, 0, 0, tzinfo=timezone.utc)
    std = ["Quantum Intake", "Plasma Review", "Hyper Approval", "Warp Dispatch"]
    alt = ["Quantum Intake", "Hyper Approval", "Warp Dispatch"]

    sop_rows: List[List[Any]] = [["route", "sequence", "activity", "control"]]
    for i, a in enumerate(std, start=1):
        sop_rows.append(["Standard", i, a, "Required" if i == 3 else "Standard"])
    for i, a in enumerate(alt, start=1):
        sop_rows.append(["Express", i, a, "Alternative"])

    cases_rows = [
        ["case_id", "priority", "complexity", "opened_at", "status", "route_authorization", "channel", "site"],
        ["U-1", "Medium", "Low", t0.isoformat(), "Completed", "Standard", "API", "Lab-1"],
        ["U-2", "Medium", "Low", t0.isoformat(), "Completed", "Standard", "API", "Lab-1"],
        ["U-3", "High", "Low", t0.isoformat(), "Completed", "Approved", "API", "Lab-1"],
        ["U-4", "High", "High", t0.isoformat(), "Completed", "Standard", "API", "Lab-1"],
        ["U-5", "Low", "Medium", t0.isoformat(), "In Progress", "Standard", "API", "Lab-1"],
    ]
    emp_rows = [
        ["employee_id", "name", "department", "role"],
        ["E1", "Nova", "Core", "Operator"],
        ["E2", "Orion", "Core", "Approver"],
    ]

    events_rows: List[List[Any]] = [
        ["event_id", "case_id", "activity", "lifecycle", "timestamp", "actor_id", "department", "system", "step_instance"]
    ]
    seq = 1

    def add(cid: str, act: str, start_m: int, dur_m: int, inst: str, actor: str = "E1") -> None:
        nonlocal seq
        s = t0 + timedelta(minutes=start_m)
        c = s + timedelta(minutes=dur_m)
        # Shuffled order: Complete inserted before Start
        events_rows.append([f"EV-{seq}", cid, act, "Complete", c.isoformat(), actor, "Core", "SysX", inst])
        seq += 1
        events_rows.append([f"EV-{seq}", cid, act, "Start", s.isoformat(), actor, "Core", "SysX", inst])
        seq += 1

    # U-1 and U-2: Standard path (most common variant, 2/5 = 40%)
    for cid in ("U-1", "U-2"):
        for idx, act in enumerate(std):
            add(cid, act, 10 + idx * 20, 10, f"{cid}-{idx}")

    # U-3: Approved alternative path
    for idx, act in enumerate(alt):
        add("U-3", act, 10 + idx * 15, 10, f"U3-{idx}")

    # U-4: Ping-pong rework sequence (Plasma Review -> Hyper Approval -> Plasma Review -> Hyper Approval)
    add("U-4", "Quantum Intake", 10, 10, "U4-1")
    add("U-4", "Plasma Review", 25, 10, "U4-2a")
    add("U-4", "Hyper Approval", 40, 10, "U4-3a", actor="E2")
    add("U-4", "Plasma Review", 55, 10, "U4-2b")
    add("U-4", "Hyper Approval", 70, 10, "U4-3b", actor="E2")
    add("U-4", "Warp Dispatch", 85, 10, "U4-4")

    # U-5: Incomplete case (unclosed Start on Plasma Review)
    add("U-5", "Quantum Intake", 10, 10, "U5-1")
    events_rows.append([f"EV-{seq}", "U-5", "Plasma Review", "Start", (t0 + timedelta(minutes=30)).isoformat(), "E1", "Core", "SysX", "U5-2"])

    _build_minimal_xlsx(
        path,
        {
            "Readme": [["note"], ["Unseen PS03 test"]],
            "Employees": emp_rows,
            "Cases": cases_rows,
            "Event_Log": events_rows,
            "SOP": sop_rows,
            "Policies": [["policy"], ["P1-P5"]],
        },
    )


def test_ps03_discovery_variants_dfg_loops_and_unseen_names(tmp_path: Path) -> None:
    wb = tmp_path / "PS03_unseen_quantum.xlsx"
    _create_unseen_ps03_xlsx(wb)

    report, validation, discovery = ingest_and_discover_ps03_workbook(wb)
    assert validation.total_cases == 5
    assert discovery["total_cases"] == 5
    assert discovery["completed_cases"] == 4
    assert discovery["incomplete_cases"] == 1

    # Step lifecycle & step_instance preserved
    by_case = {c.case_id: c for c in report.cases}
    assert by_case["U-1"].steps[0].step_instance == "U-1-0"
    assert by_case["U-1"].steps[0].lifecycle == "complete"
    assert by_case["U-5"].steps[-1].lifecycle == "in_progress"

    # Variants
    assert len(discovery["variants"]) == 4
    assert discovery["most_common_variant"]["case_count"] == 2
    assert discovery["most_common_variant"]["share_pct"] == 40.0
    assert discovery["most_common_variant"]["path"] == [
        "Quantum Intake",
        "Plasma Review",
        "Hyper Approval",
        "Warp Dispatch",
    ]
    assert len(discovery["alternative_paths"]) == 3

    # Start / End / Node frequencies / DFG
    assert discovery["start_activities"] == {"Quantum Intake": 5}
    assert discovery["end_activities"]["Warp Dispatch"] == 4
    assert discovery["end_activities"]["Plasma Review"] == 1
    assert discovery["node_frequencies"]["Quantum Intake"]["case_count"] == 5
    assert discovery["node_frequencies"]["Quantum Intake"]["case_pct"] == 100.0

    # ProcessMapSvg-compatible edges
    edge_map: Dict[str, Dict[str, Any]] = {e["id"]: e for e in discovery["edges"]}
    assert "Quantum Intake->Plasma Review" in edge_map
    assert edge_map["Quantum Intake->Plasma Review"]["allowedBySop"] is True
    assert edge_map["Quantum Intake->Hyper Approval"]["allowedBySop"] is True
    assert edge_map["Hyper Approval->Plasma Review"]["isLoop"] is True
    assert edge_map["Hyper Approval->Plasma Review"]["allowedBySop"] is False

    # Rework & loops (Policy P5: needs_investigation=True)
    rework = discovery["rework"]
    assert rework["affected_case_count"] == 1
    assert rework["affected_case_ids"] == ["U-4"]
    assert any(r["activity"] == "Hyper Approval" and r["is_approval"] is True for r in rework["repeated_approvals"])
    assert any(s["sequence"] == "Plasma Review -> Hyper Approval" for s in rework["repeated_sequences"])


def test_datasets_analyze_endpoint_returns_discovery(
    client: TestClient, tmp_path: Path
) -> None:
    admin = client.post(
        "/api/auth/signup/create-organization",
        json={
            "full_name": "PI Admin",
            "email": "admin@discovery.io",
            "password": "Password123",
            "confirm_password": "Password123",
            "organization_name": "Discovery Org",
            "industry": "Tech",
            "organization_size": "51-200",
        },
    ).json()
    headers = {"Authorization": f"Bearer {admin['access_token']}"}

    wb = tmp_path / "PS03_unseen_api.xlsx"
    _create_unseen_ps03_xlsx(wb)

    with wb.open("rb") as fh:
        res = client.post(
            "/api/process-intelligence/datasets/analyze",
            headers=headers,
            files={
                "file": (
                    "PS03_unseen_api.xlsx",
                    fh,
                    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
                )
            },
        )
    assert res.status_code == 200, res.text
    payload = res.json()
    assert "validation" in payload
    assert "discovery" in payload
    assert "analysis" in payload
    assert payload["discovery"]["total_cases"] == 5
    assert len(payload["discovery"]["edges"]) >= 5
    assert payload["discovery"]["standard_activities"] == [
        "Quantum Intake",
        "Plasma Review",
        "Hyper Approval",
        "Warp Dispatch",
    ]
    pd = payload["process_discovery"]
    assert pd["eligible_completed_cases"] == 4
    assert pd["incomplete_cases"] == 1
    assert pd["unique_variant_count"] == 4
    assert pd["dominant_variant"]["classification"] == "Standard compliant"
    assert pd["rework_cases"] == ["U-4"]
    assert "directly_follows_graph" in pd
    assert "activity_frequencies" in pd


def test_ps03_discovery_empty_dataset(client: TestClient, tmp_path: Path) -> None:
    empty_wb = tmp_path / "PS03_empty.xlsx"
    _build_minimal_xlsx(
        empty_wb,
        {
            "Readme": [["note"], ["Empty dataset"]],
            "Employees": [["employee_id", "name"]],
            "Cases": [["case_id", "status"]],
            "Event_Log": [["event_id", "case_id", "activity", "lifecycle", "timestamp"]],
            "SOP": [["route", "sequence", "activity", "control"]],
            "Policies": [["policy"]],
        },
    )
    report, validation, discovery = ingest_and_discover_ps03_workbook(empty_wb)
    assert report.total_cases == 0
    assert validation.total_event_records == 0
    assert discovery["total_cases"] == 0
    assert discovery["eligible_completed_cases"] == 0
    assert discovery["unique_variant_count"] == 0
    assert discovery["dominant_variant"] is None
    assert discovery["variants"] == []
    assert discovery["directly_follows_graph"]["edges"] == []
