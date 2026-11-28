import type {
  ProcessOptimizationResult,
  SimulationCatalogItem,
} from '../types/processIntelligence';

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

export function computeBackendWhatIfProjection(
  optimization: ProcessOptimizationResult,
  activity: string,
  reductionPct: number
): SimulationCatalogItem {
  const clampedPct = Math.max(0, Math.min(100, reductionPct));
  const entry = optimization.simulation_catalog.find(
    (item) => item.activity === activity
  );

  if (!entry) {
    return {
      activity,
      reduction_pct: clampedPct,
      is_simulated: true,
      has_sufficient_timing_evidence: false,
      affected_case_count: 0,
      total_cases_evaluated: optimization.summary.completed_cases_evaluated,
      incomplete_cases_excluded: optimization.summary.incomplete_cases_excluded,
      baseline_avg_cycle_minutes: optimization.summary.baseline_completed_avg_cycle_minutes,
      projected_avg_cycle_minutes: optimization.summary.baseline_completed_avg_cycle_minutes,
      estimated_minutes_saved_per_affected_case: 0,
      estimated_minutes_saved_per_case_all: 0,
      total_estimated_minutes_saved: 0,
      observed_total_wait_minutes: 0,
      assumptions: optimization.safeguards.assumptions,
      note: `Insufficient timing evidence for '${activity}'.`,
    };
  }

  const totalSaved = round2(entry.observed_total_wait_minutes * (clampedPct / 100));
  const savedPerAffected =
    entry.affected_case_count > 0
      ? round2(totalSaved / entry.affected_case_count)
      : 0;
  const savedPerAll =
    entry.total_cases_evaluated > 0
      ? round2(totalSaved / entry.total_cases_evaluated)
      : 0;
  const projected = round2(Math.max(0, entry.baseline_avg_cycle_minutes - savedPerAll));

  return {
    ...entry,
    reduction_pct: clampedPct,
    is_simulated: true,
    total_estimated_minutes_saved: totalSaved,
    estimated_minutes_saved_per_affected_case: savedPerAffected,
    estimated_minutes_saved_per_case_all: savedPerAll,
    projected_avg_cycle_minutes: projected,
  };
}
