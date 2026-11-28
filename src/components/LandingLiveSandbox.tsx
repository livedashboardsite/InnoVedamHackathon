import { useEffect, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { Play, RotateCcw, Shuffle, Sparkles } from 'lucide-react';

interface ScenarioDef {
  key: 'standard' | 'repeat' | 'missing' | 'fast' | 'blast';
  label: string;
  verdict: string;
  verdictColor: string;
  elapsed: string;
  wait: string;
  nodes: Array<{ id: string; label: string; x: number; y: number; tone: 'blue' | 'amber' | 'red' | 'ice' }>;
  edges: Array<{ id: string; d: string; color: string; dashed?: boolean }>;
  events: Array<{ id: string; time: string; label: string; dept: string }>;
}

const SCENARIOS: ScenarioDef[] = [
  {
    key: 'standard',
    label: 'Standard SOP',
    verdict: 'Conforming (Observed)',
    verdictColor: '#3781fc',
    elapsed: '165m',
    wait: '55m',
    nodes: [
      { id: 'n1', label: 'Intake', x: 56, y: 80, tone: 'blue' },
      { id: 'n2', label: 'Approval', x: 196, y: 80, tone: 'blue' },
      { id: 'n3', label: 'Security', x: 336, y: 80, tone: 'blue' },
      { id: 'n4', label: 'Ready', x: 476, y: 80, tone: 'ice' },
    ],
    edges: [
      { id: 'e1', d: 'M 98 80 L 154 80', color: '#3781fc' },
      { id: 'e2', d: 'M 238 80 L 294 80', color: '#3781fc' },
      { id: 'e3', d: 'M 378 80 L 434 80', color: '#cbe7fd' },
    ],
    events: [
      { id: 'ev1', time: '09:15', label: 'Intake', dept: 'People Ops' },
      { id: 'ev2', time: '10:05', label: 'Approval', dept: 'Manager' },
      { id: 'ev3', time: '11:00', label: 'Security', dept: 'InfoSec' },
      { id: 'ev4', time: '12:00', label: 'Ready', dept: 'IT Ops' },
    ],
  },
  {
    key: 'repeat',
    label: 'Repeat Approval',
    verdict: 'Harmful (+42% cycle)',
    verdictColor: '#fbbf24',
    elapsed: '235m',
    wait: '115m',
    nodes: [
      { id: 'n1', label: 'Intake', x: 56, y: 88, tone: 'blue' },
      { id: 'n2', label: 'Approval ↺', x: 196, y: 88, tone: 'amber' },
      { id: 'n3', label: 'Security', x: 336, y: 88, tone: 'blue' },
      { id: 'n4', label: 'Ready', x: 476, y: 88, tone: 'ice' },
    ],
    edges: [
      { id: 'e1', d: 'M 98 88 L 154 88', color: '#3781fc' },
      { id: 'e-loop', d: 'M 176 64 C 156 16, 236 16, 216 64', color: '#fbbf24', dashed: true },
      { id: 'e2', d: 'M 238 88 L 294 88', color: '#3781fc' },
      { id: 'e3', d: 'M 378 88 L 434 88', color: '#cbe7fd' },
    ],
    events: [
      { id: 'ev1', time: '09:15', label: 'Intake', dept: 'People Ops' },
      { id: 'ev2', time: '10:05', label: 'Approval #1', dept: 'Manager' },
      { id: 'ev2b', time: '11:10', label: 'Approval #2', dept: 'Director' },
      { id: 'ev3', time: '12:55', label: 'Ready', dept: 'IT Ops' },
    ],
  },
  {
    key: 'missing',
    label: 'Missing Control',
    verdict: 'Harmful (Rule-based)',
    verdictColor: '#f87171',
    elapsed: '140m',
    wait: '60m',
    nodes: [
      { id: 'n1', label: 'Intake', x: 56, y: 80, tone: 'blue' },
      { id: 'n2', label: 'Approval', x: 196, y: 80, tone: 'blue' },
      { id: 'n3', label: 'Security (Skipped)', x: 336, y: 34, tone: 'red' },
      { id: 'n4', label: 'Ready', x: 476, y: 80, tone: 'red' },
    ],
    edges: [
      { id: 'e1', d: 'M 98 80 L 154 80', color: '#3781fc' },
      { id: 'e-skip', d: 'M 236 92 Q 336 142 434 90', color: '#f87171', dashed: true },
    ],
    events: [
      { id: 'ev1', time: '09:15', label: 'Intake', dept: 'People Ops' },
      { id: 'ev2', time: '10:05', label: 'Approval', dept: 'Manager' },
      { id: 'ev4', time: '11:35', label: 'Ready (No Sec!)', dept: 'IT Ops' },
    ],
  },
  {
    key: 'fast',
    label: 'Authorized Fast-Path',
    verdict: 'Beneficial (-38% cycle)',
    verdictColor: '#34d399',
    elapsed: '102m',
    wait: '28m',
    nodes: [
      { id: 'n1', label: 'Intake', x: 76, y: 80, tone: 'blue' },
      { id: 'n2', label: 'Fast-Track', x: 266, y: 80, tone: 'ice' },
      { id: 'n4', label: 'Ready', x: 456, y: 80, tone: 'ice' },
    ],
    edges: [
      { id: 'e1', d: 'M 122 80 L 218 80', color: '#34d399' },
      { id: 'e2', d: 'M 314 80 L 410 80', color: '#34d399' },
    ],
    events: [
      { id: 'ev1', time: '09:10', label: 'Intake', dept: 'People Ops' },
      { id: 'ev2', time: '09:42', label: 'Approved Shortcut', dept: 'IT Ops' },
      { id: 'ev3', time: '10:52', label: 'Ready', dept: 'IT Ops' },
    ],
  },
  {
    key: 'blast',
    label: 'Before It Breaks',
    verdict: 'High Blast Radius (R1–R5)',
    verdictColor: '#3781fc',
    elapsed: '3 Hops',
    wait: '920ms max',
    nodes: [
      { id: 'n1', label: 'Auth Core', x: 66, y: 80, tone: 'red' },
      { id: 'n2', label: 'Gateway', x: 210, y: 46, tone: 'red' },
      { id: 'n3', label: 'Billing', x: 210, y: 114, tone: 'amber' },
      { id: 'n4', label: 'Portal', x: 420, y: 80, tone: 'red' },
    ],
    edges: [
      { id: 'e1', d: 'M 110 74 L 166 52', color: '#f87171' },
      { id: 'e2', d: 'M 110 88 L 166 108', color: '#fbbf24' },
      { id: 'e3', d: 'M 254 50 L 374 74', color: '#f87171' },
      { id: 'e4', d: 'M 254 110 L 374 86', color: '#fbbf24', dashed: true },
    ],
    events: [
      { id: 'ev1', time: 'Hop 0', label: 'Auth Incompatible', dept: 'IAM Guild' },
      { id: 'ev2', time: 'Hop 1', label: 'Edge Gateway (Hard)', dept: 'Platform' },
      { id: 'ev3', time: 'Hop 2', label: 'Customer Portal', dept: 'Web Squad' },
    ],
  },
];

function nodeFill(tone: 'blue' | 'amber' | 'red' | 'ice'): string {
  if (tone === 'red') return 'rgba(248, 113, 113, 0.2)';
  if (tone === 'amber') return 'rgba(251, 191, 36, 0.18)';
  if (tone === 'ice') return 'rgba(203, 231, 253, 0.22)';
  return 'rgba(25, 81, 252, 0.28)';
}

function nodeStroke(tone: 'blue' | 'amber' | 'red' | 'ice'): string {
  if (tone === 'red') return '#f87171';
  if (tone === 'amber') return '#fbbf24';
  if (tone === 'ice') return '#cbe7fd';
  return '#3781fc';
}

export function LandingLiveSandbox() {
  const prefersReduced = useReducedMotion();
  const [scenarioIdx, setScenarioIdx] = useState(0);
  const [autoPlay, setAutoPlay] = useState(true);
  const [shuffled, setShuffled] = useState(false);

  useEffect(() => {
    if (!autoPlay || prefersReduced) return;
    const id = setInterval(() => {
      setScenarioIdx((i) => (i + 1) % SCENARIOS.length);
    }, 4200);
    return () => clearInterval(id);
  }, [autoPlay, prefersReduced]);

  const scenario = SCENARIOS[scenarioIdx];
  const displayEvents = shuffled
    ? [...scenario.events].reverse()
    : scenario.events;

  return (
    <div className="cobalt-glass-card rounded-3xl p-5 sm:p-6 space-y-5">
      {/* Header + Scenario Pills */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <span className="inline-flex items-center gap-1.5 text-[11px] font-mono-data" style={{ color: '#cbe7fd' }}>
            <Sparkles className="h-3.5 w-3.5 text-[#3781fc]" />
            INTERACTIVE WORKFLOW SANDBOX
          </span>
          <h3 className="font-display text-xl font-semibold mt-0.5">
            Click any scenario or shuffle logs live
          </h3>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShuffled((s) => !s)}
            className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-mono-data transition cursor-pointer"
            style={{
              background: shuffled ? 'var(--amber-soft)' : 'var(--bg-subtle)',
              color: shuffled ? 'var(--amber-accent)' : 'var(--ice-glow)',
              border: '1px solid var(--border-strong)',
            }}
          >
            {shuffled ? <RotateCcw className="h-3.5 w-3.5" /> : <Shuffle className="h-3.5 w-3.5" />}
            <span>{shuffled ? 'Sort Chronologically (P1)' : 'Shuffle Events'}</span>
          </button>

          <button
            type="button"
            onClick={() => setAutoPlay((a) => !a)}
            aria-label={autoPlay ? 'Pause auto-cycle' : 'Resume auto-cycle'}
            className="inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-mono-data cursor-pointer"
            style={{
              background: autoPlay ? 'var(--blue-soft)' : 'var(--bg-surface)',
              color: 'var(--azure-bright)',
              border: '1px solid var(--border-subtle)',
            }}
          >
            <Play className="h-3 w-3" />
            <span>{autoPlay ? 'Auto' : 'Paused'}</span>
          </button>
        </div>
      </div>

      {/* Scenario selector tabs */}
      <div className="flex flex-wrap gap-1.5">
        {SCENARIOS.map((sc, idx) => {
          const active = idx === scenarioIdx;
          return (
            <button
              key={sc.key}
              type="button"
              onClick={() => {
                setScenarioIdx(idx);
                setAutoPlay(false);
              }}
              className="relative rounded-full px-3.5 py-1.5 text-xs font-semibold transition cursor-pointer"
              style={{ color: active ? '#ffffff' : 'var(--text-secondary)' }}
            >
              {active && (
                <motion.span
                  layoutId="landing-sandbox-tab"
                  transition={{ type: 'spring', stiffness: 420, damping: 30 }}
                  className="absolute inset-0 rounded-full"
                  style={{
                    background: 'linear-gradient(135deg, #0b2cb1, #1951fc, #3781fc)',
                    boxShadow: '0 6px 16px rgba(25, 81, 252, 0.45)',
                  }}
                />
              )}
              <span className="relative z-10">{sc.label}</span>
            </button>
          );
        })}
      </div>

      {/* Live SVG Graph + Layout-Animated Event Trace */}
      <div className="grid gap-4 lg:grid-cols-12 items-center">
        <div
          className="lg:col-span-7 rounded-2xl p-3 overflow-hidden"
          style={{ background: 'var(--bg-canvas)', border: '1px solid var(--border-subtle)' }}
        >
          <svg viewBox="0 0 535 160" className="w-full h-auto">
            <defs>
              <filter id="sb-glow" x="-40%" y="-40%" width="180%" height="180%">
                <feGaussianBlur stdDeviation="3" result="b" />
                <feMerge>
                  <feMergeNode in="b" />
                  <feMergeNode in="SourceGraphic" />
                </feMerge>
              </filter>
            </defs>

            <AnimatePresence mode="wait">
              <motion.g
                key={scenario.key}
                initial={prefersReduced ? false : { opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={prefersReduced ? undefined : { opacity: 0 }}
                transition={{ duration: 0.25 }}
              >
                {scenario.edges.map((edge, idx) => {
                  const pId = `sb-${scenario.key}-${edge.id}`;
                  return (
                    <g key={pId}>
                      <motion.path
                        id={pId}
                        d={edge.d}
                        fill="none"
                        stroke={edge.color}
                        strokeWidth="2.8"
                        strokeDasharray={edge.dashed ? '6 4' : undefined}
                        initial={prefersReduced ? false : { pathLength: 0 }}
                        animate={{ pathLength: 1 }}
                        transition={{ duration: 0.55, delay: idx * 0.08 }}
                      />
                      {!prefersReduced && (
                        <circle r="3.8" fill="#cbe7fd" filter="url(#sb-glow)">
                          <animateMotion dur="1.9s" repeatCount="indefinite" begin={`${idx * 0.28}s`}>
                            <mpath href={`#${pId}`} />
                          </animateMotion>
                        </circle>
                      )}
                    </g>
                  );
                })}

                {scenario.nodes.map((node, idx) => (
                  <motion.g
                    key={node.id}
                    transform={`translate(${node.x - 46}, ${node.y - 20})`}
                    initial={prefersReduced ? false : { scale: 0.85, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    transition={{ duration: 0.35, delay: idx * 0.06 }}
                  >
                    <rect
                      width="92"
                      height="40"
                      rx="20"
                      fill={nodeFill(node.tone)}
                      stroke={nodeStroke(node.tone)}
                      strokeWidth="1.6"
                    />
                    <text
                      x="46"
                      y="24"
                      textAnchor="middle"
                      fill="#f0f8ff"
                      fontSize="10.5"
                      fontWeight="600"
                    >
                      {node.label}
                    </text>
                  </motion.g>
                ))}
              </motion.g>
            </AnimatePresence>
          </svg>

          <div className="mt-2 flex flex-wrap items-center justify-between gap-2 px-2 text-xs font-mono-data">
            <span style={{ color: scenario.verdictColor }}>
              Verdict: <strong>{scenario.verdict}</strong>
            </span>
            <span style={{ color: 'var(--text-secondary)' }}>
              Elapsed: <strong>{scenario.elapsed}</strong> &bull; Wait: <strong>{scenario.wait}</strong>
            </span>
          </div>
        </div>

        {/* FLIP Layout-animated Event Log Stream */}
        <div className="lg:col-span-5 space-y-2">
          <div className="text-[11px] font-mono-data flex justify-between" style={{ color: 'var(--text-muted)' }}>
            <span>{shuffled ? 'SHUFFLED INPUT LOG' : 'P1 CHRONOLOGICAL TRACE'}</span>
            <span>{displayEvents.length} steps</span>
          </div>
          <div className="space-y-2">
            {displayEvents.map((ev) => (
              <motion.div
                layout={!prefersReduced}
                key={ev.id}
                transition={{ type: 'spring', stiffness: 360, damping: 28 }}
                className="flex items-center justify-between rounded-xl px-3.5 py-2 text-xs font-mono-data"
                style={{
                  background: shuffled ? 'rgba(251, 191, 36, 0.1)' : 'var(--bg-elevated)',
                  border: `1px solid ${shuffled ? 'rgba(251, 191, 36, 0.38)' : 'var(--border-subtle)'}`,
                }}
              >
                <span className="flex items-center gap-2">
                  <span style={{ color: '#cbe7fd' }}>{ev.time}</span>
                  <strong>{ev.label}</strong>
                </span>
                <span style={{ color: 'var(--text-muted)' }}>{ev.dept}</span>
              </motion.div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
