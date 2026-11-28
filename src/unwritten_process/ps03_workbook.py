"""PS03 Excel workbook ingestion, normalization, P1-P5 reconstruction, and validation."""

from __future__ import annotations

import re
import xml.etree.ElementTree as ET
import zipfile
from collections import defaultdict
from dataclasses import asdict
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple, Union

from .bottlenecks import build_bottleneck_analysis
from .operational_intelligence import build_operational_intelligence
from .optimizer import build_process_optimization
from .sop_comparison import build_sop_comparison
from .conformance import evaluate_conformance
from .ingestion import parse_timestamp
from .models import (
    AnalysisReport,
    EventRecord,
    ReconstructedCase,
    SopDefinition,
    StepTiming,
    WorkbookValidationReport,
)
from .optimizer import generate_recommendations
from .reconstructor import build_dfg, build_process_discovery, compute_bottlenecks, discover_variants

EXCEL_EPOCH = datetime(1899, 12, 30, tzinfo=timezone.utc)
_NS_MAIN = "http://schemas.openxmlformats.org/spreadsheetml/2006/main"
_NS_REL = "http://schemas.openxmlformats.org/officeDocument/2006/relationships"


def _col_letters_to_index(ref: str) -> int:
    letters = "".join(ch for ch in ref if ch.isalpha()).upper()
    idx = 0
    for ch in letters:
        idx = idx * 26 + (ord(ch) - ord("A") + 1)
    return max(0, idx - 1)


def _read_xlsx_sheets_stdlib(path: Path) -> Dict[str, List[Dict[str, Any]]]:
    """Zero-dependency .xlsx reader using zipfile + xml.etree.ElementTree."""
    with zipfile.ZipFile(path, "r") as zf:
        shared_strings: List[str] = []
        if "xl/sharedStrings.xml" in zf.namelist():
            ss_root = ET.fromstring(zf.read("xl/sharedStrings.xml"))
            for si in ss_root.findall(f"{{{_NS_MAIN}}}si"):
                parts = [t.text or "" for t in si.iter(f"{{{_NS_MAIN}}}t")]
                shared_strings.append("".join(parts))

        wb_root = ET.fromstring(zf.read("xl/workbook.xml"))
        rels_root = ET.fromstring(zf.read("xl/_rels/workbook.xml.rels"))
        rel_map: Dict[str, str] = {}
        for rel in rels_root:
            rid = rel.attrib.get("Id")
            target = rel.attrib.get("Target", "")
            if rid:
                clean_target = target.lstrip("/")
                if not clean_target.startswith("xl/"):
                    clean_target = f"xl/{clean_target}"
                rel_map[rid] = clean_target

        sheets_out: Dict[str, List[Dict[str, Any]]] = {}
        for sheet_el in wb_root.findall(f".//{{{_NS_MAIN}}}sheet"):
            name = sheet_el.attrib.get("name", "")
            rid = sheet_el.attrib.get(f"{{{_NS_REL}}}id")
            if not rid or rid not in rel_map:
                continue
            sheet_path = rel_map[rid]
            if sheet_path not in zf.namelist():
                continue

            ws_root = ET.fromstring(zf.read(sheet_path))
            raw_rows: List[List[Any]] = []
            for row_el in ws_root.findall(f".//{{{_NS_MAIN}}}row"):
                row_vals: Dict[int, Any] = {}
                max_col = -1
                for c_el in row_el.findall(f"{{{_NS_MAIN}}}c"):
                    ref = c_el.attrib.get("r", "")
                    col_idx = _col_letters_to_index(ref) if ref else (max_col + 1)
                    max_col = max(max_col, col_idx)
                    c_type = c_el.attrib.get("t", "")

                    val: Any = ""
                    if c_type == "inlineStr":
                        val = "".join(t.text or "" for t in c_el.iter(f"{{{_NS_MAIN}}}t"))
                    else:
                        v_el = c_el.find(f"{{{_NS_MAIN}}}v")
                        if v_el is not None and v_el.text is not None:
                            raw_txt = v_el.text
                            if c_type == "s":
                                s_idx = int(raw_txt)
                                val = shared_strings[s_idx] if 0 <= s_idx < len(shared_strings) else ""
                            elif c_type == "b":
                                val = raw_txt == "1"
                            elif c_type in ("str", "e"):
                                val = raw_txt
                            else:
                                try:
                                    val = float(raw_txt) if "." in raw_txt else int(raw_txt)
                                except ValueError:
                                    val = raw_txt
                    row_vals[col_idx] = val

                if max_col >= 0:
                    raw_rows.append([row_vals.get(i, "") for i in range(max_col + 1)])

            if not raw_rows:
                sheets_out[name] = []
                continue

            headers = [str(h).strip() for h in raw_rows[0]]
            dict_rows: List[Dict[str, Any]] = []
            for r in raw_rows[1:]:
                if not any(str(cell).strip() for cell in r if cell is not None):
                    continue
                row_dict = {
                    headers[i]: (r[i] if i < len(r) else "")
                    for i in range(len(headers))
                    if headers[i]
                }
                dict_rows.append(row_dict)
            sheets_out[name] = dict_rows

        return sheets_out


