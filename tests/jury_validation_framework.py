"""Phase F: Jury-Only Unseen-Case Validation Framework (200+ synthetic unseen cases).

Completely isolated from official PS03 datasets (`data/datasets/`) and normal baselines.
Generates 8 scenarios x 25 unseen cases = 200 synthetic cases with independent ground-truth
expectations and produces a structured validation report.
"""

from __future__ import annotations

from copy import deepcopy
from datetime import datetime, timedelta, timezone
from pathlib import Path
import random
from typing import Any, Dict, List, Tuple

from test_ps03_datasets import _build_minimal_xlsx
from unwritten_process.optimizer import simulate_wait_reduction
from unwritten_process.ps03_workbook import ingest_and_discover_ps03_workbook

SCENARIO_NAMES = (
    "standard_process",
    "repeat_approval",
    "missing_control",
    "rework",
    "approved_fast_path",
    "queue_delay",
    "incomplete_process",
    "combined_variants",
)

UNSEEN_STD = [
    "Dossier Intake",
    "Ethics Pre-Screen",
    "Budget Audit",
    "Grant Approval",
    "Disbursement Release",
]
UNSEEN_ALT = [
    "Dossier Intake",
    "Expedited Grant FastTrack",
    "Disbursement Release",
]

UNSEEN_ACTORS = [
    ("J-ACT-1", "Dr. Ananya Rao", "BioOps", "Lead Analyst"),
    ("J-ACT-2", "Vikram Sethi", "Compliance", "Ethics Officer"),
    ("J-ACT-3", "Nadia Kowalski", "Treasury", "Budget Auditor"),
    ("J-ACT-4", "Tariq Mansour", "Clinical", "Grant Approver"),
    ("J-ACT-5", "Elena Vance", "Treasury", "Disbursement Officer"),
]


def _fmt_ts(dt: datetime, variant: int) -> str:
    if variant % 3 == 0:
        return dt.strftime("%Y-%m-%dT%H:%M:%S")
    if variant % 3 == 1:
        return dt.strftime("%Y-%m-%dT%H:%M:%SZ")
    return dt.strftime("%Y-%m-%d %H:%M:%S")


def _make_step_events(
    ev_counter: List[int],
    case_id: str,
    activity: str,
    start_dt: datetime,
    proc_mins: int,
    actor_idx: int,
    step_inst: str,
    ts_variant: int,
    *,
    include_complete: bool = True,
) -> Tuple[List[List[Any]], datetime]:
    actor_id, actor_name, dept, _ = UNSEEN_ACTORS[actor_idx % len(UNSEEN_ACTORS)]
    rows: List[List[Any]] = []
    ev_counter[0] += 1
    rows.append(
        [
            f"JEV-{ev_counter[0]:05d}",
            case_id,
            activity,
            "Start",
            _fmt_ts(start_dt, ts_variant),
            actor_id,
            actor_name,
            dept,
            step_inst,
        ]
    )
    end_dt = start_dt + timedelta(minutes=proc_mins)
    if include_complete:
        ev_counter[0] += 1
        rows.append(
            [
                f"JEV-{ev_counter[0]:05d}",
                case_id,
                activity,
                "Complete",
                _fmt_ts(end_dt, ts_variant),
                actor_id,
                actor_name,
                dept,
                step_inst,
            ]
        )
    return rows, end_dt


