"""Evidence-based optimization recommendations and What-If simulation with explicit assumption tracking."""

from collections import defaultdict
from typing import Any, Dict, List, Optional

from .models import (
    BottleneckMetric,
    DeviationFinding,
    Recommendation,
    ReconstructedCase,
    SopDefinition,
)

SIMULATION_ASSUMPTIONS = [
    "Reducing queue waiting time at a single activity does not shift bottlenecks downstream or alter rework probability.",
    "Incomplete (In Progress) cases are excluded from completed cycle-time baselines (Policy P4).",
    "Simulated outcomes are projections based on observed historical logs and do not modify original event logs.",
]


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


def simulate_wait_reduction(
    cases: List[ReconstructedCase],
    activity: str,
    reduction_pct: float,
) -> Dict[str, Any]:
    """Non-destructive What-If simulation of waiting-time reduction for a target activity."""
    clamped_pct = max(0.0, min(100.0, float(reduction_pct)))
    completed = [c for c in cases if not c.is_incomplete]
    target_cases = completed if completed else list(cases)
    total_evaluated = len(target_cases)

    if total_evaluated == 0:
        return {
            "activity": activity,
            "reduction_pct": clamped_pct,
            "is_simulated": True,
            "has_sufficient_timing_evidence": False,
            "affected_case_count": 0,
            "total_cases_evaluated": 0,
            "baseline_avg_cycle_minutes": 0.0,
            "projected_avg_cycle_minutes": 0.0,
            "estimated_minutes_saved_per_affected_case": 0.0,
            "estimated_minutes_saved_per_case_all": 0.0,
            "total_estimated_minutes_saved": 0.0,
            "observed_total_wait_minutes": 0.0,
            "assumptions": list(SIMULATION_ASSUMPTIONS),
            "note": "No cases available to simulate.",
        }

    baseline_avg = round(sum(c.elapsed_minutes for c in target_cases) / total_evaluated, 2)
    observed_act_wait = 0.0
    affected_case_ids: List[str] = []
    has_paired_timing = False

    for c in target_cases:
        act_steps = [s for s in c.steps if s.activity == activity]
        if any(s.has_paired_start_complete for s in act_steps):
            has_paired_timing = True
        act_wait = sum(s.wait_minutes for s in act_steps)
        if act_wait > 0:
            affected_case_ids.append(c.case_id)
            observed_act_wait += act_wait

    affected_count = len(affected_case_ids)
    total_saved = round(observed_act_wait * (clamped_pct / 100.0), 2)
    saved_per_affected = round(total_saved / affected_count, 2) if affected_count > 0 else 0.0
    saved_per_all = round(total_saved / total_evaluated, 2)
    projected_avg = round(max(0.0, baseline_avg - saved_per_all), 2)

    sufficient = observed_act_wait > 0 and (has_paired_timing or affected_count > 0)
    note = (
        f"Observed {round(observed_act_wait, 2)}m total wait at '{activity}' across {affected_count} completed case(s)."
        if observed_act_wait > 0
        else f"Zero waiting time or insufficient timing evidence observed for '{activity}'."
    )

    return {
        "activity": activity,
        "reduction_pct": clamped_pct,
        "is_simulated": True,
        "has_sufficient_timing_evidence": sufficient,
        "affected_case_count": affected_count,
        "affected_case_ids": affected_case_ids,
        "total_cases_evaluated": total_evaluated,
        "incomplete_cases_excluded": len(cases) - len(completed) if completed else 0,
        "baseline_avg_cycle_minutes": baseline_avg,
        "projected_avg_cycle_minutes": projected_avg,
        "estimated_minutes_saved_per_affected_case": saved_per_affected,
        "estimated_minutes_saved_per_case_all": saved_per_all,
        "total_estimated_minutes_saved": total_saved,
        "observed_total_wait_minutes": round(observed_act_wait, 2),
        "assumptions": list(SIMULATION_ASSUMPTIONS),
        "note": note,
    }