def read_xlsx_sheets(path: Path) -> Dict[str, List[Dict[str, Any]]]:
    """Read all sheets of an Excel workbook using openpyxl if available, else stdlib XML."""
    try:
        import openpyxl  # type: ignore

        wb = openpyxl.load_workbook(path, data_only=True, read_only=True)
        out: Dict[str, List[Dict[str, Any]]] = {}
        for sheet_name in wb.sheetnames:
            ws = wb[sheet_name]
            rows = list(ws.iter_rows(values_only=True))
            if not rows:
                out[sheet_name] = []
                continue
            headers = [str(h or "").strip() for h in rows[0]]
            items: List[Dict[str, Any]] = []
            for r in rows[1:]:
                if not any(cell is not None and str(cell).strip() != "" for cell in r):
                    continue
                items.append(
                    {
                        headers[i]: (r[i] if i < len(r) else "")
                        for i in range(len(headers))
                        if headers[i]
                    }
                )
            out[sheet_name] = items
        wb.close()
        return out
    except ImportError:
        return _read_xlsx_sheets_stdlib(path)


def _norm_key(key: str) -> str:
    return re.sub(r"[\s-]+", "_", key.strip().lower())


def _norm_row(row: Dict[str, Any]) -> Dict[str, Any]:
    return {_norm_key(k): v for k, v in row.items() if k}


def parse_excel_timestamp(val: Any) -> Optional[datetime]:
    """Parse Excel serial dates, datetime objects, or ISO/common strings into UTC datetime."""
    if val is None or val == "":
        return None
    if isinstance(val, datetime):
        return val.replace(tzinfo=timezone.utc) if val.tzinfo is None else val.astimezone(timezone.utc)
    if isinstance(val, (int, float)) and not isinstance(val, bool):
        if val <= 0:
            return None
        return EXCEL_EPOCH + timedelta(days=float(val))
    raw = str(val).strip()
    if not raw:
        return None
    try:
        dt = parse_timestamp(raw)
        return dt.replace(tzinfo=timezone.utc) if dt.tzinfo is None else dt.astimezone(timezone.utc)
    except ValueError:
        return None


def _find_sheet(sheets: Dict[str, List[Dict[str, Any]]], target: str) -> List[Dict[str, Any]]:
    target_norm = _norm_key(target)
    for name, rows in sheets.items():
        if _norm_key(name) == target_norm:
            return [_norm_row(r) for r in rows]
    return []


