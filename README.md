# Unwritten Process — Operational & Dependency Intelligence SaaS

> **100% Client-Side Process Intelligence Platform**  
> React + TypeScript + Tailwind CSS + Framer Motion + SheetJS (`xlsx`) + Vitest

Unwritten Process runs completely in the browser with zero backend and zero paid APIs. Upload `.xlsx` operational workbooks (or explore the preloaded synthetic datasets) across **Employee Onboarding**, **IT Incident**, **Procure to Pay**, and **Before It Breaks**.

---

## Key Capabilities

### 1. Demo Role Switch (`LoginScreen` + `TopNav`)
- Animated login experience with **Employee** and **Organisation** cards.
- Explicit demo note: *"Demo role switch, not real authentication."*
- Light & Dark themes powered by CSS variables (`src/index.css`) and full `prefers-reduced-motion` support (`<MotionConfig reducedMotion="user">`).

### 2. Employee View (`src/components/EmployeeView.tsx`)
- Pick any department and case to view an animated vertical execution stepper:
  - Done stages (with wait time, work time, actor, and department)
  - Active step (pulsing indicator)
  - Pending SOP stages (with expected team inferred dynamically from observed logs)
  - `"Next up: <step> with the <department> team"`
  - Longest wait bottleneck, total time vs. Standard SOP average, and classification badge(s)

### 3. Organisation View (`src/components/OrganisationView.tsx`)
- Tabs for **Employee Onboarding**, **IT Incident**, **Procure to Pay**, and **Before It Breaks**.
- **Per-tab Upload** or **Multi-file Auto-Detect Upload** (detects `onboard`, `incident`, `procure`, `before` from filenames).
- **Download Sample `.xlsx`** button to generate real Excel files for testing, plus **CSV Export** of findings.
- **Conformance & Verdicts**: 5% threshold (`Harmful`, `Beneficial`, `Needs review`) + rule-based `Harmful` for `Missing control` and `Unauthorized route`, with explicit **Observed** vs **Assumption** badges.
- **Directly-Follows Process Map**: SOP-allowed transitions in blue, non-SOP transitions/loops in red, line width proportional to frequency, labels showing case count.
- **Bottlenecks & What-If Simulator**: Activity, department, and actor wait breakdowns plus an interactive wait-reduction simulator displaying the exact formula and underlying assumption.

### 4. Before It Breaks (`src/components/BeforeItBreaksView.tsx`)
- Select planned changes from `Changes` or simulate custom component + change-type scenarios (`Unavailable`, `API incompatible`, `Data incompatible`, `Event incompatible`, `Auth incompatible`).
- Animated directed dependency graph lighting up impacted components by `High`, `Degraded`, and `Uncertain`, with explaining paths, telemetry evidence, and prioritized mitigation/test actions.

### 5. Self-Test Page (`src/components/SelfTestView.tsx`)
- Live in-browser verification suite checking Policies P1–P5 and Rules R1–R5 against built-in practice cases.

---

## Pure TypeScript Engine Architecture (`/src/engine`)

- `src/engine/types.ts`: Typed schemas for PS-03 workbooks, reconstructed traces, verdicts, bottlenecks, DFG edges, and Before It Breaks graphs.
- `src/engine/workbookParser.ts`: Browser SheetJS parser supporting `.xlsx` uploads, Excel serial dates, ISO strings, blank/malformed row handling, missing-sheet error reporting, and CSV export.
- `src/engine/ps03Engine.ts`:
  - **P1**: Pairs `Start` and `Complete` by `case_id` + `step_instance`, sorted chronologically from shuffled `Event_Log` rows.
  - **P2**: Waiting time = `Start - prior Complete` (`Cases.opened_at` for first step), in minutes.
  - **P3**: Alternative SOP routes are valid only when `route_authorization = "Approved"`.
  - **P4**: Incomplete cases (`status !== "Completed"` or missing `Complete`) are tagged `Incomplete` and excluded from completed violation verdicts.
  - **P5**: Repeated approvals and rework are flagged for investigation; not all deviations are violations.
  - Dynamic SOP parsing: reads all routes from the `SOP` sheet without hardcoding step names.
- `src/engine/beforeItBreaksEngine.ts`:
  - **R1**: Impact propagates provider &rarr; consumer.
  - **R2**: `"Unavailable"` hits all hop-1 contracts; `"<X> incompatible"` hits only hop-1 edges matching `contract_type = X`.
  - **R3**: Downstream hops (hop &ge; 2) expose all contract types.
  - **R4**: `Hard + Confirmed/Observed = High`, `Unknown/Inferred = Uncertain`, `Soft + Confirmed/Observed = Degraded`.
  - **R5**: Widest-path propagation (`min` along a path, `max` across paths, root = `High`, cycles terminate safely).

---

## Explicit Modeling Assumptions

1. **Correlation vs. Causation**: Cycle-time deltas against the Standard SOP baseline reflect observed correlation only; they do not establish single-cause attribution.
2. **What-If Independence**: Simulating `X%` wait reduction at an activity assumes reduced queue delay does not shift bottlenecks downstream or alter rework likelihood.
3. **Inferred/Unknown Dependencies**: In *Before It Breaks*, edges marked `Inferred` or `Unknown` are classified `Uncertain` until verified via staging telemetry or contract tests.
4. **Synthetic Data**: All preloaded datasets and downloadable `.xlsx` templates are synthetic.

---

## Phase 1: Enterprise Authentication & Role-Based Dashboards

InnoVedam – The Unwritten Process includes a FastAPI + MongoDB authentication and RBAC backend paired with the React + TypeScript + Vite + Tailwind CSS frontend.

### 1. Environment Configuration
```bash
cp .env.example .env
# Edit .env and set a strong random JWT_SECRET_KEY (e.g., `openssl rand -hex 32`)
```

### 2. Backend Setup (FastAPI + MongoDB)
Ensure MongoDB is running locally on `mongodb://127.0.0.1:27017` with database `InnoVedamHackathon` (or set `MONGODB_URI` / `MONGODB_DB_NAME` in `.env`).

```bash
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt

# Start the FastAPI server on port 8000
PYTHONPATH=src uvicorn unwritten_process.api:app --reload --port 8000
```

Verify database health at `GET http://localhost:8000/api/health/db`.

### 3. Frontend Setup (React + Vite + TypeScript)
```bash
npm install
npm run dev
```
The Vite dev server proxies `/api/*` and `/health` requests to `http://localhost:8000`.

### 4. Testing All Four Roles
1. Visit `/signup/create-organization` to create an organization and sign in as **Organization Admin** (`/dashboard/admin`).
2. Open **User Roles** in the Admin sidebar to generate invitation codes for **Employee**, **HR Manager**, and **IT Manager**.
3. Use `/signup/join-organization` with each invitation code to register users for those roles; each redirects automatically to its protected dashboard (`/dashboard/employee`, `/dashboard/hr`, `/dashboard/it`).

---

## Commands

```bash
# Backend unit & authentication/RBAC tests
PYTHONPATH=src .venv/bin/pytest -v

# Install frontend dependencies
npm install

# Run pure TypeScript engine unit tests (Vitest)
npm test

# Start local development server
npm run dev

# Type-check and build production bundle
npm run build
```