def build_process_optimization(
    cases: List[ReconstructedCase],
    sop: SopDefinition,
    bottleneck_analysis: Dict[str, Any],
    sop_comparison: Dict[str, Any],
    operational_intelligence: Optional[Dict[str, Any]] = None,
) -> Dict[str, Any]:
    """Build Phase E Evidence-Based Process Optimization opportunities, recommendations, and simulation catalog."""
    completed = [c for c in cases if not c.is_incomplete]
    baseline_avg_cycle = (
        round(sum(c.elapsed_minutes for c in completed) / len(completed), 2)
        if completed
        else 0.0
    )

    opportunities: List[Dict[str, Any]] = []
    recommendations: List[Dict[str, Any]] = []
    opp_seq = 0
    rec_seq = 0

    def next_oid() -> str:
        nonlocal opp_seq
        opp_seq += 1
        return f"OPT-{opp_seq:02d}"

    def next_rid() -> str:
        nonlocal rec_seq
        rec_seq += 1
        return f"OPT-REC-{rec_seq:02d}"

    # 1. High waiting-time activities
    act_wait_cases: Dict[str, List[str]] = defaultdict(list)
    act_wait_totals: Dict[str, float] = defaultdict(float)
    for c in completed:
        for s in c.steps:
            if s.wait_minutes > 0:
                act_wait_totals[s.activity] += s.wait_minutes
                if c.case_id not in act_wait_cases[s.activity]:
                    act_wait_cases[s.activity].append(c.case_id)

    for b in bottleneck_analysis.get("bottleneck_activities", []):
        if b.get("severity") not in {"High", "Medium"}:
            continue
        act = b["activity"]
        cids = act_wait_cases.get(act, [])
        est_save = round(act_wait_totals.get(act, 0.0) * 0.4, 2) if cids else None
        opportunities.append(
            {
                "opportunity_id": next_oid(),
                "category": "high_waiting_time",
                "title": f"Reduce Queue Waiting Time at '{act}'",
                "affected_activities": [act],
                "affected_case_count": len(cids),
                "affected_case_ids": cids,
                "observed_evidence": f"Avg wait {b['avg_wait_minutes']}m (P90 {b['p90_wait_minutes']}m), {b['share_of_total_wait_pct']}% of total wait.",
                "severity": b["severity"],
            }
        )
        recommendations.append(
            {
                "recommendation_id": next_rid(),
                "current_process_problem": f"High queue waiting at '{act}' ({b['avg_wait_minutes']}m avg wait).",
                "supporting_evidence": [
                    f"{len(cids)} completed case(s) waited at '{act}' with P90 wait {b['p90_wait_minutes']}m."
                ],
                "affected_activities": [act],
                "affected_case_ids": cids,
                "proposed_improvement": f"Establish intake triage SLA and dedicated capacity window for '{act}'.",
                "expected_benefit": f"Lower queue tail latency and reduce cycle time around '{act}'.",
                "estimated_time_savings_minutes": est_save,
                "assumptions_and_limitations": list(SIMULATION_ASSUMPTIONS),
                "human_approval_required": True,
            }
        )

    # 2. Repeated approval loops & 3. Rework
    approval_set = set(sop.approval_activities)
    repeat_app_cases: Dict[str, List[str]] = defaultdict(list)
    rework_cases: Dict[str, List[str]] = defaultdict(list)
    for cc in sop_comparison.get("case_comparisons", []):
        if cc.get("is_incomplete"):
            continue
        for rep in cc.get("repeated_activities", []):
            act = rep["activity"]
            target_map = repeat_app_cases if act in approval_set else rework_cases
            if cc["case_id"] not in target_map[act]:
                target_map[act].append(cc["case_id"])

    rework_impact = bottleneck_analysis.get("rework_impact", {})
    for act, cids in repeat_app_cases.items():
        opportunities.append(
            {
                "opportunity_id": next_oid(),
                "category": "repeated_approval_loop",
                "title": f"Streamline Repeated Approval Loop at '{act}' (Policy P5)",
                "affected_activities": [act],
                "affected_case_count": len(cids),
                "affected_case_ids": cids,
                "observed_evidence": f"{len(cids)} completed case(s) executed '{act}' multiple times.",
                "severity": "Medium",
            }
        )
        recommendations.append(
            {
                "recommendation_id": next_rid(),
                "current_process_problem": f"Repeated approval executions at '{act}'.",
                "supporting_evidence": [
                    f"{len(cids)} case(s) repeated '{act}'; Policy P5 requires human investigation before altering controls."
                ],
                "affected_activities": [act],
                "affected_case_ids": cids,
                "proposed_improvement": f"Clarify approval entry criteria and pre-check completeness before '{act}'.",
                "expected_benefit": "Reduce duplicate approval handoffs while preserving mandatory governance.",
                "estimated_time_savings_minutes": rework_impact.get("additional_waiting_minutes"),
                "assumptions_and_limitations": [
                    "Assumes repeated approvals are avoidable rather than mandatory compliance re-checks (Policy P5).",
                    *SIMULATION_ASSUMPTIONS,
                ],
                "human_approval_required": True,
            }
        )

    for act, cids in rework_cases.items():
        opportunities.append(
            {
                "opportunity_id": next_oid(),
                "category": "rework",
                "title": f"Reduce Rework Repetitions at '{act}' (Policy P5)",
                "affected_activities": [act],
                "affected_case_count": len(cids),
                "affected_case_ids": cids,
                "observed_evidence": f"{len(cids)} completed case(s) repeated '{act}'.",
                "severity": "Medium",
            }
        )

    # 4. Queue accumulation
    queue_acc = bottleneck_analysis.get("queue_accumulation", {})
    peak_backlog = queue_acc.get("peak_backlog_by_activity", [])
    if queue_acc.get("peak_concurrent_cases", 0) >= 2 and peak_backlog:
        top_q = peak_backlog[0]
        q_act = top_q["activity"]
        q_cids = act_wait_cases.get(q_act, [])
        opportunities.append(
            {
                "opportunity_id": next_oid(),
                "category": "queue_accumulation",
                "title": f"Smooth Queue Accumulation at '{q_act}'",
                "affected_activities": [q_act],
                "affected_case_count": len(q_cids),
                "affected_case_ids": q_cids,
                "observed_evidence": f"Peak concurrent cases: {queue_acc.get('peak_concurrent_cases')}; peak queue depth at '{q_act}': {top_q.get('peak_queue_depth')}.",
                "severity": "Medium",
            }
        )

    # 5. Authorized faster alternative routes (Policy P3: only Approved)
    auth_alt_cids = [
        cc["case_id"]
        for cc in sop_comparison.get("case_comparisons", [])
        if cc.get("classification") == "Authorized alternative (P3)"
    ]
    if auth_alt_cids:
        std_elapsed = [
            cc["elapsed_minutes"]
            for cc in sop_comparison.get("case_comparisons", [])
            if cc.get("classification") == "Standard compliant"
        ]
        alt_elapsed = [
            cc["elapsed_minutes"]
            for cc in sop_comparison.get("case_comparisons", [])
            if cc.get("classification") == "Authorized alternative (P3)"
        ]
        avg_std = sum(std_elapsed) / len(std_elapsed) if std_elapsed else 0.0
        avg_alt = sum(alt_elapsed) / len(alt_elapsed) if alt_elapsed else 0.0
        delta = round(max(0.0, avg_std - avg_alt), 2) if std_elapsed and alt_elapsed else None
        opportunities.append(
            {
                "opportunity_id": next_oid(),
                "category": "authorized_alternative",
                "title": "Scale Approved Alternative Fast-Path Routing (Policy P3)",
                "affected_activities": ["Authorized Alternative Route"],
                "affected_case_count": len(auth_alt_cids),
                "affected_case_ids": auth_alt_cids,
                "observed_evidence": f"{len(auth_alt_cids)} Approved alternative case(s) averaged {round(avg_alt, 2)}m vs {round(avg_std, 2)}m standard.",
                "severity": "Info",
            }
        )
        recommendations.append(
            {
                "recommendation_id": next_rid(),
                "current_process_problem": "Eligible low-risk cases defaulting to longer standard path.",
                "supporting_evidence": [
                    f"{len(auth_alt_cids)} Approved alternative cases completed in {round(avg_alt, 2)}m avg."
                ],
                "affected_activities": ["Authorized Alternative Route"],
                "affected_case_ids": auth_alt_cids,
                "proposed_improvement": "Document and apply Approved fast-path eligibility criteria without bypassing mandatory controls.",
                "expected_benefit": "Faster cycle time for eligible tiers while maintaining P3 governance.",
                "estimated_time_savings_minutes": delta,
                "assumptions_and_limitations": [
                    "Only routes with route_authorization == 'Approved' are eligible (Policy P3).",
                    "Does not recommend bypassing mandatory SOP controls.",
                    *SIMULATION_ASSUMPTIONS,
                ],
                "human_approval_required": True,
            }
        )

    # 6. Department / resource workload imbalance
    workload = bottleneck_analysis.get("resource_workload", {})
    by_dept = workload.get("by_department", [])
    if len(by_dept) >= 2:
        top_d = by_dept[0]
        low_d = by_dept[-1]
        if top_d["activities_handled"] > low_d["activities_handled"] * 1.5:
            opportunities.append(
                {
                    "opportunity_id": next_oid(),
                    "category": "workload_imbalance",
                    "title": f"Rebalance Departmental Workload ({top_d['department']} vs {low_d['department']})",
                    "affected_activities": [top_d["department"], low_d["department"]],
                    "affected_case_count": top_d["cases_handled"],
                    "affected_case_ids": [],
                    "observed_evidence": f"{top_d['department']} handled {top_d['activities_handled']} steps vs {low_d['activities_handled']} in {low_d['department']}.",
                    "severity": "Low",
                }
            )

    # Simulation activity catalog (for interactive UI grounded in backend timings)
    all_acts = sorted({s.activity for c in cases for s in c.steps})
    simulation_catalog = [
        simulate_wait_reduction(cases, act, 40.0)
        for act in all_acts
    ]

    return {
        "summary": {
            "total_opportunities": len(opportunities),
            "total_recommendations": len(recommendations),
            "baseline_completed_avg_cycle_minutes": baseline_avg_cycle,
            "completed_cases_evaluated": len(completed),
            "incomplete_cases_excluded": len(cases) - len(completed),
        },
        "opportunities": opportunities,
        "recommendations": recommendations,
        "simulation_catalog": simulation_catalog,
        "safeguards": {
            "assumptions": list(SIMULATION_ASSUMPTIONS),
            "no_control_bypass": "Recommendations never advise bypassing mandatory SOP controls.",
            "p3_authorized_only": "Alternative routes are authorized only when route_authorization == 'Approved'.",
        },
    }