def _assert_not_ps04(path: Path, sheets: Dict[str, List[Dict[str, Any]]]) -> None:
    lower_name = path.name.lower()
    if "ps04" in lower_name or "before_it_breaks" in lower_name or "beforeitbreaks" in lower_name:
        raise ValueError(
            f"Workbook '{path.name}' belongs to PS04 (Before It Breaks) and must not be processed as a PS03 dataset."
        )
    sheet_keys = {_norm_key(k) for k in sheets.keys()}
    if "dependencies" in sheet_keys and "event_log" not in sheet_keys:
        raise ValueError(
            f"Workbook '{path.name}' appears to be a dependency/change-impact (PS04) workbook, not a PS03 process log."
        )


def _extract_sop_from_sheet(
    sop_rows: List[Dict[str, Any]],
    domain: str,
) -> Tuple[SopDefinition, List[str], List[List[str]]]:
    grouped: Dict[str, List[Tuple[int, str, str]]] = defaultdict(list)
    for raw in sop_rows:
        route = str(raw.get("route") or raw.get("route_name") or "Standard").strip() or "Standard"
        seq_raw = raw.get("sequence") or raw.get("step") or raw.get("order") or 0
        try:
            seq = int(float(seq_raw))
        except (TypeError, ValueError):
            seq = 0
        activity = str(raw.get("activity") or raw.get("step_name") or "").strip()
        control = str(raw.get("control") or raw.get("control_type") or "").strip()
        if activity:
            grouped[route].append((seq, activity, control))

    for route in grouped:
        grouped[route].sort(key=lambda item: item[0])

    route_names = list(grouped.keys())
    standard_name = next((r for r in route_names if r.lower() == "standard"), route_names[0] if route_names else "Standard")
    std_items = grouped.get(standard_name, [])
    standard_path = [item[1] for item in std_items]

    mandatory_controls = [
        item[1]
        for item in std_items
        if re.search(r"\b(required|mandatory|yes|true|gate|critical)\b", item[2], re.IGNORECASE)
    ]
    approval_activities = [
        item[1]
        for items in grouped.values()
        for item in items
        if re.search(r"approv|sign.?off|authori[sz]", item[1], re.IGNORECASE)
        or re.search(r"approv", item[2], re.IGNORECASE)
    ]
    # Preserve order while deduplicating
    approval_activities = list(dict.fromkeys(approval_activities))

    authorized_alternatives = [
        [item[1] for item in grouped[r]]
        for r in route_names
        if r != standard_name and grouped[r]
    ]
    terminal_activities = [standard_path[-1]] if standard_path else []

    sop = SopDefinition(
        domain=domain,
        standard_path=standard_path,
        authorized_alternatives=authorized_alternatives,
        mandatory_controls=mandatory_controls,
        approval_activities=approval_activities,
        terminal_activities=terminal_activities,
    )
    return sop, standard_path, authorized_alternatives


