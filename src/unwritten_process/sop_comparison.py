"""SOP vs. Actual Process Comparison and Timestamped Event Evidence (Policies P1-P5)."""

from __future__ import annotations

from collections import Counter
from typing import Any, Dict, List, Tuple

from .models import ReconstructedCase, SopDefinition

CORRELATION_DISCLAIMER = (
    "Observed sequence differences and timing deltas reflect correlation in the event log, "
    "never assumed causation."
)


def _detect_out_of_order(
    observed: List[str],
    expected: List[str],
) -> List[Dict[str, Any]]:
    """Detect activities that appear out of the documented expected SOP order."""
    if not expected:
        return []
    expected_idx = {act: idx for idx, act in enumerate(expected)}
    seen_in_expected: List[Tuple[int, str]] = []
    out_of_order: List[Dict[str, Any]] = []
    recorded: set = set()
    max_idx = -1
    max_act = ""

    for obs_pos, act in enumerate(observed):
        if act not in expected_idx:
            continue
        exp_pos = expected_idx[act]
        if exp_pos < max_idx and act not in recorded:
            recorded.add(act)
            out_of_order.append(
                {
                    "activity": act,
                    "expected_position": exp_pos + 1,
                    "observed_position": obs_pos + 1,
                    "appeared_after": max_act,
                }
            )
        if exp_pos > max_idx:
            max_idx = exp_pos
            max_act = act
        seen_in_expected.append((exp_pos, act))

    return out_of_order


def _step_evidence(case: ReconstructedCase) -> List[Dict[str, Any]]:
    return [
        {
            "activity": step.activity,
            "step_instance": step.step_instance,
            "actor": step.actor,
            "department": step.department,
            "lifecycle": step.lifecycle,
            "start_timestamp": step.start_timestamp.isoformat() if step.start_timestamp else None,
            "complete_timestamp": step.complete_timestamp.isoformat() if step.complete_timestamp else None,
            "wait_minutes": step.wait_minutes,
            "processing_minutes": step.processing_minutes,
        }
        for step in case.steps
    ]


