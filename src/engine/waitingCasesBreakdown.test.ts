import { describe, expect, it } from 'vitest';
import { deriveWaitingCasesBreakdown } from './waitingCasesBreakdown';
import type { PS03AnalysisResult, ReconstructedCase } from './types';
import type { BackendBottleneckAnalysis } from '../types/processIntelligence';

function makeCase(overrides: Partial<ReconstructedCase>): ReconstructedCase {
  return {
    case_id: 'C-1',
    priority: 'Normal',
    complexity: 'Low',
    channel: 'Portal',
    site: 'HQ',
    opened_at_iso: '2026-01-01T08:00:00Z',
    status: 'Completed',
    route_authorization: 'Standard',
    steps: [],
    orderedPath: ['Step A'],
    totalElapsedMinutes: 100,
    totalWaitMinutes: 30,
    totalWorkMinutes: 10,
    longestWaitStep: 'Step A',
    longestWaitMinutes: 30,
    tags: ['Standard'],
    primaryClassification: 'Standard',
    isIncomplete: false,
    pendingSteps: [],
    nextUp: null,
    ...overrides,
  };
}

function makeAnalysis(cases: ReconstructedCase[]): PS03AnalysisResult {
  return {
    departmentKey: 'procure',
    fileName: 'test.xlsx',
    sopRoutes: {},
    standardActivities: [],
    requiredControls: [],
    cases,
    completedCaseCount: cases.filter((c) => !c.isIncomplete).length,
    incompleteCaseCount: cases.filter((c) => c.isIncomplete).length,
    standardAvgMinutes: 100,
    overallAvgElapsedMinutes: 100,
    deviations: [],
    activityBottlenecks: [],
    departmentBottlenecks: [],
    actorBottlenecks: [],
    processNodes: [],
    processEdges: [],
    dominantObservedPath: ['Step A'],
    variantCount: 1,
    variants: [],
    policyThresholds: { queueDelayMinutes: 120, deviationRatePct: 5 },
    avgCompletedElapsedMinutes: 100,
    avgCompletedWaitMinutes: 50,
    avgCompletedWorkMinutes: 10,
  } as unknown as PS03AnalysisResult;
}

describe('deriveWaitingCasesBreakdown', () => {
  it('strictly separates step delays, cumulative-only waits, and incomplete cases', () => {
    const analysis = makeAnalysis([
      // 34m single wait -> waiting only, not delayed
      makeCase({ case_id: 'C-34', longestWaitMinutes: 34, totalWaitMinutes: 34 }),
      // 34m max step wait, 136m cumulative -> cumulative_wait_cases only
      makeCase({ case_id: 'C-34-MULTI', longestWaitMinutes: 34, totalWaitMinutes: 136 }),
      // Exact 120m step wait -> delayed_cases
      makeCase({ case_id: 'C-120', longestWaitMinutes: 120, totalWaitMinutes: 120 }),
      // >120m step wait -> delayed_cases
      makeCase({ case_id: 'C-150', longestWaitMinutes: 150, totalWaitMinutes: 150 }),
      // In Progress with >120m wait -> incomplete_waiting_cases (Policy P4 non-violation)
      makeCase({
        case_id: 'C-INPROG',
        status: 'In Progress',
        isIncomplete: true,
        longestWaitMinutes: 180,
        totalWaitMinutes: 180,
      }),
    ]);

    const res = deriveWaitingCasesBreakdown(analysis, null, 120);

    expect(res.source).toBe('client');
    expect(res.delayed_cases.map((d) => d.case_id)).toEqual(['C-150', 'C-120']);
    expect(res.cumulative_wait_cases.map((d) => d.case_id)).toEqual(['C-34-MULTI']);
    expect(res.incomplete_waiting_cases.map((d) => d.case_id)).toEqual(['C-INPROG']);
    expect(res.incomplete_waiting_cases[0].classified_as_violation).toBe(false);
    expect(res.incomplete_waiting_cases[0].exceeds_step_threshold).toBe(true);

    expect(res.waiting_cases_summary).toEqual({
      queue_delay_threshold_minutes: 120,
      total_cases: 5,
      total_waiting_cases: 5,
      threshold_delayed_completed_cases: 2,
      cumulative_wait_only_cases: 1,
      incomplete_waiting_cases: 1,
    });
  });

  it('prefers backend bottleneck_analysis fields verbatim when present', () => {
    const analysis = makeAnalysis([]);
    const backend: BackendBottleneckAnalysis = {
      waiting_cases_summary: {
        queue_delay_threshold_minutes: 120,
        total_cases: 10,
        total_waiting_cases: 8,
        threshold_delayed_completed_cases: 3,
        cumulative_wait_only_cases: 2,
        incomplete_waiting_cases: 1,
      },
      delayed_cases: [
        {
          case_id: 'B-1',
          status: 'Completed',
          is_incomplete: false,
          longest_wait_step: 'Approval',
          longest_wait_minutes: 145,
          total_wait_minutes: 160,
          elapsed_minutes: 200,
        },
      ],
      cumulative_wait_cases: [],
      incomplete_waiting_cases: [],
    };

    const res = deriveWaitingCasesBreakdown(analysis, backend);
    expect(res.source).toBe('backend');
    expect(res.waiting_cases_summary.threshold_delayed_completed_cases).toBe(3);
    expect(res.waiting_cases_summary.cumulative_wait_only_cases).toBe(2);
    expect(res.waiting_cases_summary.incomplete_waiting_cases).toBe(1);
    expect(res.delayed_cases.map((d) => d.case_id)).toEqual(['B-1']);
  });
});