def generate_scenario_workbook(
    scenario: str,
    out_path: Path,
    cases_per_scenario: int = 25,
    seed: int = 2026,
) -> Dict[str, Dict[str, Any]]:
    """Generate an unseen-case workbook for `scenario` and return independent ground truth."""
    rng = random.Random(f"{seed}-{scenario}")
    base_t0 = datetime(2026, 4, 10, 8, 0, 0, tzinfo=timezone.utc)

    cases_rows: List[List[Any]] = [
        ["case_id", "priority", "complexity", "opened_at", "status", "route_authorization", "channel", "site"]
    ]
    event_rows_body: List[List[Any]] = []
    ev_counter = [0]
    ground_truth: Dict[str, Dict[str, Any]] = {}

    for i in range(1, cases_per_scenario + 1):
        cid = f"JURY-{scenario[:4].upper()}-{i:03d}"
        opened_dt = base_t0 + timedelta(hours=i * 2, minutes=(i * 7) % 30)
        ts_var = i
        omit_optional = i % 2 == 0

        status = "Completed"
        route_auth = "Standard"
        if scenario == "approved_fast_path":
            route_auth = "Approved"
        elif scenario == "incomplete_process":
            status = "In Progress"
        elif scenario == "combined_variants" and i % 3 == 0:
            route_auth = "Not Approved"

        cases_rows.append(
            [
                cid,
                "" if omit_optional else ("High" if i % 3 == 0 else "Normal"),
                "" if omit_optional else ("Medium"),
                _fmt_ts(opened_dt, ts_var),
                status,
                route_auth,
                "" if omit_optional else "Portal",
                "" if omit_optional else "Lab-North",
            ]
        )

        cursor = opened_dt
        expected_wait = 0.0
        expected_proc = 0.0
        expected_max_wait = 0.0
        expected_path: List[str] = []

        def add_act(act: str, wait_m: int, proc_m: int, actor_idx: int, inst: str, close: bool = True) -> None:
            nonlocal cursor, expected_wait, expected_proc, expected_max_wait
            start_dt = cursor + timedelta(minutes=wait_m)
            evs, end_dt = _make_step_events(
                ev_counter, cid, act, start_dt, proc_m, actor_idx, inst, ts_var, include_complete=close
            )
            event_rows_body.extend(evs)
            expected_path.append(act)
            expected_wait += wait_m
            if wait_m > expected_max_wait:
                expected_max_wait = float(wait_m)
            if close:
                expected_proc += proc_m
                cursor = end_dt
            else:
                cursor = start_dt

        if scenario == "standard_process":
            for idx, act in enumerate(UNSEEN_STD):
                add_act(act, wait_m=10 + (i % 5), proc_m=12 + idx, actor_idx=idx + i, inst=f"st-{idx+1}")
            gt = {
                "expected_sop_classification": "Standard compliant",
                "expected_is_incomplete": False,
                "expected_is_violation": False,
                "expected_needs_investigation": False,
                "expected_authorized_alt": False,
                "expected_step_delayed": False,
            }

        elif scenario == "repeat_approval":
            add_act(UNSEEN_STD[0], 8, 10, 0, "ra-1")
            add_act(UNSEEN_STD[1], 10, 12, 1, "ra-2")
            add_act(UNSEEN_STD[2], 12, 14, 2, "ra-3")
            add_act(UNSEEN_STD[3], 15, 16, 3, "ra-4a")
            add_act(UNSEEN_STD[3], 20, 15, 3, "ra-4b")
            add_act(UNSEEN_STD[4], 10, 10, 4, "ra-5")
            gt = {
                "expected_sop_classification": "Requires investigation (P5)",
                "expected_is_incomplete": False,
                "expected_is_violation": False,
                "expected_needs_investigation": True,
                "expected_authorized_alt": False,
                "expected_step_delayed": False,
            }

        elif scenario == "missing_control":
            # Skips Grant Approval (mandatory control)
            add_act(UNSEEN_STD[0], 10, 10, 0, "mc-1")
            add_act(UNSEEN_STD[1], 10, 12, 1, "mc-2")
            add_act(UNSEEN_STD[2], 10, 14, 2, "mc-3")
            add_act(UNSEEN_STD[4], 10, 10, 4, "mc-4")
            gt = {
                "expected_sop_classification": "Potentially harmful deviation",
                "expected_is_incomplete": False,
                "expected_is_violation": True,
                "expected_needs_investigation": False,
                "expected_authorized_alt": False,
                "expected_step_delayed": False,
            }

        elif scenario == "rework":
            # Repeats Budget Audit (operational rework, non-approval)
            add_act(UNSEEN_STD[0], 10, 10, 0, "rw-1")
            add_act(UNSEEN_STD[1], 10, 12, 1, "rw-2")
            add_act(UNSEEN_STD[2], 12, 14, 2, "rw-3a")
            add_act(UNSEEN_STD[2], 18, 12, 2, "rw-3b")
            add_act(UNSEEN_STD[3], 10, 15, 3, "rw-4")
            add_act(UNSEEN_STD[4], 10, 10, 4, "rw-5")
            gt = {
                "expected_sop_classification": "Requires investigation (P5)",
                "expected_is_incomplete": False,
                "expected_is_violation": False,
                "expected_needs_investigation": True,
                "expected_authorized_alt": False,
                "expected_step_delayed": False,
            }

        elif scenario == "approved_fast_path":
            for idx, act in enumerate(UNSEEN_ALT):
                add_act(act, wait_m=6, proc_m=8 + idx, actor_idx=idx, inst=f"fp-{idx+1}")
            gt = {
                "expected_sop_classification": "Authorized alternative (P3)",
                "expected_is_incomplete": False,
                "expected_is_violation": False,
                "expected_needs_investigation": False,
                "expected_authorized_alt": True,
                "expected_step_delayed": False,
            }

        elif scenario == "queue_delay":
            delay_m = 125 + (i * 3)
            add_act(UNSEEN_STD[0], 10, 10, 0, "qd-1")
            add_act(UNSEEN_STD[1], 10, 12, 1, "qd-2")
            add_act(UNSEEN_STD[2], delay_m, 14, 2, "qd-3")
            add_act(UNSEEN_STD[3], 10, 15, 3, "qd-4")
            add_act(UNSEEN_STD[4], 10, 10, 4, "qd-5")
            gt = {
                "expected_sop_classification": "Standard compliant",
                "expected_is_incomplete": False,
                "expected_is_violation": False,
                "expected_needs_investigation": False,
                "expected_authorized_alt": False,
                "expected_step_delayed": True,
            }

        elif scenario == "incomplete_process":
            # In Progress with long wait (150m) — must NEVER be a completed violation (P4)
            add_act(UNSEEN_STD[0], 150, 10, 0, "inc-1", close=True)
            add_act(UNSEEN_STD[1], 20, 10, 1, "inc-2", close=(i % 2 == 0))
            gt = {
                "expected_sop_classification": "Incomplete (P4)",
                "expected_is_incomplete": True,
                "expected_is_violation": False,
                "expected_needs_investigation": False,
                "expected_authorized_alt": False,
                "expected_step_delayed": False,  # P4: not in completed delayed_cases
            }

        else:  # combined_variants
            if i % 3 == 0:
                # Unapproved alternative route + queue delay
                add_act(UNSEEN_ALT[0], 10, 10, 0, "cv-1")
                add_act(UNSEEN_ALT[1], 140, 10, 3, "cv-2")
                add_act(UNSEEN_ALT[2], 10, 10, 4, "cv-3")
                needs_inv = False
            else:
                # Missing Grant Approval + Rework on Budget Audit + Queue Delay
                add_act(UNSEEN_STD[0], 10, 10, 0, "cv-1")
                add_act(UNSEEN_STD[1], 10, 10, 1, "cv-2")
                add_act(UNSEEN_STD[2], 135, 12, 2, "cv-3a")
                add_act(UNSEEN_STD[2], 15, 10, 2, "cv-3b")
                add_act(UNSEEN_STD[4], 10, 10, 4, "cv-4")
                needs_inv = True
            gt = {
                "expected_sop_classification": "Potentially harmful deviation",
                "expected_is_incomplete": False,
                "expected_is_violation": True,
                "expected_needs_investigation": needs_inv,
                "expected_authorized_alt": False,
                "expected_step_delayed": True,
            }

        gt.update(
            {
                "expected_wait_minutes": round(expected_wait, 2),
                "expected_proc_minutes": round(expected_proc, 2),
                "expected_max_wait": round(expected_max_wait, 2),
                "expected_path": expected_path,
            }
        )
        ground_truth[cid] = gt

    # Shuffle Event_Log rows to verify chronological reconstruction
    rng.shuffle(event_rows_body)

    sheets = {
        "Readme": [["note"], [f"Jury unseen validation scenario: {scenario}"]],
        "Employees": [
            ["employee_id", "name", "department", "role"],
            *[list(a) for a in UNSEEN_ACTORS],
        ],
        "Cases": cases_rows,
        "Event_Log": [
            ["event_id", "case_id", "activity", "lifecycle", "timestamp", "actor_id", "actor_name", "department", "step_instance"],
            *event_rows_body,
        ],
        "SOP": [
            ["route", "sequence", "activity", "control"],
            ["Standard", 1, UNSEEN_STD[0], "Standard"],
            ["Standard", 2, UNSEEN_STD[1], "Standard"],
            ["Standard", 3, UNSEEN_STD[2], "Standard"],
            ["Standard", 4, UNSEEN_STD[3], "Mandatory"],
            ["Standard", 5, UNSEEN_STD[4], "Standard"],
            ["Expedited", 1, UNSEEN_ALT[0], "Alternative"],
            ["Expedited", 2, UNSEEN_ALT[1], "Alternative"],
            ["Expedited", 3, UNSEEN_ALT[2], "Alternative"],
        ],
        "Policies": [
            ["policy_id", "description", "threshold_minutes"],
            ["P3", "queue_delay_threshold_minutes", 120],
        ],
    }
    _build_minimal_xlsx(out_path, sheets)
    return ground_truth


