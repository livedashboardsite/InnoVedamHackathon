import { useMemo, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { AlertTriangle, Download, ShieldAlert, Sparkles } from 'lucide-react';
import { analyzeBeforeItBreaks, toCsvString } from '../engine';
import type { BeforeItBreaksWorkbookData, ImpactRisk } from '../engine/types';
import { AnimatedNumber, NatureBadge } from './uiBits';

interface BeforeItBreaksViewProps {
  workbook: BeforeItBreaksWorkbookData;
}

const CHANGE_TYPES = [
  'Unavailable',
  'API incompatible',
  'Data incompatible',
  'Event incompatible',
  'Auth incompatible',
];

function riskColor(risk: ImpactRisk): string {
  if (risk === 'High') return 'var(--danger)';
  if (risk === 'Degraded') return 'var(--amber-accent)';
  return 'var(--blue-sop)';
}

function riskBg(risk: ImpactRisk): string {
  if (risk === 'High') return 'var(--danger-soft)';
  if (risk === 'Degraded') return 'var(--amber-soft)';
  return 'var(--blue-soft)';
}

export function BeforeItBreaksView({ workbook }: BeforeItBreaksViewProps) {
  const prefersReduced = useReducedMotion();
  const [selectedChangeId, setSelectedChangeId] = useState<string>(
    workbook.changes[0]?.change_id || 'CUSTOM'
  );
  const [customCompId, setCustomCompId] = useState<string>(
    workbook.components[0]?.component_id || ''
  );
  const [customChangeType, setCustomChangeType] = useState<string>('Unavailable');

  const activeChange = workbook.changes.find((c) => c.change_id === selectedChangeId);
  const targetCompId = activeChange ? activeChange.component_id : customCompId;
  const targetChangeType = activeChange ? activeChange.change_type : customChangeType;
  const targetDesc = activeChange
    ? activeChange.description
    : `Custom simulation on ${targetCompId} (${targetChangeType})`;

  const result = useMemo(
    () => analyzeBeforeItBreaks(workbook, targetCompId, targetChangeType, targetDesc),
    [workbook, targetCompId, targetChangeType, targetDesc]
  );

  // Build layered graph positions using BFS depth from selected root
  const layout = useMemo(() => {
    const positions = new Map<string, { x: number; y: number }>();
    const layers = new Map<string, number>();
    if (!targetCompId) return { positions, width: 780, height: 340 };

    layers.set(targetCompId, 0);
    const queue = [targetCompId];
    while (queue.length > 0) {
      const curr = queue.shift()!;
      const currLayer = layers.get(curr)!;
      for (const dep of workbook.dependencies) {
        if (dep.provider_id === curr && !layers.has(dep.consumer_id)) {
          layers.set(dep.consumer_id, currLayer + 1);
          queue.push(dep.consumer_id);
        }
      }
    }
    // Unreachable nodes go into a final column
    const maxReach = Math.max(0, ...layers.values());
    for (const c of workbook.components) {
      if (!layers.has(c.component_id)) layers.set(c.component_id, maxReach + 1);
    }

    const byLayer = new Map<number, string[]>();
    for (const [id, layer] of layers.entries()) {
      if (!byLayer.has(layer)) byLayer.set(layer, []);
      byLayer.get(layer)!.push(id);
    }

    const colW = 210;
    const maxInCol = Math.max(1, ...Array.from(byLayer.values()).map((a) => a.length));
    const height = Math.max(320, maxInCol * 95 + 60);
    const width = Math.max(760, (byLayer.size + 0.5) * colW);

    for (const [layer, ids] of byLayer.entries()) {
      const gapY = height / (ids.length + 1);
      ids.forEach((id, idx) => {
        positions.set(id, { x: 105 + layer * colW, y: gapY * (idx + 1) });
      });
    }

    return { positions, width, height };
  }, [workbook, targetCompId]);

  const impactedMap = useMemo(() => {
    const m = new Map<string, NonNullable<typeof result>['impacted'][number]>();
    if (result) {
      for (const item of result.impacted) m.set(item.component.component_id, item);
    }
    return m;
  }, [result]);

  const handleExportCsv = () => {
    if (!result) return;
    const csv = toCsvString(
      ['Component ID', 'Name', 'Risk', 'Hops', 'Explaining Path', 'Telemetry Calls', 'Max Latency (ms)'],
      result.impacted.map((i) => [
        i.component.component_id,
        i.component.name,
        i.risk,
        i.hopCount,
        i.explainingPathLabels.join(' -> '),
        i.telemetryEvidence.totalCalls,
        i.telemetryEvidence.maxLatencyMs,
      ])
    );
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `before_it_breaks_${targetCompId}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (!result) {
    return (
      <div className="rounded-2xl p-6" style={{ background: 'var(--bg-surface)', border: '1px solid var(--border-subtle)' }}>
        <p style={{ color: 'var(--text-secondary)' }}>Select a component to simulate blast radius.</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Selector & KPI strip */}
      <div
        className="rounded-2xl p-5 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between"
        style={{ background: 'var(--bg-surface)', border: '1px solid var(--border-subtle)' }}
      >
        <div className="flex flex-wrap gap-4">
          <div>
            <label htmlFor="bib-change-select" className="block text-xs font-mono-data mb-1" style={{ color: 'var(--text-muted)' }}>
              Planned Change (from Changes sheet)
            </label>
            <select
              id="bib-change-select"
              value={selectedChangeId}
              onChange={(e) => setSelectedChangeId(e.target.value)}
              className="rounded-xl px-3 py-2 text-sm"
              style={{
                background: 'var(--bg-elevated)',
                color: 'var(--text-primary)',
                border: '1px solid var(--border-strong)',
              }}
            >
              {workbook.changes.map((ch) => (
                <option key={ch.change_id} value={ch.change_id}>
                  {ch.change_id}: {ch.component_id} &mdash; {ch.change_type}
                </option>
              ))}
              <option value="CUSTOM">Custom Component + Change Type...</option>
            </select>
          </div>

          {selectedChangeId === 'CUSTOM' && (
            <>
              <div>
                <label htmlFor="bib-comp-select" className="block text-xs font-mono-data mb-1" style={{ color: 'var(--text-muted)' }}>
                  Component
                </label>
                <select
                  id="bib-comp-select"
                  value={customCompId}
                  onChange={(e) => setCustomCompId(e.target.value)}
                  className="rounded-xl px-3 py-2 text-sm"
                  style={{
                    background: 'var(--bg-elevated)',
                    color: 'var(--text-primary)',
                    border: '1px solid var(--border-strong)',
                  }}
                >
                  {workbook.components.map((c) => (
                    <option key={c.component_id} value={c.component_id}>
                      {c.name} ({c.component_id})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="bib-type-select" className="block text-xs font-mono-data mb-1" style={{ color: 'var(--text-muted)' }}>
                  Change Type
                </label>
                <select
                  id="bib-type-select"
                  value={customChangeType}
                  onChange={(e) => setCustomChangeType(e.target.value)}
                  className="rounded-xl px-3 py-2 text-sm"
                  style={{
                    background: 'var(--bg-elevated)',
                    color: 'var(--text-primary)',
                    border: '1px solid var(--border-strong)',
                  }}
                >
                  {CHANGE_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </div>
            </>
          )}
        </div>

        <button
          type="button"
          onClick={handleExportCsv}
          className="inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-semibold cursor-pointer self-start lg:self-auto"
          style={{
            background: 'var(--bg-elevated)',
            border: '1px solid var(--border-strong)',
            color: 'var(--text-primary)',
          }}
        >
          <Download className="h-3.5 w-3.5" />
          Export Impact CSV
        </button>
      </div>

      {/* Risk KPIs */}
      <div className="grid gap-4 sm:grid-cols-4">
        <div className="rounded-2xl p-4" style={{ background: 'var(--bg-surface)', border: '1px solid var(--border-subtle)' }}>
          <div className="text-xs font-mono-data" style={{ color: 'var(--text-muted)' }}>Changed Root</div>
          <div className="font-display text-lg font-semibold mt-1">{result.changedComponent.name}</div>
          <div className="text-xs font-mono-data mt-1" style={{ color: 'var(--teal-primary)' }}>{result.changeType}</div>
        </div>
        <div className="rounded-2xl p-4" style={{ background: 'var(--bg-surface)', border: '1px solid var(--border-subtle)' }}>
          <div className="text-xs font-mono-data" style={{ color: 'var(--text-muted)' }}>High Risk</div>
          <div className="font-display text-3xl font-bold mt-1" style={{ color: 'var(--danger)' }}>
            <AnimatedNumber value={result.riskCounts.High} />
          </div>
        </div>
        <div className="rounded-2xl p-4" style={{ background: 'var(--bg-surface)', border: '1px solid var(--border-subtle)' }}>
          <div className="text-xs font-mono-data" style={{ color: 'var(--text-muted)' }}>Degraded</div>
          <div className="font-display text-3xl font-bold mt-1" style={{ color: 'var(--amber-accent)' }}>
            <AnimatedNumber value={result.riskCounts.Degraded} />
          </div>
        </div>
        <div className="rounded-2xl p-4" style={{ background: 'var(--bg-surface)', border: '1px solid var(--border-subtle)' }}>
          <div className="text-xs font-mono-data" style={{ color: 'var(--text-muted)' }}>Uncertain</div>
          <div className="font-display text-3xl font-bold mt-1" style={{ color: 'var(--blue-sop)' }}>
            <AnimatedNumber value={result.riskCounts.Uncertain} />
          </div>
        </div>
      </div>

      {/* Animated Directed Dependency Graph */}
      <div
        className="rounded-2xl p-5"
        style={{ background: 'var(--bg-surface)', border: '1px solid var(--border-subtle)' }}
      >
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <div>
            <h3 className="font-display text-xl font-semibold">Blast-Radius Propagation Graph</h3>
            <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
              {result.changeDescription} &bull; Rules R1–R5 (Provider &rarr; Consumer, cycles safely terminated)
            </p>
          </div>
          <div className="flex flex-wrap gap-3 text-xs font-mono-data">
            <span style={{ color: 'var(--danger)' }}>&#9679; High</span>
            <span style={{ color: 'var(--amber-accent)' }}>&#9679; Degraded</span>
            <span style={{ color: 'var(--blue-sop)' }}>&#9679; Uncertain</span>
          </div>
        </div>

        <div
          className="overflow-x-auto rounded-xl p-2"
          style={{ background: 'var(--bg-canvas)', border: '1px solid var(--border-subtle)' }}
        >
          <svg
            key={`${targetCompId}-${targetChangeType}`}
            viewBox={`0 0 ${layout.width} ${layout.height}`}
            className="w-full min-w-[680px] h-auto"
          >
            <defs>
              <marker id="bib-arrow-active" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse">
                <path d="M 0 1 L 10 5 L 0 9 z" fill="var(--teal-primary)" />
              </marker>
              <marker id="bib-arrow-muted" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse">
                <path d="M 0 1 L 10 5 L 0 9 z" fill="var(--text-muted)" />
              </marker>
            </defs>

            {workbook.dependencies.map((dep, idx) => {
              const p1 = layout.positions.get(dep.provider_id);
              const p2 = layout.positions.get(dep.consumer_id);
              if (!p1 || !p2) return null;

              const isActive = result.activeEdgeIds.includes(dep.edge_id);
              const targetRisk = impactedMap.get(dep.consumer_id)?.risk;
              const stroke = isActive && targetRisk ? riskColor(targetRisk) : 'var(--text-muted)';

              const dx = p2.x - p1.x;
              const dy = p2.y - p1.y;
              const dist = Math.hypot(dx, dy) || 1;
              const ux = dx / dist;
              const uy = dy / dist;
              const sx = p1.x + ux * 74;
              const sy = p1.y + uy * 24;
              const ex = p2.x - ux * 74;
              const ey = p2.y - uy * 24;

              // Curve backward/cycle edges clearly
              const isBackward = p2.x <= p1.x;
              const curve = isBackward ? -60 : 14;
              const cx = (sx + ex) / 2 - uy * curve;
              const cy = (sy + ey) / 2 + ux * curve;
              const d = `M ${sx} ${sy} Q ${cx} ${cy} ${ex} ${ey}`;
              const lx = 0.25 * sx + 0.5 * cx + 0.25 * ex;
              const ly = 0.25 * sy + 0.5 * cy + 0.25 * ey - 4;
              const bibPathId = `bib-edge-${dep.edge_id}`;

              return (
                <g key={dep.edge_id} opacity={isActive ? 1 : 0.22}>
                  <motion.path
                    id={bibPathId}
                    d={d}
                    fill="none"
                    stroke={stroke}
                    strokeWidth={isActive ? 2.8 : 1.3}
                    strokeDasharray={dep.evidence === 'Inferred' || dep.evidence === 'Unknown' ? '5 4' : undefined}
                    markerEnd={isActive ? 'url(#bib-arrow-active)' : 'url(#bib-arrow-muted)'}
                    initial={prefersReduced ? false : { pathLength: 0 }}
                    animate={{ pathLength: 1 }}
                    transition={{ duration: prefersReduced ? 0 : 0.55, delay: prefersReduced ? 0 : idx * 0.04 }}
                  />
                  {isActive && !prefersReduced && (
                    <circle r="3.4" fill={stroke}>
                      <animateMotion dur="2.1s" repeatCount="indefinite" begin={`${idx * 0.2}s`}>
                        <mpath href={`#${bibPathId}`} />
                      </animateMotion>
                    </circle>
                  )}
                  {isActive && (
                    <text
                      x={lx}
                      y={ly}
                      textAnchor="middle"
                      fill="var(--text-secondary)"
                      className="font-mono-data"
                      fontSize="9.5"
                    >
                      {dep.contract_type} ({dep.strength}/{dep.evidence})
                    </text>
                  )}
                </g>
              );
            })}

            {workbook.components.map((comp) => {
              const pos = layout.positions.get(comp.component_id);
              if (!pos) return null;
              const imp = impactedMap.get(comp.component_id);
              const stroke = imp ? riskColor(imp.risk) : 'var(--border-subtle)';
              const fill = imp ? riskBg(imp.risk) : 'var(--bg-surface)';

              return (
                <motion.g
                  key={comp.component_id}
                  transform={`translate(${pos.x - 74}, ${pos.y - 26})`}
                  initial={prefersReduced ? false : { opacity: 0, scale: 0.94 }}
                  animate={{ opacity: imp ? 1 : 0.45, scale: 1 }}
                  transition={{ duration: 0.3 }}
                >
                  <rect
                    width="148"
                    height="52"
                    rx="12"
                    fill={fill}
                    stroke={stroke}
                    strokeWidth={imp ? 2 : 1}
                  />
                  <text
                    x="74"
                    y="22"
                    textAnchor="middle"
                    fill="var(--text-primary)"
                    fontSize="11.5"
                    fontWeight="600"
                  >
                    {comp.name.length > 18 ? `${comp.name.slice(0, 16)}…` : comp.name}
                  </text>
                  <text
                    x="74"
                    y="39"
                    textAnchor="middle"
                    fill={imp ? stroke : 'var(--text-muted)'}
                    className="font-mono-data"
                    fontSize="10"
                    fontWeight="600"
                  >
                    {imp ? (imp.isChangedRoot ? 'CHANGED (High)' : `${imp.risk} • Hop ${imp.hopCount}`) : 'Not Exposed'}
                  </text>
                </motion.g>
              );
            })}
          </svg>
        </div>
      </div>

      {/* Table + Mitigations */}
      <div className="grid gap-6 lg:grid-cols-3">
        <div
          className="lg:col-span-2 rounded-2xl p-5 overflow-x-auto"
          style={{ background: 'var(--bg-surface)', border: '1px solid var(--border-subtle)' }}
        >
          <h3 className="font-display text-lg font-semibold mb-3">
            Affected Components &amp; Explaining Paths
          </h3>
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="text-xs font-mono-data" style={{ color: 'var(--text-muted)', borderBottom: '1px solid var(--border-subtle)' }}>
                <th className="py-2 pr-3">Component</th>
                <th className="py-2 pr-3">Risk</th>
                <th className="py-2 pr-3">Explaining Path</th>
                <th className="py-2">Telemetry</th>
              </tr>
            </thead>
            <tbody>
              {result.impacted.map((item) => (
                <tr key={item.component.component_id} style={{ borderBottom: '1px solid var(--border-subtle)' }}>
                  <td className="py-3 pr-3 font-medium">
                    <div>{item.component.name}</div>
                    <div className="text-xs font-mono-data" style={{ color: 'var(--text-muted)' }}>
                      {item.component.owner} &bull; {item.component.criticality}
                    </div>
                  </td>
                  <td className="py-3 pr-3">
                    <span
                      className="inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold"
                      style={{ background: riskBg(item.risk), color: riskColor(item.risk) }}
                    >
                      {item.risk}
                    </span>
                  </td>
                  <td className="py-3 pr-3 font-mono-data text-xs" style={{ color: 'var(--text-secondary)' }}>
                    {item.explainingPathLabels.join(' → ')}
                  </td>
                  <td className="py-3 font-mono-data text-xs" style={{ color: 'var(--text-muted)' }}>
                    {item.telemetryEvidence.totalCalls > 0
                      ? `${item.telemetryEvidence.totalCalls.toLocaleString()} calls • ${item.telemetryEvidence.errorObservations} err • ${item.telemetryEvidence.maxLatencyMs}ms max`
                      : 'No direct telemetry'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="space-y-3">
          <h3 className="font-display text-lg font-semibold">Mitigation &amp; Test Plan</h3>
          {result.mitigations.map((m, i) => (
            <div
              key={i}
              className="rounded-2xl p-4"
              style={{ background: 'var(--bg-surface)', border: '1px solid var(--border-subtle)' }}
            >
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold font-mono-data" style={{ color: m.priority === 'Immediate' ? 'var(--danger)' : m.priority === 'Verify' ? 'var(--amber-accent)' : 'var(--teal-primary)' }}>
                  {m.priority === 'Immediate' ? <ShieldAlert className="h-3.5 w-3.5" /> : m.priority === 'Verify' ? <AlertTriangle className="h-3.5 w-3.5" /> : <Sparkles className="h-3.5 w-3.5" />}
                  {m.priority}
                </span>
                <NatureBadge nature={m.nature} />
              </div>
              <div className="font-semibold text-sm mb-1">{m.title}</div>
              <p className="text-xs mb-2" style={{ color: 'var(--text-secondary)' }}>{m.detail}</p>
              <div className="text-[11px] font-mono-data" style={{ color: 'var(--text-muted)' }}>
                Targets: {m.targetComponents.join(', ')}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
