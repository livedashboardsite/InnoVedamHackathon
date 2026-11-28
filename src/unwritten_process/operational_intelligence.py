"""Phase D: Evidence-based Operational Intelligence, Root Cause Analysis, and Recommendations."""

from __future__ import annotations

from collections import defaultdict
from typing import Any, Dict, List, Optional

from .models import ReconstructedCase, SopDefinition

NON_CAUSAL_SAFEGUARD = (
    "Correlation is not causation: observed metrics and contributing factors indicate "
    "statistical or temporal co-occurrence and require human operational investigation."
)

SEVERITY_ORDER = {"High": 0, "Medium": 1, "Low": 2, "Info": 3}


def _case_timestamps(case: ReconstructedCase, activity: Optional[str] = None) -> List[Dict[str, Any]]:
    events: List[Dict[str, Any]] = []
    for step in case.steps:
        if activity is not None and step.activity != activity:
            continue
        events.append(
            {
                "case_id": case.case_id,
                "activity": step.activity,
                "step_instance": step.step_instance,
                "actor": step.actor,
                "department": step.department,
                "start_timestamp": step.start_timestamp.isoformat() if step.start_timestamp else None,
                "complete_timestamp": step.complete_timestamp.isoformat() if step.complete_timestamp else None,
                "wait_minutes": step.wait_minutes,
                "processing_minutes": step.processing_minutes,
            }
        )
    return events


def _collect_evidence(
    case_ids: List[str],
    case_map: Dict[str, ReconstructedCase],
    activity: Optional[str] = None,
    limit: int = 8,
) -> Dict[str, Any]:
    supporting_events: List[Dict[str, Any]] = []
    timestamps: List[str] = []
    for cid in case_ids[:limit]:
        case = case_map.get(cid)
        if case is None:
            continue
        evs = _case_timestamps(case, activity=activity)
        supporting_events.extend(evs[:4])
        for ev in evs:
            if ev["start_timestamp"]:
                timestamps.append(ev["start_timestamp"])
            if ev["complete_timestamp"]:
                timestamps.append(ev["complete_timestamp"])
    return {
        "supporting_event_evidence": supporting_events[:12],
        "relevant_timestamps": sorted(set(timestamps))[:10],
    }


