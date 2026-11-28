import * as XLSX from 'xlsx';
import type {
  BeforeItBreaksWorkbookData,
  CaseRow,
  DepartmentKey,
  EmployeeRow,
  EventLogRow,
  PS03WorkbookData,
  PolicyRow,
  SopRow,
} from '../engine/types';

function makeTs(baseMs: number, offsetMin: number): { ms: number; iso: string } {
  const ms = baseMs + offsetMin * 60000;
  return { ms, iso: new Date(ms).toISOString() };
}

interface TraceSpec {
  id: string;
  priority: string;
  complexity: string;
  openedOffsetMin: number;
  status: string;
  routeAuth: string;
  channel: string;
  site: string;
  steps: Array<{
    activity: string;
    waitMin: number;
    workMin: number;
    actor: string;
    dept: string;
    system: string;
    incomplete?: boolean;
  }>;
}

function buildShuffledPs03(
  departmentKey: Exclude<DepartmentKey, 'before'>,
  fileName: string,
  baseIso: string,
  employees: EmployeeRow[],
  sop: SopRow[],
  policies: PolicyRow[],
  specs: TraceSpec[]
): PS03WorkbookData {
  const baseMs = Date.parse(baseIso);
  const cases: CaseRow[] = [];
  const events: EventLogRow[] = [];
  let evtCounter = 1;

  for (const spec of specs) {
    const opened = makeTs(baseMs, spec.openedOffsetMin);
    cases.push({
      case_id: spec.id,
      priority: spec.priority,
      complexity: spec.complexity,
      opened_at: opened.ms,
      opened_at_iso: opened.iso,
      status: spec.status,
      route_authorization: spec.routeAuth,
      channel: spec.channel,
      site: spec.site,
    });

    let cursorMin = spec.openedOffsetMin;
    spec.steps.forEach((st, idx) => {
      const stepInstance = `${spec.id}-S${idx + 1}`;
      cursorMin += st.waitMin;
      const startTs = makeTs(baseMs, cursorMin);
      events.push({
        event_id: `EVT-${evtCounter++}`,
        case_id: spec.id,
        activity: st.activity,
        lifecycle: 'Start',
        timestamp: startTs.ms,
        timestamp_iso: startTs.iso,
        actor_id: st.actor,
        department: st.dept,
        system: st.system,
        step_instance: stepInstance,
      });

      if (!st.incomplete) {
        cursorMin += st.workMin;
        const endTs = makeTs(baseMs, cursorMin);
        events.push({
          event_id: `EVT-${evtCounter++}`,
          case_id: spec.id,
          activity: st.activity,
          lifecycle: 'Complete',
          timestamp: endTs.ms,
          timestamp_iso: endTs.iso,
          actor_id: st.actor,
          department: st.dept,
          system: st.system,
          step_instance: stepInstance,
        });
      }
    });
  }

  // Deterministic shuffle so Event_Log rows arrive out-of-order just like real exports
  const shuffled = [...events].sort((a, b) => {
    const ha = (a.event_id.charCodeAt(a.event_id.length - 1) * 31 + a.case_id.charCodeAt(a.case_id.length - 1)) % 97;
    const hb = (b.event_id.charCodeAt(b.event_id.length - 1) * 31 + b.case_id.charCodeAt(b.case_id.length - 1)) % 97;
    return ha - hb;
  });

  return {
    departmentKey,
    fileName,
    employees,
    cases,
    events: shuffled,
    sop,
    policies,
    warnings: [],
  };
}

const DEFAULT_POLICIES: PolicyRow[] = [
  { policy_id: 'P1', description: 'Pair Start and Complete by case_id + step_instance; sort by timestamp.' },
  { policy_id: 'P2', description: 'Wait = activity Start minus prior Complete (first step: Cases.opened_at).' },
  { policy_id: 'P3', description: 'Alternative SOP route is valid only when route_authorization = Approved.' },
  { policy_id: 'P4', description: 'Incomplete cases are never treated as completed violations.' },
  { policy_id: 'P5', description: 'Repeated approvals and rework require investigation; not all deviations are violations.' },
];

