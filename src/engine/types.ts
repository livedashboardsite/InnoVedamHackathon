export type DepartmentKey =
  | 'onboarding'
  | 'incident'
  | 'procure'
  | 'before';

export type CaseTag =
  | 'Standard'
  | 'Authorized alternative'
  | 'Unauthorized route'
  | 'Repeat approval'
  | 'Rework loop'
  | 'Missing control'
  | 'Other deviation'
  | 'Incomplete';

export type DeviationVerdictType = 'Harmful' | 'Beneficial' | 'Needs review';

export type EvidenceNature = 'Observed' | 'Assumption';

export interface EmployeeRow {
  actor_id: string;
  department: string;
  role: string;
  site: string;
}

export interface CaseRow {
  case_id: string;
  priority: string;
  complexity: string;
  opened_at: number; // epoch ms
  opened_at_iso: string;
  status: string;
  route_authorization: string;
  channel: string;
  site: string;
}

export interface EventLogRow {
  event_id: string;
  case_id: string;
  activity: string;
  lifecycle: 'Start' | 'Complete';
  timestamp: number; // epoch ms
  timestamp_iso: string;
  actor_id: string;
  department: string;
  system: string;
  step_instance: string;
}

export interface SopRow {
  route: string;
  sequence: number;
  activity: string;
  control: string;
}

export interface PolicyRow {
  policy_id: string;
  description: string;
}

export interface PS03WorkbookData {
  departmentKey: Exclude<DepartmentKey, 'before'>;
  fileName: string;
  employees: EmployeeRow[];
  cases: CaseRow[];
  events: EventLogRow[];
  sop: SopRow[];
  policies: PolicyRow[];
  warnings: string[];
}

export interface ReconstructedStep {
  step_instance: string;
  activity: string;
  actor_id: string;
  department: string;
  system: string;
  startTime: number | null;
  completeTime: number | null;
  waitMinutes: number;
  workMinutes: number;
  status: 'done' | 'in_progress';
}

export interface PendingSopStep {
  sequence: number;
  activity: string;
  expectedDepartment: string;
  control: string;
}

export interface ReconstructedCase {
  case_id: string;
  priority: string;
  complexity: string;
  channel: string;
  site: string;
  opened_at_iso: string;
  status: string;
  route_authorization: string;
  steps: ReconstructedStep[];
  orderedPath: string[];
  totalWaitMinutes: number;
  totalWorkMinutes: number;
  totalElapsedMinutes: number;
  longestWaitStep: string | null;
  longestWaitMinutes: number;
  tags: CaseTag[];
  primaryClassification: CaseTag;
  isIncomplete: boolean;
  pendingSteps: PendingSopStep[];
  nextUp: { activity: string; department: string } | null;
}

export interface DeviationFinding {
  deviationType: Exclude<CaseTag, 'Standard' | 'Incomplete'>;
  caseCount: number;
  caseIds: string[];
  avgCycleMinutes: number;
  standardAvgMinutes: number;
  deltaPct: number; // positive = slower than standard, negative = faster
  verdict: DeviationVerdictType;
  verdictBasis: 'Rule-based' | '5% threshold';
  nature: EvidenceNature;
  explanation: string;
}

export interface ActivityBottleneck {
  activity: string;
  occurrences: number;
  totalWaitMinutes: number;
  avgWaitMinutes: number;
  maxWaitMinutes: number;
  avgWorkMinutes: number;
  caseIds: string[];
}

export interface GroupBottleneck {
  groupName: string; // department or actor_id
  occurrences: number;
  totalWaitMinutes: number;
  avgWaitMinutes: number;
  caseIds: string[];
}

export interface ProcessEdge {
  id: string;
  source: string;
  target: string;
  caseCount: number;
  caseIds: string[];
  allowedBySop: boolean;
  isLoop: boolean;
}

export interface WhatIfResult {
  activity: string;
  reductionPct: number;
  affectedCaseCount: number;
  totalCasesEvaluated: number;
  estimatedMinutesSavedPerAffectedCase: number;
  estimatedMinutesSavedAcrossAllCases: number;
  newEstimatedAvgCycleMinutes: number;
  baselineAvgCycleMinutes: number;
  formula: string;
  observedBasis: string;
  assumption: string;
}

export interface PS03AnalysisResult {
  departmentKey: Exclude<DepartmentKey, 'before'>;
  fileName: string;
  sopRoutes: Record<string, SopRow[]>;
  standardActivities: string[];
  requiredControls: string[];
  cases: ReconstructedCase[];
  completedCaseCount: number;
  incompleteCaseCount: number;
  standardAvgMinutes: number;
  overallAvgElapsedMinutes: number;
  deviations: DeviationFinding[];
  activityBottlenecks: ActivityBottleneck[];
  departmentBottlenecks: GroupBottleneck[];
  actorBottlenecks: GroupBottleneck[];
  processNodes: string[];
  processEdges: ProcessEdge[];
  warnings: string[];
}

// === BEFORE IT BREAKS TYPES ===

export type ContractType = 'API' | 'Data' | 'Event' | 'Auth' | string;
export type EdgeStrength = 'Hard' | 'Soft';
export type EdgeEvidence = 'Confirmed' | 'Observed' | 'Inferred' | 'Unknown';
export type ImpactRisk = 'High' | 'Degraded' | 'Uncertain';

export interface ComponentRow {
  component_id: string;
  name: string;
  domain: string;
  type: string;
  criticality: string;
  version: string;
  owner: string;
}

export interface DependencyRow {
  edge_id: string;
  consumer_id: string;
  provider_id: string;
  contract_type: ContractType;
  strength: EdgeStrength;
  evidence: EdgeEvidence;
}

export interface TelemetryRow {
  observation_id: string;
  timestamp: string;
  consumer_id: string;
  provider_id: string;
  calls: number;
  status: string;
  latency_ms: number;
}

export interface ChangeRow {
  change_id: string;
  component_id: string;
  change_type: string; // e.g., "Unavailable", "API incompatible", "Data incompatible"
  description: string;
  urgency: string;
}

export interface BeforeItBreaksWorkbookData {
  departmentKey: 'before';
  fileName: string;
  components: ComponentRow[];
  dependencies: DependencyRow[];
  telemetry: TelemetryRow[];
  changes: ChangeRow[];
  rules: string[];
  warnings: string[];
}

export interface ImpactedComponent {
  component: ComponentRow;
  risk: ImpactRisk;
  isChangedRoot: boolean;
  hopCount: number;
  explainingPathIds: string[];
  explainingPathLabels: string[];
  explainingEdges: DependencyRow[];
  telemetryEvidence: {
    totalCalls: number;
    errorObservations: number;
    maxLatencyMs: number;
    avgLatencyMs: number;
  };
}

export interface MitigationAction {
  priority: 'Immediate' | 'Verify' | 'Preventive';
  title: string;
  detail: string;
  targetComponents: string[];
  nature: EvidenceNature;
}

export interface BeforeItBreaksResult {
  changedComponent: ComponentRow;
  changeType: string;
  changeDescription: string;
  impacted: ImpactedComponent[];
  riskCounts: Record<ImpactRisk, number>;
  mitigations: MitigationAction[];
  activeEdgeIds: string[];
}

export type ParsedWorkbook =
  | { ok: true; kind: 'ps03'; data: PS03WorkbookData }
  | { ok: true; kind: 'before'; data: BeforeItBreaksWorkbookData }
  | { ok: false; error: string; detectedDepartment?: DepartmentKey };
