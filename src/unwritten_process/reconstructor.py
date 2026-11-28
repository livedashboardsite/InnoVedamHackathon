"""Workflow reconstruction, variant discovery, and wait/processing time computation."""

from collections import Counter, defaultdict
from typing import Dict, List, Tuple

from .models import (
    BottleneckMetric,
    EventRecord,
    ReconstructedCase,
    SopDefinition,
    StepTiming,
    VariantSummary,
)


def reconstruct_case(
    case_id: str,
    sorted_events: List[EventRecord],
    sop: SopDefinition,
) -> ReconstructedCase:
    """Reconstruct ordered path and step-level wait/processing times for a single case."""
    ordered_path: List[str] = []
    steps: List[StepTiming] = []
    prev_end_ts = None

    # Collapse start/complete pairs when present; otherwise treat each event as a completed step.
    active_starts: Dict[str, EventRecord] = {}
    collapsed_events: List[Tuple[EventRecord, float, float]] = []

    for ev in sorted_events:
        if ev.lifecycle == "start":
            active_starts[ev.activity] = ev
            continue

        wait_minutes = 0.0
        proc_minutes = float(ev.duration_minutes) if ev.duration_minutes is not None else 0.0

        start_ev = active_starts.pop(ev.activity, None)
        if start_ev is not None:
            proc_minutes = max(0.0, (ev.timestamp - start_ev.timestamp).total_seconds() / 60.0)
            if prev_end_ts is not None:
                wait_minutes = max(0.0, (start_ev.timestamp - prev_end_ts).total_seconds() / 60.0)
        elif prev_end_ts is not None:
            gap_minutes = max(0.0, (ev.timestamp - prev_end_ts).total_seconds() / 60.0)
            wait_minutes = max(0.0, gap_minutes - proc_minutes)

        collapsed_events.append((ev, wait_minutes, proc_minutes))
        prev_end_ts = ev.timestamp

    # Handle trailing start events without a completion event (in-progress step).
    has_unclosed_start = bool(active_starts)
    for pending_ev in active_starts.values():
        wait_minutes = 0.0
        if prev_end_ts is not None:
            wait_minutes = max(0.0, (pending_ev.timestamp - prev_end_ts).total_seconds() / 60.0)
        collapsed_events.append((pending_ev, wait_minutes, 0.0))

    longest_wait_step = None
    longest_wait_minutes = 0.0
    total_wait = 0.0
    total_proc = 0.0

    for ev, wait_m, proc_m in collapsed_events:
        ordered_path.append(ev.activity)
        steps.append(
            StepTiming(
                activity=ev.activity,
                actor=ev.actor,
                wait_minutes=round(wait_m, 2),
                processing_minutes=round(proc_m, 2),
            )
        )
        total_wait += wait_m
        total_proc += proc_m
        if wait_m >= longest_wait_minutes and wait_m > 0:
            longest_wait_minutes = wait_m
            longest_wait_step = ev.activity

    if len(sorted_events) >= 2:
        elapsed_minutes = max(
            0.0, (sorted_events[-1].timestamp - sorted_events[0].timestamp).total_seconds() / 60.0
        )
    else:
        elapsed_minutes = total_proc

    terminal_set = set(sop.terminal_activities or ([sop.standard_path[-1]] if sop.standard_path else []))
    is_incomplete = has_unclosed_start or (bool(ordered_path) and bool(terminal_set) and ordered_path[-1] not in terminal_set)

    return ReconstructedCase(
        case_id=case_id,
        ordered_path=ordered_path,
        steps=steps,
        elapsed_minutes=round(elapsed_minutes, 2),
        total_wait_minutes=round(total_wait, 2),
        total_processing_minutes=round(total_proc, 2),
        longest_wait_step=longest_wait_step,
        longest_wait_minutes=round(longest_wait_minutes, 2),
        is_incomplete=is_incomplete,
    )


def discover_variants(cases: List[ReconstructedCase]) -> List[VariantSummary]:
    """Group reconstructed cases into unique activity-sequence variants."""
    buckets: Dict[Tuple[str, ...], List[ReconstructedCase]] = defaultdict(list)
    for case in cases:
        buckets[tuple(case.ordered_path)].append(case)

    total = max(len(cases), 1)
    sorted_buckets = sorted(buckets.items(), key=lambda item: len(item[1]), reverse=True)

    summaries: List[VariantSummary] = []
    for idx, (path_tuple, bucket_cases) in enumerate(sorted_buckets, start=1):
        avg_elapsed = sum(c.elapsed_minutes for c in bucket_cases) / len(bucket_cases)
        summaries.append(
            VariantSummary(
                variant_id=f"V{idx}",
                path=list(path_tuple),
                case_count=len(bucket_cases),
                share_pct=round((len(bucket_cases) / total) * 100.0, 2),
                avg_elapsed_minutes=round(avg_elapsed, 2),
                case_ids=[c.case_id for c in bucket_cases],
            )
        )
    return summaries


def build_dfg(cases: List[ReconstructedCase]) -> Dict[str, int]:
    """Compute directly-follows graph (DFG) transition frequencies."""
    edges: Counter = Counter()
    for case in cases:
        for src, dst in zip(case.ordered_path, case.ordered_path[1:]):
            edges[f"{src} -> {dst}"] += 1
    return dict(edges.most_common())


def compute_bottlenecks(cases: List[ReconstructedCase]) -> List[BottleneckMetric]:
    """Aggregate average and peak wait times per activity to expose bottlenecks."""
    waits: Dict[str, List[float]] = defaultdict(list)
    procs: Dict[str, List[float]] = defaultdict(list)
    case_refs: Dict[str, List[str]] = defaultdict(list)

    for case in cases:
        for step in case.steps:
            waits[step.activity].append(step.wait_minutes)
            procs[step.activity].append(step.processing_minutes)
            if step.wait_minutes > 0 and case.case_id not in case_refs[step.activity]:
                case_refs[step.activity].append(case.case_id)

    metrics: List[BottleneckMetric] = []
    for activity, wait_list in waits.items():
        proc_list = procs[activity]
        metrics.append(
            BottleneckMetric(
                step=activity,
                occurrences=len(wait_list),
                avg_wait_minutes=round(sum(wait_list) / len(wait_list), 2),
                max_wait_minutes=round(max(wait_list), 2),
                avg_processing_minutes=round(sum(proc_list) / len(proc_list), 2),
                example_case_ids=case_refs[activity][:5],
            )
        )

    metrics.sort(key=lambda m: m.avg_wait_minutes, reverse=True)
    return metrics
