import { describe, expect, it } from 'vitest';
import * as XLSX from 'xlsx';
import { analyzePS03Workbook, simulateWaitReduction } from './ps03Engine';
import { detectDepartmentFromName, parseWorkbookBuffer } from './workbookParser';
import type { PS03WorkbookData } from './types';

function makeBaseWorkbook(): PS03WorkbookData {
  const sop = [
    { route: 'Standard', sequence: 1, activity: 'Submit', control: 'Optional' },
    { route: 'Standard', sequence: 2, activity: 'Manager Approval', control: 'Required' },
    { route: 'Standard', sequence: 3, activity: 'Security Check', control: 'Required' },
    { route: 'Standard', sequence: 4, activity: 'Provision', control: 'Optional' },
    { route: 'FastTrack', sequence: 1, activity: 'Submit', control: 'Optional' },
    { route: 'FastTrack', sequence: 2, activity: 'Security Check', control: 'Required' },
    { route: 'FastTrack', sequence: 3, activity: 'Provision', control: 'Optional' },
  ];

  const baseOpened = Date.parse('2026-10-01T09:00:00Z');
  const min = 60000;

  return {
    departmentKey: 'onboarding',
    fileName: 'onboard_test.xlsx',
    employees: [
      { actor_id: 'A1', department: 'HR', role: 'Coordinator', site: 'HQ' },
      { actor_id: 'A2', department: 'IT', role: 'Engineer', site: 'HQ' },
    ],
    policies: [{ policy_id: 'P1', description: 'Pair Start/Complete' }],
    warnings: [],
    sop,
    cases: [
      {
        case_id: 'C-STD',
        priority: 'Medium',
        complexity: 'Normal',
        opened_at: baseOpened,
        opened_at_iso: new Date(baseOpened).toISOString(),
        status: 'Completed',
        route_authorization: 'Standard',
        channel: 'Portal',
        site: 'HQ',
      },
      {
        case_id: 'C-FAST-OK',
        priority: 'Low',
        complexity: 'Low',
        opened_at: baseOpened,
        opened_at_iso: new Date(baseOpened).toISOString(),
        status: 'Completed',
        route_authorization: 'Approved',
        channel: 'Portal',
        site: 'HQ',
      },
      {
        case_id: 'C-FAST-UNAUTH',
        priority: 'Low',
        complexity: 'Low',
        opened_at: baseOpened,
        opened_at_iso: new Date(baseOpened).toISOString(),
        status: 'Completed',
        route_authorization: 'None',
        channel: 'Portal',
        site: 'HQ',
      },
      {
        case_id: 'C-REPEAT',
        priority: 'High',
        complexity: 'High',
        opened_at: baseOpened,
        opened_at_iso: new Date(baseOpened).toISOString(),
        status: 'Completed',
        route_authorization: 'Standard',
        channel: 'Email',
        site: 'HQ',
      },
      {
        case_id: 'C-MISSING',
        priority: 'High',
        complexity: 'Normal',
        opened_at: baseOpened,
        opened_at_iso: new Date(baseOpened).toISOString(),
        status: 'Completed',
        route_authorization: 'Standard',
        channel: 'Email',
        site: 'HQ',
      },
      {
        case_id: 'C-INCOMPLETE',
        priority: 'Medium',
        complexity: 'Normal',
        opened_at: baseOpened,
        opened_at_iso: new Date(baseOpened).toISOString(),
        status: 'In Progress',
        route_authorization: 'Standard',
        channel: 'Portal',
        site: 'HQ',
      },
    ],
    // Deliberately shuffled Event_Log rows
    events: [
      // C-STD (total 100m: wait 10+10+10+10=40, work 15+15+15+15=60)
      { event_id: 'e4', case_id: 'C-STD', activity: 'Provision', lifecycle: 'Complete', timestamp: baseOpened + 100 * min, timestamp_iso: '', actor_id: 'A2', department: 'IT', system: 'IAM', step_instance: 's4' },
      { event_id: 'e2', case_id: 'C-STD', activity: 'Manager Approval', lifecycle: 'Start', timestamp: baseOpened + 35 * min, timestamp_iso: '', actor_id: 'A1', department: 'HR', system: 'HRIS', step_instance: 's2' },
      { event_id: 'e1', case_id: 'C-STD', activity: 'Submit', lifecycle: 'Start', timestamp: baseOpened + 10 * min, timestamp_iso: '', actor_id: 'A1', department: 'HR', system: 'Portal', step_instance: 's1' },
      { event_id: 'e3', case_id: 'C-STD', activity: 'Security Check', lifecycle: 'Complete', timestamp: baseOpened + 75 * min, timestamp_iso: '', actor_id: 'A2', department: 'Security', system: 'Sec', step_instance: 's3' },
      { event_id: 'e1c', case_id: 'C-STD', activity: 'Submit', lifecycle: 'Complete', timestamp: baseOpened + 25 * min, timestamp_iso: '', actor_id: 'A1', department: 'HR', system: 'Portal', step_instance: 's1' },
      { event_id: 'e2c', case_id: 'C-STD', activity: 'Manager Approval', lifecycle: 'Complete', timestamp: baseOpened + 50 * min, timestamp_iso: '', actor_id: 'A1', department: 'HR', system: 'HRIS', step_instance: 's2' },
      { event_id: 'e3s', case_id: 'C-STD', activity: 'Security Check', lifecycle: 'Start', timestamp: baseOpened + 60 * min, timestamp_iso: '', actor_id: 'A2', department: 'Security', system: 'Sec', step_instance: 's3' },
      { event_id: 'e4s', case_id: 'C-STD', activity: 'Provision', lifecycle: 'Start', timestamp: baseOpened + 85 * min, timestamp_iso: '', actor_id: 'A2', department: 'IT', system: 'IAM', step_instance: 's4' },

      // C-FAST-OK (60m -> -40% faster -> Beneficial)
      { event_id: 'f1s', case_id: 'C-FAST-OK', activity: 'Submit', lifecycle: 'Start', timestamp: baseOpened + 5 * min, timestamp_iso: '', actor_id: 'A1', department: 'HR', system: 'Portal', step_instance: 'f1' },
      { event_id: 'f1c', case_id: 'C-FAST-OK', activity: 'Submit', lifecycle: 'Complete', timestamp: baseOpened + 15 * min, timestamp_iso: '', actor_id: 'A1', department: 'HR', system: 'Portal', step_instance: 'f1' },
      { event_id: 'f2s', case_id: 'C-FAST-OK', activity: 'Security Check', lifecycle: 'Start', timestamp: baseOpened + 20 * min, timestamp_iso: '', actor_id: 'A2', department: 'Security', system: 'Sec', step_instance: 'f2' },
      { event_id: 'f2c', case_id: 'C-FAST-OK', activity: 'Security Check', lifecycle: 'Complete', timestamp: baseOpened + 35 * min, timestamp_iso: '', actor_id: 'A2', department: 'Security', system: 'Sec', step_instance: 'f2' },
      { event_id: 'f3s', case_id: 'C-FAST-OK', activity: 'Provision', lifecycle: 'Start', timestamp: baseOpened + 45 * min, timestamp_iso: '', actor_id: 'A2', department: 'IT', system: 'IAM', step_instance: 'f3' },
      { event_id: 'f3c', case_id: 'C-FAST-OK', activity: 'Provision', lifecycle: 'Complete', timestamp: baseOpened + 60 * min, timestamp_iso: '', actor_id: 'A2', department: 'IT', system: 'IAM', step_instance: 'f3' },

      // C-FAST-UNAUTH (60m, fast but Unauthorized -> Rule-based Harmful!)
      { event_id: 'u1s', case_id: 'C-FAST-UNAUTH', activity: 'Submit', lifecycle: 'Start', timestamp: baseOpened + 5 * min, timestamp_iso: '', actor_id: 'A1', department: 'HR', system: 'Portal', step_instance: 'u1' },
      { event_id: 'u1c', case_id: 'C-FAST-UNAUTH', activity: 'Submit', lifecycle: 'Complete', timestamp: baseOpened + 15 * min, timestamp_iso: '', actor_id: 'A1', department: 'HR', system: 'Portal', step_instance: 'u1' },
      { event_id: 'u2s', case_id: 'C-FAST-UNAUTH', activity: 'Security Check', lifecycle: 'Start', timestamp: baseOpened + 20 * min, timestamp_iso: '', actor_id: 'A2', department: 'Security', system: 'Sec', step_instance: 'u2' },
      { event_id: 'u2c', case_id: 'C-FAST-UNAUTH', activity: 'Security Check', lifecycle: 'Complete', timestamp: baseOpened + 35 * min, timestamp_iso: '', actor_id: 'A2', department: 'Security', system: 'Sec', step_instance: 'u2' },
      { event_id: 'u3s', case_id: 'C-FAST-UNAUTH', activity: 'Provision', lifecycle: 'Start', timestamp: baseOpened + 45 * min, timestamp_iso: '', actor_id: 'A2', department: 'IT', system: 'IAM', step_instance: 'u3' },
      { event_id: 'u3c', case_id: 'C-FAST-UNAUTH', activity: 'Provision', lifecycle: 'Complete', timestamp: baseOpened + 60 * min, timestamp_iso: '', actor_id: 'A2', department: 'IT', system: 'IAM', step_instance: 'u3' },

      // C-REPEAT (140m -> +40% slower -> Harmful, Repeat approval)
      { event_id: 'r1s', case_id: 'C-REPEAT', activity: 'Submit', lifecycle: 'Start', timestamp: baseOpened + 5 * min, timestamp_iso: '', actor_id: 'A1', department: 'HR', system: 'Portal', step_instance: 'r1' },
      { event_id: 'r1c', case_id: 'C-REPEAT', activity: 'Submit', lifecycle: 'Complete', timestamp: baseOpened + 15 * min, timestamp_iso: '', actor_id: 'A1', department: 'HR', system: 'Portal', step_instance: 'r1' },
      { event_id: 'r2s', case_id: 'C-REPEAT', activity: 'Manager Approval', lifecycle: 'Start', timestamp: baseOpened + 25 * min, timestamp_iso: '', actor_id: 'A1', department: 'HR', system: 'HRIS', step_instance: 'r2' },
      { event_id: 'r2c', case_id: 'C-REPEAT', activity: 'Manager Approval', lifecycle: 'Complete', timestamp: baseOpened + 40 * min, timestamp_iso: '', actor_id: 'A1', department: 'HR', system: 'HRIS', step_instance: 'r2' },
      { event_id: 'r3s', case_id: 'C-REPEAT', activity: 'Manager Approval', lifecycle: 'Start', timestamp: baseOpened + 70 * min, timestamp_iso: '', actor_id: 'A1', department: 'HR', system: 'HRIS', step_instance: 'r3' },
      { event_id: 'r3c', case_id: 'C-REPEAT', activity: 'Manager Approval', lifecycle: 'Complete', timestamp: baseOpened + 85 * min, timestamp_iso: '', actor_id: 'A1', department: 'HR', system: 'HRIS', step_instance: 'r3' },
      { event_id: 'r4s', case_id: 'C-REPEAT', activity: 'Security Check', lifecycle: 'Start', timestamp: baseOpened + 95 * min, timestamp_iso: '', actor_id: 'A2', department: 'Security', system: 'Sec', step_instance: 'r4' },
      { event_id: 'r4c', case_id: 'C-REPEAT', activity: 'Security Check', lifecycle: 'Complete', timestamp: baseOpened + 115 * min, timestamp_iso: '', actor_id: 'A2', department: 'Security', system: 'Sec', step_instance: 'r4' },
      { event_id: 'r5s', case_id: 'C-REPEAT', activity: 'Provision', lifecycle: 'Start', timestamp: baseOpened + 125 * min, timestamp_iso: '', actor_id: 'A2', department: 'IT', system: 'IAM', step_instance: 'r5' },
      { event_id: 'r5c', case_id: 'C-REPEAT', activity: 'Provision', lifecycle: 'Complete', timestamp: baseOpened + 140 * min, timestamp_iso: '', actor_id: 'A2', department: 'IT', system: 'IAM', step_instance: 'r5' },

      // C-MISSING (70m, fast but Missing control Security Check -> Rule-based Harmful!)
      { event_id: 'm1s', case_id: 'C-MISSING', activity: 'Submit', lifecycle: 'Start', timestamp: baseOpened + 10 * min, timestamp_iso: '', actor_id: 'A1', department: 'HR', system: 'Portal', step_instance: 'm1' },
      { event_id: 'm1c', case_id: 'C-MISSING', activity: 'Submit', lifecycle: 'Complete', timestamp: baseOpened + 20 * min, timestamp_iso: '', actor_id: 'A1', department: 'HR', system: 'Portal', step_instance: 'm1' },
      { event_id: 'm2s', case_id: 'C-MISSING', activity: 'Manager Approval', lifecycle: 'Start', timestamp: baseOpened + 30 * min, timestamp_iso: '', actor_id: 'A1', department: 'HR', system: 'HRIS', step_instance: 'm2' },
      { event_id: 'm2c', case_id: 'C-MISSING', activity: 'Manager Approval', lifecycle: 'Complete', timestamp: baseOpened + 45 * min, timestamp_iso: '', actor_id: 'A1', department: 'HR', system: 'HRIS', step_instance: 'm2' },
      { event_id: 'm3s', case_id: 'C-MISSING', activity: 'Provision', lifecycle: 'Start', timestamp: baseOpened + 55 * min, timestamp_iso: '', actor_id: 'A2', department: 'IT', system: 'IAM', step_instance: 'm3' },
      { event_id: 'm3c', case_id: 'C-MISSING', activity: 'Provision', lifecycle: 'Complete', timestamp: baseOpened + 70 * min, timestamp_iso: '', actor_id: 'A2', department: 'IT', system: 'IAM', step_instance: 'm3' },

      // C-INCOMPLETE (Policy P4: should NEVER be treated as a completed violation)
      { event_id: 'i1s', case_id: 'C-INCOMPLETE', activity: 'Submit', lifecycle: 'Start', timestamp: baseOpened + 5 * min, timestamp_iso: '', actor_id: 'A1', department: 'HR', system: 'Portal', step_instance: 'i1' },
      { event_id: 'i1c', case_id: 'C-INCOMPLETE', activity: 'Submit', lifecycle: 'Complete', timestamp: baseOpened + 15 * min, timestamp_iso: '', actor_id: 'A1', department: 'HR', system: 'Portal', step_instance: 'i1' },
      { event_id: 'i2s', case_id: 'C-INCOMPLETE', activity: 'Manager Approval', lifecycle: 'Start', timestamp: baseOpened + 30 * min, timestamp_iso: '', actor_id: 'A1', department: 'HR', system: 'HRIS', step_instance: 'i2' },
    ],
  };
}

