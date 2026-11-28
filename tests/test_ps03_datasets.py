"""Tests for official PS03 Excel workbook ingestion, normalization, P1-P5 policies, and validation."""

from __future__ import annotations

import zipfile
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Any, Dict, List
from xml.sax.saxutils import escape

import pytest

from unwritten_process.ps03_workbook import ingest_and_analyze_ps03_workbook

ROOT = Path(__file__).resolve().parents[1]
DATASETS_DIR = ROOT / "data" / "datasets"
OFFICIAL_WORKBOOKS = [
    "PS03_2_Procure_to_Pay.xlsx",
    "PS03_3_IT_Incident.xlsx",
    "PS03_4_Employee_Onboarding.xlsx",
]


def _col_name(idx: int) -> str:
    res = ""
    n = idx + 1
    while n > 0:
        n, rem = divmod(n - 1, 26)
        res = chr(65 + rem) + res
    return res


def _build_minimal_xlsx(path: Path, sheets: Dict[str, List[List[Any]]]) -> None:
    """Write a valid .xlsx archive using Python stdlib for deterministic testing."""
    sheet_names = list(sheets.keys())
    with zipfile.ZipFile(path, "w", zipfile.ZIP_DEFLATED) as zf:
        ct_overrides = "".join(
            f'<Override PartName="/xl/worksheets/sheet{i}.xml" '
            'ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>'
            for i in range(1, len(sheet_names) + 1)
        )
        zf.writestr(
            "[Content_Types].xml",
            '<?xml version="1.0" encoding="UTF-8"?>'
            '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">'
            '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>'
            '<Default Extension="xml" ContentType="application/xml"/>'
            '<Override PartName="/xl/workbook.xml" '
            'ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>'
            f"{ct_overrides}</Types>",
        )
        zf.writestr(
            "_rels/.rels",
            '<?xml version="1.0" encoding="UTF-8"?>'
            '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
            '<Relationship Id="rId1" '
            'Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" '
            'Target="xl/workbook.xml"/></Relationships>',
        )
        wb_sheets = "".join(
            f'<sheet name="{escape(name)}" sheetId="{i}" r:id="rId{i}"/>'
            for i, name in enumerate(sheet_names, start=1)
        )
        zf.writestr(
            "xl/workbook.xml",
            '<?xml version="1.0" encoding="UTF-8"?>'
            '<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" '
            'xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">'
            f"<sheets>{wb_sheets}</sheets></workbook>",
        )
        wb_rels = "".join(
            f'<Relationship Id="rId{i}" '
            'Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" '
            f'Target="worksheets/sheet{i}.xml"/>'
            for i in range(1, len(sheet_names) + 1)
        )
        zf.writestr(
            "xl/_rels/workbook.xml.rels",
            '<?xml version="1.0" encoding="UTF-8"?>'
            '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
            f"{wb_rels}</Relationships>",
        )

        for idx, name in enumerate(sheet_names, start=1):
            rows_xml = []
            for r_i, row in enumerate(sheets[name], start=1):
                cells_xml = []
                for c_i, val in enumerate(row):
                    ref = f"{_col_name(c_i)}{r_i}"
                    if isinstance(val, (int, float)) and not isinstance(val, bool):
                        cells_xml.append(f'<c r="{ref}"><v>{val}</v></c>')
                    else:
                        txt = escape(str("" if val is None else val))
                        cells_xml.append(
                            f'<c r="{ref}" t="inlineStr"><is><t>{txt}</t></is></c>'
                        )
                rows_xml.append(f'<row r="{r_i}">{"".join(cells_xml)}</row>')
            zf.writestr(
                f"xl/worksheets/sheet{idx}.xml",
                '<?xml version="1.0" encoding="UTF-8"?>'
                '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">'
                f'<sheetData>{"".join(rows_xml)}</sheetData></worksheet>',
            )


def _excel_serial(dt: datetime) -> float:
    epoch = datetime(1899, 12, 30, tzinfo=timezone.utc)
    return (dt - epoch).total_seconds() / 86400.0


