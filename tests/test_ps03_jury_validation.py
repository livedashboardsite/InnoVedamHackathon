"""Phase F: Pytest suite for Jury-Only Unseen-Case Validation (200 unseen cases)."""

from __future__ import annotations

from pathlib import Path

from jury_validation_framework import (
    SCENARIO_NAMES,
    generate_scenario_workbook,
    run_jury_validation_suite,
)
from unwritten_process.ps03_workbook import ingest_and_discover_ps03_workbook


def test_jury_validation_200_unseen_cases_across_8_scenarios(tmp_path: Path) -> None:
    report = run_jury_validation_suite(tmp_path, cases_per_scenario=25)

    assert "not actual jury evaluation results" in report["disclaimer"]
    assert report["total_cases_tested"] == 200
    assert len(report["scenarios"]) == len(SCENARIO_NAMES)
    assert report["total_failed"] == 0, report["scenarios"]
    assert report["total_passed"] == 200
    assert report["overall_accuracy_pct"] == 100.0
    assert report["total_false_positives"] == 0
    assert report["total_false_negatives"] == 0

    for sc in report["scenarios"]:
        assert sc["cases_tested"] == 25
        assert sc["failed"] == 0
        assert sc["accuracy_pct"] == 100.0
        assert all(sc["policy_checks"].values())


def test_jury_unseen_data_isolated_from_official_datasets(tmp_path: Path) -> None:
    wb = tmp_path / "isolated_unseen.xlsx"
    gt = generate_scenario_workbook("approved_fast_path", wb, cases_per_scenario=25)
    _, validation, discovery = ingest_and_discover_ps03_workbook(wb)

    assert validation.total_cases == 25
    assert all(cid.startswith("JURY-") for cid in gt.keys())
    assert discovery["sop_comparison"]["summary"]["authorized_alternative"] == 25
    assert discovery["sop_comparison"]["summary"]["potentially_harmful_deviation"] == 0
