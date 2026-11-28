"""Service bridging MongoDB `event_logs` into the existing Process Intelligence pipeline."""

from __future__ import annotations

from collections import Counter, defaultdict
from dataclasses import asdict
from datetime import datetime, time, timezone
from typing import Any, Dict, List, Optional, Tuple

from fastapi import HTTPException, status
from pymongo import ASCENDING
from pymongo.database import Database

from ..ingestion import parse_timestamp
from ..models import EventRecord, SopDefinition
from ..pipeline import analyze_events
from ..sop_comparison import build_sop_comparison
from .models import LiveAnalysisRequest, LiveAnalysisResponse


def _parse_bound(raw: str, is_end: bool = False) -> datetime:
    cleaned = raw.strip()
    is_date_only = len(cleaned) == 10 and cleaned[4] == "-" and cleaned[7] == "-"
    try:
        dt = parse_timestamp(cleaned)
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Invalid date/timestamp filter: {raw}",
        ) from exc

    if dt.tzinfo is None:
        dt = dt.replace(tzinfo=timezone.utc)
    else:
        dt = dt.astimezone(timezone.utc)

    if is_date_only and is_end:
        dt = datetime.combine(dt.date(), time(23, 59, 59, 999999), tzinfo=timezone.utc)
    elif is_date_only and not is_end:
        dt = datetime.combine(dt.date(), time(0, 0, 0), tzinfo=timezone.utc)
    return dt


def _normalize_mongo_timestamp(raw: Any) -> datetime:
    if isinstance(raw, datetime):
        if raw.tzinfo is None:
            return raw.replace(tzinfo=timezone.utc)
        return raw.astimezone(timezone.utc)
    if isinstance(raw, str) and raw.strip():
        dt = parse_timestamp(raw)
        if dt.tzinfo is None:
            return dt.replace(tzinfo=timezone.utc)
        return dt.astimezone(timezone.utc)
    raise ValueError("Missing or invalid timestamp")


