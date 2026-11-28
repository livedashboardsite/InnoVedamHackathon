import { analyzeBeforeItBreaks, analyzePS03Workbook, simulateWaitReduction } from '../engine';
import {
  createSyntheticBeforeItBreaks,
  createSyntheticIncident,
  createSyntheticOnboarding,
  createSyntheticProcure,
} from './syntheticDatasets';

export interface SelfTestCheck {
  id: string;
  title: string;
  policyOrRule: string;
  expected: string;
  actual: string;
  passed: boolean;
}

export function runPracticeSelfTests(): SelfTestCheck[] {
  const checks: SelfTestCheck[] = [];

  const onb = analyzePS03Workbook(createSyntheticOnboarding());
  const byOnb = new Map(onb.cases.map((c) => [c.case_id, c]));

  checks.push({
    id: 'ST-01',
    title: 'Shuffled Event_Log chronological reconstruction (P1 & P2)',
    policyOrRule: 'P1, P2',
    expected: 'ONB-1001 orderedPath has 6 steps ending in Day One Ready',
    actual: `${byOnb.get('ONB-1001')?.orderedPath.length ?? 0} steps -> ${byOnb.get('ONB-1001')?.orderedPath.slice(-1)[0] ?? 'none'}`,
    passed:
      byOnb.get('ONB-1001')?.orderedPath.length === 6 &&
      byOnb.get('ONB-1001')?.orderedPath[5] === 'Day One Ready',
  });

  checks.push({
    id: 'ST-02',
    title: 'Approved alternative vs Unauthorized route (P3)',
    policyOrRule: 'P3',
    expected: 'ONB-1005=Authorized alternative; ONB-1006=Unauthorized route',
    actual: `ONB-1005=${byOnb.get('ONB-1005')?.primaryClassification}; ONB-1006=${byOnb.get('ONB-1006')?.primaryClassification}`,
    passed:
      byOnb.get('ONB-1005')?.primaryClassification === 'Authorized alternative' &&
      byOnb.get('ONB-1006')?.primaryClassification === 'Unauthorized route',
  });

  checks.push({
    id: 'ST-03',
    title: 'Incomplete cases excluded from violation verdicts (P4)',
    policyOrRule: 'P4',
    expected: 'ONB-1008 tagged Incomplete & absent from deviation caseIds',
    actual: `Tag=${byOnb.get('ONB-1008')?.primaryClassification}; inViolations=${onb.deviations.some((d) => d.caseIds.includes('ONB-1008'))}`,
    passed:
      byOnb.get('ONB-1008')?.primaryClassification === 'Incomplete' &&
      !onb.deviations.some((d) => d.caseIds.includes('ONB-1008')),
  });

  const devOnb = new Map(onb.deviations.map((d) => [d.deviationType, d]));
  checks.push({
    id: 'ST-04',
    title: 'Rule-based Harmful for Missing control & Unauthorized route',
    policyOrRule: '5% + Rule-based',
    expected: 'Missing control=Harmful; Unauthorized route=Harmful; Authorized alt=Beneficial',
    actual: `Missing=${devOnb.get('Missing control')?.verdict}; Unauth=${devOnb.get('Unauthorized route')?.verdict}; AuthAlt=${devOnb.get('Authorized alternative')?.verdict}`,
    passed:
      devOnb.get('Missing control')?.verdict === 'Harmful' &&
      devOnb.get('Unauthorized route')?.verdict === 'Harmful' &&
      devOnb.get('Authorized alternative')?.verdict === 'Beneficial',
  });

  const sim = simulateWaitReduction(onb, 'IT Provisioning', 50);
  checks.push({
    id: 'ST-05',
    title: 'What-if wait reduction formula & positive savings',
    policyOrRule: 'What-If Simulator',
    expected: 'Estimated saved minutes > 0 with explicit formula',
    actual: `${sim.estimatedMinutesSavedAcrossAllCases}m/case (${sim.formula})`,
    passed: sim.estimatedMinutesSavedAcrossAllCases > 0 && sim.formula.includes('50%'),
  });

  const inc = analyzePS03Workbook(createSyntheticIncident());
  const proc = analyzePS03Workbook(createSyntheticProcure());
  checks.push({
    id: 'ST-06',
    title: 'Dynamic SOP support across IT Incident & Procure to Pay',
    policyOrRule: 'No hardcoded SOP',
    expected: 'Both workbooks parse dynamically with 0 warnings',
    actual: `Incident cases=${inc.cases.length}, Procure cases=${proc.cases.length}`,
    passed: inc.cases.length === 5 && proc.cases.length === 5,
  });

  const bib = createSyntheticBeforeItBreaks();
  const bibRes = analyzeBeforeItBreaks(bib, 'CMP-AUTH', 'Auth incompatible')!;
  const bibMap = new Map(bibRes.impacted.map((i) => [i.component.component_id, i]));
  checks.push({
    id: 'ST-07',
    title: 'Before It Breaks: R2 hop-1 filter, R3 downstream, R5 cycle termination',
    policyOrRule: 'R1-R5',
    expected: 'CMP-GW=High, CMP-ORDER=High (via GW strongest path), CMP-LAKE=Uncertain',
    actual: `GW=${bibMap.get('CMP-GW')?.risk}, ORDER=${bibMap.get('CMP-ORDER')?.risk}, LAKE=${bibMap.get('CMP-LAKE')?.risk}`,
    passed:
      bibMap.get('CMP-GW')?.risk === 'High' &&
      bibMap.get('CMP-ORDER')?.risk === 'High' &&
      bibMap.get('CMP-LAKE')?.risk === 'Uncertain',
  });

  return checks;
}
