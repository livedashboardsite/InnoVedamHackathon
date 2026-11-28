import { describe, expect, it } from 'vitest';
import { filterOperationalFindings } from '../components/OperationalIntelligencePanel';
import type { OperationalFinding } from '../types/processIntelligence';

const FINDINGS: OperationalFinding[] = [
  {
    finding_id: 'OI-01',
    title: 'Missing Mandatory SOP Control',
    category: 'missing_control',
    classification: 'Potentially harmful deviation',
    severity: 'High',
    affected_activity: 'Approve',
    affected_case_count: 1,
    affected_case_ids: ['C-MISS'],
    supporting_event_evidence: [],
    relevant_timestamps: ['2026-01-01T09:00:00'],
    observed_metrics: { missing_control_case_count: 1 },
    sop_rule_or_policy: 'Mandatory Control',
    recommended_action: 'Enforce gate check',
    root_cause_analysis: {
      observed_facts: ['1 completed case skipped Approve.'],
      possible_contributing_factors: ['Manual handoff'],
      hypotheses_requiring_investigation: ['Verify exception rules'],
    },
  },
  {
    finding_id: 'OI-02',
    title: 'Repeated Activity (P5)',
    category: 'repeated_activity',
    classification: 'Requires investigation (P5)',
    severity: 'Medium',
    affected_activity: 'Approve',
    affected_case_count: 1,
    affected_case_ids: ['C-REPEAT'],
    supporting_event_evidence: [],
    relevant_timestamps: ['2026-01-01T10:10:00'],
    observed_metrics: { repeated_cases_count: 1 },
    sop_rule_or_policy: 'Policy P5',
    recommended_action: 'Audit repeated approvals',
    root_cause_analysis: {
      observed_facts: ['Approve ran twice in C-REPEAT.'],
      possible_contributing_factors: ['Re-submission'],
      hypotheses_requiring_investigation: ['Check compliance re-verification'],
    },
  },
  {
    finding_id: 'OI-03',
    title: 'Incomplete Cases (P4)',
    category: 'incomplete_cases',
    classification: 'Incomplete (P4)',
    severity: 'Info',
    affected_activity: 'In-Progress Cases',
    affected_case_count: 1,
    affected_case_ids: ['C-INPROG'],
    supporting_event_evidence: [],
    relevant_timestamps: ['2026-01-01T13:00:00'],
    observed_metrics: { incomplete_case_count: 1 },
    sop_rule_or_policy: 'Policy P4',
    recommended_action: 'Monitor SLA aging',
    root_cause_analysis: {
      observed_facts: ['1 case in progress.'],
      possible_contributing_factors: ['Ongoing work'],
      hypotheses_requiring_investigation: ['Monitor upon completion'],
    },
  },
];

describe('OperationalIntelligencePanel helpers', () => {
  it('filters findings by severity while preserving A/B/C RCA and case IDs', () => {
    expect(filterOperationalFindings(FINDINGS, 'ALL')).toHaveLength(3);
    const high = filterOperationalFindings(FINDINGS, 'High');
    expect(high).toHaveLength(1);
    expect(high[0].affected_case_ids).toEqual(['C-MISS']);
    expect(high[0].root_cause_analysis.hypotheses_requiring_investigation.length).toBeGreaterThan(0);

    const med = filterOperationalFindings(FINDINGS, 'Medium');
    expect(med[0].classification).toBe('Requires investigation (P5)');

    const info = filterOperationalFindings(FINDINGS, 'Info');
    expect(info[0].classification).toBe('Incomplete (P4)');
  });
});
