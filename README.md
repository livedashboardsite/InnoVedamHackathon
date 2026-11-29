<div align="center">

<img src="https://capsule-render.vercel.app/api?type=waving&color=gradient&customColorList=6,11,20&height=240&section=header&text=Unwritten%20Process&fontSize=56&fontColor=ffffff&animation=fadeIn&fontAlignY=36&desc=Operational%20%26%20Dependency%20Intelligence%20SaaS&descSize=18&descAlignY=58" alt="Unwritten Process banner" width="100%"/>

<a href="https://git.io/typing-svg">
  <img src="https://readme-typing-svg.demolab.com?font=Fira+Code&weight=600&size=22&duration=3000&pause=900&color=818CF8&center=true&vCenter=true&width=760&lines=See+the+process+nobody+wrote+down;Upload+.xlsx+%E2%86%92+instant+process+intelligence;Find+bottlenecks%2C+violations+and+hidden+risks;Know+what+breaks+%E2%80%94+before+it+breaks;100%25+client-side.+Zero+backend.+Zero+paid+APIs." alt="Typing animation" />
</a>

<br/>

![React](https://img.shields.io/badge/React-18-61DAFB?style=for-the-badge&logo=react&logoColor=black)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?style=for-the-badge&logo=typescript&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-646CFF?style=for-the-badge&logo=vite&logoColor=white)
![Tailwind](https://img.shields.io/badge/Tailwind-38BDF8?style=for-the-badge&logo=tailwindcss&logoColor=white)
![Framer Motion](https://img.shields.io/badge/Framer_Motion-EF4444?style=for-the-badge&logo=framer&logoColor=white)
![Vitest](https://img.shields.io/badge/Vitest-6E9F18?style=for-the-badge&logo=vitest&logoColor=white)
![FastAPI](https://img.shields.io/badge/FastAPI-009688?style=for-the-badge&logo=fastapi&logoColor=white)
![MongoDB](https://img.shields.io/badge/MongoDB-47A248?style=for-the-badge&logo=mongodb&logoColor=white)

<br/>

**[✨ Features](#-key-capabilities)** · **[🧠 Engine](#-engine-architecture)** · **[⚡ Quick Start](#-quick-start)** · **[🔐 Phase 1: Auth & RBAC](#-phase-1--authentication--rbac)** · **[🧪 Testing](#-testing)** · **[⚠️ Assumptions](#️-explicit-modeling-assumptions)**

</div>

---

## 🌟 What is this?

**Unwritten Process** reconstructs how work *actually* happens from raw operational workbooks, then compares it to how it *should* happen (the SOP).

Drop in an `.xlsx` file — or explore the built-in synthetic datasets — and get:

- 🔍 **Conformance verdicts** — Harmful, Beneficial, or Needs review
- 🗺️ **Directly-Follows process maps** — SOP routes vs. rogue routes
- ⏱️ **Bottleneck analysis** + a what-if simulator
- 💥 **Blast-radius analysis** for planned changes (*Before It Breaks*)

> Everything runs **in your browser**. No server. No API keys. No data leaves your machine.

### 📦 Supported Datasets

| | Dataset | What it shows |
|---|---|---|
| 👋 | **Employee Onboarding** | Cross-department onboarding flow & delays |
| 🛠️ | **IT Incident** | Incident lifecycle, escalations, rework |
| 🧾 | **Procure to Pay** | Approval chains, missing controls, unauthorized routes |
| 💥 | **Before It Breaks** | Component dependency graph & change impact |

---

## ✨ Key Capabilities

<details open>
<summary><b>🎭 1 · Demo Role Switch</b> &nbsp;<code>LoginScreen</code> · <code>TopNav</code></summary>
<br/>

- Animated login with **Employee** and **Organisation** cards
- 🌗 Light & Dark themes via CSS variables (`src/index.css`)
- ♿ Full `prefers-reduced-motion` support through `<MotionConfig reducedMotion="user">`

> ⚠️ *Demo role switch, not real authentication.* Real auth lives in [Phase 1](#-phase-1--authentication--rbac).

</details>

<details open>
<summary><b>👤 2 · Employee View</b> &nbsp;<code>src/components/EmployeeView.tsx</code></summary>
<br/>

Pick a department and a case to see an animated vertical execution stepper:

| State | What you see |
|---|---|
| ✅ **Done** | Wait time, work time, actor, department |
| 🟣 **Active** | Pulsing indicator |
| ⏳ **Pending** | SOP stages with the expected team *inferred from observed logs* |

Plus: **"Next up: `<step>` with the `<department>` team"**, the longest-wait bottleneck, total time vs. Standard SOP average, and classification badge(s).

</details>

<details open>
<summary><b>🏢 3 · Organisation View</b> &nbsp;<code>src/components/OrganisationView.tsx</code></summary>
<br/>

- 🗂️ **Tabs** for Onboarding, IT Incident, Procure to Pay, Before It Breaks
- 📤 **Per-tab upload** or **multi-file auto-detect** (matches `onboard`, `incident`, `procure`, `before` in filenames)
- 📥 **Download Sample `.xlsx`** for testing + **CSV export** of findings
- ⚖️ **Conformance & Verdicts**
  - 5% threshold → 🔴 Harmful · 🟢 Beneficial · 🟡 Needs review
  - Rule-based **Harmful** for *Missing control* and *Unauthorized route*
  - Explicit **Observed** vs **Assumption** badges
- 🕸️ **Directly-Follows Process Map**
  - 🔵 SOP-allowed transitions
  - 🔴 Non-SOP transitions & loops
  - Line width ∝ frequency · labels show case count
- 🐢 **Bottlenecks & What-If Simulator** — wait breakdowns by activity, department and actor, with an interactive wait-reduction slider that shows the exact formula and its assumption

</details>

<details open>
<summary><b>💥 4 · Before It Breaks</b> &nbsp;<code>src/components/BeforeItBreaksView.tsx</code></summary>
<br/>

- Pick a planned change from **Changes**, or simulate a custom *component + change type*:

  `Unavailable` · `API incompatible` · `Data incompatible` · `Event incompatible` · `Auth incompatible`

- Animated directed dependency graph lights up impacted components as 🔴 **High** · 🟠 **Degraded** · 🟡 **Uncertain**
- Every impact comes with an **explaining path**, **telemetry evidence**, and **prioritized mitigation/test actions**

</details>

<details open>
<summary><b>🧪 5 · Self-Test Page</b> &nbsp;<code>src/components/SelfTestView.tsx</code></summary>
<br/>

A live, in-browser verification suite that checks **Policies P1–P5** and **Rules R1–R5** against built-in practice cases. Green ticks = the engine does what the docs say.

</details>

---

## 🧠 Engine Architecture

Pure TypeScript, no framework dependencies — lives in `/src/engine`.

```mermaid
flowchart LR
    A[📄 .xlsx Upload<br/>or Synthetic Data] --> B[workbookParser.ts<br/>SheetJS]
    B --> C[ps03Engine.ts<br/>P1–P5]
    B --> D[beforeItBreaksEngine.ts<br/>R1–R5]
    C --> E[Verdicts · DFG · Bottlenecks]
    D --> F[Impact Graph · Mitigations]
    E --> G[⚛️ React + Framer Motion UI]
    F --> G
```

| File | Responsibility |
|---|---|
| `types.ts` | Typed schemas for PS-03 workbooks, traces, verdicts, bottlenecks, DFG edges, and Before It Breaks graphs |
| `workbookParser.ts` | SheetJS `.xlsx` parsing · Excel serial dates & ISO strings · blank/malformed rows · missing-sheet errors · CSV export |
| `ps03Engine.ts` | Process mining policies **P1–P5** (below) |
| `beforeItBreaksEngine.ts` | Impact propagation rules **R1–R5** (below) |

### 📜 Process Policies — `ps03Engine.ts`

| # | Policy |
|---|---|
| **P1** | Pair `Start` and `Complete` by `case_id` + `step_instance`, sorted chronologically from shuffled `Event_Log` rows |
| **P2** | Waiting time = `Start` − prior `Complete` (`Cases.opened_at` for the first step), in minutes |
| **P3** | Alternative SOP routes are valid **only** when `route_authorization = "Approved"` |
| **P4** | Incomplete cases (`status !== "Completed"` or missing `Complete`) are tagged **Incomplete** and excluded from completed violation verdicts |
| **P5** | Repeated approvals and rework are **flagged for investigation** — not all deviations are violations |

> 🧩 **Dynamic SOP parsing:** all routes are read from the SOP sheet. No step names are hardcoded.

### 🕸️ Impact Rules — `beforeItBreaksEngine.ts`

| # | Rule |
|---|---|
| **R1** | Impact propagates **provider → consumer** |
| **R2** | `Unavailable` hits **all** hop-1 contracts; `<X> incompatible` hits only hop-1 edges where `contract_type = X` |
| **R3** | Downstream hops (hop ≥ 2) expose **all** contract types |
| **R4** | Hard + Confirmed/Observed = 🔴 **High** · Unknown/Inferred = 🟡 **Uncertain** · Soft + Confirmed/Observed = 🟠 **Degraded** |
| **R5** | Widest-path propagation (min along a path, max across paths, root = High, cycles terminate safely) |

---

## ⚡ Quick Start

### Frontend only (no backend needed)

```bash
npm install
npm run dev
```

Open the Vite URL and use the demo role switch. That's it. 🎉

### Full stack (with Auth & RBAC)

See [Phase 1](#-phase-1--authentication--rbac) below.

---

## 🔐 Phase 1 · Authentication & RBAC

**InnoVedam – The Unwritten Process** adds a **FastAPI + MongoDB** auth/RBAC backend alongside the React + TypeScript + Vite + Tailwind frontend.

```mermaid
flowchart TB
    U([🙋 User]) --> FE[⚛️ React + Vite :5173]
    FE -- /api/* proxy --> BE[🐍 FastAPI :8000]
    BE --> DB[(🍃 MongoDB<br/>InnoVedamHackathon)]
    BE -. JWT .-> FE
```

### 1️⃣ Environment

```bash
cp .env.example .env
# Set a strong random JWT_SECRET_KEY, e.g.:
openssl rand -hex 32
```

### 2️⃣ Backend (FastAPI + MongoDB)

Make sure MongoDB runs at `mongodb://127.0.0.1:27017` with database `InnoVedamHackathon` (or override `MONGODB_URI` / `MONGODB_DB_NAME` in `.env`).

```bash
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt

# Start FastAPI on port 8000
PYTHONPATH=src uvicorn unwritten_process.api:app --reload --port 8000
```

✅ Health check: `GET http://localhost:8000/api/health/db`

### 3️⃣ Frontend (React + Vite + TS)

```bash
npm install
npm run dev
```

The Vite dev server proxies `/api/*` and `/health` to `http://localhost:8000`.

### 4️⃣ Try All Four Roles

| Step | Action | Lands on |
|---|---|---|
| 1 | Go to `/signup/create-organization` and create an org | `/dashboard/admin` 👑 |
| 2 | Admin sidebar → **User Roles** → generate invite codes for Employee, HR Manager, IT Manager | — |
| 3 | Go to `/signup/join-organization` with each code | `/dashboard/employee` 👤 · `/dashboard/hr` 🧑‍💼 · `/dashboard/it` 🖥️ |

---

## 🧪 Testing

```bash
# Backend: unit + auth/RBAC tests
PYTHONPATH=src .venv/bin/pytest -v

# Engine unit tests (Vitest)
npm test

# Type-check + production build
npm run build
```

---

## ⚠️ Explicit Modeling Assumptions

> We'd rather be honest about what the numbers mean than look impressive.

| 🏷️ | Assumption |
|---|---|
| 📈 **Correlation ≠ causation** | Cycle-time deltas vs. the Standard SOP baseline show observed correlation only, not single-cause attribution |
| 🔀 **What-if independence** | Simulating an X% wait reduction assumes reduced queue delay doesn't shift bottlenecks downstream or change rework likelihood |
| ❓ **Inferred/Unknown edges** | In *Before It Breaks*, `Inferred` or `Unknown` dependencies are **Uncertain** until verified via staging telemetry or contract tests |
| 🧪 **Synthetic data** | All preloaded datasets and downloadable `.xlsx` templates are synthetic |

---

<div align="center">

**Built with ❤️ for the InnoVedam Hackathon**

<img src="https://capsule-render.vercel.app/api?type=waving&color=gradient&customColorList=6,11,20&height=120&section=footer" alt="footer" width="100%"/>

</div>