def _reconstruct_ps03_case(
    case_id: str,
    case_meta: Dict[str, Any],
    case_events: List[EventRecord],
    employees_by_id: Dict[str, Dict[str, Any]],
) -> Tuple[ReconstructedCase, int, List[Dict[str, Any]]]:
    """Implement Policies P1, P2, P4 for a single case using case_id + step_instance."""
    opened_at = parse_excel_timestamp(case_meta.get("opened_at"))
    case_status = str(case_meta.get("status") or "Completed").strip()
    route_auth = str(case_meta.get("route_authorization") or "Standard").strip() or "Standard"

    # Sort raw events chronologically
    lifecycle_rank = {"start": 0, "assign": 1, "complete": 2}
    sorted_events = sorted(
        case_events,
        key=lambda e: (e.timestamp, lifecycle_rank.get(e.lifecycle, 1), e.activity),
    )

    # Policy P1: Pair Start and Complete using (case_id, step_instance)
    buckets: Dict[str, Dict[str, List[EventRecord]]] = defaultdict(lambda: {"start": [], "complete": []})
    for ev in sorted_events:
        key = ev.step_instance or f"{ev.activity}::{ev.event_id or ev.timestamp.isoformat()}"
        if ev.lifecycle == "start":
            buckets[key]["start"].append(ev)
        else:
            buckets[key]["complete"].append(ev)

    paired: List[Dict[str, Any]] = []
    unmatched_count = 0
    unmatched_details: List[Dict[str, Any]] = []

    for step_inst, bucket in buckets.items():
        starts = bucket["start"]
        completes = bucket["complete"]
        first_start = starts[0] if starts else None
        last_complete = completes[-1] if completes else None
        if bool(starts) != bool(completes):
            unmatched_count += 1
            ref = first_start or last_complete
            unmatched_details.append(
                {
                    "case_id": case_id,
                    "step_instance": step_inst,
                    "activity": ref.activity if ref else "",
                    "missing": "complete" if starts and not completes else "start",
                }
            )
        ref_ev = first_start or last_complete
        if not ref_ev:
            continue
        start_ts = first_start.timestamp if first_start else last_complete.timestamp  # type: ignore[union-attr]
        complete_ts = last_complete.timestamp if last_complete else None
        actor_ref = (last_complete or first_start).actor  # type: ignore[union-attr]
        dept_ref = (last_complete or first_start).department  # type: ignore[union-attr]
        emp = employees_by_id.get(actor_ref)
        actor_display = (
            f"{emp.get('name') or emp.get('full_name')} ({actor_ref})"
            if emp and (emp.get("name") or emp.get("full_name"))
            else actor_ref
        )
        dept_display = dept_ref or (str(emp.get("department") or "").strip() if emp else "") or None
        paired.append(
            {
                "step_instance": step_inst,
                "activity": ref_ev.activity,
                "actor": actor_display,
                "department": dept_display,
                "start_ts": start_ts,
                "complete_ts": complete_ts,
                "has_paired_start_complete": first_start is not None and last_complete is not None,
                "lifecycle": "complete" if complete_ts is not None else "in_progress",
            }
        )

    paired.sort(key=lambda p: (p["start_ts"], p["activity"]))

    # Policy P2: waiting time = activity start - previous completion; for first activity use Cases.opened_at
    prior_completion = opened_at or (paired[0]["start_ts"] if paired else datetime.now(timezone.utc))
    steps: List[StepTiming] = []
    ordered_path: List[str] = []
    total_wait = 0.0
    total_proc = 0.0
    longest_wait_step: Optional[str] = None
    longest_wait_minutes = 0.0
    has_unclosed = False

    for p in paired:
        wait_m = max(0.0, (p["start_ts"] - prior_completion).total_seconds() / 60.0)
        if p["complete_ts"] is not None:
            proc_m = max(0.0, (p["complete_ts"] - p["start_ts"]).total_seconds() / 60.0)
            if p["complete_ts"] > prior_completion:
                prior_completion = p["complete_ts"]
        else:
            proc_m = 0.0
            has_unclosed = True

        total_wait += wait_m
        total_proc += proc_m
        if wait_m > longest_wait_minutes:
            longest_wait_minutes = wait_m
            longest_wait_step = p["activity"]

        ordered_path.append(p["activity"])
        steps.append(
            StepTiming(
                activity=p["activity"],
                actor=p["actor"],
                wait_minutes=round(wait_m, 2),
                processing_minutes=round(proc_m, 2),
                step_instance=p["step_instance"],
                lifecycle=p["lifecycle"],
                department=p["department"],
                start_timestamp=p["start_ts"],
                complete_timestamp=p["complete_ts"],
                has_paired_start_complete=p["has_paired_start_complete"],
            )
        )

    start_ref = opened_at or (sorted_events[0].timestamp if sorted_events else datetime.now(timezone.utc))
    end_ref = sorted_events[-1].timestamp if sorted_events else start_ref
    elapsed_minutes = max(0.0, (end_ref - start_ref).total_seconds() / 60.0)

    # Policy P4: incomplete if Cases.status != Completed or any step lacks Complete or 0 events
    is_incomplete = (
        case_status.lower() != "completed"
        or has_unclosed
        or len(steps) == 0
    )

    reconstructed = ReconstructedCase(
        case_id=case_id,
        ordered_path=ordered_path,
        steps=steps,
        elapsed_minutes=round(elapsed_minutes, 2),
        total_wait_minutes=round(total_wait, 2),
        total_processing_minutes=round(total_proc, 2),
        longest_wait_step=longest_wait_step,
        longest_wait_minutes=round(longest_wait_minutes, 2),
        is_incomplete=is_incomplete,
        opened_at=opened_at,
        status=case_status,
        route_authorization=route_auth,
        priority=str(case_meta.get("priority") or "") or None,
        complexity=str(case_meta.get("complexity") or "") or None,
        channel=str(case_meta.get("channel") or "") or None,
        site=str(case_meta.get("site") or "") or None,
    )
    return reconstructed, unmatched_count, unmatched_details


