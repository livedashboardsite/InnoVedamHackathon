import type { ProcessEdge } from '../engine/types';

export interface WaitingCasesSummary {
  queue_delay_threshold_minutes: number;
  total_cases: number;
  total_waiting_cases: number;
  threshold_delayed_completed_cases: number;
  cumulative_wait_only_cases: number;
  incomplete_waiting_cases: number;
}

export interface DelayedCaseRecord {
  case_id: string;
  status: string;
  is_incomplete: boolean;
  longest_wait_step: string | null;
  longest_wait_minutes: number;
  total_wait_minutes: number;
  elapsed_minutes: number;
  delay_basis?: string;
  exceeds_step_threshold?: boolean;
  classified_as_violation?: boolean;
}

export interface ProcessingActivityMetric {
  activity: string;
  paired_instances: number;
  excluded_unmatched_instances: number;
  avg_minutes: number | null;
  median_minutes: number | null;
  min_minutes: number | null;
  max_minutes: number | null;
  p90_minutes: number | null;
}

export interface ProcessingTimeMetrics {
  paired_instances_count: number;
  excluded_unmatched_pairs: number;
  avg_minutes: number | null;
  median_minutes: number | null;
  min_minutes: number | null;
  max_minutes: number | null;
  p90_minutes: number | null;
  by_activity: ProcessingActivityMetric[];
}

export interface WaitingActivityMetric {
  activity: string;
  occurrences: number;
  total_wait_minutes: number;
  share_of_total_wait_pct: number;
  avg_wait_minutes: number;
  median_wait_minutes: number | null;
  p90_wait_minutes: number;
  max_wait_minutes: number;
  delayed_case_count: number;
}

export interface WaitingTimeMetrics {
  total_step_instances: number;
  total_wait_minutes: number;
  avg_minutes: number;
  median_minutes: number | null;
  p90_minutes: number;
  by_activity: WaitingActivityMetric[];
  longest_waiting_stages: WaitingActivityMetric[];
}

export interface BottleneckActivityItem {
  activity: string;
  severity: 'High' | 'Medium' | 'Low' | 'None';
  avg_wait_minutes: number;
  p90_wait_minutes: number;
  share_of_total_wait_pct: number;
  delayed_case_count: number;
  peak_queue_depth: number;
}

export interface ResourceWorkloadItem {
  resource: string;
  cases_handled: number;
  activities_handled: number;
  avg_processing_minutes: number | null;
  avg_associated_wait_minutes: number;
  total_associated_wait_minutes: number;
}

export interface DepartmentWorkloadItem {
  department: string;
  cases_handled: number;
  activities_handled: number;
  avg_processing_minutes: number | null;
  avg_associated_wait_minutes: number;
}

export interface ResourceWorkload {
  by_resource: ResourceWorkloadItem[];
  by_department: DepartmentWorkloadItem[];
  observation_note?: string;
}

export interface QueueActivityBacklog {
  activity: string;
  queued_instances: number;
  peak_queue_depth: number;
  peak_timestamp: string | null;
}

export interface QueuePeakPeriod {
  period_start: string;
  period_end: string;
  queued_steps_count: number;
  distinct_cases_queued: number;
}

export interface QueueAccumulation {
  peak_concurrent_cases: number;
  peak_concurrent_timestamp: string | null;
  peak_backlog_by_activity: QueueActivityBacklog[];
  peak_periods: QueuePeakPeriod[];
  assumptions?: string[];
}

export interface ReworkActivityImpact {
  activity: string;
  repeated_instances: number;
  additional_processing_minutes: number;
  additional_waiting_minutes: number;
}

export interface ReworkImpact {
  rework_cases_count: number;
  rework_case_pct: number;
  rework_case_ids: string[];
  total_repeated_instances: number;
  additional_processing_minutes: number;
  additional_waiting_minutes: number;
  by_activity: ReworkActivityImpact[];
  policy_note?: string;
}

