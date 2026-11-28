"""End-to-end orchestration pipeline and unseen case evaluation."""

from pathlib import Path
from typing import Any, Dict, List, Union

from .conformance import evaluate_conformance
from .ingestion import group_and_sort_events, load_events, load_sop
from .models import AnalysisReport, EventRecord, SopDefinition
from .optimizer import generate_recommendations
from .reconstructor import (
    build_dfg,
    compute_bottlenecks,
    discover_variants,
    reconstruct_case,
)


def analyze_events(events: List[EventRecord], sop: SopDefinition) -> AnalysisReport:
    """Run full process discovery, conformance checking, bottleneck analysis, and optimization."""
    grouped = group_and_sort_events(events)
    cases = [
        reconstruct_case(case_id, case_events, sop)
        for case_id, case_events in sorted(grouped.items())
    ]
    variants = discover_variants(cases)
    dfg_edges = build_dfg(cases)
    deviations = evaluate_conformance(cases, sop)
    bottlenecks = compute_bottlenecks(cases)
    recommendations = generate_recommendations(cases, deviations, bottlenecks)

    return AnalysisReport(
        domain=sop.domain,
        total_cases=len(cases),
        total_events=len(events),
        cases=cases,
        variants=variants,
        dfg_edges=dfg_edges,
        deviations=deviations,
        bottlenecks=bottlenecks,
        recommendations=recommendations,
    )


def analyze_logs(
    events_path: Union[str, Path],
    sop_path: Union[str, Path],
) -> AnalysisReport:
    """Load event logs and SOP definitions from disk and execute full analysis."""
    events = load_events(events_path)
    sop = load_sop(sop_path)
    return analyze_events(events, sop)


def evaluate_unseen_cases(
    events_path: Union[str, Path],
    sop_path: Union[str, Path],
) -> List[Dict[str, Any]]:
    """Produce jury-ready predictions (ordered path, elapsed minutes, longest wait, classification)."""
    report = analyze_logs(events_path, sop_path)
    dev_map = {d.case_id: d for d in report.deviations}
    results: List[Dict[str, Any]] = []
    for case in report.cases:
        dev = dev_map[case.case_id]
        results.append(
            {
                "case_id": case.case_id,
                "ordered_path": case.ordered_path,
                "elapsed_minutes": case.elapsed_minutes,
                "longest_wait_step": case.longest_wait_step,
                "longest_wait_minutes": case.longest_wait_minutes,
                "classification": dev.classification,
                "flags": dev.flags,
            }
        )
    return results
