"""Conformance checking and deviation taxonomy classification (Policies P3, P4, P5)."""

from collections import Counter
from typing import List

from .models import DeviationFinding, ReconstructedCase, SopDefinition


def classify_case(
    case: ReconstructedCase,
    sop: SopDefinition,
    *,
    p5_investigation_only: bool = False,
) -> DeviationFinding:
    """Compare an observed case trace against standard and authorized alternative SOPs."""
    path = case.ordered_path
    counts = Counter(path)
    flags: List[str] = []

    # Policy P4: Incomplete cases must not be classified as completed violations.
    if case.is_incomplete:
        return DeviationFinding(
            case_id=case.case_id,
            classification="incomplete",
            flags=["incomplete"],
            is_harmful=False,
            is_beneficial_alternative=False,
            needs_investigation=False,
            evidence={
                "observed_path": path,
                "status": case.status,
                "longest_wait_step": case.longest_wait_step,
                "longest_wait_minutes": case.longest_wait_minutes,
                "elapsed_minutes": case.elapsed_minutes,
            },
        )

    # Policy P3: Approved alternative is valid only when route_authorization == "Approved"
    # (default "Standard" preserves backward compatibility for CSV-only callers without Cases sheet).
    in_alt_paths = path in sop.authorized_alternatives
    auth_norm = (case.route_authorization or "").strip().lower()
    is_authorized_alt = in_alt_paths and auth_norm in {"approved", "standard"}
    is_unauthorized_alt = in_alt_paths and auth_norm not in {"approved", "standard"}

    if is_authorized_alt:
        flags.append("approved_fast_path")
    elif is_unauthorized_alt:
        flags.append("unauthorized_route")

    if not is_authorized_alt:
        missing = [ctrl for ctrl in sop.mandatory_controls if ctrl not in counts]
        if missing:
            flags.append("missing_control")

    approval_set = set(sop.approval_activities)
    repeat_approvals = [act for act, cnt in counts.items() if act in approval_set and cnt > 1]
    if repeat_approvals:
        flags.append("repeat_approval")

    rework_steps = [act for act, cnt in counts.items() if act not in approval_set and cnt > 1]
    if rework_steps:
        flags.append("rework")

    if case.longest_wait_minutes >= sop.queue_delay_threshold_minutes:
        flags.append("queue_delay")

    if not flags and path == sop.standard_path:
        classification = "standard"
    elif len(flags) == 1:
        classification = flags[0]
    elif len(flags) > 1:
        classification = "combined"
    else:
        classification = "undocumented_variant"

    needs_investigation = bool(repeat_approvals or rework_steps)
    if p5_investigation_only:
        # Policy P5: repeated approval/rework requires investigation; do not auto-classify as violation
        harmful_flags = {"missing_control", "unauthorized_route", "queue_delay"}
    else:
        harmful_flags = {
            "missing_control",
            "unauthorized_route",
            "repeat_approval",
            "rework",
            "queue_delay",
        }

    is_harmful = any(f in harmful_flags for f in flags)
    is_beneficial = is_authorized_alt and not is_harmful

    return DeviationFinding(
        case_id=case.case_id,
        classification=classification,
        flags=flags or [classification],
        is_harmful=is_harmful,
        is_beneficial_alternative=is_beneficial,
        needs_investigation=needs_investigation,
        evidence={
            "observed_path": path,
            "route_authorization": case.route_authorization,
            "repeat_approvals": repeat_approvals,
            "rework_steps": rework_steps,
            "longest_wait_step": case.longest_wait_step,
            "longest_wait_minutes": case.longest_wait_minutes,
            "elapsed_minutes": case.elapsed_minutes,
        },
    )


def evaluate_conformance(
    cases: List[ReconstructedCase],
    sop: SopDefinition,
    *,
    p5_investigation_only: bool = False,
) -> List[DeviationFinding]:
    """Evaluate conformance across all reconstructed cases."""
    return [
        classify_case(case, sop, p5_investigation_only=p5_investigation_only)
        for case in cases
    ]
