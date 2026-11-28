// Scroll-driven workflow story, reveal animations, and interactive domain explorer

const STAGE_CONFIG = [
  {
    badge: "STEP 01 / 06",
    title: "The Documented SOP",
    elapsed: "255 min",
    annotation: "Intended path: Intake -> Build -> Approval -> QA -> Release",
    activeNodes: ["node-intake", "node-build", "node-approval", "node-qa", "node-release"],
    warnNodes: [],
    dangerNodes: [],
    fastNodes: [],
    activeEdges: [],
    pulseColor: "#38bdf8",
    pulsePoints: [
      [65, 155],
      [275, 155],
      [435, 155],
      [595, 155],
      [285, 250]
    ],
    logs: [
      { left: "CASE-001 • Intake -> Scoping -> Design -> Build", right: "pm_01 / eng_01" },
      { left: "CASE-001 • Approval -> QA -> UAT -> Release", right: "Standard SOP" }
    ]
  },
  {
    badge: "STEP 02 / 06",
    title: "Shuffled Event Log Reconstruction",
    elapsed: "Sorting...",
    annotation: "Grouping 2,000 unordered events by case_id + timestamp",
    activeNodes: ["node-intake", "node-build"],
    warnNodes: [],
    dangerNodes: [],
    fastNodes: [],
    activeEdges: [],
    pulseColor: "#38bdf8",
    pulsePoints: [
      [65, 155],
      [275, 155]
    ],
    logs: [
      { left: "RAW [09:00] Intake -> [11:00] Build -> [11:35] Approval", right: "wait: 20m" },
      { left: "RAW [12:20] QA -> [12:55] UAT -> [13:15] Release", right: "sorted" }
    ]
  },
  {
    badge: "STEP 03 / 06",
    title: "Repeat Approvals & Bottlenecks",
    elapsed: "295 min (+40m)",
    annotation: "Loop detected: Approval -> Approval (CASE-002)",
    activeNodes: ["node-intake", "node-build"],
    warnNodes: ["node-approval"],
    dangerNodes: [],
    fastNodes: [],
    activeEdges: ["edge-repeat-approval", "edge-rework-loop"],
    pulseColor: "#fbbf24",
    pulsePoints: [
      [275, 155],
      [435, 155],
      [435, 85],
      [435, 155]
    ],
    logs: [
      { left: "CASE-002 • 11:30 Approval (mgr_01) -> 12:15 Approval (mgr_02)", right: "repeat_approval" },
      { left: "Longest wait before Approval: 30.0 min", right: "harmful" }
    ]
  },
  {
    badge: "STEP 04 / 06",
    title: "Skipped Mandatory Controls",
    elapsed: "260 min (Risk!)",
    annotation: "Bypass detected: Approval -> Release skipped QA",
    activeNodes: ["node-intake", "node-build"],
    warnNodes: ["node-approval"],
    dangerNodes: ["node-qa", "node-release"],
    fastNodes: [],
    activeEdges: ["edge-skip-qa"],
    pulseColor: "#f87171",
    pulsePoints: [
      [275, 155],
      [435, 155],
      [385, 240],
      [285, 250]
    ],
    logs: [
      { left: "CASE-003 • Build -> Approval -> Release (QA missing!)", right: "missing_control" },
      { left: "CASE-004 • Longest wait at Approval: 60.0 min", right: "high risk" }
    ]
  },
  {
    badge: "STEP 05 / 06",
    title: "Authorized Fast-Path Discovery",
    elapsed: "130 min (-49%)",
    annotation: "Beneficial alternative preserves QA while cutting 125 min",
    activeNodes: ["node-intake"],
    warnNodes: [],
    dangerNodes: [],
    fastNodes: ["node-build", "node-qa", "node-release"],
    activeEdges: ["edge-fast-path"],
    pulseColor: "#34d399",
    pulsePoints: [
      [65, 155],
      [275, 155],
      [435, 215],
      [595, 155],
      [285, 250]
    ],
    logs: [
      { left: "CASE-006 • Intake -> Scoping -> Build -> QA -> Release", right: "approved_fast_path" },
      { left: "QA control retained • 49% faster than standard", right: "beneficial" }
    ]
  },
  {
    badge: "STEP 06 / 06",
    title: "Evidence-Based Recommendations",
    elapsed: "-40m / case",
    annotation: "Facts separated from assumptions with traceable case IDs",
    activeNodes: ["node-intake", "node-build", "node-approval", "node-qa", "node-release"],
    warnNodes: [],
    dangerNodes: [],
    fastNodes: ["node-qa"],
    activeEdges: ["edge-fast-path"],
    pulseColor: "#38bdf8",
    pulsePoints: [
      [65, 155],
      [275, 155],
      [595, 155],
      [285, 250]
    ],
    logs: [
      { left: "EVIDENCE: 1 repeat approval (+40m), 2 skipped QA gates", right: "CASE-002..004" },
      { left: "ASSUMPTION: Low-risk fast-path rules generalize safely", right: "explicit" }
    ]
  }
];

