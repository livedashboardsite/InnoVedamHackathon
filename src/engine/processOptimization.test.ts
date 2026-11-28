import { describe, expect, it } from 'vitest';
import { computeBackendWhatIfProjection } from './processOptimization';
import type { ProcessOptimizationResult } from '../types/processIntelligence';

const OPT: ProcessOptimizationResult = {
  summary: {
    total_opportunities: 2,
    total_recommendations: 1,
    baseline_completed_avg_cycle_minutes: 120,
    completed_cases_evaluated: 4,
    incomplete_cases_excluded: 1,
  },
  opportunities: [],
  recommendations: [],
  simulation_catalog: [
    {
      activity: 'Approve',
      reduction_pct: 40,
      is_simulated: true,
      has_sufficient_timing_evidence: true,
      affected_case_count: 2,
      total_cases_evaluated: 4,
      incomplete_cases_excluded: 1,
      baseline_avg_cycle_minutes: 120,
      projected_avg_cycle_minutes: 100,
      estimated_minutes_saved_per_affected_case: 40,
      estimated_minutes_saved_per_case_all: 20,
      total_estimated_minutes_saved: 80,
      observed_total_wait_minutes: 200,
      assumptions: ['Assumes downstream bottlenecks remain unchanged.'],
      note: 'Observed 200m total wait.',
    },
    {
      activity: 'Close',
      reduction_pct: 40,
      is_simulated: true,
      has_sufficient_timing_evidence: false,
      affected_case_count: 0,
      total_cases_evaluated: 4,
      incomplete_cases_excluded: 1,
      baseline_avg_cycle_minutes: 120,
      projected_avg_cycle_minutes: 120,
      estimated_minutes_saved_per_affected_case: 0,
      estimated_minutes_saved_per_case_all: 0,
      total_estimated_minutes_saved: 0,
      observed_total_wait_minutes: 0,
      assumptions: ['Assumes downstream bottlenecks remain unchanged.'],
      note: 'Zero waiting time observed.',
    },
  ],
  safeguards: {
    assumptions: ['Assumes downstream bottlenecks remain unchanged.'],
    no_control_bypass: 'Never bypass mandatory controls.',
    p3_authorized_only: 'Approved only.',
  },
};

describe('computeBackendWhatIfProjection', () => {
  it('computes projections across reduction percentages without mutating baseline', () => {
    const p0 = computeBackendWhatIfProjection(OPT, 'Approve', 0);
    const p50 = computeBackendWhatIfProjection(OPT, 'Approve', 50);
    const p100 = computeBackendWhatIfProjection(OPT, 'Approve', 100);

    expect(p0.total_estimated_minutes_saved).toBe(0);
    expect(p0.projected_avg_cycle_minutes).toBe(120);

    expect(p50.total_estimated_minutes_saved).toBe(100);
    expect(p50.estimated_minutes_saved_per_affected_case).toBe(50);
    expect(p50.estimated_minutes_saved_per_case_all).toBe(25);
    expect(p50.projected_avg_cycle_minutes).toBe(95);
    expect(p50.is_simulated).toBe(true);
    expect(p50.assumptions.length).toBeGreaterThan(0);

    expect(p100.total_estimated_minutes_saved).toBe(200);
    expect(p100.projected_avg_cycle_minutes).toBe(70);
  });

  it('handles zero wait and missing activity timing evidence gracefully', () => {
    const zero = computeBackendWhatIfProjection(OPT, 'Close', 50);
    expect(zero.has_sufficient_timing_evidence).toBe(false);
    expect(zero.total_estimated_minutes_saved).toBe(0);

    const missing = computeBackendWhatIfProjection(OPT, 'Unknown', 50);
    expect(missing.has_sufficient_timing_evidence).toBe(false);
    expect(missing.projected_avg_cycle_minutes).toBe(120);
  });
});
