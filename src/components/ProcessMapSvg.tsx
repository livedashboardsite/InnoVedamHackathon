import { useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import type { ProcessEdge } from '../engine/types';

interface ProcessMapSvgProps {
  nodes: string[];
  edges: ProcessEdge[];
  standardActivities: string[];
}

export function ProcessMapSvg({ nodes, edges, standardActivities }: ProcessMapSvgProps) {
  const prefersReduced = useReducedMotion();
  const [hoveredEdge, setHoveredEdge] = useState<ProcessEdge | null>(null);

  // Order nodes: Standard SOP activities first, then any undocumented activities
  const orderedNodes = [
    ...standardActivities.filter((n) => nodes.includes(n)),
    ...nodes.filter((n) => !standardActivities.includes(n)),
  ];

  const cols = Math.min(4, Math.max(orderedNodes.length, 1));
  const colWidth = 220;
  const rowHeight = 145;
  const padX = 110;
  const padY = 85;
  const rows = Math.ceil(orderedNodes.length / cols);
  const svgW = Math.max(760, cols * colWidth + 60);
  const svgH = Math.max(260, rows * rowHeight + 90);

  const posMap = new Map<string, { x: number; y: number; idx: number }>();
  orderedNodes.forEach((name, idx) => {
    const row = Math.floor(idx / cols);
    const colInRow = idx % cols;
    // Serpentine layout so consecutive SOP steps connect cleanly across rows
    const col = row % 2 === 1 ? cols - 1 - colInRow : colInRow;
    posMap.set(name, {
      x: padX + col * colWidth,
      y: padY + row * rowHeight,
      idx,
    });
  });

  const maxCount = Math.max(1, ...edges.map((e) => e.caseCount));

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex flex-wrap items-center gap-4">
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block h-1 w-5 rounded" style={{ background: 'var(--blue-sop)' }} />
            <span>Allowed by SOP route</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block h-1 w-5 rounded" style={{ background: 'var(--danger)' }} />
            <span>Not in SOP (deviation / loop)</span>
          </span>
        </div>
        <span className="font-mono-data" style={{ color: 'var(--text-muted)' }}>
          Line width = frequency &bull; Label = case count
        </span>
      </div>

      <div
        className="overflow-x-auto rounded-xl p-2"
        style={{ background: 'var(--bg-canvas)', border: '1px solid var(--border-subtle)' }}
      >
        <svg viewBox={`0 0 ${svgW} ${svgH}`} className="w-full min-w-[640px] h-auto">
          <defs>
            <marker id="pm-arrow-blue" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse">
              <path d="M 0 1 L 10 5 L 0 9 z" fill="var(--blue-sop)" />
            </marker>
            <marker id="pm-arrow-red" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse">
              <path d="M 0 1 L 10 5 L 0 9 z" fill="var(--danger)" />
            </marker>
          </defs>

          {/* Edges */}
          {edges.map((edge, idx) => {
            const p1 = posMap.get(edge.source);
            const p2 = posMap.get(edge.target);
            if (!p1 || !p2) return null;

            const strokeColor = edge.allowedBySop ? 'var(--blue-sop)' : 'var(--danger)';
            const marker = edge.allowedBySop ? 'url(#pm-arrow-blue)' : 'url(#pm-arrow-red)';
            const width = 1.6 + (edge.caseCount / maxCount) * 4.2;

            let d = '';
            let labelX = (p1.x + p2.x) / 2;
            let labelY = (p1.y + p2.y) / 2 - 10;

            if (edge.source === edge.target) {
              // Self-loop above node
              d = `M ${p1.x - 22} ${p1.y - 24} C ${p1.x - 45} ${p1.y - 78}, ${p1.x + 45} ${p1.y - 78}, ${p1.x + 22} ${p1.y - 24}`;
              labelX = p1.x;
              labelY = p1.y - 68;
            } else {
              const dx = p2.x - p1.x;
              const dy = p2.y - p1.y;
              const dist = Math.hypot(dx, dy) || 1;
              const ux = dx / dist;
              const uy = dy / dist;
              const startX = p1.x + ux * 68;
              const startY = p1.y + uy * 26;
              const endX = p2.x - ux * 68;
              const endY = p2.y - uy * 26;

              // Curve non-SOP edges or backward hops to prevent overlapping lines
              const curveOffset = !edge.allowedBySop ? -42 : Math.abs(p2.idx - p1.idx) > 1 ? 36 : 0;
              const nx = -uy;
              const ny = ux;
              const cx = (startX + endX) / 2 + nx * curveOffset;
              const cy = (startY + endY) / 2 + ny * curveOffset;

              d = `M ${startX} ${startY} Q ${cx} ${cy} ${endX} ${endY}`;
              labelX = 0.25 * startX + 0.5 * cx + 0.25 * endX;
              labelY = 0.25 * startY + 0.5 * cy + 0.25 * endY - 6;
            }

            return (
              <g
                key={edge.id}
                className="cursor-pointer"
                onMouseEnter={() => setHoveredEdge(edge)}
                onMouseLeave={() => setHoveredEdge(null)}
              >
                <motion.path
                  d={d}
                  fill="none"
                  stroke={strokeColor}
                  strokeWidth={width}
                  strokeOpacity={hoveredEdge && hoveredEdge.id !== edge.id ? 0.35 : 0.88}
                  strokeDasharray={edge.allowedBySop ? undefined : '6 4'}
                  markerEnd={marker}
                  initial={prefersReduced ? false : { pathLength: 0, opacity: 0 }}
                  animate={{ pathLength: 1, opacity: 1 }}
                  transition={{ duration: prefersReduced ? 0 : 0.65, delay: prefersReduced ? 0 : idx * 0.04 }}
                />
                <rect
                  x={labelX - 13}
                  y={labelY - 11}
                  width="26"
                  height="16"
                  rx="6"
                  fill="var(--bg-surface)"
                  stroke={strokeColor}
                  strokeWidth="1"
                />
                <text
                  x={labelX}
                  y={labelY + 1}
                  textAnchor="middle"
                  fill="var(--text-primary)"
                  className="font-mono-data"
                  fontSize="10"
                  fontWeight="600"
                >
                  {edge.caseCount}
                </text>
              </g>
            );
          })}

          {/* Nodes */}
          {orderedNodes.map((name) => {
            const pos = posMap.get(name)!;
            const inStd = standardActivities.includes(name);
            return (
              <g key={name} transform={`translate(${pos.x - 74}, ${pos.y - 24})`}>
                <rect
                  width="148"
                  height="48"
                  rx="12"
                  fill="var(--bg-surface)"
                  stroke={inStd ? 'var(--teal-primary)' : 'var(--amber-accent)'}
                  strokeWidth="1.6"
                />
                <text
                  x="74"
                  y="28"
                  textAnchor="middle"
                  fill="var(--text-primary)"
                  fontSize="11.5"
                  fontWeight="600"
                >
                  {name.length > 19 ? `${name.slice(0, 17)}…` : name}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      {hoveredEdge && (
        <div
          className="rounded-xl px-3.5 py-2 text-xs font-mono-data flex flex-wrap items-center justify-between gap-2"
          style={{
            background: 'var(--bg-elevated)',
            border: '1px solid var(--border-subtle)',
          }}
        >
          <span>
            <strong>{hoveredEdge.source}</strong> &rarr; <strong>{hoveredEdge.target}</strong> (
            {hoveredEdge.allowedBySop ? 'SOP-allowed' : 'Not in SOP'})
          </span>
          <span style={{ color: 'var(--text-secondary)' }}>
            Cases ({hoveredEdge.caseCount}): {hoveredEdge.caseIds.join(', ')}
          </span>
        </div>
      )}
    </div>
  );
}
