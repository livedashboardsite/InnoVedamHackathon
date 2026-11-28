"""Command-line interface for running process discovery and conformance checks."""

import argparse
import json
from pathlib import Path

from .pipeline import analyze_logs, evaluate_unseen_cases


def main() -> None:
    parser = argparse.ArgumentParser(
        description="The Unwritten Process (PS-03) — Operational Intelligence CLI"
    )
    parser.add_argument("--events", required=True, help="Path to CSV or JSON event log")
    parser.add_argument("--sop", required=True, help="Path to domain SOP JSON file")
    parser.add_argument(
        "--mode",
        choices=["report", "unseen"],
        default="report",
        help="Run full analysis report or unseen-case key comparison output",
    )
    parser.add_argument("--out", help="Optional output JSON file path")
    args = parser.parse_args()

    if args.mode == "unseen":
        payload = evaluate_unseen_cases(args.events, args.sop)
    else:
        payload = analyze_logs(args.events, args.sop).to_dict()

    rendered = json.dumps(payload, indent=2)
    if args.out:
        Path(args.out).write_text(rendered, encoding="utf-8")
        print(f"Wrote output to {args.out}")
    else:
        print(rendered)


if __name__ == "__main__":
    main()
