"""Phase A3: Advanced Bottleneck, Workload, Queue Accumulation, and Rework Impact Analysis."""

from __future__ import annotations

import math
from collections import Counter, defaultdict
from datetime import datetime, timedelta, timezone
from typing import Any, Dict, List, Optional, Tuple

from .models import ReconstructedCase, SopDefinition


def _percentile(sorted_vals: List[float], pct: float) -> float:
    if not sorted_vals:
        return 0.0
    if len(sorted_vals) == 1:
        return round(sorted_vals[0], 2)
    idx = (pct / 100.0) * (len(sorted_vals) - 1)
    lo = int(math.floor(idx))
    hi = int(math.ceil(idx))
    if lo == hi:
        return round(sorted_vals[lo], 2)
    frac = idx - lo
    return round(sorted_vals[lo] * (1.0 - frac) + sorted_vals[hi] * frac, 2)


def _median(sorted_vals: List[float]) -> float:
    return _percentile(sorted_vals, 50.0)


def _sweep_max_concurrency(intervals: List[Tuple[datetime, datetime]]) -> Tuple[int, Optional[str]]:
    """Compute peak concurrent intervals and timestamp using a deterministic sweep-line."""
    if not intervals:
        return 0, None
    events: List[Tuple[datetime, int]] = []
    for start_ts, end_ts in intervals:
        if end_ts <= start_ts:
            continue
        events.append((start_ts, 1))
        events.append((end_ts, -1))
    if not events:
        return 0, None
    # Process ends (-1) before starts (+1) at identical timestamps to avoid artificial spikes
    events.sort(key=lambda item: (item[0], item[1]))
    cur = 0
    peak = 0
    peak_ts: Optional[datetime] = None
    for ts, delta in events:
        cur += delta
        if cur > peak:
            peak = cur
            peak_ts = ts
    return peak, peak_ts.isoformat() if peak_ts else None