def build_operational_intelligence(
    cases: List[ReconstructedCase],
    sop: SopDefinition,
    bottleneck_analysis: Dict[str, Any],
    sop_comparison: Dict[str, Any],
) -> Dict[str, Any]:
    """Synthesize automatic findings, A/B/C root cause analysis, and recommendations."""
    case_map = {c.case_id: c for c in cases}
    case_comps = sop_comparison.get("case_comparisons", [])
    workload = bottleneck_analysis.get("resource_workload", {})
    by_dept = workload.get("by_department", [])
    by_res = workload.get("by_resource", [])
    queue_acc = bottleneck_analysis.get("queue_accumulation", {})
    bottleneck_acts = bottleneck_analysis.get("bottleneck_activities", [])
    threshold = float(sop.queue_delay_threshold_minutes)

    top_dept = by_dept[0] if by_dept else None
    top_res = by_res[0] if by_res else None

    findings: List[Dict[str, Any]] = []
    recommendations: List[Dict[str, Any]] = []
    finding_seq = 0
    rec_seq = 0

    def next_fid() -> str:
        nonlocal finding_seq
        finding_seq += 1
        return f"OI-{finding_seq:02d}"

    def next_rid() -> str:
        nonlocal rec_seq
        rec_seq += 1
        return f"REC-{rec_seq:02d}"

    # 1. High waiting-time activities
    act_wait_cases: Dict[str, List[str]] = defaultdict(list)
    for c in cases:
        for step in c.steps:
            if step.wait_minutes >= threshold and c.case_id not in act_wait_cases[step.activity]:
                act_wait_cases[step.activity].append(c.case_id)

    for b in bottleneck_acts:
        if b.get("severity") not in {"High", "Medium"}:
            continue
        act = b["activity"]
        cids = act_wait_cases.get(act) or [
            c.case_id for c in cases if any(s.activity == act and s.wait_minutes > 0 for s in c.steps)
        ]
        ev = _collect_evidence(cids, case_map, activity=act)
        factors = [
            f"Activity '{act}' reached peak queue depth of {b.get('peak_queue_depth', 0)} concurrent waiting steps.",
            f"Waiting share at '{act}' accounts for {b.get('share_of_total_wait_pct', 0)}% of total observed queue time.",
        ]
        if top_dept:
            factors.append(
                f"Highest departmental volume observed in {top_dept['department']} ({top_dept['activities_handled']} steps)."
            )
        if top_res:
            factors.append(
                f"Top resource load observed on {top_res['resource']} ({top_res['activities_handled']} steps)."
            )
        findings.append(
            {
                "finding_id": next_fid(),
                "title": f"High Waiting-Time Bottleneck at '{act}'",
                "category": "high_waiting_time",
                "classification": "Queue Delay Bottleneck",
                "severity": b["severity"],
                "affected_activity": act,
                "affected_case_count": len(cids),
                "affected_case_ids": cids,
                **ev,
                "observed_metrics": {
                    "avg_wait_minutes": b["avg_wait_minutes"],
                    "p90_wait_minutes": b["p90_wait_minutes"],
                    "share_of_total_wait_pct": b["share_of_total_wait_pct"],
                    "delayed_case_count": b["delayed_case_count"],
                    "peak_queue_depth": b["peak_queue_depth"],
                },
                "sop_rule_or_policy": f"Policy P2 / P3 Queue Delay Threshold ({threshold}m)",
                "recommended_action": f"Investigate handoff queue and staffing capacity before '{act}'.",
                "root_cause_analysis": {
                    "observed_facts": [
                        f"'{act}' averaged {b['avg_wait_minutes']}m wait (P90: {b['p90_wait_minutes']}m) across {len(cids)} affected case(s)."
                    ],
                    "possible_contributing_factors": factors,
                    "hypotheses_requiring_investigation": [
                        f"Queue accumulation before '{act}' may reflect upstream batch handoffs, approval contention, or capacity mismatch; verify with process owners."
                    ],
                },
            }
        )
        recommendations.append(
            {
                "recommendation_id": next_rid(),
                "problem_addressed": f"Queue waiting delay at '{act}' (avg {b['avg_wait_minutes']}m)",
                "evidence_supporting": [
                    f"{len(cids)} case(s) waited at '{act}' with P90 wait {b['p90_wait_minutes']}m.",
                    f"Peak queue depth reached {b.get('peak_queue_depth', 0)}.",
                ],
                "suggested_action": f"Review intake SLA, triage routing, and reviewer capacity ahead of '{act}'.",
                "expected_operational_benefit": f"Lower queue backlog and cycle-time tail latency at '{act}'.",
                "estimated_time_savings_minutes": round(b["avg_wait_minutes"] * 0.5, 2),
                "assumptions_and_limitations": [
                    "50% wait-reduction estimate is a planning assumption, not a guaranteed outcome.",
                    NON_CAUSAL_SAFEGUARD,
                ],
                "human_approval_required": True,
                "supporting_case_ids": cids[:10],
            }
        )

    # 2. Repeated approvals & rework (Policy P5: requires investigation, never auto-harmful)
    repeat_by_act: Dict[str, List[str]] = defaultdict(list)
    for cc in case_comps:
        if cc.get("is_incomplete"):
            continue
        for rep in cc.get("repeated_activities", []):
            act = rep["activity"]
            if cc["case_id"] not in repeat_by_act[act]:
                repeat_by_act[act].append(cc["case_id"])

    approval_set = set(sop.approval_activities)
    for act, cids in sorted(repeat_by_act.items(), key=lambda x: -len(x[1])):
        ev = _collect_evidence(cids, case_map, activity=act)
        is_app = act in approval_set
        rework_impact = bottleneck_analysis.get("rework_impact", {})
        findings.append(
            {
                "finding_id": next_fid(),
                "title": f"Repeated {'Approval' if is_app else 'Activity'} Requiring Investigation: '{act}'",
                "category": "repeated_activity",
                "classification": "Requires investigation (P5)",
                "severity": "Medium",
                "affected_activity": act,
                "affected_case_count": len(cids),
                "affected_case_ids": cids,
                **ev,
                "observed_metrics": {
                    "repeated_cases_count": len(cids),
                    "total_additional_waiting_minutes": rework_impact.get("additional_waiting_minutes", 0.0),
                    "total_additional_processing_minutes": rework_impact.get("additional_processing_minutes", 0.0),
                },
                "sop_rule_or_policy": "Policy P5: Repeated activities require investigation and are not automatically violations.",
                "recommended_action": f"Audit why '{act}' executed multiple times in the same case.",
                "root_cause_analysis": {
                    "observed_facts": [
                        f"'{act}' occurred more than once in {len(cids)} completed case(s)."
                    ],
                    "possible_contributing_factors": [
                        "Unclear submission completeness criteria or multi-tier escalation handoffs.",
                        "Potential legitimate compliance re-verification rather than error.",
                    ],
                    "hypotheses_requiring_investigation": [
                        f"Repeated '{act}' steps may be driven by missing upstream validation or policy-mandated re-approvals; human review is required before changing controls."
                    ],
                },
            }
        )
        recommendations.append(
            {
                "recommendation_id": next_rid(),
                "problem_addressed": f"Repeated '{act}' executions across {len(cids)} case(s)",
                "evidence_supporting": [
                    f"Case IDs with repeated '{act}': {', '.join(cids[:8])}.",
                ],
                "suggested_action": f"Add pre-submission checklist or clarify escalation rules for '{act}'.",
                "expected_operational_benefit": "Reduce avoidable rework loops while preserving legitimate re-checks.",
                "estimated_time_savings_minutes": rework_impact.get("additional_waiting_minutes"),
                "assumptions_and_limitations": [
                    "Assumes repeated instances are avoidable rework rather than mandatory re-approvals (Policy P5).",
                    NON_CAUSAL_SAFEGUARD,
                ],
                "human_approval_required": True,
                "supporting_case_ids": cids[:10],
            }
        )

    # 3. Missing mandatory SOP controls
    missing_by_ctrl: Dict[str, List[str]] = defaultdict(list)
    mandatory_set = set(sop.mandatory_controls)
    for cc in case_comps:
        if cc.get("is_incomplete") or cc.get("classification") == "Authorized alternative (P3)":
            continue
        for m in cc.get("missing_activities", []):
            if not mandatory_set or m in mandatory_set:
                if cc["case_id"] not in missing_by_ctrl[m]:
                    missing_by_ctrl[m].append(cc["case_id"])

    for ctrl, cids in sorted(missing_by_ctrl.items(), key=lambda x: -len(x[1])):
        ev = _collect_evidence(cids, case_map)
        findings.append(
            {
                "finding_id": next_fid(),
                "title": f"Missing Mandatory SOP Control: '{ctrl}'",
                "category": "missing_control",
                "classification": "Potentially harmful deviation",
                "severity": "High",
                "affected_activity": ctrl,
                "affected_case_count": len(cids),
                "affected_case_ids": cids,
                **ev,
                "observed_metrics": {"missing_control_case_count": len(cids)},
                "sop_rule_or_policy": f"SOP Mandatory Control Gate: '{ctrl}'",
                "recommended_action": f"Enforce system gate validation ensuring '{ctrl}' cannot be bypassed.",
                "root_cause_analysis": {
                    "observed_facts": [
                        f"{len(cids)} completed non-authorized case(s) did not record '{ctrl}'."
                    ],
                    "possible_contributing_factors": [
                        "Manual workflow handoffs without system-enforced completion gates.",
                        "Ad-hoc urgent handling outside approved alternative routes.",
                    ],
                    "hypotheses_requiring_investigation": [
                        f"Bypassing '{ctrl}' may expose compliance or audit risk unless an undocumented exception applies."
                    ],
                },
            }
        )
        recommendations.append(
            {
                "recommendation_id": next_rid(),
                "problem_addressed": f"Skipped mandatory control '{ctrl}' in {len(cids)} case(s)",
                "evidence_supporting": [
                    f"Completed cases missing '{ctrl}': {', '.join(cids[:8])}.",
                ],
                "suggested_action": f"Implement mandatory workflow gate for '{ctrl}' before downstream progression.",
                "expected_operational_benefit": "Eliminate unapproved control bypasses and strengthen audit compliance.",
                "estimated_time_savings_minutes": None,
                "assumptions_and_limitations": [
                    "Control enforcement focuses on risk reduction rather than cycle-time savings.",
                    NON_CAUSAL_SAFEGUARD,
                ],
                "human_approval_required": True,
                "supporting_case_ids": cids[:10],
            }
        )

    # 4. Unauthorized alternative routes
    unauth_cids = [
        cc["case_id"]
        for cc in case_comps
        if not cc.get("is_incomplete")
        and cc.get("observed_sequence") in sop.authorized_alternatives
        and (cc.get("route_authorization") or "").strip().lower() != "approved"
    ]
    if unauth_cids:
        ev = _collect_evidence(unauth_cids, case_map)
        findings.append(
            {
                "finding_id": next_fid(),
                "title": "Unauthorized Alternative Route Usage (Missing Approved Authorization)",
                "category": "unauthorized_alternative",
                "classification": "Potentially harmful deviation",
                "severity": "High",
                "affected_activity": "Alternative Route",
                "affected_case_count": len(unauth_cids),
                "affected_case_ids": unauth_cids,
                **ev,
                "observed_metrics": {"unauthorized_alternative_cases": len(unauth_cids)},
                "sop_rule_or_policy": "Policy P3: Alternative routes are authorized only when route_authorization == 'Approved'.",
                "recommended_action": "Require explicit 'Approved' route authorization before fast-path execution.",
                "root_cause_analysis": {
                    "observed_facts": [
                        f"{len(unauth_cids)} completed case(s) followed an alternative path without route_authorization == 'Approved'."
                    ],
                    "possible_contributing_factors": [
                        "Missing authorization validation at intake or routing handoff."
                    ],
                    "hypotheses_requiring_investigation": [
                        "Cases may represent unapproved shortcuts or missing authorization metadata capture."
                    ],
                },
            }
        )

    # 5. Out-of-order activities
    ooo_by_act: Dict[str, List[str]] = defaultdict(list)
    for cc in case_comps:
        if cc.get("is_incomplete"):
            continue
        for o in cc.get("out_of_order_activities", []):
            if cc["case_id"] not in ooo_by_act[o["activity"]]:
                ooo_by_act[o["activity"]].append(cc["case_id"])
    for act, cids in sorted(ooo_by_act.items(), key=lambda x: -len(x[1])):
        ev = _collect_evidence(cids, case_map, activity=act)
        findings.append(
            {
                "finding_id": next_fid(),
                "title": f"Out-of-Order Execution Involving '{act}'",
                "category": "out_of_order",
                "classification": "Potentially harmful deviation",
                "severity": "Medium",
                "affected_activity": act,
                "affected_case_count": len(cids),
                "affected_case_ids": cids,
                **ev,
                "observed_metrics": {"out_of_order_case_count": len(cids)},
                "sop_rule_or_policy": "Documented SOP Sequence Order",
                "recommended_action": f"Verify dependency sequencing around '{act}'.",
                "root_cause_analysis": {
                    "observed_facts": [
                        f"'{act}' appeared out of documented SOP order in {len(cids)} completed case(s)."
                    ],
                    "possible_contributing_factors": [
                        "Parallel execution or manual handoffs without prerequisite state checks."
                    ],
                    "hypotheses_requiring_investigation": [
                        "Determine whether out-of-order execution reflects parallel work or sequencing defects."
                    ],
                },
            }
        )

    # 6. Queue accumulation
    peak_conc = queue_acc.get("peak_concurrent_cases", 0)
    peak_backlog = queue_acc.get("peak_backlog_by_activity", [])
    if peak_conc >= 2 and peak_backlog:
        top_q = peak_backlog[0]
        q_act = top_q["activity"]
        q_cids = [
            c.case_id
            for c in cases
            if any(s.activity == q_act and s.wait_minutes > 0 for s in c.steps)
        ]
        ev = _collect_evidence(q_cids, case_map, activity=q_act)
        findings.append(
            {
                "finding_id": next_fid(),
                "title": f"Queue Accumulation & Concurrent Backlog at '{q_act}'",
                "category": "queue_accumulation",
                "classification": "Queue Accumulation",
                "severity": "Medium" if top_q.get("peak_queue_depth", 0) >= 2 else "Low",
                "affected_activity": q_act,
                "affected_case_count": len(q_cids),
                "affected_case_ids": q_cids,
                **ev,
                "observed_metrics": {
                    "peak_concurrent_cases": peak_conc,
                    "peak_queue_depth": top_q.get("peak_queue_depth", 0),
                    "queued_instances": top_q.get("queued_instances", 0),
                },
                "sop_rule_or_policy": "Queue Concurrency Observation",
                "recommended_action": f"Balance intake bursts and queue clearing cadence at '{q_act}'.",
                "root_cause_analysis": {
                    "observed_facts": [
                        f"Peak concurrent active cases reached {peak_conc}; '{q_act}' reached queue depth {top_q.get('peak_queue_depth', 0)}."
                    ],
                    "possible_contributing_factors": [
                        "Arrival bursts or shared resource contention across concurrent cases."
                    ],
                    "hypotheses_requiring_investigation": [
                        "Queue buildup may coincide with batch arrivals or shift handoffs; check peak period timestamps."
                    ],
                },
            }
        )

    # 7. Incomplete cases (Policy P4: never counted as completed violations)
    incomp_cids = [c.case_id for c in cases if c.is_incomplete]
    if incomp_cids:
        ev = _collect_evidence(incomp_cids, case_map)
        findings.append(
            {
                "finding_id": next_fid(),
                "title": "In-Progress / Incomplete Cases Excluded from Completed Violations",
                "category": "incomplete_cases",
                "classification": "Incomplete (P4)",
                "severity": "Info",
                "affected_activity": "In-Progress Cases",
                "affected_case_count": len(incomp_cids),
                "affected_case_ids": incomp_cids,
                **ev,
                "observed_metrics": {"incomplete_case_count": len(incomp_cids)},
                "sop_rule_or_policy": "Policy P4: Incomplete cases must never be treated as completed violations.",
                "recommended_action": "Monitor active in-progress cases for SLA aging without flagging as completed violations.",
                "root_cause_analysis": {
                    "observed_facts": [
                        f"{len(incomp_cids)} case(s) have non-completed status or open lifecycle steps."
                    ],
                    "possible_contributing_factors": [
                        "Cases are still actively progressing through the workflow."
                    ],
                    "hypotheses_requiring_investigation": [
                        "Check long-waiting in-progress cases for stalled handoffs once cases reach completion."
                    ],
                },
            }
        )

    # 8. Authorized faster alternative routes (Policy P3)
    auth_alt_cids = [
        cc["case_id"]
        for cc in case_comps
        if cc.get("classification") == "Authorized alternative (P3)"
    ]
    if auth_alt_cids:
        std_elapsed = [
            cc["elapsed_minutes"]
            for cc in case_comps
            if cc.get("classification") == "Standard compliant"
        ]
        alt_elapsed = [
            cc["elapsed_minutes"]
            for cc in case_comps
            if cc.get("classification") == "Authorized alternative (P3)"
        ]
        avg_std = round(sum(std_elapsed) / len(std_elapsed), 2) if std_elapsed else None
        avg_alt = round(sum(alt_elapsed) / len(alt_elapsed), 2) if alt_elapsed else None
        delta = round(avg_std - avg_alt, 2) if (avg_std is not None and avg_alt is not None) else None
        ev = _collect_evidence(auth_alt_cids, case_map)
        findings.append(
            {
                "finding_id": next_fid(),
                "title": "Authorized Alternative Route Performance (Policy P3)",
                "category": "authorized_alternative",
                "classification": "Authorized alternative (P3)",
                "severity": "Info",
                "affected_activity": "Authorized Alternative Route",
                "affected_case_count": len(auth_alt_cids),
                "affected_case_ids": auth_alt_cids,
                **ev,
                "observed_metrics": {
                    "authorized_alternative_cases": len(auth_alt_cids),
                    "avg_alternative_elapsed_minutes": avg_alt,
                    "avg_standard_elapsed_minutes": avg_std,
                    "observed_elapsed_difference_minutes": delta,
                },
                "sop_rule_or_policy": "Policy P3: Validated alternative route with route_authorization == 'Approved'.",
                "recommended_action": "Evaluate expanding documented eligibility criteria for approved fast-path routing.",
                "root_cause_analysis": {
                    "observed_facts": [
                        f"{len(auth_alt_cids)} approved alternative case(s) averaged {avg_alt}m vs {avg_std}m for standard compliant cases."
                    ],
                    "possible_contributing_factors": [
                        "Streamlined routing for pre-qualified low-risk tiers."
                    ],
                    "hypotheses_requiring_investigation": [
                        "Faster observed cycle time may reflect lower case complexity rather than route structure alone."
                    ],
                },
            }
        )
        if delta is not None and delta > 0:
            recommendations.append(
                {
                    "recommendation_id": next_rid(),
                    "problem_addressed": "Standard-route cycle time on low-complexity eligible cases",
                    "evidence_supporting": [
                        f"{len(auth_alt_cids)} Approved alternative cases averaged {avg_alt}m vs {avg_std}m standard."
                    ],
                    "suggested_action": "Review eligibility thresholds to route qualified cases through the Approved alternative SOP.",
                    "expected_operational_benefit": "Faster cycle times on low-risk cases while retaining governance.",
                    "estimated_time_savings_minutes": delta,
                    "assumptions_and_limitations": [
                        "Assumes candidate cases meet risk/compliance eligibility for the Approved alternative.",
                        NON_CAUSAL_SAFEGUARD,
                    ],
                    "human_approval_required": True,
                    "supporting_case_ids": auth_alt_cids[:10],
                }
            )

    findings.sort(key=lambda f: (SEVERITY_ORDER.get(f["severity"], 4), -f["affected_case_count"]))

    severity_counts = {
        "High": sum(1 for f in findings if f["severity"] == "High"),
        "Medium": sum(1 for f in findings if f["severity"] == "Medium"),
        "Low": sum(1 for f in findings if f["severity"] == "Low"),
        "Info": sum(1 for f in findings if f["severity"] == "Info"),
    }

    return {
        "summary": {
            "total_findings": len(findings),
            "severity_counts": severity_counts,
            "total_recommendations": len(recommendations),
            "total_cases_evaluated": len(cases),
        },
        "findings": findings,
        "recommendations": recommendations,
        "safeguards": {
            "non_causal_statement": NON_CAUSAL_SAFEGUARD,
            "policy_p3": "Alternative routes are authorized only when route_authorization == 'Approved'.",
            "policy_p4": "Incomplete cases are never classified as completed violations.",
            "policy_p5": "Repeated activities are flagged for investigation, not automatically classified as harmful.",
        },
    }