export function createSyntheticOnboarding(): PS03WorkbookData {
  const employees: EmployeeRow[] = [
    { actor_id: 'EMP-101', department: 'People Ops', role: 'Onboarding Specialist', site: 'Bengaluru' },
    { actor_id: 'EMP-102', department: 'Hiring Manager', role: 'Engineering Lead', site: 'Bengaluru' },
    { actor_id: 'EMP-103', department: 'InfoSec', role: 'Security Analyst', site: 'Remote' },
    { actor_id: 'EMP-104', department: 'IT Provisioning', role: 'Systems Admin', site: 'Bengaluru' },
    { actor_id: 'EMP-105', department: 'Compliance', role: 'Background Auditor', site: 'Mumbai' },
  ];
  const sop: SopRow[] = [
    { route: 'Standard', sequence: 1, activity: 'Offer Accepted', control: 'Optional' },
    { route: 'Standard', sequence: 2, activity: 'Background Check', control: 'Required' },
    { route: 'Standard', sequence: 3, activity: 'Manager Approval', control: 'Required' },
    { route: 'Standard', sequence: 4, activity: 'Security Training', control: 'Required' },
    { route: 'Standard', sequence: 5, activity: 'IT Provisioning', control: 'Optional' },
    { route: 'Standard', sequence: 6, activity: 'Day One Ready', control: 'Optional' },
    { route: 'Internal Transfer Fast-Track', sequence: 1, activity: 'Offer Accepted', control: 'Optional' },
    { route: 'Internal Transfer Fast-Track', sequence: 2, activity: 'Manager Approval', control: 'Required' },
    { route: 'Internal Transfer Fast-Track', sequence: 3, activity: 'IT Provisioning', control: 'Optional' },
    { route: 'Internal Transfer Fast-Track', sequence: 4, activity: 'Day One Ready', control: 'Optional' },
  ];

  const specs: TraceSpec[] = [
    {
      id: 'ONB-1001', priority: 'Medium', complexity: 'Standard', openedOffsetMin: 0,
      status: 'Completed', routeAuth: 'Standard', channel: 'Workday', site: 'Bengaluru',
      steps: [
        { activity: 'Offer Accepted', waitMin: 15, workMin: 20, actor: 'EMP-101', dept: 'People Ops', system: 'Workday' },
        { activity: 'Background Check', waitMin: 40, workMin: 45, actor: 'EMP-105', dept: 'Compliance', system: 'VerifyHub' },
        { activity: 'Manager Approval', waitMin: 35, workMin: 15, actor: 'EMP-102', dept: 'Hiring Manager', system: 'Workday' },
        { activity: 'Security Training', waitMin: 25, workMin: 30, actor: 'EMP-103', dept: 'InfoSec', system: 'LearnSec' },
        { activity: 'IT Provisioning', waitMin: 30, workMin: 35, actor: 'EMP-104', dept: 'IT Provisioning', system: 'Okta' },
        { activity: 'Day One Ready', waitMin: 10, workMin: 10, actor: 'EMP-101', dept: 'People Ops', system: 'Workday' },
      ],
    },
    {
      id: 'ONB-1002', priority: 'Low', complexity: 'Standard', openedOffsetMin: 60,
      status: 'Completed', routeAuth: 'Standard', channel: 'Workday', site: 'Mumbai',
      steps: [
        { activity: 'Offer Accepted', waitMin: 10, workMin: 20, actor: 'EMP-101', dept: 'People Ops', system: 'Workday' },
        { activity: 'Background Check', waitMin: 35, workMin: 40, actor: 'EMP-105', dept: 'Compliance', system: 'VerifyHub' },
        { activity: 'Manager Approval', waitMin: 30, workMin: 15, actor: 'EMP-102', dept: 'Hiring Manager', system: 'Workday' },
        { activity: 'Security Training', waitMin: 20, workMin: 30, actor: 'EMP-103', dept: 'InfoSec', system: 'LearnSec' },
        { activity: 'IT Provisioning', waitMin: 25, workMin: 35, actor: 'EMP-104', dept: 'IT Provisioning', system: 'Okta' },
        { activity: 'Day One Ready', waitMin: 10, workMin: 10, actor: 'EMP-101', dept: 'People Ops', system: 'Workday' },
      ],
    },
    {
      id: 'ONB-1003', priority: 'High', complexity: 'Complex', openedOffsetMin: 120,
      status: 'Completed', routeAuth: 'Standard', channel: 'Email', site: 'Bengaluru',
      steps: [
        { activity: 'Offer Accepted', waitMin: 15, workMin: 15, actor: 'EMP-101', dept: 'People Ops', system: 'Workday' },
        { activity: 'Background Check', waitMin: 45, workMin: 45, actor: 'EMP-105', dept: 'Compliance', system: 'VerifyHub' },
        { activity: 'Manager Approval', waitMin: 50, workMin: 15, actor: 'EMP-102', dept: 'Hiring Manager', system: 'Workday' },
        { activity: 'Manager Approval', waitMin: 65, workMin: 20, actor: 'EMP-102', dept: 'Hiring Manager', system: 'Workday' },
        { activity: 'Security Training', waitMin: 25, workMin: 30, actor: 'EMP-103', dept: 'InfoSec', system: 'LearnSec' },
        { activity: 'IT Provisioning', waitMin: 35, workMin: 35, actor: 'EMP-104', dept: 'IT Provisioning', system: 'Okta' },
        { activity: 'Day One Ready', waitMin: 10, workMin: 10, actor: 'EMP-101', dept: 'People Ops', system: 'Workday' },
      ],
    },
    {
      id: 'ONB-1004', priority: 'High', complexity: 'Standard', openedOffsetMin: 180,
      status: 'Completed', routeAuth: 'Standard', channel: 'Portal', site: 'Remote',
      steps: [
        { activity: 'Offer Accepted', waitMin: 12, workMin: 18, actor: 'EMP-101', dept: 'People Ops', system: 'Workday' },
        { activity: 'Background Check', waitMin: 40, workMin: 40, actor: 'EMP-105', dept: 'Compliance', system: 'VerifyHub' },
        { activity: 'Manager Approval', waitMin: 30, workMin: 15, actor: 'EMP-102', dept: 'Hiring Manager', system: 'Workday' },
        // Missing Security Training control
        { activity: 'IT Provisioning', waitMin: 55, workMin: 30, actor: 'EMP-104', dept: 'IT Provisioning', system: 'Okta' },
        { activity: 'Day One Ready', waitMin: 10, workMin: 10, actor: 'EMP-101', dept: 'People Ops', system: 'Workday' },
      ],
    },
    {
      id: 'ONB-1005', priority: 'Medium', complexity: 'Low', openedOffsetMin: 240,
      status: 'Completed', routeAuth: 'Approved', channel: 'Workday', site: 'Bengaluru',
      steps: [
        { activity: 'Offer Accepted', waitMin: 10, workMin: 15, actor: 'EMP-101', dept: 'People Ops', system: 'Workday' },
        { activity: 'Manager Approval', waitMin: 20, workMin: 15, actor: 'EMP-102', dept: 'Hiring Manager', system: 'Workday' },
        { activity: 'IT Provisioning', waitMin: 20, workMin: 30, actor: 'EMP-104', dept: 'IT Provisioning', system: 'Okta' },
        { activity: 'Day One Ready', waitMin: 8, workMin: 10, actor: 'EMP-101', dept: 'People Ops', system: 'Workday' },
      ],
    },
    {
      id: 'ONB-1006', priority: 'High', complexity: 'Low', openedOffsetMin: 300,
      status: 'Completed', routeAuth: 'None', channel: 'Slack', site: 'Remote',
      steps: [
        { activity: 'Offer Accepted', waitMin: 10, workMin: 15, actor: 'EMP-101', dept: 'People Ops', system: 'Workday' },
        { activity: 'Manager Approval', waitMin: 25, workMin: 15, actor: 'EMP-102', dept: 'Hiring Manager', system: 'Workday' },
        { activity: 'IT Provisioning', waitMin: 30, workMin: 25, actor: 'EMP-104', dept: 'IT Provisioning', system: 'Okta' },
        { activity: 'Day One Ready', waitMin: 8, workMin: 10, actor: 'EMP-101', dept: 'People Ops', system: 'Workday' },
      ],
    },
    {
      id: 'ONB-1007', priority: 'Medium', complexity: 'Complex', openedOffsetMin: 360,
      status: 'Completed', routeAuth: 'Standard', channel: 'Workday', site: 'Mumbai',
      steps: [
        { activity: 'Offer Accepted', waitMin: 15, workMin: 20, actor: 'EMP-101', dept: 'People Ops', system: 'Workday' },
        { activity: 'Background Check', waitMin: 35, workMin: 40, actor: 'EMP-105', dept: 'Compliance', system: 'VerifyHub' },
        { activity: 'Manager Approval', waitMin: 40, workMin: 15, actor: 'EMP-102', dept: 'Hiring Manager', system: 'Workday' },
        { activity: 'Security Training', waitMin: 25, workMin: 30, actor: 'EMP-103', dept: 'InfoSec', system: 'LearnSec' },
        { activity: 'IT Provisioning', waitMin: 70, workMin: 40, actor: 'EMP-104', dept: 'IT Provisioning', system: 'Okta' },
        { activity: 'IT Provisioning', waitMin: 45, workMin: 30, actor: 'EMP-104', dept: 'IT Provisioning', system: 'Okta' },
        { activity: 'Day One Ready', waitMin: 10, workMin: 10, actor: 'EMP-101', dept: 'People Ops', system: 'Workday' },
      ],
    },
    {
      id: 'ONB-1008', priority: 'High', complexity: 'Standard', openedOffsetMin: 420,
      status: 'In Progress', routeAuth: 'Standard', channel: 'Workday', site: 'Bengaluru',
      steps: [
        { activity: 'Offer Accepted', waitMin: 12, workMin: 18, actor: 'EMP-101', dept: 'People Ops', system: 'Workday' },
        { activity: 'Background Check', waitMin: 45, workMin: 40, actor: 'EMP-105', dept: 'Compliance', system: 'VerifyHub' },
        { activity: 'Manager Approval', waitMin: 60, workMin: 0, actor: 'EMP-102', dept: 'Hiring Manager', system: 'Workday', incomplete: true },
      ],
    },
  ];

  return buildShuffledPs03('onboarding', 'employee_onboarding_synthetic.xlsx', '2026-11-02T08:00:00Z', employees, sop, DEFAULT_POLICIES, specs);
}