class LiveProcessIntelligenceService:
    """Runs process discovery, conformance, and bottleneck analysis on MongoDB `event_logs`."""

    def __init__(self, db: Database) -> None:
        self._db = db

    def _resolve_sop(
        self,
        organization_id: str,
        process_name: Optional[str],
        payload: LiveAnalysisRequest,
    ) -> Tuple[SopDefinition, bool, Dict[str, Any]]:
        domain_label = (process_name or "all_processes").strip() or "all_processes"

        # 1. Persisted organization SOP takes strict priority over manual fallback
        if process_name:
            proc_clean = process_name.strip()
            stored = self._db["sops"].find_one(
                {
                    "organization_id": organization_id,
                    "is_active": True,
                    "$or": [{"process_name": proc_clean}, {"domain": proc_clean}],
                }
            )
            if stored:
                has_rules = bool(
                    stored.get("standard_path")
                    or stored.get("mandatory_controls")
                    or stored.get("authorized_alternatives")
                )
                updated_val = stored.get("updated_at")
                updated_iso = (
                    updated_val.isoformat()
                    if isinstance(updated_val, datetime)
                    else (str(updated_val) if updated_val else None)
                )
                meta = {
                    "sop_id": str(stored.get("_id")),
                    "sop_name": str(stored.get("sop_name") or stored.get("process_name") or domain_label),
                    "sop_version": int(stored.get("version", 1)),
                    "sop_updated_at": updated_iso,
                    "sop_source": "persisted",
                }
                return (
                    SopDefinition(
                        domain=str(stored.get("process_name") or stored.get("domain") or domain_label),
                        standard_path=list(stored.get("standard_path", [])),
                        authorized_alternatives=list(stored.get("authorized_alternatives", [])),
                        mandatory_controls=list(stored.get("mandatory_controls", [])),
                        approval_activities=list(stored.get("approval_activities", [])),
                        terminal_activities=list(stored.get("terminal_activities", [])),
                        queue_delay_threshold_minutes=float(
                            stored.get("queue_delay_threshold_minutes", 120.0)
                        ),
                    ),
                    has_rules,
                    meta,
                )

        # 2. Optional manually supplied LiveSopInput fallback when no persisted SOP exists
        if payload.sop is not None:
            has_rules = bool(
                payload.sop.standard_path
                or payload.sop.mandatory_controls
                or payload.sop.authorized_alternatives
            )
            meta = {
                "sop_id": None,
                "sop_name": payload.sop.domain or f"{domain_label} (Ad-hoc SOP)",
                "sop_version": None,
                "sop_updated_at": None,
                "sop_source": "manual_fallback" if has_rules else "none",
            }
            return (
                SopDefinition(
                    domain=payload.sop.domain or domain_label,
                    standard_path=payload.sop.standard_path,
                    authorized_alternatives=payload.sop.authorized_alternatives,
                    mandatory_controls=payload.sop.mandatory_controls,
                    approval_activities=payload.sop.approval_activities,
                    terminal_activities=payload.sop.terminal_activities,
                    queue_delay_threshold_minutes=payload.sop.queue_delay_threshold_minutes,
                ),
                has_rules,
                meta,
            )

        return (
            SopDefinition(domain=domain_label, standard_path=[]),
            False,
            {
                "sop_id": None,
                "sop_name": None,
                "sop_version": None,
                "sop_updated_at": None,
                "sop_source": "none",
            },
        )

    def _normalize_events(
        self, docs: List[Dict[str, Any]]
    ) -> Tuple[List[EventRecord], int, bool]:
        events: List[EventRecord] = []
        skipped = 0
        has_lifecycle_durations = False

        for doc in docs:
            case_id = str(doc.get("case_id") or "").strip()
            activity = str(doc.get("activity") or "").strip()
            if not case_id or not activity:
                skipped += 1
                continue

            try:
                ts = _normalize_mongo_timestamp(doc.get("timestamp"))
            except ValueError:
                skipped += 1
                continue

            meta = doc.get("metadata") if isinstance(doc.get("metadata"), dict) else {}
            lifecycle = str(
                meta.get("lifecycle") or doc.get("lifecycle") or "complete"
            ).strip().lower()
            raw_dur = meta.get("duration_minutes")
            if raw_dur is None:
                raw_dur = doc.get("duration_minutes")

            duration_minutes: Optional[float] = None
            if raw_dur not in (None, ""):
                try:
                    duration_minutes = float(raw_dur)
                    has_lifecycle_durations = True
                except (TypeError, ValueError):
                    duration_minutes = None

            if lifecycle == "start":
                has_lifecycle_durations = True

            actor = str(doc.get("resource") or doc.get("actor") or "unknown").strip() or "unknown"
            events.append(
                EventRecord(
                    case_id=case_id,
                    activity=activity,
                    timestamp=ts,
                    actor=actor,
                    lifecycle=lifecycle,
                    duration_minutes=duration_minutes,
                    metadata={
                        "process_name": doc.get("process_name"),
                        "department": doc.get("department"),
                        "previous_status": doc.get("previous_status"),
                        "new_status": doc.get("new_status"),
                        **meta,
                    },
                )
            )

        return events, skipped, has_lifecycle_durations

    def analyze_live(
        self, organization_id: str, payload: LiveAnalysisRequest
    ) -> LiveAnalysisResponse:
        query: Dict[str, Any] = {"organization_id": organization_id}
        if payload.process_name:
            query["process_name"] = payload.process_name.strip()

        ts_filter: Dict[str, Any] = {}
        if payload.start_date:
            ts_filter["$gte"] = _parse_bound(payload.start_date, is_end=False)
        if payload.end_date:
            ts_filter["$lte"] = _parse_bound(payload.end_date, is_end=True)
        if ts_filter:
            query["timestamp"] = ts_filter

        raw_docs = list(
            self._db["event_logs"].find(query).sort("timestamp", ASCENDING)
        )
        available_processes = sorted(
            str(p).strip()
            for p in self._db["event_logs"].distinct(
                "process_name", {"organization_id": organization_id}
            )
            if p and str(p).strip()
        )
        events, skipped, has_lifecycle_durations = self._normalize_events(raw_docs)
        sop, sop_available, sop_meta = self._resolve_sop(
            organization_id, payload.process_name, payload
        )
        analysis_ts = datetime.now(timezone.utc).isoformat()

        if not events:
            return LiveAnalysisResponse(
                organization_id=organization_id,
                process_name=sop.domain,
                available_processes=available_processes,
                sop_available=sop_available,
                sop_id=sop_meta["sop_id"],
                sop_name=sop_meta["sop_name"],
                sop_version=sop_meta["sop_version"],
                sop_updated_at=sop_meta["sop_updated_at"],
                sop_source=sop_meta["sop_source"],
                analysis_timestamp=analysis_ts,
                data_source="LIVE ORGANIZATION DATA",
                processing_time_supported=False,
                total_cases=0,
                total_events=0,
                skipped_events=skipped,
                activity_frequencies={},
                repeated_activities=[],
                process_variants=[],
                directly_follows_graph={},
                waiting_time_metrics=[],
                processing_time_metrics=[],
                deviations=[],
                recommendations=[],
                supporting_case_ids=[],
                cases=[],
            )

        report = analyze_events(events, sop)

        activity_counts: Counter = Counter()
        repeat_case_map: Dict[str, List[str]] = defaultdict(list)
        repeat_totals: Counter = Counter()
        for case in report.cases:
            per_case = Counter(case.ordered_path)
            activity_counts.update(per_case)
            for act, cnt in per_case.items():
                if cnt > 1:
                    repeat_totals[act] += cnt - 1
                    repeat_case_map[act].append(case.case_id)

        repeated_activities = [
            {
                "activity": act,
                "extra_repetitions": count,
                "affected_cases": len(repeat_case_map[act]),
                "case_ids": repeat_case_map[act],
            }
            for act, count in repeat_totals.most_common()
        ]

        waiting_time_metrics = [
            {
                "step": b.step,
                "occurrences": b.occurrences,
                "avg_wait_minutes": b.avg_wait_minutes,
                "max_wait_minutes": b.max_wait_minutes,
                "example_case_ids": b.example_case_ids,
            }
            for b in report.bottlenecks
        ]

        processing_time_metrics = (
            [
                {
                    "step": b.step,
                    "occurrences": b.occurrences,
                    "avg_processing_minutes": b.avg_processing_minutes,
                }
                for b in report.bottlenecks
            ]
            if has_lifecycle_durations
            else []
        )

        deviations = (
            [asdict(d) for d in report.deviations] if sop_available else []
        )
        recommendations = [
            asdict(r)
            for r in report.recommendations
            if sop_available or r.target_issue == "queue_delay"
        ]

        supporting_ids: List[str] = []
        for rec in recommendations:
            for cid in rec.get("supporting_case_ids", []):
                if cid not in supporting_ids:
                    supporting_ids.append(cid)

        sop_comparison = (
            build_sop_comparison(report.cases, sop) if sop_available else None
        )

        return LiveAnalysisResponse(
            organization_id=organization_id,
            process_name=sop.domain,
            available_processes=available_processes,
            sop_available=sop_available,
            sop_id=sop_meta["sop_id"],
            sop_name=sop_meta["sop_name"],
            sop_version=sop_meta["sop_version"],
            sop_updated_at=sop_meta["sop_updated_at"],
            sop_source=sop_meta["sop_source"],
            analysis_timestamp=analysis_ts,
            data_source="LIVE ORGANIZATION DATA",
            processing_time_supported=has_lifecycle_durations,
            total_cases=report.total_cases,
            total_events=report.total_events,
            skipped_events=skipped,
            activity_frequencies=dict(activity_counts.most_common()),
            repeated_activities=repeated_activities,
            process_variants=[asdict(v) for v in report.variants],
            directly_follows_graph=report.dfg_edges,
            waiting_time_metrics=waiting_time_metrics,
            processing_time_metrics=processing_time_metrics,
            deviations=deviations,
            recommendations=recommendations,
            supporting_case_ids=supporting_ids,
            cases=[asdict(c) for c in report.cases],
            sop_comparison=sop_comparison,
        )