describe('PS-03 Engine (Policies P1-P5)', () => {
  it('P1 & P2: pairs Start/Complete by step_instance from shuffled logs and computes wait/work', () => {
    const result = analyzePS03Workbook(makeBaseWorkbook());
    const std = result.cases.find((c) => c.case_id === 'C-STD')!;

    expect(std.orderedPath).toEqual(['Submit', 'Manager Approval', 'Security Check', 'Provision']);
    expect(std.totalElapsedMinutes).toBe(100);
    expect(std.totalWaitMinutes).toBe(40);
    expect(std.totalWorkMinutes).toBe(60);
    expect(std.steps[0].waitMinutes).toBe(10); // Start - opened_at
    expect(std.steps[1].waitMinutes).toBe(10); // 35 - 25
    expect(std.tags).toEqual(['Standard']);
  });

  it('P3, P4, P5 & verdicts: applies rule-based Harmful and 5% threshold accurately', () => {
    const result = analyzePS03Workbook(makeBaseWorkbook());
    const byId = new Map(result.cases.map((c) => [c.case_id, c]));

    expect(byId.get('C-FAST-OK')?.tags).toEqual(['Authorized alternative']);
    expect(byId.get('C-FAST-UNAUTH')?.tags).toEqual(['Unauthorized route']);
    expect(byId.get('C-REPEAT')?.tags).toEqual(['Repeat approval']);
    expect(byId.get('C-MISSING')?.tags).toEqual(['Missing control']);
    expect(byId.get('C-INCOMPLETE')?.tags).toEqual(['Incomplete']);
    expect(byId.get('C-INCOMPLETE')?.nextUp).toEqual({
      activity: 'Manager Approval',
      department: 'HR',
    });

    const devMap = new Map(result.deviations.map((d) => [d.deviationType, d]));
    expect(devMap.get('Authorized alternative')?.verdict).toBe('Beneficial');
    expect(devMap.get('Unauthorized route')?.verdict).toBe('Harmful');
    expect(devMap.get('Unauthorized route')?.verdictBasis).toBe('Rule-based');
    expect(devMap.get('Missing control')?.verdict).toBe('Harmful');
    expect(devMap.get('Repeat approval')?.verdict).toBe('Harmful');
    // P4: C-INCOMPLETE must NOT appear in any completed violation finding
    for (const d of result.deviations) {
      expect(d.caseIds).not.toContain('C-INCOMPLETE');
    }
  });

  it('Process map colors SOP edges blue and non-SOP edges red, and computes what-if savings', () => {
    const result = analyzePS03Workbook(makeBaseWorkbook());
    const stdEdge = result.processEdges.find((e) => e.id === 'Submit->Manager Approval');
    const repeatEdge = result.processEdges.find((e) => e.id === 'Manager Approval->Manager Approval');
    const skipEdge = result.processEdges.find((e) => e.id === 'Manager Approval->Provision');

    expect(stdEdge?.allowedBySop).toBe(true);
    expect(repeatEdge?.allowedBySop).toBe(false);
    expect(repeatEdge?.isLoop).toBe(true);
    expect(skipEdge?.allowedBySop).toBe(false);

    const sim = simulateWaitReduction(result, 'Manager Approval', 50);
    expect(sim.affectedCaseCount).toBe(3); // C-STD (10m), C-REPEAT (40m), C-MISSING (10m)
    expect(sim.estimatedMinutesSavedPerAffectedCase).toBe(10);
    expect(sim.formula).toContain('Manager Approval');
  });

  it('Workbook parser handles missing sheets, empty buffers, and filename detection', () => {
    expect(detectDepartmentFromName('IT_Incident_Log.xlsx')).toBe('incident');
    expect(detectDepartmentFromName('procure_to_pay_q4.xlsx')).toBe('procure');
    expect(detectDepartmentFromName('before_it_breaks.xlsx')).toBe('before');

    const emptyRes = parseWorkbookBuffer(new ArrayBuffer(0), 'empty.xlsx');
    expect(emptyRes.ok).toBe(false);

    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet([{ a: 1 }]), 'Readme');
    const buf = XLSX.write(wb, { type: 'array', bookType: 'xlsx' }) as ArrayBuffer;
    const missingRes = parseWorkbookBuffer(buf, 'onboard_broken.xlsx');
    expect(missingRes.ok).toBe(false);
    if (!missingRes.ok) {
      expect(missingRes.error).toContain('Missing required sheet');
    }
  });
});