export function createSyntheticIncident(): PS03WorkbookData {
  const employees: EmployeeRow[] = [
    { actor_id: 'INC-201', department: 'Service Desk', role: 'L1 Analyst', site: 'Austin' },
    { actor_id: 'INC-202', department: 'SRE Core', role: 'Site Reliability Eng', site: 'Austin' },
    { actor_id: 'INC-203', department: 'Change Advisory', role: 'CAB Approver', site: 'London' },
    { actor_id: 'INC-204', department: 'QA Validation', role: 'Release Verifier', site: 'Austin' },
  ];
  const sop: SopRow[] = [
    { route: 'Standard', sequence: 1, activity: 'Log Ticket', control: 'Optional' },
    { route: 'Standard', sequence: 2, activity: 'Triage', control: 'Required' },
    { route: 'Standard', sequence: 3, activity: 'Investigate', control: 'Optional' },
    { route: 'Standard', sequence: 4, activity: 'Change Approval', control: 'Required' },
    { route: 'Standard', sequence: 5, activity: 'Resolve', control: 'Optional' },
    { route: 'Standard', sequence: 6, activity: 'Verify Recovery', control: 'Required' },
    { route: 'Standard', sequence: 7, activity: 'Close', control: 'Optional' },
    { route: 'Known-Error Runbook', sequence: 1, activity: 'Log Ticket', control: 'Optional' },
    { route: 'Known-Error Runbook', sequence: 2, activity: 'Triage', control: 'Required' },
    { route: 'Known-Error Runbook', sequence: 3, activity: 'Resolve', control: 'Optional' },
    { route: 'Known-Error Runbook', sequence: 4, activity: 'Verify Recovery', control: 'Required' },
    { route: 'Known-Error Runbook', sequence: 5, activity: 'Close', control: 'Optional' },
  ];

  const specs: TraceSpec[] = [
    {
      id: 'INC-501', priority: 'Medium', complexity: 'Standard', openedOffsetMin: 0,
      status: 'Completed', routeAuth: 'Standard', channel: 'PagerDuty', site: 'Austin',
      steps: [
        { activity: 'Log Ticket', waitMin: 5, workMin: 8, actor: 'INC-201', dept: 'Service Desk', system: 'ServiceNow' },
        { activity: 'Triage', waitMin: 15, workMin: 15, actor: 'INC-201', dept: 'Service Desk', system: 'ServiceNow' },
        { activity: 'Investigate', waitMin: 25, workMin: 35, actor: 'INC-202', dept: 'SRE Core', system: 'Datadog' },
        { activity: 'Change Approval', waitMin: 30, workMin: 12, actor: 'INC-203', dept: 'Change Advisory', system: 'Jira' },
        { activity: 'Resolve', waitMin: 15, workMin: 30, actor: 'INC-202', dept: 'SRE Core', system: 'K8s' },
        { activity: 'Verify Recovery', waitMin: 10, workMin: 15, actor: 'INC-204', dept: 'QA Validation', system: 'Datadog' },
        { activity: 'Close', waitMin: 5, workMin: 5, actor: 'INC-201', dept: 'Service Desk', system: 'ServiceNow' },
      ],
    },
    {
      id: 'INC-502', priority: 'High', complexity: 'Low', openedOffsetMin: 30,
      status: 'Completed', routeAuth: 'Approved', channel: 'Alert', site: 'Austin',
      steps: [
        { activity: 'Log Ticket', waitMin: 4, workMin: 6, actor: 'INC-201', dept: 'Service Desk', system: 'ServiceNow' },
        { activity: 'Triage', waitMin: 10, workMin: 12, actor: 'INC-201', dept: 'Service Desk', system: 'ServiceNow' },
        { activity: 'Resolve', waitMin: 12, workMin: 20, actor: 'INC-202', dept: 'SRE Core', system: 'Runbook' },
        { activity: 'Verify Recovery', waitMin: 8, workMin: 12, actor: 'INC-204', dept: 'QA Validation', system: 'Datadog' },
        { activity: 'Close', waitMin: 4, workMin: 5, actor: 'INC-201', dept: 'Service Desk', system: 'ServiceNow' },
      ],
    },
    {
      id: 'INC-503', priority: 'Critical', complexity: 'High', openedOffsetMin: 75,
      status: 'Completed', routeAuth: 'Standard', channel: 'PagerDuty', site: 'London',
      steps: [
        { activity: 'Log Ticket', waitMin: 5, workMin: 8, actor: 'INC-201', dept: 'Service Desk', system: 'ServiceNow' },
        { activity: 'Triage', waitMin: 20, workMin: 15, actor: 'INC-201', dept: 'Service Desk', system: 'ServiceNow' },
        { activity: 'Investigate', waitMin: 35, workMin: 45, actor: 'INC-202', dept: 'SRE Core', system: 'Datadog' },
        { activity: 'Change Approval', waitMin: 45, workMin: 12, actor: 'INC-203', dept: 'Change Advisory', system: 'Jira' },
        { activity: 'Change Approval', waitMin: 55, workMin: 15, actor: 'INC-203', dept: 'Change Advisory', system: 'Jira' },
        { activity: 'Resolve', waitMin: 20, workMin: 35, actor: 'INC-202', dept: 'SRE Core', system: 'K8s' },
        { activity: 'Verify Recovery', waitMin: 15, workMin: 15, actor: 'INC-204', dept: 'QA Validation', system: 'Datadog' },
        { activity: 'Close', waitMin: 5, workMin: 5, actor: 'INC-201', dept: 'Service Desk', system: 'ServiceNow' },
      ],
    },
    {
      id: 'INC-504', priority: 'High', complexity: 'Standard', openedOffsetMin: 120,
      status: 'Completed', routeAuth: 'Standard', channel: 'Slack', site: 'Austin',
      steps: [
        { activity: 'Log Ticket', waitMin: 5, workMin: 6, actor: 'INC-201', dept: 'Service Desk', system: 'ServiceNow' },
        { activity: 'Triage', waitMin: 15, workMin: 15, actor: 'INC-201', dept: 'Service Desk', system: 'ServiceNow' },
        { activity: 'Investigate', waitMin: 25, workMin: 30, actor: 'INC-202', dept: 'SRE Core', system: 'Datadog' },
        { activity: 'Change Approval', waitMin: 30, workMin: 12, actor: 'INC-203', dept: 'Change Advisory', system: 'Jira' },
        { activity: 'Resolve', waitMin: 15, workMin: 25, actor: 'INC-202', dept: 'SRE Core', system: 'K8s' },
        // Skipped Verify Recovery
        { activity: 'Close', waitMin: 10, workMin: 5, actor: 'INC-201', dept: 'Service Desk', system: 'ServiceNow' },
      ],
    },
    {
      id: 'INC-505', priority: 'Critical', complexity: 'High', openedOffsetMin: 160,
      status: 'Open', routeAuth: 'Standard', channel: 'PagerDuty', site: 'Austin',
      steps: [
        { activity: 'Log Ticket', waitMin: 3, workMin: 7, actor: 'INC-201', dept: 'Service Desk', system: 'ServiceNow' },
        { activity: 'Triage', waitMin: 12, workMin: 14, actor: 'INC-201', dept: 'Service Desk', system: 'ServiceNow' },
        { activity: 'Investigate', waitMin: 40, workMin: 0, actor: 'INC-202', dept: 'SRE Core', system: 'Datadog', incomplete: true },
      ],
    },
  ];

  return buildShuffledPs03('incident', 'it_incident_synthetic.xlsx', '2026-11-05T10:00:00Z', employees, sop, DEFAULT_POLICIES, specs);
}

