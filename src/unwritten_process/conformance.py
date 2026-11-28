"""Conformance checking and deviation taxonomy classification."""

from collections import Counter
from typing import List

from .models import DeviationFinding, ReconstructedCase, SopDefinition


def classify_case(case: ReconstructedCase, sop: SopDefinition) -> DeviationFinding:
    """Compare an observed case trace against standard and authorized alternative SOPs."""
    path = case.ordered_path
    counts = Counter(path)
    flags: List[str] = []

    if case.is_incomplete:
        flags.append("incomplete")

    # Check approved fast paths before flagging skipped steps as missing controls.
    is_authorized_alt = path in sop.authorized_alternatives
    if is_authorized_alt:
        flags.append("approved_fast_path")

    if not case.is_incomplete and not is_authorized_alt:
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

    harmful_flags = {"missing_control", "repeat_approval", "rework", "queue_delay"}
    is_harmful = any(f in harmful_flags for f in flags)
    is_beneficial = is_authorized_alt and not is_harmful

    return DeviationFinding(
        case_id=case.case_id,
        classification=classification,
        flags=flags or [classification],
        is_harmful=is_harmful,
        is_beneficial_alternative=is_beneficial,
        evidence={
            "observed_path": path,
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
) -> List[DeviationFinding]:
    """Evaluate conformance across all reconstructed cases."""
    return [classify_case(case, sop) for case in cases]