export interface BackendBottleneckAnalysis {
  processing_time_metrics?: ProcessingTimeMetrics;
  waiting_time_metrics?: WaitingTimeMetrics;
  bottleneck_activities?: BottleneckActivityItem[];
  resource_workload?: ResourceWorkload;
  queue_accumulation?: QueueAccumulation;
  rework_impact?: ReworkImpact;
  delayed_cases: DelayedCaseRecord[];
  cumulative_wait_cases: DelayedCaseRecord[];
  incomplete_waiting_cases: DelayedCaseRecord[];
  waiting_cases_summary: WaitingCasesSummary;
  calculation_metadata?: {
    queue_delay_threshold_minutes?: number;
    delayed_case_definition?: string;
    cumulative_wait_note?: string;
    incomplete_case_policy?: string;
    waiting_time_policy?: string;
    processing_time_policy?: string;
    rework_policy?: string;
  };
}

export interface WorkbookValidationReport {
  workbook_name: string;
  total_cases: number;
  total_event_records: number;
  total_employees: number;
  total_activities: number;
  start_events_count: number;
  complete_events_count: number;
  unmatched_lifecycle_events: number;
  duplicate_events: number;
  missing_case_references: number;
  missing_employee_references: number;
  standard_sop_activities: string[];
  approved_alternative_activities: Array<string | string[]>;
  missing_or_invalid_timestamps: number;
}

export interface ProcessVariantRecord {
  variant_id?: string;
  path: string[];
  case_count: number;
  share_pct: number;
  avg_elapsed_minutes?: number;
  count?: number;
  percentage?: number;
  case_ids: string[];
  eligible_share_pct: number;
  matches_standard_sop: boolean;
  matches_authorized_alternative: boolean;
  is_unexpected: boolean;
  classification: string;
}

export interface RepeatedActivityRecord {
  activity: string;
  extra_repetitions: number;
  affected_cases: number;
  case_ids: string[];
  is_approval: boolean;
  needs_investigation: boolean;
}

export interface SopEventEvidenceItem {
  activity: string;
  step_instance: string | null;
  actor: string;
  department: string | null;
  lifecycle: string;
  start_timestamp: string | null;
  complete_timestamp: string | null;
  wait_minutes: number;
  processing_minutes: number;
}

export interface SopRepeatedItem {
  activity: string;
  count: number;
  extra_repetitions: number;
}

export interface SopOutOfOrderItem {
  activity: string;
  expected_position: number;
  observed_position: number;
  appeared_after: string;
}

export interface SopCaseEvidence {
  case_id: string;
  status: string;
  route_authorization: string;
  elapsed_minutes: number;
  total_wait_minutes: number;
  events: SopEventEvidenceItem[];
}

export interface SopComparisonFinding {
  finding_id: string;
  classification:
    | 'Standard compliant'
    | 'Authorized alternative (P3)'
    | 'Potentially harmful deviation'
    | 'Requires investigation (P5)'
    | 'Incomplete (P4)'
    | string;
  comparison_basis: string;
  is_violation: boolean;
  needs_investigation: boolean;
  expected_sop_sequence: string[];
  observed_sequence: string[];
  missing_activities: string[];
  repeated_activities: SopRepeatedItem[];
  out_of_order_activities: SopOutOfOrderItem[];
  unexpected_activities: string[];
  affected_case_ids: string[];
  route_authorizations: string[];
  case_count: number;
  case_evidence: SopCaseEvidence[];
}

export interface SopComparisonResult {
  documented_standard_sop: string[];
  authorized_alternative_routes: string[][];
  mandatory_controls: string[];
  summary: {
    standard_compliant: number;
    authorized_alternative: number;
    potentially_harmful_deviation: number;
    requires_investigation: number;
    incomplete: number;
  };
  findings: SopComparisonFinding[];
  policy_notes: {
    P3: string;
    P4: string;
    P5: string;
    correlation: string;
  };
}

export interface RootCauseAnalysisSection {
  observed_facts: string[];
  possible_contributing_factors: string[];
  hypotheses_requiring_investigation: string[];
}

export interface OperationalFinding {
  finding_id: string;
  title: string;
  category: string;
  classification: string;
  severity: 'High' | 'Medium' | 'Low' | 'Info';
  affected_activity: string;
  affected_case_count: number;
  affected_case_ids: string[];
  supporting_event_evidence: Array<{
    case_id: string;
    activity: string;
    step_instance: string | null;
    actor: string;
    department: string | null;
    start_timestamp: string | null;
    complete_timestamp: string | null;
    wait_minutes: number;
    processing_minutes: number;
  }>;
  relevant_timestamps: string[];
  observed_metrics: Record<string, number | string | null>;
  sop_rule_or_policy: string;
  recommended_action: string;
  root_cause_analysis: RootCauseAnalysisSection;
}

