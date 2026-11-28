import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Sliders,
  Sparkles,
  UserCheck,
} from 'lucide-react';
import { computeBackendWhatIfProjection } from '../engine/processOptimization';
import type { ProcessOptimizationResult } from '../types/processIntelligence';
import { NatureBadge } from './uiBits';

interface ProcessOptimizationPanelProps {
  optimization: ProcessOptimizationResult;
}

export function ProcessOptimizationPanel({
  optimization,
}: ProcessOptimizationPanelProps) {
  const [selectedActivity, setSelectedActivity] = useState<string>(
    optimization.simulation_catalog[0]?.activity ?? ''
  );
  const [reductionPct, setReductionPct] = useState<number>(40);

  const activeActivity = optimization.simulation_catalog.some(
    (s) => s.activity === selectedActivity
  )
    ? selectedActivity
    : optimization.simulation_catalog[0]?.activity ?? '';

  const projection = useMemo(
    () =>
      activeActivity
        ? computeBackendWhatIfProjection(optimization, activeActivity, reductionPct)
        : null,
    [optimization, activeActivity, reductionPct]
  );

  return (
    <div
      className="rounded-2xl p-5 space-y-5"
      style={{ background: 'var(--bg-surface)', border: '1px solid var(--border-subtle)' }}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Sparkles className="h-4 w-4" style={{ color: 'var(--teal-primary)' }} />
          <div>
            <h2 className="font-display text-xl font-semibold">
              Evidence-Based Process Optimization &amp; What-If Simulation
            </h2>
            <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
              Observed optimization opportunities, governed recommendations, and non-destructive What-If projections.
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <NatureBadge nature="Observed" />
          <NatureBadge nature="Assumption" />
        </div>
      </div>

      {/* Interactive What-If Simulator */}
      {projection && (
        <div
          className="rounded-xl p-4 space-y-4"
          style={{ background: 'var(--bg-elevated)', border: '1px solid var(--border-subtle)' }}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-sm font-semibold">
              <Sliders className="h-4 w-4" style={{ color: 'var(--teal-primary)' }} />
              Interactive Wait-Reduction Simulator
            </div>
            <span
              className="rounded-full px-2.5 py-0.5 text-[11px] font-mono-data"
              style={{ background: 'rgba(245, 158, 11, 0.14)', color: 'var(--amber-accent)' }}
            >
              SIMULATED PROJECTION (Original logs unchanged)
            </span>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="backend-whatif-act"
                className="block text-xs font-mono-data mb-1"
                style={{ color: 'var(--text-muted)' }}
              >
                Target Activity
              </label>
              <select
                id="backend-whatif-act"
                value={activeActivity}
                onChange={(e) => setSelectedActivity(e.target.value)}
                className="w-full rounded-xl px-3 py-2 text-sm"
                style={{
                  background: 'var(--bg-canvas)',
                  color: 'var(--text-primary)',
                  border: '1px solid var(--border-strong)',
                }}
              >
                {optimization.simulation_catalog.map((item) => (
                  <option key={item.activity} value={item.activity}>
                    {item.activity} ({item.observed_total_wait_minutes}m observed wait)
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="backend-whatif-pct"
                className="block text-xs font-mono-data mb-1"
                style={{ color: 'var(--text-muted)' }}
              >
                Waiting-Time Reduction: <strong>{reductionPct}%</strong>
              </label>
              <input
                id="backend-whatif-pct"
                type="range"
                min={0}
                max={100}
                step={5}
                value={reductionPct}
                onChange={(e) => setReductionPct(Number(e.target.value))}
                className="w-full accent-[#1951fc] mt-2 cursor-pointer"
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-xl p-3" style={{ background: 'var(--bg-canvas)' }}>
              <div className="text-[11px] font-mono-data" style={{ color: 'var(--text-muted)' }}>
                Observed Baseline Avg Cycle
              </div>
              <div className="font-display text-2xl font-bold mt-1">
                {projection.baseline_avg_cycle_minutes}m
              </div>
              <div className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>
                Observed ({projection.total_cases_evaluated} completed cases)
              </div>
            </div>

            <div className="rounded-xl p-3" style={{ background: 'var(--bg-canvas)' }}>
              <div className="text-[11px] font-mono-data" style={{ color: 'var(--teal-primary)' }}>
                Projected Avg Cycle (Simulated)
              </div>
              <div className="font-display text-2xl font-bold mt-1" style={{ color: 'var(--teal-primary)' }}>
                {projection.projected_avg_cycle_minutes}m
              </div>
              <div className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>
                Saved/case (all): {projection.estimated_minutes_saved_per_case_all}m
              </div>
            </div>

            <div className="rounded-xl p-3" style={{ background: 'var(--bg-canvas)' }}>
              <div className="text-[11px] font-mono-data" style={{ color: 'var(--emerald)' }}>
                Total Est. Savings (Simulated)
              </div>
              <div className="font-display text-2xl font-bold mt-1" style={{ color: 'var(--emerald)' }}>
                {projection.total_estimated_minutes_saved}m
              </div>
              <div className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>
                {projection.estimated_minutes_saved_per_affected_case}m / affected case
              </div>
            </div>

            <div className="rounded-xl p-3" style={{ background: 'var(--bg-canvas)' }}>
              <div className="text-[11px] font-mono-data" style={{ color: 'var(--text-muted)' }}>
                Affected Cases
              </div>
              <div className="font-display text-2xl font-bold mt-1">
                {projection.affected_case_count}
              </div>
              <div className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>
                {projection.has_sufficient_timing_evidence
                  ? 'Sufficient timing evidence'
                  : 'Zero wait / insufficient evidence'}
              </div>
            </div>
          </div>

          <div className="text-xs space-y-1" style={{ color: 'var(--text-muted)' }}>
            <div>
              <strong>Observed Basis:</strong> {projection.note}
            </div>
            <div>
              <strong>Assumptions:</strong> {projection.assumptions.join(' ')}
            </div>
          </div>
        </div>
      )}

      {/* Optimization Opportunities & Recommendations */}
      <div className="grid gap-5 lg:grid-cols-2">
        <div className="space-y-2.5">
          <h3 className="font-display text-lg font-semibold">
            Optimization Opportunities ({optimization.opportunities.length})
          </h3>
          {optimization.opportunities.length === 0 ? (
            <div className="rounded-xl p-3 text-xs font-mono-data" style={{ background: 'var(--bg-elevated)', color: 'var(--text-muted)' }}>
              No optimization opportunities flagged for this dataset.
            </div>
          ) : (
            optimization.opportunities.map((opp) => (
              <div
                key={opp.opportunity_id}
                className="rounded-xl p-3.5 space-y-1 text-xs"
                style={{ background: 'var(--bg-elevated)', border: '1px solid var(--border-subtle)' }}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono-data font-semibold" style={{ color: 'var(--teal-primary)' }}>
                    {opp.opportunity_id} &bull; {opp.category}
                  </span>
                  <span className="font-mono-data">{opp.affected_case_count} case(s)</span>
                </div>
                <div className="font-semibold text-sm">{opp.title}</div>
                <div style={{ color: 'var(--text-secondary)' }}>{opp.observed_evidence}</div>
              </div>
            ))
          )}
        </div>

        <div className="space-y-2.5">
          <h3 className="font-display text-lg font-semibold">
            Governed Recommendations ({optimization.recommendations.length})
          </h3>
          {optimization.recommendations.length === 0 ? (
            <div className="rounded-xl p-3 text-xs font-mono-data" style={{ background: 'var(--bg-elevated)', color: 'var(--text-muted)' }}>
              No recommendations generated.
            </div>
          ) : (
            optimization.recommendations.map((rec) => (
              <div
                key={rec.recommendation_id}
                className="rounded-xl p-3.5 space-y-1.5 text-xs"
                style={{ background: 'var(--bg-elevated)', border: '1px solid var(--border-subtle)' }}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-mono-data font-semibold" style={{ color: 'var(--teal-primary)' }}>
                    {rec.recommendation_id}
                  </span>
                  <div className="flex items-center gap-1.5">
                    {rec.estimated_time_savings_minutes !== null && (
                      <span
                        className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-mono-data"
                        style={{ background: 'var(--emerald-soft)', color: 'var(--emerald)' }}
                      >
                        <CheckCircle2 className="h-3 w-3" />
                        Est. ~{rec.estimated_time_savings_minutes}m
                      </span>
                    )}
                    {rec.human_approval_required && (
                      <span
                        className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-mono-data"
                        style={{ background: 'rgba(245, 158, 11, 0.14)', color: 'var(--amber-accent)' }}
                      >
                        <UserCheck className="h-3 w-3" />
                        Human Approval
                      </span>
                    )}
                  </div>
                </div>
                <div className="font-semibold text-sm">{rec.proposed_improvement}</div>
                <div style={{ color: 'var(--text-secondary)' }}>
                  <strong>Problem:</strong> {rec.current_process_problem}
                </div>
                <div style={{ color: 'var(--text-secondary)' }}>
                  <strong>Benefit:</strong> {rec.expected_benefit}
                </div>
                <div style={{ color: 'var(--text-muted)' }}>
                  <AlertTriangle className="inline h-3 w-3 mr-1" style={{ color: 'var(--amber-accent)' }} />
                  {rec.assumptions_and_limitations[0]}
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
