# Frontend Starter

This directory is reserved for the interactive dashboard UI (e.g., React + Vite, Next.js, or vanilla HTML/JS) consuming the backend analysis JSON.

## Expected Views
1. **Process Discovery / DFG View**: Visualizes standard SOP vs. observed variants and transition frequencies.
2. **Conformance & Deviations**: Separates harmful deviations (missing controls, rework loops, repeat approvals) from beneficial fast paths.
3. **Bottleneck Explorer**: Highlights waiting vs. processing time by step and actor handoffs.
4. **Evidence & Recommendations**: Shows quantified impact estimates with supporting `case_ids` and explicit assumptions.
5. **Unseen Case Evaluator**: Upload unseen cases and inspect ordered path, elapsed minutes, and longest wait step.