export interface OperationalRecommendation {
  recommendation_id: string;
  problem_addressed: string;
  evidence_supporting: string[];
  suggested_action: string;
  expected_operational_benefit: string;
  estimated_time_savings_minutes: number | null;
  assumptions_and_limitations: string[];
  human_approval_required: boolean;
  supporting_case_ids: string[];
}

export interface OperationalIntelligenceResult {
  summary: {
    total_findings: number;
    severity_counts: Record<'High' | 'Medium' | 'Low' | 'Info', number>;
    total_recommendations: number;
    total_cases_evaluated: number;
  };
  findings: OperationalFinding[];
  recommendations: OperationalRecommendation[];
  safeguards: {
    non_causal_statement: string;
    policy_p3: string;
    policy_p4: string;
    policy_p5: string;
  };
}

export interface OptimizationOpportunity {
  opportunity_id: string;
  category: string;
  title: string;
  affected_activities: string[];
  affected_case_count: number;
  affected_case_ids: string[];
  observed_evidence: string;
  severity: string;
}

export interface OptimizationRecommendation {
  recommendation_id: string;
  current_process_problem: string;
  supporting_evidence: string[];
  affected_activities: string[];
  affected_case_ids: string[];
  proposed_improvement: string;
  expected_benefit: string;
  estimated_time_savings_minutes: number | null;
  assumptions_and_limitations: string[];
  human_approval_required: boolean;
}

export interface SimulationCatalogItem {
  activity: string;
  reduction_pct: number;
  is_simulated: boolean;
  has_sufficient_timing_evidence: boolean;
  affected_case_count: number;
  affected_case_ids?: string[];
  total_cases_evaluated: number;
  incomplete_cases_excluded?: number;
  baseline_avg_cycle_minutes: number;
  projected_avg_cycle_minutes: number;
  estimated_minutes_saved_per_affected_case: number;
  estimated_minutes_saved_per_case_all: number;
  total_estimated_minutes_saved: number;
  observed_total_wait_minutes: number;
  assumptions: string[];
  note: string;
}

export interface ProcessOptimizationResult {
  summary: {
    total_opportunities: number;
    total_recommendations: number;
    baseline_completed_avg_cycle_minutes: number;
    completed_cases_evaluated: number;
    incomplete_cases_excluded: number;
  };
  opportunities: OptimizationOpportunity[];
  recommendations: OptimizationRecommendation[];
  simulation_catalog: SimulationCatalogItem[];
  safeguards: {
    assumptions: string[];
    no_control_bypass: string;
    p3_authorized_only: string;
  };
}

export interface ProcessDiscoveryResult {
  total_cases: number;
  eligible_completed_cases: number;
  completed_cases: number;
  incomplete_cases: number;
  unique_variant_count: number;
  dominant_variant: ProcessVariantRecord | null;
  variants: ProcessVariantRecord[];
  unexpected_variants: ProcessVariantRecord[];
  alternative_paths: ProcessVariantRecord[];
  nodes: string[];
  standard_activities: string[];
  edges: ProcessEdge[];
  directly_follows_graph?: {
    nodes: string[];
    standard_activities: string[];
    edges: ProcessEdge[];
  };
  repeated_activities?: RepeatedActivityRecord[];
  rework_cases?: string[];
  rework?: {
    repeated_activities: RepeatedActivityRecord[];
    total_rework_repetitions: number;
    affected_case_count: number;
    rework_case_rate_pct: number;
    policy_note?: string;
  };
  sop_comparison?: SopComparisonResult | null;
  operational_intelligence?: OperationalIntelligenceResult | null;
  process_optimization?: ProcessOptimizationResult | null;
}