export function createSyntheticProcure(): PS03WorkbookData {
  const employees: EmployeeRow[] = [
    { actor_id: 'FIN-301', department: 'Procurement', role: 'Buyer', site: 'Chicago' },
    { actor_id: 'FIN-302', department: 'Finance Control', role: 'Budget Approver', site: 'Chicago' },
    { actor_id: 'FIN-303', department: 'Receiving Ops', role: 'Warehouse Lead', site: 'Dallas' },
    { actor_id: 'FIN-304', department: 'Accounts Payable', role: 'AP Specialist', site: 'Chicago' },
  ];
  const sop: SopRow[] = [
    { route: 'Standard', sequence: 1, activity: 'Requisition', control: 'Optional' },
    { route: 'Standard', sequence: 2, activity: 'Budget Approval', control: 'Required' },
    { route: 'Standard', sequence: 3, activity: 'PO Issue', control: 'Optional' },
    { route: 'Standard', sequence: 4, activity: 'Goods Receipt', control: 'Required' },
    { route: 'Standard', sequence: 5, activity: 'Three-Way Match', control: 'Required' },
    { route: 'Standard', sequence: 6, activity: 'Payment Release', control: 'Optional' },
    { route: 'Catalog Pre-Approved', sequence: 1, activity: 'Requisition', control: 'Optional' },
    { route: 'Catalog Pre-Approved', sequence: 2, activity: 'PO Issue', control: 'Optional' },
    { route: 'Catalog Pre-Approved', sequence: 3, activity: 'Goods Receipt', control: 'Required' },
    { route: 'Catalog Pre-Approved', sequence: 4, activity: 'Three-Way Match', control: 'Required' },
    { route: 'Catalog Pre-Approved', sequence: 5, activity: 'Payment Release', control: 'Optional' },
  ];

  const specs: TraceSpec[] = [
    {
      id: 'P2P-901', priority: 'Medium', complexity: 'Standard', openedOffsetMin: 0,
      status: 'Completed', routeAuth: 'Standard', channel: 'Coupa', site: 'Chicago',
      steps: [
        { activity: 'Requisition', waitMin: 15, workMin: 20, actor: 'FIN-301', dept: 'Procurement', system: 'Coupa' },
        { activity: 'Budget Approval', waitMin: 50, workMin: 15, actor: 'FIN-302', dept: 'Finance Control', system: 'SAP' },
        { activity: 'PO Issue', waitMin: 25, workMin: 20, actor: 'FIN-301', dept: 'Procurement', system: 'Coupa' },
        { activity: 'Goods Receipt', waitMin: 60, workMin: 25, actor: 'FIN-303', dept: 'Receiving Ops', system: 'WMS' },
        { activity: 'Three-Way Match', waitMin: 35, workMin: 20, actor: 'FIN-304', dept: 'Accounts Payable', system: 'SAP' },
        { activity: 'Payment Release', waitMin: 20, workMin: 15, actor: 'FIN-304', dept: 'Accounts Payable', system: 'SAP' },
      ],
    },
    {
      id: 'P2P-902', priority: 'Low', complexity: 'Low', openedOffsetMin: 40,
      status: 'Completed', routeAuth: 'Approved', channel: 'Catalog', site: 'Chicago',
      steps: [
        { activity: 'Requisition', waitMin: 10, workMin: 15, actor: 'FIN-301', dept: 'Procurement', system: 'Coupa' },
        { activity: 'PO Issue', waitMin: 15, workMin: 15, actor: 'FIN-301', dept: 'Procurement', system: 'Coupa' },
        { activity: 'Goods Receipt', waitMin: 45, workMin: 20, actor: 'FIN-303', dept: 'Receiving Ops', system: 'WMS' },
        { activity: 'Three-Way Match', waitMin: 25, workMin: 15, actor: 'FIN-304', dept: 'Accounts Payable', system: 'SAP' },
        { activity: 'Payment Release', waitMin: 15, workMin: 12, actor: 'FIN-304', dept: 'Accounts Payable', system: 'SAP' },
      ],
    },
    {
      id: 'P2P-903', priority: 'High', complexity: 'Complex', openedOffsetMin: 90,
      status: 'Completed', routeAuth: 'Standard', channel: 'Email', site: 'Dallas',
      steps: [
        { activity: 'Requisition', waitMin: 15, workMin: 20, actor: 'FIN-301', dept: 'Procurement', system: 'Coupa' },
        { activity: 'Budget Approval', waitMin: 55, workMin: 15, actor: 'FIN-302', dept: 'Finance Control', system: 'SAP' },
        { activity: 'PO Issue', waitMin: 30, workMin: 20, actor: 'FIN-301', dept: 'Procurement', system: 'Coupa' },
        { activity: 'Goods Receipt', waitMin: 60, workMin: 25, actor: 'FIN-303', dept: 'Receiving Ops', system: 'WMS' },
        { activity: 'Three-Way Match', waitMin: 40, workMin: 20, actor: 'FIN-304', dept: 'Accounts Payable', system: 'SAP' },
        { activity: 'PO Issue', waitMin: 45, workMin: 20, actor: 'FIN-301', dept: 'Procurement', system: 'Coupa' },
        { activity: 'Three-Way Match', waitMin: 35, workMin: 20, actor: 'FIN-304', dept: 'Accounts Payable', system: 'SAP' },
        { activity: 'Payment Release', waitMin: 20, workMin: 15, actor: 'FIN-304', dept: 'Accounts Payable', system: 'SAP' },
      ],
    },
    {
      id: 'P2P-904', priority: 'High', complexity: 'Standard', openedOffsetMin: 140,
      status: 'Completed', routeAuth: 'None', channel: 'Manual', site: 'Chicago',
      steps: [
        { activity: 'Requisition', waitMin: 10, workMin: 15, actor: 'FIN-301', dept: 'Procurement', system: 'Coupa' },
        { activity: 'PO Issue', waitMin: 20, workMin: 15, actor: 'FIN-301', dept: 'Procurement', system: 'Coupa' },
        { activity: 'Goods Receipt', waitMin: 40, workMin: 20, actor: 'FIN-303', dept: 'Receiving Ops', system: 'WMS' },
        { activity: 'Three-Way Match', waitMin: 30, workMin: 15, actor: 'FIN-304', dept: 'Accounts Payable', system: 'SAP' },
        { activity: 'Payment Release', waitMin: 15, workMin: 12, actor: 'FIN-304', dept: 'Accounts Payable', system: 'SAP' },
      ],
    },
    {
      id: 'P2P-905', priority: 'Medium', complexity: 'Standard', openedOffsetMin: 200,
      status: 'Pending', routeAuth: 'Standard', channel: 'Coupa', site: 'Dallas',
      steps: [
        { activity: 'Requisition', waitMin: 15, workMin: 20, actor: 'FIN-301', dept: 'Procurement', system: 'Coupa' },
        { activity: 'Budget Approval', waitMin: 65, workMin: 15, actor: 'FIN-302', dept: 'Finance Control', system: 'SAP' },
        { activity: 'PO Issue', waitMin: 30, workMin: 0, actor: 'FIN-301', dept: 'Procurement', system: 'Coupa', incomplete: true },
      ],
    },
  ];

  return buildShuffledPs03('procure', 'procure_to_pay_synthetic.xlsx', '2026-11-08T09:00:00Z', employees, sop, DEFAULT_POLICIES, specs);
}

