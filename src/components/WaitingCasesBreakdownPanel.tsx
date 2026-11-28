import { useState } from 'react';
import { AlertTriangle, Clock, Hourglass, Info } from 'lucide-react';
import { deriveWaitingCasesBreakdown } from '../engine/waitingCasesBreakdown';
import type { PS03AnalysisResult } from '../engine/types';
import type { BackendBottleneckAnalysis } from '../types/processIntelligence';
import { NatureBadge } from './uiBits';

type CategoryTab = 'delayed' | 'cumulative' | 'incomplete';

interface WaitingCasesBreakdownPanelProps {
  analysis: PS03AnalysisResult;
  backendBottlenecks?: BackendBottleneckAnalysis | null;
}

export function WaitingCasesBreakdownPanel({
  analysis,
  backendBottlenecks,
}: WaitingCasesBreakdownPanelProps) {
  const [activeCategory, setActiveCategory] = useState<CategoryTab>('delayed');
  const breakdown = deriveWaitingCasesBreakdown(analysis, backendBottlenecks);
  const { waiting_cases_summary: summary } = breakdown;
  const threshold = summary.queue_delay_threshold_minutes;

  const activeRows =
    activeCategory === 'delayed'
      ? breakdown.delayed_cases
      : activeCategory === 'cumulative'
        ? breakdown.cumulative_wait_cases
        : breakdown.incomplete_waiting_cases;

  return (
    <div
      className="rounded-2xl p-5 space-y-4"
      style={{ background: 'var(--bg-surface)', border: '1px solid var(--border-subtle)' }}
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-xl font-semibold">
            Waiting &amp; Delay Classification Breakdown
          </h2>
          <p className="text-xs mt-0.5" style={{ color: 'var(--text-secondary)' }}>
            Threshold: <span className="font-mono-data font-semibold">{threshold}m</span> per step.
            Step-level violations, cumulative-wait-only cases, and incomplete cases (Policy P4) are strictly separated.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span
            className="rounded-full px-2.5 py-1 text-[11px] font-mono-data"
            style={{ background: 'var(--bg-elevated)', color: 'var(--text-muted)' }}
          >
            Source: {breakdown.source === 'backend' ? 'Backend Bottleneck API' : 'Client Engine Parity'}
          </span>
          <NatureBadge nature="Observed" />
        </div>
      </div>

      {/* waiting_cases_summary: 3 strictly separated categories + informational total waiting */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <button
          type="button"
          onClick={() => setActiveCategory('delayed')}
          className="text-left rounded-xl p-3.5 transition cursor-pointer"
          style={{
            background: activeCategory === 'delayed' ? 'var(--danger-soft)' : 'var(--bg-elevated)',
            border: `1px solid ${activeCategory === 'delayed' ? 'var(--danger)' : 'var(--border-subtle)'}`,
          }}
        >
          <div className="flex items-center justify-between text-xs font-mono-data" style={{ color: 'var(--danger)' }}>
            <span>1. Step Delays ≥ {threshold}m</span>
            <AlertTriangle className="h-3.5 w-3.5" />
          </div>
          <div className="font-display text-2xl font-bold mt-1">
            {summary.threshold_delayed_completed_cases}
          </div>
          <div className="text-[11px] mt-1" style={{ color: 'var(--text-secondary)' }}>
            Completed cases with ≥1 step wait ≥ {threshold}m (Queue Delay Violation)
          </div>
        </button>

        <button
          type="button"
          onClick={() => setActiveCategory('cumulative')}
          className="text-left rounded-xl p-3.5 transition cursor-pointer"
          style={{
            background: activeCategory === 'cumulative' ? 'var(--amber-soft, rgba(245,158,11,0.12))' : 'var(--bg-elevated)',
            border: `1px solid ${activeCategory === 'cumulative' ? 'var(--amber-accent)' : 'var(--border-subtle)'}`,
          }}
        >
          <div className="flex items-center justify-between text-xs font-mono-data" style={{ color: 'var(--amber-accent)' }}>
            <span>2. Cumulative Wait Only</span>
            <Clock className="h-3.5 w-3.5" />
          </div>
          <div className="font-display text-2xl font-bold mt-1">
            {summary.cumulative_wait_only_cases}
          </div>
          <div className="text-[11px] mt-1" style={{ color: 'var(--text-secondary)' }}>
            Completed, total wait ≥ {threshold}m but all steps &lt; {threshold}m (Not a step violation)
          </div>
        </button>

        <button
          type="button"
          onClick={() => setActiveCategory('incomplete')}
          className="text-left rounded-xl p-3.5 transition cursor-pointer"
          style={{
            background: activeCategory === 'incomplete' ? 'rgba(56, 189, 248, 0.12)' : 'var(--bg-elevated)',
            border: `1px solid ${activeCategory === 'incomplete' ? 'var(--teal-primary)' : 'var(--border-subtle)'}`,
          }}
        >
          <div className="flex items-center justify-between text-xs font-mono-data" style={{ color: 'var(--teal-primary)' }}>
            <span>3. Incomplete Waiting (P4)</span>
            <Hourglass className="h-3.5 w-3.5" />
          </div>
          <div className="font-display text-2xl font-bold mt-1">
            {summary.incomplete_waiting_cases}
          </div>
          <div className="text-[11px] mt-1" style={{ color: 'var(--text-secondary)' }}>
            In-progress cases with wait &gt; 0m (Never classified as completed violations)
          </div>
        </button>

        <div
          className="rounded-xl p-3.5"
          style={{
            background: 'var(--bg-elevated)',
            border: '1px solid var(--border-subtle)',
          }}
        >
          <div className="flex items-center justify-between text-xs font-mono-data" style={{ color: 'var(--text-muted)' }}>
            <span>All Cases With Wait &gt; 0m</span>
            <Info className="h-3.5 w-3.5" />
          </div>
          <div className="font-display text-2xl font-bold mt-1">
            {summary.total_waiting_cases}{' '}
            <span className="text-xs font-mono-data font-normal" style={{ color: 'var(--text-muted)' }}>
              / {summary.total_cases}
            </span>
          </div>
          <div className="text-[11px] mt-1" style={{ color: 'var(--text-secondary)' }}>
            Informational baseline only; categories 1–3 are never combined into one violation count.
          </div>
        </div>
      </div>

      {/* Category Table */}
      <div className="overflow-x-auto">
        <div className="flex items-center justify-between mb-2">
          <h3 className="text-sm font-semibold">
            {activeCategory === 'delayed' &&
              `delayed_cases — Completed cases with individual step wait ≥ ${threshold}m (${breakdown.delayed_cases.length})`}
            {activeCategory === 'cumulative' &&
              `cumulative_wait_cases — Completed cases with cumulative wait ≥ ${threshold}m and max step < ${threshold}m (${breakdown.cumulative_wait_cases.length})`}
            {activeCategory === 'incomplete' &&
              `incomplete_waiting_cases — Incomplete cases with waiting time, Policy P4 non-violations (${breakdown.incomplete_waiting_cases.length})`}
          </h3>
        </div>

        {activeRows.length === 0 ? (
          <div
            className="rounded-xl px-4 py-3 text-xs font-mono-data"
            style={{ background: 'var(--bg-elevated)', color: 'var(--text-muted)' }}
          >
            No cases in this category for the current dataset.
          </div>
        ) : (
          <table className="w-full text-left text-xs">
            <thead>
              <tr
                className="font-mono-data"
                style={{ color: 'var(--text-muted)', borderBottom: '1px solid var(--border-subtle)' }}
              >
                <th className="py-2 pr-3">Case ID</th>
                <th className="py-2 pr-3">Status</th>
                <th className="py-2 pr-3">Longest Wait Step</th>
                <th className="py-2 pr-3">Longest Wait</th>
                <th className="py-2 pr-3">Total Wait</th>
                <th className="py-2 pr-3">Elapsed</th>
                <th className="py-2">Classification Note</th>
              </tr>
            </thead>
            <tbody>
              {activeRows.map((row) => (
                <tr key={row.case_id} style={{ borderBottom: '1px solid var(--border-subtle)' }}>
                  <td className="py-2.5 pr-3 font-mono-data font-semibold">{row.case_id}</td>
                  <td className="py-2.5 pr-3 font-mono-data">{row.status}</td>
                  <td className="py-2.5 pr-3">{row.longest_wait_step || '-'}</td>
                  <td className="py-2.5 pr-3 font-mono-data font-semibold">
                    {row.longest_wait_minutes}m
                  </td>
                  <td className="py-2.5 pr-3 font-mono-data">{row.total_wait_minutes}m</td>
                  <td className="py-2.5 pr-3 font-mono-data">{row.elapsed_minutes}m</td>
                  <td className="py-2.5">
                    {activeCategory === 'delayed' && (
                      <span
                        className="rounded-full px-2 py-0.5 text-[11px] font-mono-data"
                        style={{ background: 'var(--danger-soft)', color: 'var(--danger)' }}
                      >
                        Step wait ≥ {threshold}m
                      </span>
                    )}
                    {activeCategory === 'cumulative' && (
                      <span
                        className="rounded-full px-2 py-0.5 text-[11px] font-mono-data"
                        style={{ background: 'var(--bg-elevated)', color: 'var(--amber-accent)' }}
                      >
                        Cumulative only (steps &lt; {threshold}m)
                      </span>
                    )}
                    {activeCategory === 'incomplete' && (
                      <span
                        className="rounded-full px-2 py-0.5 text-[11px] font-mono-data"
                        style={{ background: 'var(--bg-elevated)', color: 'var(--teal-primary)' }}
                      >
                        Policy P4: Not a violation
                        {row.exceeds_step_threshold ? ` (in-progress wait ≥ ${threshold}m)` : ''}
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
