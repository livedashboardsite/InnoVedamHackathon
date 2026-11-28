import type { PS03AnalysisResult } from './types';
import type {
  BackendBottleneckAnalysis,
  DelayedCaseRecord,
  WaitingCasesSummary,
} from '../types/processIntelligence';

export interface DerivedWaitingBreakdown {
  source: 'backend' | 'client';
  waiting_cases_summary: WaitingCasesSummary;
  delayed_cases: DelayedCaseRecord[];
  cumulative_wait_cases: DelayedCaseRecord[];
  incomplete_waiting_cases: DelayedCaseRecord[];
}

export function deriveWaitingCasesBreakdown(
  analysis: PS03AnalysisResult,
  backendBottlenecks?: BackendBottleneckAnalysis | null,
  thresholdMinutes = 120
): DerivedWaitingBreakdown {
  if (
    backendBottlenecks &&
    backendBottlenecks.waiting_cases_summary &&
    Array.isArray(backendBottlenecks.delayed_cases) &&
    Array.isArray(backendBottlenecks.cumulative_wait_cases) &&
    Array.isArray(backendBottlenecks.incomplete_waiting_cases)
  ) {
    return {
      source: 'backend',
      waiting_cases_summary: backendBottlenecks.waiting_cases_summary,
      delayed_cases: backendBottlenecks.delayed_cases,
      cumulative_wait_cases: backendBottlenecks.cumulative_wait_cases,
      incomplete_waiting_cases: backendBottlenecks.incomplete_waiting_cases,
    };
  }

  const threshold = thresholdMinutes;
  const delayed_cases: DelayedCaseRecord[] = [];
  const cumulative_wait_cases: DelayedCaseRecord[] = [];
  const incomplete_waiting_cases: DelayedCaseRecord[] = [];
  let totalWaitingCases = 0;

  for (const c of analysis.cases) {
    if (c.totalWaitMinutes > 0) {
      totalWaitingCases += 1;
    }

    const base: DelayedCaseRecord = {
      case_id: c.case_id,
      status: c.status,
      is_incomplete: c.isIncomplete,
      longest_wait_step: c.longestWaitStep,
      longest_wait_minutes: c.longestWaitMinutes,
      total_wait_minutes: c.totalWaitMinutes,
      elapsed_minutes: c.totalElapsedMinutes,
    };

    if (c.isIncomplete) {
      // Policy P4: Incomplete cases are never classified as completed violations.
      if (c.totalWaitMinutes > 0) {
        incomplete_waiting_cases.push({
          ...base,
          exceeds_step_threshold: c.longestWaitMinutes >= threshold,
          classified_as_violation: false,
        });
      }
    } else if (c.longestWaitMinutes >= threshold) {
      delayed_cases.push({
        ...base,
        delay_basis: 'step_wait >= threshold',
      });
    } else if (c.totalWaitMinutes >= threshold) {
      cumulative_wait_cases.push({
        ...base,
        delay_basis: 'cumulative_wait >= threshold (all individual steps < threshold)',
      });
    }
  }

  delayed_cases.sort((a, b) => b.longest_wait_minutes - a.longest_wait_minutes);
  cumulative_wait_cases.sort((a, b) => b.total_wait_minutes - a.total_wait_minutes);
  incomplete_waiting_cases.sort((a, b) => b.longest_wait_minutes - a.longest_wait_minutes);

  return {
    source: 'client',
    waiting_cases_summary: {
      queue_delay_threshold_minutes: threshold,
      total_cases: analysis.cases.length,
      total_waiting_cases: totalWaitingCases,
      threshold_delayed_completed_cases: delayed_cases.length,
      cumulative_wait_only_cases: cumulative_wait_cases.length,
      incomplete_waiting_cases: incomplete_waiting_cases.length,
    },
    delayed_cases,
    cumulative_wait_cases,
    incomplete_waiting_cases,
  };
}