export function createSyntheticBeforeItBreaks(): BeforeItBreaksWorkbookData {
  return {
    departmentKey: 'before',
    fileName: 'before_it_breaks_synthetic.xlsx',
    components: [
      { component_id: 'CMP-AUTH', name: 'Identity & Token Core', domain: 'Security', type: 'Service', criticality: 'Tier-1', version: 'v4.2', owner: 'IAM Guild' },
      { component_id: 'CMP-GW', name: 'Edge API Gateway', domain: 'Platform', type: 'Gateway', criticality: 'Tier-1', version: 'v3.8', owner: 'Platform Edge' },
      { component_id: 'CMP-ORDER', name: 'Order Orchestrator', domain: 'Commerce', type: 'Service', criticality: 'Tier-1', version: 'v2.9', owner: 'Checkout Squad' },
      { component_id: 'CMP-BILL', name: 'Billing Ledger', domain: 'Finance', type: 'Service', criticality: 'Tier-1', version: 'v5.1', owner: 'FinOps' },
      { component_id: 'CMP-BUS', name: 'Domain Event Bus', domain: 'Messaging', type: 'Broker', criticality: 'Tier-1', version: 'v2.4', owner: 'Streaming' },
      { component_id: 'CMP-NOTIFY', name: 'Notification Worker', domain: 'Comms', type: 'Worker', criticality: 'Tier-2', version: 'v1.9', owner: 'Comms Team' },
      { component_id: 'CMP-SEARCH', name: 'Catalog Search Index', domain: 'Discovery', type: 'Index', criticality: 'Tier-2', version: 'v3.0', owner: 'Search' },
      { component_id: 'CMP-LAKE', name: 'Compliance Audit Lake', domain: 'Data', type: 'Warehouse', criticality: 'Tier-3', version: 'v1.4', owner: 'Data Eng' },
    ],
    dependencies: [
      { edge_id: 'DEP-1', consumer_id: 'CMP-GW', provider_id: 'CMP-AUTH', contract_type: 'Auth', strength: 'Hard', evidence: 'Confirmed' },
      { edge_id: 'DEP-2', consumer_id: 'CMP-ORDER', provider_id: 'CMP-GW', contract_type: 'API', strength: 'Hard', evidence: 'Confirmed' },
      { edge_id: 'DEP-3', consumer_id: 'CMP-ORDER', provider_id: 'CMP-AUTH', contract_type: 'Auth', strength: 'Soft', evidence: 'Observed' },
      { edge_id: 'DEP-4', consumer_id: 'CMP-BILL', provider_id: 'CMP-ORDER', contract_type: 'API', strength: 'Hard', evidence: 'Confirmed' },
      { edge_id: 'DEP-5', consumer_id: 'CMP-BUS', provider_id: 'CMP-ORDER', contract_type: 'Event', strength: 'Hard', evidence: 'Observed' },
      { edge_id: 'DEP-6', consumer_id: 'CMP-NOTIFY', provider_id: 'CMP-BUS', contract_type: 'Event', strength: 'Soft', evidence: 'Confirmed' },
      { edge_id: 'DEP-7', consumer_id: 'CMP-LAKE', provider_id: 'CMP-BUS', contract_type: 'Data', strength: 'Hard', evidence: 'Inferred' },
      { edge_id: 'DEP-8', consumer_id: 'CMP-SEARCH', provider_id: 'CMP-GW', contract_type: 'API', strength: 'Soft', evidence: 'Observed' },
      { edge_id: 'DEP-9', consumer_id: 'CMP-LAKE', provider_id: 'CMP-BILL', contract_type: 'Data', strength: 'Hard', evidence: 'Unknown' },
      // Cycle back edge to verify R5 cycle termination
      { edge_id: 'DEP-10', consumer_id: 'CMP-AUTH', provider_id: 'CMP-GW', contract_type: 'API', strength: 'Soft', evidence: 'Observed' },
    ],
    telemetry: [
      { observation_id: 'TEL-1', timestamp: '2026-11-10T11:02:00Z', consumer_id: 'CMP-GW', provider_id: 'CMP-AUTH', calls: 42100, status: 'Timeout', latency_ms: 920 },
      { observation_id: 'TEL-2', timestamp: '2026-11-10T11:03:00Z', consumer_id: 'CMP-ORDER', provider_id: 'CMP-GW', calls: 19400, status: '502', latency_ms: 680 },
      { observation_id: 'TEL-3', timestamp: '2026-11-10T11:05:00Z', consumer_id: 'CMP-BILL', provider_id: 'CMP-ORDER', calls: 8300, status: 'OK', latency_ms: 145 },
      { observation_id: 'TEL-4', timestamp: '2026-11-10T11:06:00Z', consumer_id: 'CMP-NOTIFY', provider_id: 'CMP-BUS', calls: 15200, status: 'OK', latency_ms: 64 },
    ],
    changes: [
      { change_id: 'CHG-101', component_id: 'CMP-AUTH', change_type: 'Auth incompatible', description: 'Enforce strict OIDC v2 claims & deprecate legacy HMAC tokens', urgency: 'High' },
      { change_id: 'CHG-102', component_id: 'CMP-AUTH', change_type: 'Unavailable', description: 'Simulated regional IdP outage drill', urgency: 'Critical' },
      { change_id: 'CHG-103', component_id: 'CMP-ORDER', change_type: 'Event incompatible', description: 'Rename order.placed payload field amount_cents -> total_minor', urgency: 'Medium' },
      { change_id: 'CHG-104', component_id: 'CMP-GW', change_type: 'API incompatible', description: 'Remove deprecated v2 header forwarding on Edge Gateway', urgency: 'High' },
    ],
    rules: [
      'R1: Consumer relies on provider; impact travels provider -> consumer.',
      'R2: Unavailable affects all hop-1 contracts; <X> incompatible filters hop-1 by contract_type X.',
      'R3: After hop 1, all downstream contract types may be exposed.',
      'R4: Hard+Confirmed/Observed=High; Unknown/Inferred=Uncertain; Soft+Confirmed/Observed=Degraded.',
      'R5: Path risk=weakest link; multiple paths=strongest wins; changed node=High; cycles terminate.',
    ],
    warnings: [],
  };
}

