# Frontend — Scroll-Animated Scrollytelling Site

A lightweight, zero-build scroll-animated web interface for **PS-03: The Unwritten Process**.

## Features
- **Scroll Progress & Reveal Animations**: Top progress bar, `IntersectionObserver` scroll reveals, and animated counters.
- **Sticky Scrollytelling Workflow Canvas**: Interactive SVG diagram and traveling execution pulse that morphs across 6 narrative chapters (Standard SOP → Shuffled Log Sorting → Repeat Approval Loops → Missing QA Controls → Approved Fast Path → Evidence vs. Assumptions).
- **Domain & Case Explorer**: Switch between the 4 domains (`Client Delivery`, `Procure-to-Pay`, `IT Incident`, `Employee Onboarding`) and inspect reconstructed paths, elapsed times, and longest waits.

## Preview Locally
```bash
python3 -m http.server 8080 -d frontend
```
Then open `http://localhost:8080` in your browser.
