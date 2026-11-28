# The Unwritten Process (PS-03)

> **INNOVEDAM 2026 — The Intelligent Enterprise**  
> Operational intelligence system to discover, understand, evaluate, and improve actual operational processes from digital activity logs.

## Problem Overview

Documented Standard Operating Procedures (SOPs) often diverge from actual execution. This project reconstructs real workflows from shuffled lifecycle event logs, compares them against intended and authorized alternative SOPs, detects bottlenecks and deviations, and produces evidence-backed improvement recommendations.

### Benchmark Mapping (PS-03 / 10 Marks)
| Criterion | Marks | Module |
|---|---|---|
| Workflow reconstruction | 3 | `src/unwritten_process/ingestion.py`, `reconstructor.py` |
| Deviation & bottleneck detection | 2 | `src/unwritten_process/conformance.py`, `reconstructor.py` |
| Evidence-based optimization | 2 | `src/unwritten_process/optimizer.py` |
| Unseen data adaptability | 2 | `src/unwritten_process/pipeline.py` |
| Explainability & reliability | 1 | Evidence citations (`case_ids`, `event_count`, `assumptions`) across all outputs |

## Project Structure

```text
InovoVedamHackthon/
├── data/
│   ├── sops/                  # Standard & authorized alternative SOP definitions per domain
│   └── sample/                # Shuffled sample event logs for local testing
├── docs/
│   └── ARCHITECTURE.md        # System design, data contracts, and team split
├── frontend/                  # UI dashboard starter (ready for React/Vite/Next.js)
├── src/
│   └── unwritten_process/
│       ├── __init__.py
│       ├── models.py          # Core dataclasses for events, cases, deviations, metrics
│       ├── ingestion.py       # Shuffled log loader & case-grouping / sorting
│       ├── reconstructor.py   # Path reconstruction, DFG, wait vs processing time
│       ├── conformance.py     # SOP comparison & deviation taxonomy classifier
│       ├── optimizer.py       # Evidence-based recommendations & quantified impact
│       ├── pipeline.py        # End-to-end analysis & unseen-case evaluator
│       ├── cli.py             # CLI entry point
│       └── api.py             # REST API starter (FastAPI-compatible / stdlib fallback)
├── tests/
│   └── test_pipeline.py       # Unit tests for reconstruction, conformance, and unseen eval
├── .gitignore
├── pyproject.toml
└── requirements.txt
```

## Quickstart

### 1. Run the CLI on the sample dataset
```bash
PYTHONPATH=src python3 -m unwritten_process.cli \
  --events data/sample/client_delivery_sample.csv \
  --sop data/sops/client_delivery.json
```

### 2. Run tests
```bash
PYTHONPATH=src python3 -m unittest discover -s tests -v
```

### 3. Supported Domains
- `client_delivery`
- `procure_to_pay`
- `it_incident_management`
- `employee_onboarding`