/**
 * Generate and trigger browser download of a valid synthetic .xlsx workbook.
 */
export function downloadSampleXlsx(department: DepartmentKey): void {
  const wb = XLSX.utils.book_new();

  if (department === 'before') {
    const data = createSyntheticBeforeItBreaks();
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(data.components), 'Components');
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(data.dependencies), 'Dependencies');
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(data.telemetry), 'Telemetry');
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(data.changes), 'Changes');
    XLSX.utils.book_append_sheet(
      wb,
      XLSX.utils.json_to_sheet(data.rules.map((r, i) => ({ rule_id: `R${i + 1}`, rule: r }))),
      'Rules'
    );
    XLSX.writeFile(wb, data.fileName);
    return;
  }

  const data =
    department === 'onboarding'
      ? createSyntheticOnboarding()
      : department === 'incident'
        ? createSyntheticIncident()
        : createSyntheticProcure();

  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.json_to_sheet([{ dataset: data.departmentKey, note: 'Synthetic PS-03 workbook' }]),
    'Readme'
  );
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(data.employees), 'Employees');
  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.json_to_sheet(
      data.cases.map((c) => ({
        case_id: c.case_id,
        priority: c.priority,
        complexity: c.complexity,
        opened_at: c.opened_at_iso,
        status: c.status,
        route_authorization: c.route_authorization,
        channel: c.channel,
        site: c.site,
      }))
    ),
    'Cases'
  );
  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.json_to_sheet(
      data.events.map((e) => ({
        event_id: e.event_id,
        case_id: e.case_id,
        activity: e.activity,
        lifecycle: e.lifecycle,
        timestamp: e.timestamp_iso,
        actor_id: e.actor_id,
        department: e.department,
        system: e.system,
        step_instance: e.step_instance,
      }))
    ),
    'Event_Log'
  );
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(data.sop), 'SOP');
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(data.policies), 'Policies');
  XLSX.writeFile(wb, data.fileName);
}