const DOMAIN_DATA = {
  client_delivery: {
    label: "Client Delivery",
    cases: [
      {
        id: "CASE-001",
        classification: "standard",
        badgeClass: "tag--cyan",
        path: ["Intake", "Scoping", "Design", "Build", "Approval", "QA", "UAT", "Release"],
        elapsed: "255 min",
        wait: "QA (20 min)",
        note: "Follows the 8-step documented SOP end-to-end with zero skipped controls."
      },
      {
        id: "CASE-002",
        classification: "repeat_approval",
        badgeClass: "tag--amber",
        path: ["Intake", "Scoping", "Design", "Build", "Approval", "Approval", "QA", "UAT", "Release"],
        elapsed: "295 min",
        wait: "Approval (30 min)",
        note: "Duplicate sign-off between mgr_01 and mgr_02 adds +40 min over standard baseline."
      },
      {
        id: "CASE-003",
        classification: "missing_control",
        badgeClass: "tag--red",
        path: ["Intake", "Scoping", "Design", "Build", "Approval", "Release"],
        elapsed: "260 min",
        wait: "Approval (90 min)",
        note: "Mandatory QA check skipped before Release after a 90-minute Approval queue wait."
      },
      {
        id: "CASE-006",
        classification: "approved_fast_path",
        badgeClass: "tag--green",
        path: ["Intake", "Scoping", "Build", "QA", "Release"],
        elapsed: "130 min",
        wait: "QA (25 min)",
        note: "Authorized low-risk fast path: retains QA gate while saving 125 min."
      }
    ]
  },
  procure_to_pay: {
    label: "Procure-to-Pay",
    cases: [
      {
        id: "P2P-104",
        classification: "standard",
        badgeClass: "tag--cyan",
        path: ["Requisition", "Budget Approval", "PO Issue", "Goods Receipt", "Invoice Match", "Payment"],
        elapsed: "410 min",
        wait: "Budget Approval (85 min)",
        note: "Clean three-way match and payment release."
      },
      {
        id: "P2P-118",
        classification: "rework",
        badgeClass: "tag--red",
        path: ["Requisition", "Budget Approval", "PO Issue", "Invoice Match", "PO Issue", "Invoice Match", "Payment"],
        elapsed: "620 min",
        wait: "Invoice Match (140 min)",
        note: "PO mismatch forced rework loop between Invoice Match and PO Issue."
      }
    ]
  },
  it_incident_management: {
    label: "IT Incident Management",
    cases: [
      {
        id: "INC-201",
        classification: "approved_fast_path",
        badgeClass: "tag--green",
        path: ["Log Ticket", "Triage", "Resolve", "Close"],
        elapsed: "48 min",
        wait: "Resolve (12 min)",
        note: "Known-error runbook allowed authorized fast resolution."
      },
      {
        id: "INC-219",
        classification: "queue_delay",
        badgeClass: "tag--amber",
        path: ["Log Ticket", "Triage", "Investigate", "Resolve", "Verify", "Close"],
        elapsed: "215 min",
        wait: "Investigate (110 min)",
        note: "Tier-2 handoff bottleneck caused queue wait exceeding 90m threshold."
      }
    ]
  },
  employee_onboarding: {
    label: "Employee Onboarding",
    cases: [
      {
        id: "ONB-042",
        classification: "missing_control",
        badgeClass: "tag--red",
        path: ["Offer Accepted", "IT Provisioning", "Manager Orientation", "Day One Complete"],
        elapsed: "320 min",
        wait: "IT Provisioning (75 min)",
        note: "Background Check & Security Training missing prior to Day One completion."
      }
    ]
  }
};

