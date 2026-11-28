import { describe, expect, it } from 'vitest';
import { filterFindingsByClassification } from '../components/SopComparisonPanel';
import type { SopComparisonFinding } from '../types/processIntelligence';

const SAMPLE_FINDINGS: SopComparisonFinding[] = [
  {
    finding_id: 'F-1',
    classification: 'Standard compliant',
    comparison_basis: 'Documented standard SOP',
    is_violation: false,
    needs_investigation: false,
    expected_sop_sequence: ['Submit', 'Review', 'Approve', 'Close'],
    observed_sequence: ['Submit', 'Review', 'Approve', 'Close'],
    missing_activities: [],
    repeated_activities: [],
    out_of_order_activities: [],
    unexpected_activities: [],
    affected_case_ids: ['C-STD'],
    route_authorizations: ['Standard'],
    case_count: 1,
    case_evidence: [
      {
        case_id: 'C-STD',
        status: 'Completed',
        route_authorization: 'Standard',
        elapsed_minutes: 45,
        total_wait_minutes: 15,
        events: [
          {
            activity: 'Submit',
            step_instance: 's1',
            actor: 'Alice',
            department: 'Ops',
            lifecycle: 'complete',
            start_timestamp: '2026-01-01T08:05:00',
            complete_timestamp: '2026-01-01T08:10:00',
            wait_minutes: 5,
            processing_minutes: 5,
          },
        ],
      },
    ],
  },
  {
    finding_id: 'F-2',
    classification: 'Authorized alternative (P3)',
    comparison_basis: 'Authorized alternative route (Policy P3)',
    is_violation: false,
    needs_investigation: false,
    expected_sop_sequence: ['Submit', 'FastTrack', 'Close'],
    observed_sequence: ['Submit', 'FastTrack', 'Close'],
    missing_activities: [],
    repeated_activities: [],
    out_of_order_activities: [],
    unexpected_activities: [],
    affected_case_ids: ['C-ALT-OK'],
    route_authorizations: ['Approved'],
    case_count: 1,
    case_evidence: [],
  },
  {
    finding_id: 'F-3',
    classification: 'Potentially harmful deviation',
    comparison_basis: 'Documented standard SOP',
    is_violation: true,
    needs_investigation: false,
    expected_sop_sequence: ['Submit', 'Review', 'Approve', 'Close'],
    observed_sequence: ['Submit', 'Review', 'Close'],
    missing_activities: ['Approve'],
    repeated_activities: [],
    out_of_order_activities: [],
    unexpected_activities: [],
    affected_case_ids: ['C-MISS'],
    route_authorizations: ['Standard'],
    case_count: 1,
    case_evidence: [],
  },
  {
    finding_id: 'F-4',
    classification: 'Requires investigation (P5)',
    comparison_basis: 'Documented standard SOP',
    is_violation: false,
    needs_investigation: true,
    expected_sop_sequence: ['Submit', 'Review', 'Approve', 'Close'],
    observed_sequence: ['Submit', 'Review', 'Review', 'Approve', 'Close'],
    missing_activities: [],
    repeated_activities: [{ activity: 'Review', count: 2, extra_repetitions: 1 }],
    out_of_order_activities: [],
    unexpected_activities: [],
    affected_case_ids: ['C-REPEAT'],
    route_authorizations: ['Standard'],
    case_count: 1,
    case_evidence: [],
  },
  {
    finding_id: 'F-5',
    classification: 'Incomplete (P4)',
    comparison_basis: 'Documented standard SOP',
    is_violation: false,
    needs_investigation: false,
    expected_sop_sequence: ['Submit', 'Review', 'Approve', 'Close'],
    observed_sequence: ['Submit'],
    missing_activities: ['Review', 'Approve', 'Close'],
    repeated_activities: [],
    out_of_order_activities: [],
    unexpected_activities: [],
    affected_case_ids: ['C-INPROG'],
    route_authorizations: ['Standard'],
    case_count: 1,
    case_evidence: [],
  },
];

describe('SopComparisonPanel filtering & evidence structure', () => {
  it('filters findings across all 5 classifications and preserves affected case IDs', () => {
    expect(filterFindingsByClassification(SAMPLE_FINDINGS, 'ALL')).toHaveLength(5);
    expect(
      filterFindingsByClassification(SAMPLE_FINDINGS, 'Standard compliant')[0].affected_case_ids
    ).toEqual(['C-STD']);
    expect(
      filterFindingsByClassification(SAMPLE_FINDINGS, 'Authorized alternative (P3)')[0]
        .affected_case_ids
    ).toEqual(['C-ALT-OK']);
    expect(
      filterFindingsByClassification(SAMPLE_FINDINGS, 'Potentially harmful deviation')[0]
        .missing_activities
    ).toEqual(['Approve']);
    expect(
      filterFindingsByClassification(SAMPLE_FINDINGS, 'Requires investigation (P5)')[0]
        .is_violation
    ).toBe(false);
    expect(
      filterFindingsByClassification(SAMPLE_FINDINGS, 'Incomplete (P4)')[0].is_violation
    ).toBe(false);
  });
});
