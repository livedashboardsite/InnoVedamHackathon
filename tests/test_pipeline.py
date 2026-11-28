"""Unit tests for workflow reconstruction, conformance classification, and unseen evaluation."""

import unittest
from pathlib import Path

from unwritten_process.pipeline import analyze_logs, evaluate_unseen_cases

ROOT = Path(__file__).resolve().parents[1]
SAMPLE_EVENTS = ROOT / "data" / "sample" / "client_delivery_sample.csv"
SAMPLE_SOP = ROOT / "data" / "sops" / "client_delivery.json"


class TestPipeline(unittest.TestCase):
    def test_reconstructs_shuffled_sample_cases(self) -> None:
        report = analyze_logs(SAMPLE_EVENTS, SAMPLE_SOP)
        self.assertEqual(report.domain, "client_delivery")
        self.assertEqual(report.total_cases, 6)

        by_id = {c.case_id: c for c in report.cases}
        self.assertEqual(
            by_id["CASE-001"].ordered_path,
            ["Intake", "Scoping", "Design", "Build", "Approval", "QA", "UAT", "Release"],
        )
        self.assertFalse(by_id["CASE-001"].is_incomplete)
        self.assertTrue(by_id["CASE-005"].is_incomplete)

    def test_classifies_deviations_and_fast_paths(self) -> None:
        report = analyze_logs(SAMPLE_EVENTS, SAMPLE_SOP)
        dev_map = {d.case_id: d for d in report.deviations}

        self.assertEqual(dev_map["CASE-001"].classification, "standard")
        self.assertFalse(dev_map["CASE-001"].is_harmful)

        self.assertEqual(dev_map["CASE-002"].classification, "repeat_approval")
        self.assertTrue(dev_map["CASE-002"].is_harmful)

        self.assertEqual(dev_map["CASE-003"].classification, "missing_control")
        self.assertTrue(dev_map["CASE-003"].is_harmful)

        self.assertEqual(dev_map["CASE-006"].classification, "approved_fast_path")
        self.assertTrue(dev_map["CASE-006"].is_beneficial_alternative)
        self.assertFalse(dev_map["CASE-006"].is_harmful)

    def test_unseen_case_output_shape(self) -> None:
        results = evaluate_unseen_cases(SAMPLE_EVENTS, SAMPLE_SOP)
        self.assertEqual(len(results), 6)
        first = results[0]
        self.assertIn("ordered_path", first)
        self.assertIn("elapsed_minutes", first)
        self.assertIn("longest_wait_step", first)
        self.assertIn("longest_wait_minutes", first)


if __name__ == "__main__":
    unittest.main()