// 1. Top Scroll Progress Bar
const progressBar = document.getElementById("scrollProgressBar");
function updateScrollProgress() {
  const scrollTop = window.scrollY;
  const maxScroll = Math.max(document.documentElement.scrollHeight - window.innerHeight, 1);
  const pct = Math.min(100, Math.max(0, (scrollTop / maxScroll) * 100));
  progressBar.style.width = `${pct}%`;
}
window.addEventListener("scroll", updateScrollProgress, { passive: true });
updateScrollProgress();

// 2. Reveal on Scroll & Animated Counters
const revealEls = document.querySelectorAll(".reveal");
const revealObserver = new IntersectionObserver(
  (entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        entry.target.classList.add("is-visible");
        entry.target.querySelectorAll("[data-count]").forEach(animateCounter);
        revealObserver.unobserve(entry.target);
      }
    });
  },
  { threshold: 0.16 }
);
revealEls.forEach((el) => revealObserver.observe(el));

function animateCounter(el) {
  if (el.dataset.animated) return;
  el.dataset.animated = "1";
  const target = Number(el.dataset.count || 0);
  const suffix = el.dataset.suffix || "";
  const duration = 900;
  const start = performance.now();

  function frame(now) {
    const t = Math.min(1, (now - start) / duration);
    const eased = 1 - Math.pow(1 - t, 3);
    el.textContent = `${Math.round(target * eased)}${suffix}`;
    if (t < 1) requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

// 3. Sticky Scrollytelling Controller + Pulse Path Animator
let currentStepIndex = 0;
let pulseT = 0;

const allNodeIds = ["node-intake", "node-build", "node-approval", "node-qa", "node-release"];
const allEdgeIds = ["edge-repeat-approval", "edge-rework-loop", "edge-skip-qa", "edge-fast-path"];

function applyStage(stepIndex) {
  currentStepIndex = stepIndex;
  const cfg = STAGE_CONFIG[stepIndex];
  if (!cfg) return;

  document.getElementById("stageBadge").textContent = cfg.badge;
  document.getElementById("stageTitle").textContent = cfg.title;
  document.getElementById("stageElapsed").textContent = cfg.elapsed;
  document.getElementById("svgAnnotation").textContent = cfg.annotation;

  allNodeIds.forEach((id) => {
    const el = document.getElementById(id);
    el.classList.remove("is-highlight", "is-warn", "is-danger", "is-fast");
    if (cfg.activeNodes.includes(id)) el.classList.add("is-highlight");
    if (cfg.warnNodes.includes(id)) el.classList.add("is-warn");
    if (cfg.dangerNodes.includes(id)) el.classList.add("is-danger");
    if (cfg.fastNodes.includes(id)) el.classList.add("is-fast");
  });

  allEdgeIds.forEach((id) => {
    const edge = document.getElementById(id);
    edge.classList.toggle("is-active", cfg.activeEdges.includes(id));
  });

  const pulse = document.getElementById("flowPulse");
  pulse.style.fill = cfg.pulseColor;

  const logStream = document.getElementById("logStream");
  logStream.innerHTML = cfg.logs
    .map(
      (row) =>
        `<div class="log-row"><span>${row.left}</span><span style="color:${cfg.pulseColor}">${row.right}</span></div>`
    )
    .join("");

  document.querySelectorAll(".step-card").forEach((card, idx) => {
    card.classList.toggle("is-active", idx === stepIndex);
  });
}

const stepObserver = new IntersectionObserver(
  (entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        const idx = Number(entry.target.dataset.step);
        applyStage(idx);
      }
    });
  },
  { rootMargin: "-35% 0px -45% 0px", threshold: 0.1 }
);
document.querySelectorAll(".step-card").forEach((card) => stepObserver.observe(card));

