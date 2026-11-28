"""Evidence-based optimization recommendations with explicit assumption tracking."""

from typing import List

from .models import (
    BottleneckMetric,
    DeviationFinding,
    Recommendation,
    ReconstructedCase,
)


def generate_recommendations(
    cases: List[ReconstructedCase],
    deviations: List[DeviationFinding],
    bottlenecks: List[BottleneckMetric],
) -> List[Recommendation]:
    """Derive quantified process improvement recommendations grounded in observed evidence."""
    case_map = {c.case_id: c for c in cases}
    recommendations: List[Recommendation] = []

    standard_cases = [d for d in deviations if d.classification == "standard"]
    avg_standard_elapsed = (
        sum(case_map[d.case_id].elapsed_minutes for d in standard_cases) / len(standard_cases)
        if standard_cases
        else 0.0
    )

    # 1. Repeat approvals & rework loops
    repeat_cases = [d for d in deviations if "repeat_approval" in d.flags]
    if repeat_cases:
        excess = [
            max(0.0, case_map[d.case_id].elapsed_minutes - avg_standard_elapsed)
            for d in repeat_cases
        ]
        avg_excess = round(sum(excess) / len(excess), 2) if avg_standard_elapsed > 0 else 0.0
        recommendations.append(
            Recommendation(
                title="Consolidate duplicate approval loops with clear entry criteria",
                target_issue="repeat_approval",
                estimated_time_saved_minutes=avg_excess,
                affected_case_count=len(repeat_cases),
                evidence=[
                    f"{len(repeat_cases)} cases exhibited repeated approval steps.",
                    f"Standard SOP baseline elapsed average: {round(avg_standard_elapsed, 2)} min.",
                ],
                assumptions=[
                    "Assumes duplicate approvals reflect unclear handoff criteria rather than mandatory compliance re-checks.",
                    "Estimated savings assume affected cases converge toward standard SOP elapsed duration.",
                ],
                supporting_case_ids=[d.case_id for d in repeat_cases[:10]],
            )
        )

    # 2. Missing mandatory controls (risk mitigation rather than time reduction)
    missing_ctrl_cases = [d for d in deviations if "missing_control" in d.flags]
    if missing_ctrl_cases:
        recommendations.append(
            Recommendation(
                title="Enforce automated gate checks for skipped mandatory controls",
                target_issue="missing_control",
                estimated_time_saved_minutes=0.0,
                affected_case_count=len(missing_ctrl_cases),
                evidence=[
                    f"{len(missing_ctrl_cases)} completed cases bypassed at least one mandatory control step.",
                ],
                assumptions=[
                    "Assumes bypassed controls represent operational risk rather than an unrecorded authorized exception.",
                ],
                supporting_case_ids=[d.case_id for d in missing_ctrl_cases[:10]],
            )
        )

    # 3. Top queue bottleneck
    if bottlenecks and bottlenecks[0].avg_wait_minutes > 0:
        top = bottlenecks[0]
        recommendations.append(
            Recommendation(
                title=f"Reduce queue handoff delay before '{top.step}'",
                target_issue="queue_delay",
                estimated_time_saved_minutes=round(top.avg_wait_minutes * 0.5, 2),
                affected_case_count=len(top.example_case_ids) or top.occurrences,
                evidence=[
                    f"Step '{top.step}' averaged {top.avg_wait_minutes} min wait (peak {top.max_wait_minutes} min) across {top.occurrences} occurrences.",
                ],
                assumptions=[
                    "50% wait reduction is a conservative planning assumption pending staffing/SLA capacity validation.",
                    "Correlation between step queue delay and case duration does not establish single-cause root attribution.",
                ],
                supporting_case_ids=top.example_case_ids,
            )
        )

    # 4. Beneficial fast paths
    fast_cases = [d for d in deviations if d.is_beneficial_alternative]
    if fast_cases and avg_standard_elapsed > 0:
        avg_fast = sum(case_map[d.case_id].elapsed_minutes for d in fast_cases) / len(fast_cases)
        delta = round(max(0.0, avg_standard_elapsed - avg_fast), 2)
        recommendations.append(
            Recommendation(
                title="Expand eligibility criteria for validated fast-path routing",
                target_issue="approved_fast_path",
                estimated_time_saved_minutes=delta,
                affected_case_count=len(fast_cases),
                evidence=[
                    f"{len(fast_cases)} cases used an authorized fast path averaging {round(avg_fast, 2)} min vs {round(avg_standard_elapsed, 2)} min standard.",
                ],
                assumptions=[
                    "Assumes low-risk eligibility rules for fast-path cases hold when scaled to similar intake tiers.",
                ],
                supporting_case_ids=[d.case_id for d in fast_cases[:10]],
            )
        )

    return recommendations