def run_jury_validation_suite(
    work_dir: Path,
    cases_per_scenario: int = 25,
) -> Dict[str, Any]:
    """Run all 8 unseen-case scenarios and produce a structured validation report."""
    scenario_reports: List[Dict[str, Any]] = []
    total_cases = 0
    total_passed = 0
    total_failed = 0
    total_fp = 0
    total_fn = 0

    for scenario in SCENARIO_NAMES:
        wb_path = work_dir / f"jury_{scenario}.xlsx"
        gt_map = generate_scenario_workbook(
            scenario, wb_path, cases_per_scenario=cases_per_scenario
        )

        report, _, discovery = ingest_and_discover_ps03_workbook(wb_path)
        sop_comp = discovery["sop_comparison"]
        bottlenecks = discovery["bottleneck_analysis"]
        oi = discovery["operational_intelligence"]
        opt = discovery["process_optimization"]

        comp_by_cid = {c["case_id"]: c for c in sop_comp["case_comparisons"]}
        case_by_cid = {c.case_id: c for c in report.cases}
        delayed_cids = {d["case_id"] for d in bottlenecks["delayed_cases"]}
        incomp_wait_cids = {d["case_id"] for d in bottlenecks["incomplete_waiting_cases"]}

        passed = 0
        failed = 0
        fp = 0
        fn = 0
        failures: List[Dict[str, Any]] = []

        for cid, gt in gt_map.items():
            rc = case_by_cid.get(cid)
            cc = comp_by_cid.get(cid)
            if rc is None or cc is None:
                failed += 1
                failures.append({"case_id": cid, "reason": "Missing reconstructed case"})
                continue

            checks = [
                rc.ordered_path == gt["expected_path"],
                round(rc.total_wait_minutes, 2) == gt["expected_wait_minutes"],
                round(rc.total_processing_minutes, 2) == gt["expected_proc_minutes"],
                rc.is_incomplete == gt["expected_is_incomplete"],
                cc["classification"] == gt["expected_sop_classification"],
                cc["is_violation"] == gt["expected_is_violation"],
                cc["needs_investigation"] == gt["expected_needs_investigation"],
                (cid in delayed_cids) == gt["expected_step_delayed"],
            ]
            if gt["expected_is_incomplete"] and gt["expected_wait_minutes"] > 0:
                checks.append(cid in incomp_wait_cids and cid not in delayed_cids)

            if cc["is_violation"] and not gt["expected_is_violation"]:
                fp += 1
            if not cc["is_violation"] and gt["expected_is_violation"]:
                fn += 1

            if all(checks):
                passed += 1
            else:
                failed += 1
                failures.append(
                    {
                        "case_id": cid,
                        "expected": gt,
                        "actual": {
                            "path": rc.ordered_path,
                            "wait": rc.total_wait_minutes,
                            "proc": rc.total_processing_minutes,
                            "incomplete": rc.is_incomplete,
                            "classification": cc["classification"],
                            "is_violation": cc["is_violation"],
                            "needs_investigation": cc["needs_investigation"],
                            "in_delayed_cases": cid in delayed_cids,
                        },
                    }
                )

        # Verify What-If simulation preserves baseline cases & mandatory controls
        snapshot = deepcopy(report.cases)
        sim = simulate_wait_reduction(report.cases, UNSEEN_STD[2], 50)
        sim_preserves_baseline = report.cases == snapshot and sim["is_simulated"] is True
        rca_non_causal = "Correlation is not causation" in oi["safeguards"]["non_causal_statement"]
        opt_no_bypass = "never advise bypassing mandatory SOP controls" in opt["safeguards"]["no_control_bypass"]

        scenario_count = len(gt_map)
        total_cases += scenario_count
        total_passed += passed
        total_failed += failed
        total_fp += fp
        total_fn += fn

        scenario_reports.append(
            {
                "scenario": scenario,
                "cases_tested": scenario_count,
                "passed": passed,
                "failed": failed,
                "accuracy_pct": round((passed / max(scenario_count, 1)) * 100.0, 2),
                "false_positives": fp,
                "false_negatives": fn,
                "policy_checks": {
                    "P1_pairing": passed == scenario_count,
                    "P2_waiting_time": passed == scenario_count,
                    "P3_approved_alt": passed == scenario_count,
                    "P4_incomplete_separation": passed == scenario_count,
                    "P5_rework_investigation": passed == scenario_count,
                    "rca_non_causal": rca_non_causal,
                    "whatif_baseline_preserved": sim_preserves_baseline,
                    "no_mandatory_control_bypass": opt_no_bypass,
                },
                "failure_details": failures,
            }
        )

    return {
        "disclaimer": (
            "Synthetic unseen-case test-framework validation results only; "
            "not actual jury evaluation results."
        ),
        "total_cases_tested": total_cases,
        "total_passed": total_passed,
        "total_failed": total_failed,
        "overall_accuracy_pct": round((total_passed / max(total_cases, 1)) * 100.0, 2),
        "total_false_positives": total_fp,
        "total_false_negatives": total_fn,
        "scenarios": scenario_reports,
    }
