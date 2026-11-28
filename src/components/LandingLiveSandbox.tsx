import { useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { RotateCcw, Shuffle } from 'lucide-react';

interface ScenarioDef {
  key: 'standard' | 'repeat' | 'missing' | 'fast' | 'blast';
  label: string;
  verdict: string;
  verdictColor: string;
  metric: string;
  nodes: Array<{ id: string; label: string; x: number; y: number; tone: 'blue' | 'amber' | 'red' | 'ice' }>;
  edges: Array<{
    id: string;
    d: string;
    color: string;
    dashed?: boolean;
    pts: Array<[number, number]>;
  }>;
  events: Array<{ id: string; time: string; label: string; team: string }>;
}

const SCENARIOS: ScenarioDef[] = [
  {
    key: 'standard',
    label: 'Standard',
    verdict: 'Conforming',
    verdictColor: '#3781fc',
    metric: '165m • 55m wait',
    nodes: [
      { id: 'n1', label: 'Intake', x: 64, y: 80, tone: 'blue' },
      { id: 'n2', label: 'Approval', x: 200, y: 80, tone: 'blue' },
      { id: 'n3', label: 'Security', x: 336, y: 80, tone: 'blue' },
      { id: 'n4', label: 'Ready', x: 472, y: 80, tone: 'ice' },
    ],
    edges: [
      { id: 'e1', d: 'M 110 80 L 154 80', color: '#3781fc', pts: [[110, 80], [154, 80]] },
      { id: 'e2', d: 'M 246 80 L 290 80', color: '#3781fc', pts: [[246, 80], [290, 80]] },
      { id: 'e3', d: 'M 382 80 L 426 80', color: '#cbe7fd', pts: [[382, 80], [426, 80]] },
    ],
    events: [
      { id: 'ev1', time: '09:15', label: 'Intake', team: 'People Ops' },
      { id: 'ev2', time: '10:05', label: 'Approval', team: 'Manager' },
      { id: 'ev3', time: '11:00', label: 'Security', team: 'InfoSec' },
      { id: 'ev4', time: '12:00', label: 'Ready', team: 'IT Ops' },
    ],
  },
  {
    key: 'repeat',
    label: 'Repeat Approval',
    verdict: 'Harmful (+42%)',
    verdictColor: '#fbbf24',
    metric: '235m • 115m wait',
    nodes: [
      { id: 'n1', label: 'Intake', x: 64, y: 88, tone: 'blue' },
      { id: 'n2', label: 'Approval', x: 200, y: 88, tone: 'amber' },
      { id: 'n3', label: 'Security', x: 336, y: 88, tone: 'blue' },
      { id: 'n4', label: 'Ready', x: 472, y: 88, tone: 'ice' },
    ],
    edges: [
      { id: 'e1', d: 'M 110 88 L 154 88', color: '#3781fc', pts: [[110, 88], [154, 88]] },
      { id: 'el', d: 'M 180 68 C 165 24, 235 24, 220 68', color: '#fbbf24', dashed: true, pts: [[180, 68], [200, 34], [220, 68]] },
      { id: 'e2', d: 'M 246 88 L 290 88', color: '#3781fc', pts: [[246, 88], [290, 88]] },
      { id: 'e3', d: 'M 382 88 L 426 88', color: '#cbe7fd', pts: [[382, 88], [426, 88]] },
    ],
    events: [
      { id: 'ev1', time: '09:15', label: 'Intake', team: 'People Ops' },
      { id: 'ev2', time: '10:05', label: 'Approval #1', team: 'Manager' },
      { id: 'ev2b', time: '11:10', label: 'Approval #2', team: 'Director' },
      { id: 'ev3', time: '12:55', label: 'Ready', team: 'IT Ops' },
    ],
  },
  {
    key: 'missing',
    label: 'Missing Control',
    verdict: 'Harmful (Rule)',
    verdictColor: '#f87171',
    metric: '140m • QA skipped',
    nodes: [
      { id: 'n1', label: 'Intake', x: 64, y: 82, tone: 'blue' },
      { id: 'n2', label: 'Approval', x: 200, y: 82, tone: 'blue' },
      { id: 'n3', label: 'Skipped QA', x: 336, y: 34, tone: 'red' },
      { id: 'n4', label: 'Ready', x: 472, y: 82, tone: 'red' },
    ],
    edges: [
      { id: 'e1', d: 'M 110 82 L 154 82', color: '#3781fc', pts: [[110, 82], [154, 82]] },
      { id: 'es', d: 'M 244 90 Q 336 138 428 90', color: '#f87171', dashed: true, pts: [[244, 90], [336, 114], [428, 90]] },
    ],
    events: [
      { id: 'ev1', time: '09:15', label: 'Intake', team: 'People Ops' },
      { id: 'ev2', time: '10:05', label: 'Approval', team: 'Manager' },
      { id: 'ev4', time: '11:35', label: 'Ready (No QA)', team: 'IT Ops' },
    ],
  },
  {
    key: 'fast',
    label: 'Fast-Path',
    verdict: 'Beneficial (-38%)',
    verdictColor: '#34d399',
    metric: '102m • Approved',
    nodes: [
      { id: 'n1', label: 'Intake', x: 84, y: 80, tone: 'blue' },
      { id: 'n2', label: 'Fast-Track', x: 268, y: 80, tone: 'ice' },
      { id: 'n4', label: 'Ready', x: 452, y: 80, tone: 'ice' },
    ],
    edges: [
      { id: 'e1', d: 'M 130 80 L 222 80', color: '#34d399', pts: [[130, 80], [222, 80]] },
      { id: 'e2', d: 'M 314 80 L 406 80', color: '#34d399', pts: [[314, 80], [406, 80]] },
    ],
    events: [
      { id: 'ev1', time: '09:10', label: 'Intake', team: 'People Ops' },
      { id: 'ev2', time: '09:42', label: 'Fast-Track', team: 'IT Ops' },
      { id: 'ev3', time: '10:52', label: 'Ready', team: 'IT Ops' },
    ],
  },
  {
    key: 'blast',
    label: 'Before It Breaks',
    verdict: 'High Blast Risk',
    verdictColor: '#3781fc',
    metric: '3 Hops • 920ms',
    nodes: [
      { id: 'n1', label: 'Auth Core', x: 70, y: 80, tone: 'red' },
      { id: 'n2', label: 'Gateway', x: 224, y: 44, tone: 'red' },
      { id: 'n3', label: 'Billing', x: 224, y: 116, tone: 'amber' },
      { id: 'n4', label: 'Portal', x: 430, y: 80, tone: 'red' },
    ],
    edges: [
      { id: 'e1', d: 'M 116 74 L 178 50', color: '#f87171', pts: [[116, 74], [178, 50]] },
      { id: 'e2', d: 'M 116 86 L 178 110', color: '#fbbf24', pts: [[116, 86], [178, 110]] },
      { id: 'e3', d: 'M 270 48 L 384 74', color: '#f87171', pts: [[270, 48], [384, 74]] },
      { id: 'e4', d: 'M 270 112 L 384 86', color: '#fbbf24', dashed: true, pts: [[270, 112], [384, 86]] },
    ],
    events: [
      { id: 'ev1', time: 'Hop 0', label: 'Auth Change', team: 'IAM Guild' },
      { id: 'ev2', time: 'Hop 1', label: 'Gateway (Hard)', team: 'Platform' },
      { id: 'ev3', time: 'Hop 2', label: 'Portal Exposed', team: 'Web Squad' },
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
  const [shuffled, setShuffled] = useState(false);

  const scenario = SCENARIOS[scenarioIdx];
  const displayEvents = shuffled ? [...scenario.events].reverse() : scenario.events;

  return (
    <div className="cobalt-glass-card rounded-3xl p-5 sm:p-6 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          {SCENARIOS.map((sc, idx) => {
            const active = idx === scenarioIdx;
            return (
              <button
                key={sc.key}
                type="button"
                onClick={() => setScenarioIdx(idx)}
                className="relative rounded-full px-3.5 py-1.5 text-xs font-semibold cursor-pointer"
                style={{ color: active ? '#ffffff' : 'var(--text-secondary)' }}
              >
                {active && (
                  <motion.span
                    layoutId="landing-sandbox-tab"
                    transition={{ type: 'spring', stiffness: 380, damping: 32 }}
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

        <button
          type="button"
          onClick={() => setShuffled((s) => !s)}
          className="inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-mono-data cursor-pointer"
          style={{
            background: shuffled ? 'var(--amber-soft)' : 'var(--bg-subtle)',
            color: shuffled ? 'var(--amber-accent)' : 'var(--ice-glow)',
            border: '1px solid var(--border-strong)',
          }}
        >
          {shuffled ? <RotateCcw className="h-3.5 w-3.5" /> : <Shuffle className="h-3.5 w-3.5" />}
          <span>{shuffled ? 'Sort Chronologically' : 'Shuffle Logs'}</span>
        </button>
      </div>

      <div className="grid gap-4 lg:grid-cols-12 items-center">
        <div
          className="lg:col-span-7 rounded-2xl p-3 overflow-hidden"
          style={{ background: 'var(--bg-canvas)', border: '1px solid var(--border-subtle)' }}
        >
          <svg key={scenario.key} viewBox="0 0 536 156" className="w-full h-auto">
            {scenario.edges.map((edge, idx) => (
              <g key={edge.id}>
                <motion.path
                  d={edge.d}
                  fill="none"
                  stroke={edge.color}
                  strokeWidth="2.6"
                  strokeDasharray={edge.dashed ? '6 4' : undefined}
                  initial={prefersReduced ? false : { pathLength: 0 }}
                  animate={{ pathLength: 1 }}
                  transition={{ duration: 0.45, delay: idx * 0.06, ease: 'easeOut' }}
                />
                {!prefersReduced && (
                  <motion.circle
                    r="3.4"
                    fill="#cbe7fd"
                    initial={{ cx: edge.pts[0][0], cy: edge.pts[0][1], opacity: 0.9 }}
                    animate={{
                      cx: edge.pts.map((p) => p[0]),
                      cy: edge.pts.map((p) => p[1]),
                    }}
                    transition={{
                      duration: 1.6,
                      repeat: Infinity,
                      ease: 'linear',
                      delay: idx * 0.25,
                    }}
                  />
                )}
              </g>
            ))}

            {scenario.nodes.map((node, idx) => (
              <motion.g
                key={node.id}
                transform={`translate(${node.x - 46}, ${node.y - 20})`}
                initial={prefersReduced ? false : { opacity: 0, scale: 0.92 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: 0.28, delay: idx * 0.04 }}
              >
                <rect
                  width="92"
                  height="40"
                  rx="20"
                  fill={nodeFill(node.tone)}
                  stroke={nodeStroke(node.tone)}
                  strokeWidth="1.6"
                />
                <text x="46" y="24" textAnchor="middle" fill="#f0f8ff" fontSize="10.5" fontWeight="600">
                  {node.label}
                </text>
              </motion.g>
            ))}
          </svg>

          <div className="mt-1.5 flex items-center justify-between px-2 text-xs font-mono-data">
            <span style={{ color: scenario.verdictColor }}>{scenario.verdict}</span>
            <span style={{ color: 'var(--text-secondary)' }}>{scenario.metric}</span>
          </div>
        </div>

        <div className="lg:col-span-5 space-y-2">
          {displayEvents.map((ev) => (
            <motion.div
              layout={!prefersReduced}
              key={ev.id}
              transition={{ type: 'spring', stiffness: 320, damping: 28 }}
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
              <span style={{ color: 'var(--text-muted)' }}>{ev.team}</span>
            </motion.div>
          ))}
        </div>
      </div>
    </div>
  );
}
