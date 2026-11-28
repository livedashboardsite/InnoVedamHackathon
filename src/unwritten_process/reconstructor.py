"""Workflow reconstruction, variant discovery, and wait/processing time computation."""

from collections import Counter, defaultdict
from dataclasses import asdict
from typing import Any, Dict, List, Optional, Tuple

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


def build_process_discovery(
    cases: List[ReconstructedCase],
    sop: Optional[SopDefinition] = None,
) -> Dict[str, Any]:
    """Build full process discovery output (variants, DFG, rework/loops, ProcessMapSvg data)."""
    total_cases = len(cases)
    completed_cases_list = [c for c in cases if not c.is_incomplete]
    completed_cases = len(completed_cases_list)
    incomplete_cases = total_cases - completed_cases
    eligible_denom = max(completed_cases, 1)

    # Allowed SOP transitions (Standard + Authorized Alternatives)
    allowed_pairs = set()
    standard_activities: List[str] = []
    authorized_alts: List[List[str]] = []
    approval_set = set()
    mandatory_set = set()
    if sop is not None:
        standard_activities = list(sop.standard_path)
        authorized_alts = list(sop.authorized_alternatives)
        approval_set = set(sop.approval_activities)
        mandatory_set = set(sop.mandatory_controls)
        for src, dst in zip(sop.standard_path, sop.standard_path[1:]):
            allowed_pairs.add((src, dst))
        for alt in sop.authorized_alternatives:
            for src, dst in zip(alt, alt[1:]):
                allowed_pairs.add((src, dst))

    variants = discover_variants(cases)
    case_map = {c.case_id: c for c in cases}

    enriched_variants: List[Dict[str, Any]] = []
    unexpected_variants: List[Dict[str, Any]] = []
    for v in variants:
        v_dict = asdict(v)
        v_cases = [case_map[cid] for cid in v.case_ids if cid in case_map]
        all_incomplete = bool(v_cases) and all(c.is_incomplete for c in v_cases)
        completed_in_v = [c for c in v_cases if not c.is_incomplete]

        matches_standard = bool(standard_activities) and v.path == standard_activities
        in_alt = v.path in authorized_alts
        all_approved_auth = bool(completed_in_v) and all(
            (c.route_authorization or "").strip().lower() in {"approved", "standard"}
            for c in completed_in_v
        )
        matches_auth_alt = in_alt and all_approved_auth

        act_counts = Counter(v.path)
        has_repeat = any(cnt > 1 for cnt in act_counts.values())
        missing_mandatory = any(m not in act_counts for m in mandatory_set)

        if all_incomplete:
            classification = "Incomplete"
            is_unexpected = False
        elif matches_standard and not has_repeat:
            classification = "Standard compliant"
            is_unexpected = False
        elif matches_auth_alt and not has_repeat:
            classification = "Authorized alternative"
            is_unexpected = False
        elif (in_alt and not all_approved_auth) or (missing_mandatory and not matches_auth_alt):
            classification = "Potentially harmful deviation"
            is_unexpected = True
        elif has_repeat:
            classification = "Requires investigation"
            is_unexpected = True
        else:
            classification = "Potentially harmful deviation" if standard_activities else "Requires investigation"
            is_unexpected = bool(standard_activities)

        v_dict.update(
            {
                "eligible_share_pct": (
                    round((len(completed_in_v) / eligible_denom) * 100.0, 2)
                    if completed_cases > 0
                    else 0.0
                ),
                "matches_standard_sop": matches_standard,
                "matches_authorized_alternative": matches_auth_alt,
                "is_unexpected": is_unexpected,
                "classification": classification,
            }
        )
        enriched_variants.append(v_dict)
        if is_unexpected:
            unexpected_variants.append(v_dict)

    dominant_variant = enriched_variants[0] if enriched_variants else None
    alternative_paths = enriched_variants[1:] if len(enriched_variants) > 1 else []

    nodes: List[str] = []
    node_event_counts: Counter = Counter()
    node_case_sets: Dict[str, set] = defaultdict(set)
    start_activities: Counter = Counter()
    end_activities: Counter = Counter()

    edge_transitions: Counter = Counter()
    edge_cases: Dict[Tuple[str, str], List[str]] = defaultdict(list)

    # Rework & loop tracking (Policy P5: needs_investigation, not auto-violation)
    repeat_act_counts: Counter = Counter()
    repeat_act_cases: Dict[str, List[str]] = defaultdict(list)
    repeat_seq_counts: Counter = Counter()
    repeat_seq_cases: Dict[str, List[str]] = defaultdict(list)
    rework_case_ids: List[str] = []

    for case in cases:
        path = case.ordered_path
        if path:
            start_activities[path[0]] += 1
            end_activities[path[-1]] += 1

        for act in path:
            if act not in node_case_sets:
                nodes.append(act)
            node_event_counts[act] += 1
            node_case_sets[act].add(case.case_id)

        for src, dst in zip(path, path[1:]):
            pair = (src, dst)
            edge_transitions[pair] += 1
            if case.case_id not in edge_cases[pair]:
                edge_cases[pair].append(case.case_id)

        act_counts = Counter(path)
        case_has_rework = False
        for act, cnt in act_counts.items():
            if cnt > 1:
                case_has_rework = True
                repeat_act_counts[act] += cnt - 1
                repeat_act_cases[act].append(case.case_id)

        bigram_counts = Counter(zip(path, path[1:]))
        for (src, dst), cnt in bigram_counts.items():
            if cnt > 1:
                case_has_rework = True
                seq_key = f"{src} -> {dst}"
                repeat_seq_counts[seq_key] += cnt - 1
                repeat_seq_cases[seq_key].append(case.case_id)

        if case_has_rework:
            rework_case_ids.append(case.case_id)

    denom = max(total_cases, 1)
    rework_activity_set = set(repeat_act_counts.keys())

    node_frequencies = {
        act: {
            "event_count": node_event_counts[act],
            "case_count": len(node_case_sets[act]),
            "case_pct": round((len(node_case_sets[act]) / denom) * 100.0, 2) if total_cases > 0 else 0.0,
            "is_start": act in start_activities,
            "is_end": act in end_activities,
            "is_rework": act in rework_activity_set,
        }
        for act in nodes
    }

    edges: List[Dict[str, Any]] = []
    for (src, dst), trans_count in edge_transitions.most_common():
        c_ids = edge_cases[(src, dst)]
        is_self_loop = src == dst
        is_back_loop = (
            is_self_loop
            or (
                src in standard_activities
                and dst in standard_activities
                and standard_activities.index(dst) < standard_activities.index(src)
            )
        )
        edges.append(
            {
                "id": f"{src}->{dst}",
                "source": src,
                "target": dst,
                "caseCount": len(c_ids),
                "caseIds": c_ids,
                "transitionCount": trans_count,
                "casePct": round((len(c_ids) / denom) * 100.0, 2) if total_cases > 0 else 0.0,
                "eligibleCasePct": (
                    round((sum(1 for cid in c_ids if not case_map[cid].is_incomplete) / eligible_denom) * 100.0, 2)
                    if completed_cases > 0
                    else 0.0
                ),
                "allowedBySop": (src, dst) in allowed_pairs,
                "isLoop": is_back_loop,
            }
        )

    repeated_activities = [
        {
            "activity": act,
            "extra_repetitions": cnt,
            "affected_cases": len(repeat_act_cases[act]),
            "case_ids": repeat_act_cases[act],
            "is_approval": act in approval_set,
            "needs_investigation": True,
        }
        for act, cnt in repeat_act_counts.most_common()
    ]
    repeated_approvals = [r for r in repeated_activities if r["is_approval"]]
    repeated_sequences = [
        {
            "sequence": seq,
            "extra_repetitions": cnt,
            "affected_cases": len(repeat_seq_cases[seq]),
            "case_ids": repeat_seq_cases[seq],
            "needs_investigation": True,
        }
        for seq, cnt in repeat_seq_counts.most_common()
    ]

    directly_follows_graph = {
        "nodes": nodes,
        "standard_activities": standard_activities,
        "node_details": node_frequencies,
        "edges": edges,
    }

    return {
        "total_cases": total_cases,
        "eligible_completed_cases": completed_cases,
        "completed_cases": completed_cases,
        "incomplete_cases": incomplete_cases,
        "unique_variant_count": len(enriched_variants),
        "dominant_variant": dominant_variant,
        "most_common_variant": dominant_variant,
        "variants": enriched_variants,
        "unexpected_variants": unexpected_variants,
        "alternative_paths": alternative_paths,
        "activity_frequencies": {act: node_event_counts[act] for act in nodes},
        "nodes": nodes,
        "standard_activities": standard_activities,
        "node_frequencies": node_frequencies,
        "edges": edges,
        "directly_follows_graph": directly_follows_graph,
        "repeated_activities": repeated_activities,
        "rework_cases": rework_case_ids,
        "start_activities": dict(start_activities.most_common()),
        "end_activities": dict(end_activities.most_common()),
        "rework": {
            "repeated_activities": repeated_activities,
            "repeated_approvals": repeated_approvals,
            "repeated_sequences": repeated_sequences,
            "total_rework_repetitions": sum(repeat_act_counts.values()),
            "affected_case_count": len(rework_case_ids),
            "rework_case_rate_pct": round((len(rework_case_ids) / denom) * 100.0, 2) if total_cases > 0 else 0.0,
            "affected_case_ids": rework_case_ids,
            "policy_note": "Policy P5: Repetitions are flagged for investigation, not automatically classified as violations.",
        },
    }