def ingest_and_analyze_ps03_workbook(
    source: Union[str, Path],
) -> Tuple[AnalysisReport, WorkbookValidationReport]:
    """Ingest, validate, normalize, and analyze an official PS03 Excel workbook."""
    path = Path(source)
    if not path.exists():
        raise FileNotFoundError(f"Workbook not found: {path}")

    sheets = read_xlsx_sheets(path)
    _assert_not_ps04(path, sheets)

    sheet_keys = {_norm_key(name) for name in sheets.keys()}
    missing_sheets = [
        req for req in ("Cases", "Event_Log", "SOP") if _norm_key(req) not in sheet_keys
    ]
    if missing_sheets:
        raise ValueError(
            f"Workbook is missing required PS03 sheet(s): {', '.join(missing_sheets)}."
        )

    employees_rows = _find_sheet(sheets, "Employees")
    cases_rows = _find_sheet(sheets, "Cases")
    event_rows = _find_sheet(sheets, "Event_Log")
    sop_rows = _find_sheet(sheets, "SOP")

    employees_by_id: Dict[str, Dict[str, Any]] = {}
    for emp in employees_rows:
        emp_id = str(emp.get("employee_id") or emp.get("actor_id") or "").strip()
        if emp_id:
            employees_by_id[emp_id] = emp

    cases_by_id: Dict[str, Dict[str, Any]] = {}
    invalid_ts_count = 0
    for c in cases_rows:
        cid = str(c.get("case_id") or "").strip()
        if cid:
            cases_by_id[cid] = c
            if c.get("opened_at") not in (None, "") and parse_excel_timestamp(c.get("opened_at")) is None:
                invalid_ts_count += 1

    seen_event_keys = set()
    duplicate_events = 0
    duplicate_ids: List[str] = []
    missing_case_refs = 0
    missing_emp_refs = 0
    start_count = 0
    complete_count = 0
    activities_set = set()
    events_by_case: Dict[str, List[EventRecord]] = defaultdict(list)

    for raw in event_rows:
        ev_id = str(raw.get("event_id") or "").strip()
        case_id = str(raw.get("case_id") or "").strip()
        activity = str(raw.get("activity") or "").strip()
        lifecycle = str(raw.get("lifecycle") or "complete").strip().lower()
        actor_id = str(raw.get("actor_id") or raw.get("actor") or "unknown").strip()
        department = str(raw.get("department") or "").strip() or None
        system = str(raw.get("system") or "").strip() or None
        step_instance = str(raw.get("step_instance") or "").strip() or None

        if lifecycle == "start":
            start_count += 1
        elif lifecycle == "complete":
            complete_count += 1

        if activity:
            activities_set.add(activity)

        ts = parse_excel_timestamp(raw.get("timestamp"))
        if ts is None:
            invalid_ts_count += 1
            continue

        dedup_key = ev_id or f"{case_id}|{activity}|{lifecycle}|{step_instance}|{ts.isoformat()}"
        if dedup_key in seen_event_keys:
            duplicate_events += 1
            if ev_id:
                duplicate_ids.append(ev_id)
            continue
        seen_event_keys.add(dedup_key)

        if case_id not in cases_by_id:
            missing_case_refs += 1
        if actor_id and actor_id != "unknown" and actor_id not in employees_by_id:
            missing_emp_refs += 1

        events_by_case[case_id].append(
            EventRecord(
                case_id=case_id,
                activity=activity,
                timestamp=ts,
                actor=actor_id,
                lifecycle=lifecycle,
                event_id=ev_id or None,
                step_instance=step_instance,
                department=department,
                system=system,
            )
        )

    domain_name = path.stem
    sop, standard_activities, approved_alternatives = _extract_sop_from_sheet(sop_rows, domain_name)

    reconstructed_cases: List[ReconstructedCase] = []
    unmatched_total = 0
    unmatched_details: List[Dict[str, Any]] = []

    all_case_ids = sorted(set(cases_by_id.keys()) | set(events_by_case.keys()))
    for cid in all_case_ids:
        c_meta = cases_by_id.get(cid, {"status": "Completed", "route_authorization": "Standard"})
        rc, u_cnt, u_det = _reconstruct_ps03_case(
            cid, c_meta, events_by_case.get(cid, []), employees_by_id
        )
        reconstructed_cases.append(rc)
        unmatched_total += u_cnt
        unmatched_details.extend(u_det)

    variants = discover_variants(reconstructed_cases)
    dfg_edges = build_dfg(reconstructed_cases)
    deviations = evaluate_conformance(
        reconstructed_cases, sop, p5_investigation_only=True
    )
    bottlenecks = compute_bottlenecks(reconstructed_cases)
    recommendations = generate_recommendations(
        reconstructed_cases, deviations, bottlenecks
    )

    report = AnalysisReport(
        domain=domain_name,
        total_cases=len(reconstructed_cases),
        total_events=sum(len(v) for v in events_by_case.values()),
        cases=reconstructed_cases,
        variants=variants,
        dfg_edges=dfg_edges,
        deviations=deviations,
        bottlenecks=bottlenecks,
        recommendations=recommendations,
    )

    validation = WorkbookValidationReport(
        workbook_name=path.name,
        total_cases=len(cases_by_id),
        total_event_records=len(event_rows),
        total_employees=len(employees_by_id),
        total_activities=len(activities_set),
        start_events_count=start_count,
        complete_events_count=complete_count,
        unmatched_lifecycle_events=unmatched_total,
        duplicate_events=duplicate_events,
        missing_case_references=missing_case_refs,
        missing_employee_references=missing_emp_refs,
        standard_sop_activities=standard_activities,
        approved_alternative_activities=approved_alternatives,
        missing_or_invalid_timestamps=invalid_ts_count,
        unmatched_lifecycle_details=unmatched_details,
        duplicate_event_ids=duplicate_ids,
    )
    return report, validation


def ingest_and_discover_ps03_workbook(
    source: Union[str, Path],
) -> Tuple[AnalysisReport, WorkbookValidationReport, Dict[str, Any]]:
    """Ingest, validate, and return analysis + Process Discovery + Bottleneck Analysis."""
    path = Path(source)
    report, validation = ingest_and_analyze_ps03_workbook(path)
    sheets = read_xlsx_sheets(path)
    sop_rows = _find_sheet(sheets, "SOP")
    sop, _, _ = _extract_sop_from_sheet(sop_rows, path.stem)
    discovery = build_process_discovery(report.cases, sop)
    bottleneck_analysis = build_bottleneck_analysis(report.cases, sop)
    sop_comparison = build_sop_comparison(report.cases, sop)
    discovery["bottleneck_analysis"] = bottleneck_analysis
    discovery["sop_comparison"] = sop_comparison
    oi = build_operational_intelligence(
        report.cases, sop, bottleneck_analysis, sop_comparison
    )
    discovery["operational_intelligence"] = oi
    discovery["process_optimization"] = build_process_optimization(
        report.cases, sop, bottleneck_analysis, sop_comparison, oi
    )
    return report, validation, discovery