def build_bottleneck_analysis(
    cases: List[ReconstructedCase],
    sop: Optional[SopDefinition] = None,
) -> Dict[str, Any]:
    """Compute Phase A3 bottleneck, processing/waiting time, workload, queue, and rework metrics."""
    threshold = float(sop.queue_delay_threshold_minutes) if sop is not None else 120.0
    total_cases = len(cases)

    # 1. Processing Time (strictly paired Start + Complete) & 2. Waiting Time (Policy P2)
    all_paired_procs: List[float] = []
    excluded_unmatched_pairs = 0
    proc_by_act: Dict[str, List[float]] = defaultdict(list)
    excluded_by_act: Counter = Counter()

    all_waits: List[float] = []
    wait_by_act: Dict[str, List[float]] = defaultdict(list)
    delayed_cases_by_act: Dict[str, set] = defaultdict(set)
    total_wait_sum = 0.0

    # Resource & Department workload accumulators
    res_cases: Dict[str, set] = defaultdict(set)
    res_act_count: Counter = Counter()
    res_procs: Dict[str, List[float]] = defaultdict(list)
    res_waits: Dict[str, List[float]] = defaultdict(list)

    dept_cases: Dict[str, set] = defaultdict(set)
    dept_act_count: Counter = Counter()
    dept_procs: Dict[str, List[float]] = defaultdict(list)
    dept_waits: Dict[str, List[float]] = defaultdict(list)

    # Queue intervals
    case_active_intervals: List[Tuple[datetime, datetime]] = []
    act_wait_intervals: Dict[str, List[Tuple[datetime, datetime]]] = defaultdict(list)
    hourly_buckets: Dict[datetime, Dict[str, Any]] = {}

    delayed_cases: List[Dict[str, Any]] = []
    cumulative_wait_cases: List[Dict[str, Any]] = []
    incomplete_waiting_cases: List[Dict[str, Any]] = []
    total_waiting_cases_count = 0

    for case in cases:
        prior_done: Optional[datetime] = case.opened_at
        case_start_ts: Optional[datetime] = case.opened_at
        case_end_ts: Optional[datetime] = None

        for step in case.steps:
            # Processing time
            if step.has_paired_start_complete:
                all_paired_procs.append(step.processing_minutes)
                proc_by_act[step.activity].append(step.processing_minutes)
                res_procs[step.actor].append(step.processing_minutes)
                if step.department:
                    dept_procs[step.department].append(step.processing_minutes)
            else:
                excluded_unmatched_pairs += 1
                excluded_by_act[step.activity] += 1

            # Waiting time (P2)
            all_waits.append(step.wait_minutes)
            wait_by_act[step.activity].append(step.wait_minutes)
            total_wait_sum += step.wait_minutes
            if step.wait_minutes >= threshold:
                delayed_cases_by_act[step.activity].add(case.case_id)

            # Resource & Department
            res_cases[step.actor].add(case.case_id)
            res_act_count[step.actor] += 1
            res_waits[step.actor].append(step.wait_minutes)
            if step.department:
                dept_cases[step.department].add(case.case_id)
                dept_act_count[step.department] += 1
                dept_waits[step.department].append(step.wait_minutes)

            # Queue interval tracking
            if step.start_timestamp is not None:
                if case_start_ts is None or step.start_timestamp < case_start_ts:
                    case_start_ts = step.start_timestamp
                if prior_done is not None and step.start_timestamp > prior_done:
                    act_wait_intervals[step.activity].append((prior_done, step.start_timestamp))
                    bucket_hr = step.start_timestamp.astimezone(timezone.utc).replace(
                        minute=0, second=0, microsecond=0
                    )
                    if bucket_hr not in hourly_buckets:
                        hourly_buckets[bucket_hr] = {"queued_steps": 0, "cases": set()}
                    hourly_buckets[bucket_hr]["queued_steps"] += 1
                    hourly_buckets[bucket_hr]["cases"].add(case.case_id)

            end_cand = step.complete_timestamp or step.start_timestamp
            if end_cand is not None:
                if case_end_ts is None or end_cand > case_end_ts:
                    case_end_ts = end_cand
                if step.complete_timestamp is not None:
                    if prior_done is None or step.complete_timestamp > prior_done:
                        prior_done = step.complete_timestamp

        if case_start_ts is not None and case_end_ts is not None and case_end_ts > case_start_ts:
            case_active_intervals.append((case_start_ts, case_end_ts))

        if case.total_wait_minutes > 0:
            total_waiting_cases_count += 1

        case_delay_entry = {
            "case_id": case.case_id,
            "status": case.status,
            "is_incomplete": case.is_incomplete,
            "longest_wait_step": case.longest_wait_step,
            "longest_wait_minutes": case.longest_wait_minutes,
            "total_wait_minutes": case.total_wait_minutes,
            "elapsed_minutes": case.elapsed_minutes,
        }
        if case.is_incomplete:
            # Policy P4: In Progress / incomplete cases must never be classified as completed violations.
            if case.total_wait_minutes > 0:
                incomplete_waiting_cases.append(
                    {
                        **case_delay_entry,
                        "exceeds_step_threshold": case.longest_wait_minutes >= threshold,
                        "classified_as_violation": False,
                    }
                )
        elif case.longest_wait_minutes >= threshold:
            delayed_cases.append(
                {
                    **case_delay_entry,
                    "delay_basis": "step_wait >= threshold",
                }
            )
        elif case.total_wait_minutes >= threshold:
            cumulative_wait_cases.append(
                {
                    **case_delay_entry,
                    "delay_basis": "cumulative_wait >= threshold (all individual steps < threshold)",
                }
            )

    delayed_cases.sort(key=lambda d: d["longest_wait_minutes"], reverse=True)
    cumulative_wait_cases.sort(key=lambda d: d["total_wait_minutes"], reverse=True)
    incomplete_waiting_cases.sort(key=lambda d: d["longest_wait_minutes"], reverse=True)

    # Build Processing Time Metrics
    sorted_all_procs = sorted(all_paired_procs)
    proc_by_activity_list = []
    for act in sorted(set(proc_by_act.keys()) | set(excluded_by_act.keys())):
        vals = sorted(proc_by_act.get(act, []))
        proc_by_activity_list.append(
            {
                "activity": act,
                "paired_instances": len(vals),
                "excluded_unmatched_instances": excluded_by_act.get(act, 0),
                "avg_minutes": round(sum(vals) / len(vals), 2) if vals else None,
                "median_minutes": _median(vals) if vals else None,
                "min_minutes": round(vals[0], 2) if vals else None,
                "max_minutes": round(vals[-1], 2) if vals else None,
                "p90_minutes": _percentile(vals, 90.0) if vals else None,
            }
        )

    processing_time_metrics = {
        "paired_instances_count": len(sorted_all_procs),
        "excluded_unmatched_pairs": excluded_unmatched_pairs,
        "avg_minutes": round(sum(sorted_all_procs) / len(sorted_all_procs), 2) if sorted_all_procs else None,
        "median_minutes": _median(sorted_all_procs) if sorted_all_procs else None,
        "min_minutes": round(sorted_all_procs[0], 2) if sorted_all_procs else None,
        "max_minutes": round(sorted_all_procs[-1], 2) if sorted_all_procs else None,
        "p90_minutes": _percentile(sorted_all_procs, 90.0) if sorted_all_procs else None,
        "by_activity": proc_by_activity_list,
    }

    # Build Queue Depth per activity
    queue_by_activity: List[Dict[str, Any]] = []
    queue_peak_map: Dict[str, int] = {}
    for act, intervals in act_wait_intervals.items():
        peak_q, peak_q_ts = _sweep_max_concurrency(intervals)
        queue_peak_map[act] = peak_q
        queue_by_activity.append(
            {
                "activity": act,
                "queued_instances": len(intervals),
                "peak_queue_depth": peak_q,
                "peak_timestamp": peak_q_ts,
            }
        )
    queue_by_activity.sort(key=lambda x: x["peak_queue_depth"], reverse=True)

    # Build Waiting Time Metrics & Bottleneck Severity
    sorted_all_waits = sorted(all_waits)
    wait_by_activity_list: List[Dict[str, Any]] = []
    bottleneck_activities: List[Dict[str, Any]] = []

    for act, w_vals in wait_by_act.items():
        s_vals = sorted(w_vals)
        act_wait_sum = sum(s_vals)
        avg_w = round(act_wait_sum / len(s_vals), 2)
        p90_w = _percentile(s_vals, 90.0)
        share_pct = round((act_wait_sum / total_wait_sum) * 100.0, 2) if total_wait_sum > 0 else 0.0
        delayed_cnt = len(delayed_cases_by_act.get(act, set()))
        peak_q = queue_peak_map.get(act, 0)

        entry = {
            "activity": act,
            "occurrences": len(s_vals),
            "total_wait_minutes": round(act_wait_sum, 2),
            "share_of_total_wait_pct": share_pct,
            "avg_wait_minutes": avg_w,
            "median_wait_minutes": _median(s_vals),
            "p90_wait_minutes": p90_w,
            "max_wait_minutes": round(s_vals[-1], 2),
            "delayed_case_count": delayed_cnt,
        }
        wait_by_activity_list.append(entry)

        # Bottleneck severity based strictly on waiting/queue/delay evidence (never processing duration alone)
        if (
            avg_w >= threshold
            or (share_pct >= 35.0 and p90_w >= threshold)
            or (total_cases > 0 and delayed_cnt >= max(2, math.ceil(0.25 * total_cases)))
        ):
            severity = "High"
        elif avg_w >= 0.5 * threshold or p90_w >= threshold or share_pct >= 20.0:
            severity = "Medium"
        elif avg_w > 0:
            severity = "Low"
        else:
            severity = "None"

        if severity in {"High", "Medium", "Low"}:
            bottleneck_activities.append(
                {
                    "activity": act,
                    "severity": severity,
                    "avg_wait_minutes": avg_w,
                    "p90_wait_minutes": p90_w,
                    "share_of_total_wait_pct": share_pct,
                    "delayed_case_count": delayed_cnt,
                    "peak_queue_depth": peak_q,
                }
            )

    wait_by_activity_list.sort(key=lambda x: x["avg_wait_minutes"], reverse=True)
    severity_rank = {"High": 0, "Medium": 1, "Low": 2}
    bottleneck_activities.sort(
        key=lambda x: (severity_rank.get(x["severity"], 3), -x["avg_wait_minutes"])
    )

    waiting_time_metrics = {
        "total_step_instances": len(sorted_all_waits),
        "total_wait_minutes": round(total_wait_sum, 2),
        "avg_minutes": round(total_wait_sum / len(sorted_all_waits), 2) if sorted_all_waits else 0.0,
        "median_minutes": _median(sorted_all_waits),
        "p90_minutes": _percentile(sorted_all_waits, 90.0),
        "by_activity": wait_by_activity_list,
        "longest_waiting_stages": wait_by_activity_list[:5],
    }

    # 4. Resource Workload
    by_resource = [
        {
            "resource": res,
            "cases_handled": len(res_cases[res]),
            "activities_handled": res_act_count[res],
            "avg_processing_minutes": (
                round(sum(res_procs[res]) / len(res_procs[res]), 2) if res_procs[res] else None
            ),
            "avg_associated_wait_minutes": (
                round(sum(res_waits[res]) / len(res_waits[res]), 2) if res_waits[res] else 0.0
            ),
            "total_associated_wait_minutes": round(sum(res_waits[res]), 2),
        }
        for res in sorted(res_cases.keys())
    ]
    by_resource.sort(key=lambda r: r["activities_handled"], reverse=True)

    by_department = [
        {
            "department": dept,
            "cases_handled": len(dept_cases[dept]),
            "activities_handled": dept_act_count[dept],
            "avg_processing_minutes": (
                round(sum(dept_procs[dept]) / len(dept_procs[dept]), 2) if dept_procs[dept] else None
            ),
            "avg_associated_wait_minutes": (
                round(sum(dept_waits[dept]) / len(dept_waits[dept]), 2) if dept_waits[dept] else 0.0
            ),
        }
        for dept in sorted(dept_cases.keys())
    ]
    by_department.sort(key=lambda d: d["activities_handled"], reverse=True)

    resource_workload = {
        "by_resource": by_resource,
        "by_department": by_department,
        "observation_note": (
            "Workload metrics reflect observed volume and associated timings. "
            "Longer durations may reflect case complexity or upstream handoffs rather than employee inefficiency."
        ),
    }

    # 5. Queue Accumulation
    peak_concurrent_cases, peak_concurrent_ts = _sweep_max_concurrency(case_active_intervals)
    peak_periods = [
        {
            "period_start": hr.isoformat(),
            "period_end": (hr + timedelta(hours=1)).isoformat(),
            "queued_steps_count": info["queued_steps"],
            "distinct_cases_queued": len(info["cases"]),
        }
        for hr, info in hourly_buckets.items()
    ]
    peak_periods.sort(key=lambda p: (p["queued_steps_count"], p["distinct_cases_queued"]), reverse=True)

    queue_accumulation = {
        "peak_concurrent_cases": peak_concurrent_cases,
        "peak_concurrent_timestamp": peak_concurrent_ts,
        "peak_backlog_by_activity": queue_by_activity,
        "peak_periods": peak_periods[:5],
        "assumptions": [
            "Concurrent active cases are measured from Cases.opened_at (or first activity Start) through last observed Complete/Start.",
            "Activity queue depth counts overlapping waiting intervals [prior Complete, next Start] where wait > 0.",
            "Hourly peak periods group queued step arrivals by UTC hour.",
        ],
    }

    # 6. Rework Impact (strictly extra instances >= 2, no double counting)
    rework_case_ids: List[str] = []
    extra_proc_total = 0.0
    extra_wait_total = 0.0
    rework_act_freq: Counter = Counter()
    rework_act_extra_proc: Counter = Counter()
    rework_act_extra_wait: Counter = Counter()

    for case in cases:
        seen_in_case: Counter = Counter()
        case_reworked = False
        for step in case.steps:
            seen_in_case[step.activity] += 1
            if seen_in_case[step.activity] > 1:
                case_reworked = True
                rework_act_freq[step.activity] += 1
                rework_act_extra_wait[step.activity] += step.wait_minutes
                extra_wait_total += step.wait_minutes
                if step.has_paired_start_complete:
                    rework_act_extra_proc[step.activity] += step.processing_minutes
                    extra_proc_total += step.processing_minutes
        if case_reworked:
            rework_case_ids.append(case.case_id)

    rework_impact = {
        "rework_cases_count": len(rework_case_ids),
        "rework_case_pct": round((len(rework_case_ids) / max(total_cases, 1)) * 100.0, 2) if total_cases > 0 else 0.0,
        "rework_case_ids": rework_case_ids,
        "total_repeated_instances": sum(rework_act_freq.values()),
        "additional_processing_minutes": round(extra_proc_total, 2),
        "additional_waiting_minutes": round(extra_wait_total, 2),
        "by_activity": [
            {
                "activity": act,
                "repeated_instances": cnt,
                "additional_processing_minutes": round(rework_act_extra_proc[act], 2),
                "additional_waiting_minutes": round(rework_act_extra_wait[act], 2),
                "needs_investigation": True,
            }
            for act, cnt in rework_act_freq.most_common()
        ],
        "policy_note": "Policy P5: Repeated activities require investigation and are not automatically violations.",
    }

    return {
        "processing_time_metrics": processing_time_metrics,
        "waiting_time_metrics": waiting_time_metrics,
        "bottleneck_activities": bottleneck_activities,
        "resource_workload": resource_workload,
        "queue_accumulation": queue_accumulation,
        "rework_impact": rework_impact,
        "delayed_cases": delayed_cases,
        "cumulative_wait_cases": cumulative_wait_cases,
        "incomplete_waiting_cases": incomplete_waiting_cases,
        "waiting_cases_summary": {
            "queue_delay_threshold_minutes": threshold,
            "total_cases": total_cases,
            "total_waiting_cases": total_waiting_cases_count,
            "threshold_delayed_completed_cases": len(delayed_cases),
            "cumulative_wait_only_cases": len(cumulative_wait_cases),
            "incomplete_waiting_cases": len(incomplete_waiting_cases),
        },
        "calculation_metadata": {
            "queue_delay_threshold_minutes": threshold,
            "delayed_case_definition": (
                "Completed cases with at least one step waiting time >= queue_delay_threshold_minutes "
                "(consistent with Policy P3/P4 and step-level delayed_cases_by_act)."
            ),
            "cumulative_wait_note": (
                "Completed cases whose longest single-step wait is below threshold but whose cumulative "
                "total_wait_minutes >= threshold are reported separately in cumulative_wait_cases."
            ),
            "incomplete_case_policy": (
                "Policy P4: Incomplete / In Progress cases are never classified as completed violations "
                "and are tracked separately in incomplete_waiting_cases."
            ),
            "severity_thresholds": {
                "High": "avg_wait >= threshold OR (share_of_total_wait_pct >= 35% AND p90_wait >= threshold) OR delayed_cases >= max(2, 25% of cases)",
                "Medium": "avg_wait >= 0.5 * threshold OR p90_wait >= threshold OR share_of_total_wait_pct >= 20%",
                "Low": "avg_wait > 0 below Medium/High thresholds",
            },
            "excluded_unmatched_lifecycle_pairs": excluded_unmatched_pairs,
            "waiting_time_policy": "Policy P2: First activity wait = Start - Cases.opened_at; subsequent = Start - prior Complete.",
            "processing_time_policy": "Policy P1: Paired Start and Complete only; unmatched lifecycle events excluded.",
            "rework_policy": "Policy P5: Extra repeated instances (occurrence >= 2) summed without double-counting initial execution.",
        },
    }