export interface DatasetAnalyzeResponse {
  organization_id: string;
  validation: WorkbookValidationReport;
  process_discovery: ProcessDiscoveryResult;
  bottleneck_analysis: BackendBottleneckAnalysis | null;
  sop_comparison?: SopComparisonResult | null;
  operational_intelligence?: OperationalIntelligenceResult | null;
  process_optimization?: ProcessOptimizationResult | null;
  analysis: Record<string, unknown>;
}

export interface LiveSopInput {
  domain?: string;
  standard_path: string[];
  authorized_alternatives?: string[][];
  mandatory_controls?: string[];
  approval_activities?: string[];
  terminal_activities?: string[];
  queue_delay_threshold_minutes?: number;
}

export interface LiveAnalysisRequest {
  process_name?: string | null;
  start_date?: string | null;
  end_date?: string | null;
  sop?: LiveSopInput | null;
}

export interface LiveWaitingMetric {
  step: string;
  occurrences: number;
  avg_wait_minutes: number;
  max_wait_minutes: number;
  example_case_ids: string[];
}

export interface LiveProcessingMetric {
  step: string;
  occurrences: number;
  avg_processing_minutes: number;
}

export interface LiveRepeatedActivity {
  activity: string;
  extra_repetitions: number;
  affected_cases: number;
  case_ids: string[];
}

export interface LiveVariant {
  variant_id: string;
  path: string[];
  case_count: number;
  share_pct: number;
  avg_elapsed_minutes: number;
  case_ids: string[];
}

export interface LiveDeviation {
  case_id: string;
  classification: string;
  flags: string[];
  is_harmful: boolean;
  is_beneficial_alternative: boolean;
  needs_investigation?: boolean;
  evidence: Record<string, unknown>;
}

export interface LiveRecommendation {
  title: string;
  target_issue: string;
  estimated_time_saved_minutes: number;
  affected_case_count: number;
  evidence: string[];
  assumptions: string[];
  supporting_case_ids: string[];
}

export interface LiveCaseRecord {
  case_id: string;
  ordered_path: string[];
  elapsed_minutes: number;
  total_wait_minutes: number;
  total_processing_minutes: number;
  longest_wait_step: string | null;
  longest_wait_minutes: number;
  is_incomplete: boolean;
}

export interface SopCreateRequest {
  process_name: string;
  sop_name: string;
  description?: string;
  standard_path: string[];
  mandatory_controls: string[];
  authorized_alternatives: string[][];
  approval_activities?: string[];
  terminal_activities?: string[];
  queue_delay_threshold_minutes: number;
  department: string;
  is_active: boolean;
}

export interface SopUpdateRequest {
  sop_name?: string;
  description?: string;
  standard_path?: string[];
  mandatory_controls?: string[];
  authorized_alternatives?: string[][];
  approval_activities?: string[];
  terminal_activities?: string[];
  queue_delay_threshold_minutes?: number;
  department?: string;
  is_active?: boolean;
}

export interface SopPublic {
  id: string;
  organization_id: string;
  process_name: string;
  sop_name: string;
  description: string;
  standard_path: string[];
  mandatory_controls: string[];
  authorized_alternatives: string[][];
  approval_activities: string[];
  terminal_activities: string[];
  queue_delay_threshold_minutes: number;
  department: string;
  is_active: boolean;
  version: number;
  created_by: string;
  created_at: string;
  updated_at: string;
}

export interface LiveAnalysisResponse {
  organization_id: string;
  process_name: string;
  available_processes: string[];
  sop_available: boolean;
  sop_id?: string | null;
  sop_name?: string | null;
  sop_version?: number | null;
  sop_updated_at?: string | null;
  sop_source?: 'persisted' | 'manual_fallback' | 'none' | string;
  analysis_timestamp?: string | null;
  data_source?: string;
  processing_time_supported: boolean;
  total_cases: number;
  total_events: number;
  skipped_events: number;
  activity_frequencies: Record<string, number>;
  repeated_activities: LiveRepeatedActivity[];
  process_variants: LiveVariant[];
  directly_follows_graph: Record<string, number>;
  waiting_time_metrics: LiveWaitingMetric[];
  processing_time_metrics: LiveProcessingMetric[];
  deviations: LiveDeviation[];
  recommendations: LiveRecommendation[];
  supporting_case_ids: string[];
  cases: LiveCaseRecord[];
  sop_comparison?: SopComparisonResult | null;
}