function tickPulse() {
  const cfg = STAGE_CONFIG[currentStepIndex];
  const pts = cfg.pulsePoints;
  if (pts.length >= 2) {
    pulseT = (pulseT + 0.008) % 1;
    const scaled = pulseT * (pts.length - 1);
    const seg = Math.min(pts.length - 2, Math.floor(scaled));
    const localT = scaled - seg;
    const x = pts[seg][0] + (pts[seg + 1][0] - pts[seg][0]) * localT;
    const y = pts[seg][1] + (pts[seg + 1][1] - pts[seg][1]) * localT;
    const pulse = document.getElementById("flowPulse");
    pulse.setAttribute("cx", x.toFixed(1));
    pulse.setAttribute("cy", y.toFixed(1));
  }
  requestAnimationFrame(tickPulse);
}

applyStage(0);
requestAnimationFrame(tickPulse);

// 4. Interactive Domain & Case Explorer
let activeDomain = "client_delivery";
let activeCaseIdx = 0;

function renderExplorer() {
  const domain = DOMAIN_DATA[activeDomain];
  const caseList = document.getElementById("caseList");
  const caseDetail = document.getElementById("caseDetail");

  if (activeCaseIdx >= domain.cases.length) activeCaseIdx = 0;

  caseList.innerHTML = domain.cases
    .map(
      (c, i) => `
      <button class="case-item ${i === activeCaseIdx ? "is-active" : ""}" data-case-idx="${i}">
        <div>
          <div class="case-item__id">${c.id}</div>
          <div class="case-item__meta">${c.elapsed} &bull; ${c.wait}</div>
        </div>
        <span class="tag ${c.badgeClass}">${c.classification}</span>
      </button>`
    )
    .join("");

  const selected = domain.cases[activeCaseIdx];
  caseDetail.innerHTML = `
    <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;">
      <h3 style="margin:0;font-family:var(--font-display);">${selected.id} &mdash; ${domain.label}</h3>
      <span class="tag ${selected.badgeClass}">${selected.classification}</span>
    </div>
    <div class="path-chips">
      ${selected.path.map((step) => `<span class="path-chip">${step}</span>`).join("<span>&rarr;</span>")}
    </div>
    <div class="detail-metrics">
      <div class="detail-metric"><span>Elapsed Time</span><strong>${selected.elapsed}</strong></div>
      <div class="detail-metric"><span>Longest Wait</span><strong>${selected.wait}</strong></div>
      <div class="detail-metric"><span>Steps Executed</span><strong>${selected.path.length}</strong></div>
    </div>
    <p style="margin:0;color:var(--muted);">${selected.note}</p>
  `;

  caseList.querySelectorAll(".case-item").forEach((btn) => {
    btn.addEventListener("click", () => {
      activeCaseIdx = Number(btn.dataset.caseIdx);
      renderExplorer();
    });
  });
}

document.querySelectorAll(".domain-tab").forEach((tab) => {
  tab.addEventListener("click", () => {
    document.querySelectorAll(".domain-tab").forEach((t) => t.classList.remove("is-active"));
    tab.classList.add("is-active");
    activeDomain = tab.dataset.domain;
    activeCaseIdx = 0;
    renderExplorer();
  });
});

renderExplorer();
