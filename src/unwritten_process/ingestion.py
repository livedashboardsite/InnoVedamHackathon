"""Log ingestion utilities for shuffled CSV/JSON lifecycle event streams."""

import csv
import json
from collections import defaultdict
from datetime import datetime
from pathlib import Path
from typing import Any, Dict, List, Union

from .models import EventRecord, SopDefinition


def parse_timestamp(value: str) -> datetime:
    """Parse ISO-8601 and common operational timestamp formats into a naive/aware datetime."""
    cleaned = value.strip()
    if cleaned.endswith("Z"):
        cleaned = cleaned[:-1] + "+00:00"
    try:
        return datetime.fromisoformat(cleaned)
    except ValueError:
        for fmt in ("%Y-%m-%d %H:%M:%S", "%Y-%m-%d %H:%M", "%d-%m-%Y %H:%M:%S"):
            try:
                return datetime.strptime(cleaned, fmt)
            except ValueError:
                continue
    raise ValueError(f"Unsupported timestamp format: {value!r}")


def _parse_optional_float(raw: Any) -> Any:
    if raw is None or raw == "":
        return None
    return float(raw)


def _row_to_event(row: Dict[str, Any]) -> EventRecord:
    """Normalize heterogeneous column names into an EventRecord."""
    case_id = str(row.get("case_id") or row.get("caseId") or row.get("case") or "").strip()
    activity = str(row.get("activity") or row.get("step") or row.get("event") or "").strip()
    ts_raw = str(row.get("timestamp") or row.get("time") or row.get("event_time") or "").strip()
    if not case_id or not activity or not ts_raw:
        raise ValueError(f"Event row missing required fields (case_id, activity, timestamp): {row}")

    actor = str(row.get("actor") or row.get("resource") or row.get("user") or "unknown").strip()
    lifecycle = str(row.get("lifecycle") or row.get("status") or "complete").strip().lower()
    duration = _parse_optional_float(row.get("duration_minutes") or row.get("processing_minutes"))

    reserved = {
        "case_id", "caseId", "case",
        "activity", "step", "event",
        "timestamp", "time", "event_time",
        "actor", "resource", "user",
        "lifecycle", "status",
        "duration_minutes", "processing_minutes",
    }
    metadata = {k: v for k, v in row.items() if k not in reserved and v not in (None, "")}
    return EventRecord(
        case_id=case_id,
        activity=activity,
        timestamp=parse_timestamp(ts_raw),
        actor=actor,
        lifecycle=lifecycle,
        duration_minutes=duration,
        metadata=metadata,
    )


def load_events(source: Union[str, Path]) -> List[EventRecord]:
    """Load shuffled event records from a CSV or JSON file."""
    path = Path(source)
    if not path.exists():
        raise FileNotFoundError(f"Event log not found: {path}")

    if path.suffix.lower() == ".json":
        with path.open("r", encoding="utf-8") as fh:
            payload = json.load(fh)
        rows = payload if isinstance(payload, list) else payload.get("events", [])
        return [_row_to_event(row) for row in rows]

    if path.suffix.lower() == ".csv":
        with path.open("r", encoding="utf-8", newline="") as fh:
            reader = csv.DictReader(fh)
            return [_row_to_event(row) for row in reader]

    raise ValueError(f"Unsupported event file format: {path.suffix}")


def group_and_sort_events(events: List[EventRecord]) -> Dict[str, List[EventRecord]]:
    """Group shuffled events by case_id and sort each case chronologically."""
    grouped: Dict[str, List[EventRecord]] = defaultdict(list)
    for event in events:
        grouped[event.case_id].append(event)

    lifecycle_order = {"start": 0, "assign": 1, "complete": 2}
    for case_id in grouped:
        grouped[case_id].sort(
            key=lambda e: (e.timestamp, lifecycle_order.get(e.lifecycle, 1), e.activity)
        )
    return dict(grouped)


def load_sop(source: Union[str, Path]) -> SopDefinition:
    """Load domain SOP configuration from a JSON file."""
    path = Path(source)
    with path.open("r", encoding="utf-8") as fh:
        data = json.load(fh)
    return SopDefinition(
        domain=data["domain"],
        standard_path=data["standard_path"],
        authorized_alternatives=data.get("authorized_alternatives", []),
        mandatory_controls=data.get("mandatory_controls", []),
        approval_activities=data.get("approval_activities", []),
        terminal_activities=data.get("terminal_activities", []),
        queue_delay_threshold_minutes=float(data.get("queue_delay_threshold_minutes", 120.0)),
    )
