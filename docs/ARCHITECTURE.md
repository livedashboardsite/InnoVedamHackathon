# Architecture & Team Guide

## Data Flow

1. **Ingestion (`ingestion.py`)**: Reads shuffled event logs (`csv` or `json`), normalizes timestamps, groups events by `case_id`, and sorts chronologically.
2. **Reconstruction (`reconstructor.py`)**: Builds the ordered activity sequence per case, computes total elapsed minutes, step-level queue/wait vs. processing time, longest-wait bottleneck, and directly-follows transitions.
3. **Conformance & Deviation Detection (`conformance.py`)**: Compares each reconstructed case against the domain's standard SOP, mandatory controls, and authorized alternative paths to tag:
   - `standard`
   - `repeat_approval`
   - `missing_control`
   - `rework`
   - `approved_fast_path`
   - `queue_delay`
   - `incomplete`
   - `combined`
4. **Evidence-Based Optimization (`optimizer.py`)**: Aggregates deviation frequencies and wait times, distinguishes harmful deviations from beneficial alternatives, and outputs quantified recommendations backed by explicit `evidence` and `assumptions`.
5. **Unseen Case Evaluation (`pipeline.py`)**: Exposes `evaluate_unseen_cases()` to compare predicted ordered path, elapsed minutes, and longest wait against ground-truth keys.

## Suggested Hackathon Work Split

- **Data & Process Mining**: Tune timestamp tie-breaking, DFG metrics, and multi-domain SOP configs (`data/sops/`).
- **Conformance & Optimization**: Improve root-cause heuristics, bottleneck simulation, and recommendation scoring.
- **Backend API**: Wire `src/unwritten_process/api.py` with FastAPI for file upload and JSON analysis endpoints.
- **Frontend Dashboard**: Build interactive variant explorer, DFG visualizer, and bottleneck/evidence views in `frontend/`.