def build_sop_comparison(
    cases: List[ReconstructedCase],
    sop: SopDefinition,
) -> Dict[str, Any]:
    """Build SOP vs. Actual process comparison with per-finding and per-case timestamped evidence."""
    standard_sop = list(sop.standard_path)
    authorized_alts = [list(alt) for alt in sop.authorized_alternatives]

    summary_counts = {
        "standard_compliant": 0,
        "authorized_alternative": 0,
        "potentially_harmful_deviation": 0,
        "requires_investigation": 0,
        "incomplete": 0,
    }

    case_comparisons: List[Dict[str, Any]] = []
    grouped: Dict[Tuple[str, Tuple[str, ...], Tuple[str, ...]], Dict[str, Any]] = {}

    for case in cases:
        observed = list(case.ordered_path)
        counts = Counter(observed)
        auth_norm = (case.route_authorization or "").strip().lower()
        in_alt = observed in authorized_alts
        is_approved_alt = in_alt and auth_norm == "approved"

        if is_approved_alt:
            expected = list(observed)
            comparison_basis = "Authorized alternative route (Policy P3)"
        else:
            expected = list(standard_sop)
            comparison_basis = "Documented standard SOP"

        missing_activities = [act for act in expected if act not in counts]
        repeated_activities = [
            {"activity": act, "count": cnt, "extra_repetitions": cnt - 1}
            for act, cnt in counts.items()
            if cnt > 1
        ]
        out_of_order_activities = _detect_out_of_order(observed, expected)
        unexpected_activities = [
            act for act in dict.fromkeys(observed) if expected and act not in expected
        ]

        # Strict P3/P4/P5 classification
        if case.is_incomplete:
            classification = "Incomplete (P4)"
            summary_counts["incomplete"] += 1
            is_violation = False
            needs_investigation = False
        elif is_approved_alt and not repeated_activities:
            classification = "Authorized alternative (P3)"
            summary_counts["authorized_alternative"] += 1
            is_violation = False
            needs_investigation = False
        elif (
            standard_sop
            and observed == standard_sop
            and not repeated_activities
            and not out_of_order_activities
        ):
            classification = "Standard compliant"
            summary_counts["standard_compliant"] += 1
            is_violation = False
            needs_investigation = False
        elif (
            missing_activities
            or out_of_order_activities
            or (in_alt and auth_norm != "approved")
            or unexpected_activities
        ):
            classification = "Potentially harmful deviation"
            summary_counts["potentially_harmful_deviation"] += 1
            is_violation = True
            needs_investigation = bool(repeated_activities)
        elif repeated_activities:
            classification = "Requires investigation (P5)"
            summary_counts["requires_investigation"] += 1
            is_violation = False
            needs_investigation = True
        else:
            classification = "Standard compliant"
            summary_counts["standard_compliant"] += 1
            is_violation = False
            needs_investigation = False

        events = _step_evidence(case)
        case_record = {
            "case_id": case.case_id,
            "status": case.status,
            "is_incomplete": case.is_incomplete,
            "route_authorization": case.route_authorization,
            "classification": classification,
            "comparison_basis": comparison_basis,
            "is_violation": is_violation,
            "needs_investigation": needs_investigation,
            "expected_sop_sequence": expected,
            "observed_sequence": observed,
            "missing_activities": missing_activities,
            "repeated_activities": repeated_activities,
            "out_of_order_activities": out_of_order_activities,
            "unexpected_activities": unexpected_activities,
            "elapsed_minutes": case.elapsed_minutes,
            "total_wait_minutes": case.total_wait_minutes,
            "event_evidence": events,
        }
        case_comparisons.append(case_record)

        group_key = (classification, tuple(observed), tuple(expected))
        if group_key not in grouped:
            grouped[group_key] = {
                "finding_id": f"F-{len(grouped) + 1}",
                "classification": classification,
                "comparison_basis": comparison_basis,
                "is_violation": is_violation,
                "needs_investigation": needs_investigation,
                "expected_sop_sequence": expected,
                "observed_sequence": observed,
                "missing_activities": missing_activities,
                "repeated_activities": repeated_activities,
                "out_of_order_activities": out_of_order_activities,
                "unexpected_activities": unexpected_activities,
                "affected_case_ids": [],
                "route_authorizations": [],
                "case_evidence": [],
            }
        grp = grouped[group_key]
        grp["affected_case_ids"].append(case.case_id)
        if case.route_authorization not in grp["route_authorizations"]:
            grp["route_authorizations"].append(case.route_authorization)
        grp["case_evidence"].append(
            {
                "case_id": case.case_id,
                "status": case.status,
                "route_authorization": case.route_authorization,
                "elapsed_minutes": case.elapsed_minutes,
                "total_wait_minutes": case.total_wait_minutes,
                "events": events,
            }
        )

    findings = sorted(
        grouped.values(),
        key=lambda f: (-len(f["affected_case_ids"]), f["classification"]),
    )
    for f in findings:
        f["case_count"] = len(f["affected_case_ids"])

    return {
        "documented_standard_sop": standard_sop,
        "authorized_alternative_routes": authorized_alts,
        "mandatory_controls": list(sop.mandatory_controls),
        "summary": summary_counts,
        "findings": findings,
        "case_comparisons": case_comparisons,
        "policy_notes": {
            "P3": "Only alternative routes with route_authorization == 'Approved' are classified as Authorized alternative (P3).",
            "P4": "Incomplete cases are classified as Incomplete (P4) and never as completed violations.",
            "P5": "Repeated activities without missing/out-of-order/unauthorized deviations are classified as Requires investigation (P5).",
            "correlation": CORRELATION_DISCLAIMER,
        },
    }