@pytest.mark.parametrize(
    "filename,std_steps,alt_steps",
    [
        (
            "PS03_2_Procure_to_Pay.xlsx",
            ["Create Requisition", "Manager Approval", "Issue PO", "Invoice Match", "Pay Vendor"],
            ["Create Requisition", "Issue PO", "Pay Vendor"],
        ),
        (
            "PS03_3_IT_Incident.xlsx",
            ["Log Ticket", "Triage", "Security Review", "Resolve", "Close"],
            ["Log Ticket", "Triage", "Resolve", "Close"],
        ),
        (
            "PS03_4_Employee_Onboarding.xlsx",
            ["Offer Accepted", "Background Check", "IT Setup", "Orientation", "Day One Complete"],
            ["Offer Accepted", "Background Check", "IT Setup", "Day One Complete"],
        ),
    ],
)
def test_ps03_workbook_policies_and_validation(
    tmp_path: Path, filename: str, std_steps: List[str], alt_steps: List[str]
) -> None:
    wb_path = tmp_path / filename
    t0 = datetime(2026, 11, 10, 9, 0, 0, tzinfo=timezone.utc)

    sop_rows: List[List[Any]] = [["route", "sequence", "activity", "control"]]
    for i, act in enumerate(std_steps, start=1):
        ctrl = "Required" if i == 2 else "Standard"
        sop_rows.append(["Standard", i, act, ctrl])
    for i, act in enumerate(alt_steps, start=1):
        sop_rows.append(["Fast Track", i, act, "Alternative"])

    cases_rows = [
        ["case_id", "priority", "complexity", "opened_at", "status", "route_authorization", "channel", "site"],
        ["C-STD", "Medium", "Low", _excel_serial(t0), "Completed", "Standard", "Portal", "HQ"],
        ["C-ALT-OK", "High", "Low", t0.isoformat(), "Completed", "Approved", "Portal", "HQ"],
        ["C-ALT-NO", "High", "Low", t0.isoformat(), "Completed", "Pending", "Email", "Remote"],
        ["C-INC", "Medium", "Medium", t0.isoformat(), "In Progress", "Standard", "Portal", "HQ"],
        ["C-REP", "Low", "High", t0.isoformat(), "Completed", "Standard", "Portal", "HQ"],
    ]

    employees_rows = [
        ["employee_id", "name", "department", "role"],
        ["EMP-1", "Asha Rao", "Operations", "Specialist"],
        ["EMP-2", "Vikram Sen", "Management", "Approver"],
    ]

    # Build shuffled Event_Log rows with Start/Complete pairs (P1)
    events_rows: List[List[Any]] = [
        ["event_id", "case_id", "activity", "lifecycle", "timestamp", "actor_id", "department", "system", "step_instance"]
    ]
    ev_seq = 1

    def _add_pair(cid: str, act: str, start_min: int, dur_min: int, step_inst: str, actor: str = "EMP-1") -> None:
        nonlocal ev_seq
        s_ts = t0 + timedelta(minutes=start_min)
        c_ts = s_ts + timedelta(minutes=dur_min)
        events_rows.append([f"EV-{ev_seq}", cid, act, "Complete", _excel_serial(c_ts), actor, "Ops", "ERP", step_inst])
        ev_seq += 1
        events_rows.append([f"EV-{ev_seq}", cid, act, "Start", _excel_serial(s_ts), actor, "Ops", "ERP", step_inst])
        ev_seq += 1

    # C-STD: first activity starts 15m after opened_at (P2)
    cur = 15
    for idx, act in enumerate(std_steps, start=1):
        _add_pair("C-STD", act, cur, 10, f"S{idx}")
        cur += 20

    # C-ALT-OK (P3 valid)
    cur = 10
    for idx, act in enumerate(alt_steps, start=1):
        _add_pair("C-ALT-OK", act, cur, 10, f"A{idx}")
        cur += 15

    # C-ALT-NO (P3 unauthorized)
    cur = 10
    for idx, act in enumerate(alt_steps, start=1):
        _add_pair("C-ALT-NO", act, cur, 10, f"U{idx}")
        cur += 15

    # C-INC (P4 incomplete: only first step + unmatched Start on second step)
    _add_pair("C-INC", std_steps[0], 10, 10, "I1")
    events_rows.append([f"EV-{ev_seq}", "C-INC", std_steps[1], "Start", (t0 + timedelta(minutes=30)).isoformat(), "EMP-2", "Ops", "ERP", "I2"])
    ev_seq += 1

    # C-REP (P5 repeated second activity)
    _add_pair("C-REP", std_steps[0], 10, 10, "R1")
    _add_pair("C-REP", std_steps[1], 25, 10, "R2a", actor="EMP-2")
    _add_pair("C-REP", std_steps[1], 40, 10, "R2b", actor="EMP-2")
    for idx, act in enumerate(std_steps[2:], start=3):
        _add_pair("C-REP", act, 55 + (idx - 3) * 15, 10, f"R{idx}")

    # Add 1 duplicate event and 1 invalid timestamp to test validation report
    events_rows.append(events_rows[1][:])
    events_rows.append(["EV-BAD-TS", "C-STD", std_steps[0], "Complete", "not-a-timestamp", "EMP-UNKNOWN", "Ops", "ERP", "S99"])

    _build_minimal_xlsx(
        wb_path,
        {
            "Readme": [["info"], [filename]],
            "Employees": employees_rows,
            "Cases": cases_rows,
            "Event_Log": events_rows,
            "SOP": sop_rows,
            "Policies": [["policy", "description"], ["P1", "Pair Start/Complete"]],
        },
    )

    report, validation = ingest_and_analyze_ps03_workbook(wb_path)
    assert report.total_cases == 5
    assert validation.total_cases == 5
    assert validation.total_employees == 2
    assert validation.duplicate_events == 1
    assert validation.missing_or_invalid_timestamps == 1
    assert validation.unmatched_lifecycle_events == 1
    assert validation.standard_sop_activities == std_steps
    assert validation.approved_alternative_activities == [alt_steps]

    by_case = {c.case_id: c for c in report.cases}
    # Shuffled events sorted chronologically & P2 wait from opened_at (15m)
    assert by_case["C-STD"].ordered_path == std_steps
    assert by_case["C-STD"].steps[0].wait_minutes == 15.0
    assert by_case["C-STD"].steps[0].processing_minutes == 10.0

    dev_map = {d.case_id: d for d in report.deviations}
    assert dev_map["C-STD"].classification == "standard"
    assert dev_map["C-STD"].is_harmful is False

    # P3: Approved vs Unauthorized alternative
    assert dev_map["C-ALT-OK"].classification == "approved_fast_path"
    assert dev_map["C-ALT-OK"].is_beneficial_alternative is True
    assert dev_map["C-ALT-OK"].is_harmful is False

    assert "unauthorized_route" in dev_map["C-ALT-NO"].flags
    assert dev_map["C-ALT-NO"].is_harmful is True

    # P4: Incomplete never classified as completed violation
    assert dev_map["C-INC"].classification == "incomplete"
    assert dev_map["C-INC"].is_harmful is False

    # P5: Repeated activity flagged for investigation, not auto-classified as harmful violation
    assert dev_map["C-REP"].needs_investigation is True
    assert dev_map["C-REP"].is_harmful is False


def test_ps04_workbook_is_rejected(tmp_path: Path) -> None:
    ps04_path = tmp_path / "PS04_Before_It_Breaks.xlsx"
    _build_minimal_xlsx(
        ps04_path,
        {
            "Components": [["component_id", "name"], ["SVC-1", "Auth"]],
            "Dependencies": [["provider", "consumer"], ["SVC-1", "SVC-2"]],
        },
    )
    with pytest.raises(ValueError, match="PS04"):
        ingest_and_analyze_ps03_workbook(ps04_path)


def test_official_datasets_on_disk_when_present() -> None:
    present = [DATASETS_DIR / name for name in OFFICIAL_WORKBOOKS if (DATASETS_DIR / name).exists()]
    if not present:
        pytest.skip("Official .xlsx datasets not placed in data/datasets/ yet.")
    for wb in present:
        report, validation = ingest_and_analyze_ps03_workbook(wb)
        assert report.total_cases > 0
        assert validation.total_event_records > 0
