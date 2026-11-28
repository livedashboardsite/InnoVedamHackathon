import { describe, expect, it } from 'vitest';
import { analyzeBeforeItBreaks, classifyEdgeRisk, edgeMatchesFirstHopChange } from './beforeItBreaksEngine';
import type { BeforeItBreaksWorkbookData, DependencyRow } from './types';

function makeBibWorkbook(): BeforeItBreaksWorkbookData {
  return {
    departmentKey: 'before',
    fileName: 'before_it_breaks_test.xlsx',
    components: [
      { component_id: 'AUTH', name: 'Auth Service', domain: 'Security', type: 'Service', criticality: 'Tier-1', version: '2.1', owner: 'IAM' },
      { component_id: 'GW', name: 'API Gateway', domain: 'Platform', type: 'Gateway', criticality: 'Tier-1', version: '3.0', owner: 'Core' },
      { component_id: 'BILL', name: 'Billing Engine', domain: 'Finance', type: 'Service', criticality: 'Tier-1', version: '1.4', owner: 'FinOps' },
      { component_id: 'ANALYTICS', name: 'Analytics Sink', domain: 'Data', type: 'Pipeline', criticality: 'Tier-3', version: '1.0', owner: 'Data' },
      { component_id: 'PORTAL', name: 'Customer Portal', domain: 'Web', type: 'Frontend', criticality: 'Tier-1', version: '4.2', owner: 'Web' },
    ],
    dependencies: [
      // GW relies on AUTH via Auth Hard/Confirmed => High
      { edge_id: 'E1', consumer_id: 'GW', provider_id: 'AUTH', contract_type: 'Auth', strength: 'Hard', evidence: 'Confirmed' },
      // BILL relies on AUTH via API Soft/Observed => Degraded
      { edge_id: 'E2', consumer_id: 'BILL', provider_id: 'AUTH', contract_type: 'API', strength: 'Soft', evidence: 'Observed' },
      // PORTAL relies on GW via API Hard/Confirmed => hop 2 exposed even if AUTH change was "Auth incompatible" (R3)
      { edge_id: 'E3', consumer_id: 'PORTAL', provider_id: 'GW', contract_type: 'API', strength: 'Hard', evidence: 'Confirmed' },
      // PORTAL also has a weaker path through BILL -> Soft/Observed => R5 strongest path (via GW = High) should win!
      { edge_id: 'E4', consumer_id: 'PORTAL', provider_id: 'BILL', contract_type: 'Data', strength: 'Hard', evidence: 'Confirmed' },
      // ANALYTICS relies on BILL via Event Inferred => Uncertain
      { edge_id: 'E5', consumer_id: 'ANALYTICS', provider_id: 'BILL', contract_type: 'Event', strength: 'Hard', evidence: 'Inferred' },
      // Deliberate cycle: AUTH relies on GW (cycle GW -> AUTH -> GW) to verify termination (R5)
      { edge_id: 'E6', consumer_id: 'AUTH', provider_id: 'GW', contract_type: 'API', strength: 'Soft', evidence: 'Observed' },
    ],
    telemetry: [
      { observation_id: 'T1', timestamp: '2026-11-01T10:00:00Z', consumer_id: 'GW', provider_id: 'AUTH', calls: 12000, status: 'Timeout', latency_ms: 850 },
    ],
    changes: [
      { change_id: 'CHG-1', component_id: 'AUTH', change_type: 'Auth incompatible', description: 'Rotate JWT signing format', urgency: 'High' },
      { change_id: 'CHG-2', component_id: 'AUTH', change_type: 'Unavailable', description: 'Region failover test', urgency: 'Critical' },
    ],
    rules: ['R1-R5'],
    warnings: [],
  };
}

describe('Before It Breaks Engine (Rules R1-R5)', () => {
  it('R4: classifies edge risk from strength and evidence', () => {
    const mk = (strength: DependencyRow['strength'], evidence: DependencyRow['evidence']): DependencyRow => ({
      edge_id: 'X', consumer_id: 'C', provider_id: 'P', contract_type: 'API', strength, evidence,
    });
    expect(classifyEdgeRisk(mk('Hard', 'Confirmed'))).toBe('High');
    expect(classifyEdgeRisk(mk('Hard', 'Observed'))).toBe('High');
    expect(classifyEdgeRisk(mk('Soft', 'Confirmed'))).toBe('Degraded');
    expect(classifyEdgeRisk(mk('Hard', 'Inferred'))).toBe('Uncertain');
    expect(classifyEdgeRisk(mk('Soft', 'Unknown'))).toBe('Uncertain');
  });

  it('R1, R2, R3: filters hop-1 by contract_type for "<X> incompatible" and exposes all downstream hops', () => {
    const wb = makeBibWorkbook();
    expect(edgeMatchesFirstHopChange(wb.dependencies[0], 'Auth incompatible')).toBe(true);
    expect(edgeMatchesFirstHopChange(wb.dependencies[1], 'Auth incompatible')).toBe(false);

    const res = analyzeBeforeItBreaks(wb, 'AUTH', 'Auth incompatible')!;
    const byId = new Map(res.impacted.map((i) => [i.component.component_id, i]));

    // Root is always High
    expect(byId.get('AUTH')?.risk).toBe('High');
    // GW has Auth contract -> High
    expect(byId.get('GW')?.risk).toBe('High');
    // PORTAL is hop-2 via GW (API contract) -> exposed by R3 -> High
    expect(byId.get('PORTAL')?.risk).toBe('High');
    expect(byId.get('PORTAL')?.explainingPathIds).toEqual(['AUTH', 'GW', 'PORTAL']);
    // BILL only had API contract at hop 1 -> NOT affected by "Auth incompatible"
    expect(byId.has('BILL')).toBe(false);
  });

  it('R5: uses weakest link along path, strongest path across multiple paths, and terminates on cycles', () => {
    const wb = makeBibWorkbook();
    const res = analyzeBeforeItBreaks(wb, 'AUTH', 'Unavailable')!;
    const byId = new Map(res.impacted.map((i) => [i.component.component_id, i]));

    expect(byId.get('BILL')?.risk).toBe('Degraded');
    // ANALYTICS via BILL (Degraded -> Uncertain => weakest link Uncertain)
    expect(byId.get('ANALYTICS')?.risk).toBe('Uncertain');
    // PORTAL has path via BILL (Degraded) AND path via GW (High) => strongest path wins (High)
    expect(byId.get('PORTAL')?.risk).toBe('High');
    expect(byId.get('PORTAL')?.explainingPathIds).toEqual(['AUTH', 'GW', 'PORTAL']);
  });
});
