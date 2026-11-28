import * as XLSX from 'xlsx';
import type {
  BeforeItBreaksWorkbookData,
  CaseRow,
  ChangeRow,
  ComponentRow,
  DependencyRow,
  DepartmentKey,
  EdgeEvidence,
  EdgeStrength,
  EmployeeRow,
  EventLogRow,
  PS03WorkbookData,
  ParsedWorkbook,
  PolicyRow,
  SopRow,
  TelemetryRow,
} from './types';

/**
 * Detect target department tab from filename keywords or sheet layout.
 */
export function detectDepartmentFromName(fileName: string): DepartmentKey | undefined {
  const lower = fileName.toLowerCase();
  if (lower.includes('onboard')) return 'onboarding';
  if (lower.includes('incident')) return 'incident';
  if (lower.includes('procure')) return 'procure';
  if (lower.includes('before')) return 'before';
  return undefined;
}

function normalizeHeader(key: string): string {
  return key.trim().toLowerCase().replace(/[\s-]+/g, '_');
}

function normalizeRowKeys(row: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(row)) {
    if (!k) continue;
    out[normalizeHeader(k)] = v;
  }
  return out;
}

function strCell(val: unknown, fallback = ''): string {
  if (val === null || val === undefined) return fallback;
  return String(val).trim();
}

function numCell(val: unknown, fallback = 0): number {
  if (val === null || val === undefined || val === '') return fallback;
  const n = Number(val);
  return Number.isFinite(n) ? n : fallback;
}

/**
 * Parse Excel serial dates, Date objects, or ISO strings into epoch milliseconds.
 */
export function parseFlexibleTimestamp(val: unknown): { ms: number; iso: string } | null {
  if (val === null || val === undefined || val === '') return null;

  if (val instanceof Date && !Number.isNaN(val.getTime())) {
    return { ms: val.getTime(), iso: val.toISOString() };
  }

  if (typeof val === 'number' && Number.isFinite(val)) {
    // Excel serial date (days since 1899-12-30)
    const parsed = XLSX.SSF.parse_date_code(val);
    if (parsed) {
      const dt = new Date(
        Date.UTC(parsed.y, parsed.m - 1, parsed.d, parsed.H, parsed.M, Math.floor(parsed.S))
      );
      if (!Number.isNaN(dt.getTime())) {
        return { ms: dt.getTime(), iso: dt.toISOString() };
      }
    }
  }

  const raw = String(val).trim();
  if (!raw) return null;
  const parsedMs = Date.parse(raw);
  if (!Number.isNaN(parsedMs)) {
    return { ms: parsedMs, iso: new Date(parsedMs).toISOString() };
  }

  return null;
}

function findSheetName(workbook: XLSX.WorkBook, expected: string): string | undefined {
  const target = expected.toLowerCase();
  return workbook.SheetNames.find((s) => s.trim().toLowerCase() === target);
}

function readSheetObjects(workbook: XLSX.WorkBook, sheetName: string): Record<string, unknown>[] {
  const sheet = workbook.Sheets[sheetName];
  if (!sheet) return [];
  const raw = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, {
    defval: '',
    raw: true,
  });
  return raw.map(normalizeRowKeys);
}

function isRowBlank(row: Record<string, unknown>): boolean {
  return Object.values(row).every((v) => strCell(v) === '');
}

/**
 * Parse an uploaded .xlsx ArrayBuffer into either a PS-03 workbook or a Before It Breaks workbook.
 */
export function parseWorkbookBuffer(
  buffer: ArrayBuffer,
  fileName: string,
  fallbackDepartment?: DepartmentKey
): ParsedWorkbook {
  if (!buffer || buffer.byteLength === 0) {
    return { ok: false, error: `File "${fileName}" is empty.` };
  }

  let workbook: XLSX.WorkBook;
  try {
    workbook = XLSX.read(buffer, { type: 'array', cellDates: false });
  } catch (err) {
    return {
      ok: false,
      error: `Could not read "${fileName}" as an Excel workbook: ${err instanceof Error ? err.message : 'Invalid file'}`,
    };
  }

  if (!workbook.SheetNames.length) {
    return { ok: false, error: `Workbook "${fileName}" contains no sheets.` };
  }

  const detected = detectDepartmentFromName(fileName) ?? fallbackDepartment;
  const hasBeforeSheets = Boolean(
    findSheetName(workbook, 'Components') && findSheetName(workbook, 'Dependencies')
  );
  const hasPs03Sheets = Boolean(
    findSheetName(workbook, 'Cases') &&
      findSheetName(workbook, 'Event_Log') &&
      findSheetName(workbook, 'SOP')
  );

  if (detected === 'before' || (hasBeforeSheets && !hasPs03Sheets)) {
    return parseBeforeItBreaksWorkbook(workbook, fileName);
  }

  const ps03Dept: Exclude<DepartmentKey, 'before'> = detected ?? 'onboarding';
  return parsePs03Workbook(workbook, fileName, ps03Dept);
}

function parsePs03Workbook(
  workbook: XLSX.WorkBook,
  fileName: string,
  departmentKey: Exclude<DepartmentKey, 'before'>
): ParsedWorkbook {
  const requiredSheets = ['Employees', 'Cases', 'Event_Log', 'SOP'];
  const missingSheets = requiredSheets.filter((name) => !findSheetName(workbook, name));
  if (missingSheets.length > 0) {
    return {
      ok: false,
      detectedDepartment: departmentKey,
      error: `Missing required sheet(s) in "${fileName}": ${missingSheets.join(', ')}. Expected Readme, Employees, Cases, Event_Log, SOP, Policies.`,
    };
  }

  const warnings: string[] = [];

  // Employees
  const empRows = readSheetObjects(workbook, findSheetName(workbook, 'Employees')!);
  const employees: EmployeeRow[] = [];
  for (const r of empRows) {
    if (isRowBlank(r)) continue;
    const actor_id = strCell(r.actor_id);
    if (!actor_id) {
      warnings.push('Skipped Employee row with blank actor_id.');
      continue;
    }
    employees.push({
      actor_id,
      department: strCell(r.department, 'Unassigned'),
      role: strCell(r.role, 'Staff'),
      site: strCell(r.site, 'HQ'),
    });
  }

  // Cases
  const caseRows = readSheetObjects(workbook, findSheetName(workbook, 'Cases')!);
  const cases: CaseRow[] = [];
  for (const r of caseRows) {
    if (isRowBlank(r)) continue;
    const case_id = strCell(r.case_id);
    const opened = parseFlexibleTimestamp(r.opened_at);
    if (!case_id || !opened) {
      warnings.push(`Skipped malformed Case row (${case_id || 'missing case_id'}).`);
      continue;
    }
    cases.push({
      case_id,
      priority: strCell(r.priority, 'Medium'),
      complexity: strCell(r.complexity, 'Standard'),
      opened_at: opened.ms,
      opened_at_iso: opened.iso,
      status: strCell(r.status, 'Completed'),
      route_authorization: strCell(r.route_authorization, 'Standard'),
      channel: strCell(r.channel, 'Portal'),
      site: strCell(r.site, 'HQ'),
    });
  }

  // Event_Log
  const eventRows = readSheetObjects(workbook, findSheetName(workbook, 'Event_Log')!);
  const events: EventLogRow[] = [];
  for (let i = 0; i < eventRows.length; i++) {
    const r = eventRows[i];
    if (isRowBlank(r)) continue;
    const case_id = strCell(r.case_id);
    const activity = strCell(r.activity);
    const ts = parseFlexibleTimestamp(r.timestamp);
    const rawLifecycle = strCell(r.lifecycle).toLowerCase();
    const lifecycle: 'Start' | 'Complete' | null =
      rawLifecycle === 'start' ? 'Start' : rawLifecycle === 'complete' ? 'Complete' : null;

    if (!case_id || !activity || !ts || !lifecycle) {
      warnings.push(`Skipped malformed Event_Log row #${i + 2} (${case_id || 'no case_id'}).`);
      continue;
    }
    events.push({
      event_id: strCell(r.event_id, `EVT-${i + 1}`),
      case_id,
      activity,
      lifecycle,
      timestamp: ts.ms,
      timestamp_iso: ts.iso,
      actor_id: strCell(r.actor_id, 'unknown'),
      department: strCell(r.department, 'Operations'),
      system: strCell(r.system, 'Core'),
      step_instance: strCell(r.step_instance, `${activity}-${i + 1}`),
    });
  }

  // SOP
  const sopRows = readSheetObjects(workbook, findSheetName(workbook, 'SOP')!);
  const sop: SopRow[] = [];
  for (const r of sopRows) {
    if (isRowBlank(r)) continue;
    const route = strCell(r.route, 'Standard');
    const activity = strCell(r.activity);
    if (!activity) {
      warnings.push('Skipped SOP row with blank activity.');
      continue;
    }
    sop.push({
      route,
      sequence: numCell(r.sequence, sop.length + 1),
      activity,
      control: strCell(r.control, 'Optional'),
    });
  }

  // Policies (optional)
  const policies: PolicyRow[] = [];
  const policySheet = findSheetName(workbook, 'Policies');
  if (policySheet) {
    for (const r of readSheetObjects(workbook, policySheet)) {
      if (isRowBlank(r)) continue;
      policies.push({
        policy_id: strCell(r.policy_id || r.id, `P${policies.length + 1}`),
        description: strCell(r.description || r.rule || Object.values(r).join(' ')),
      });
    }
  }

  if (cases.length === 0 || events.length === 0 || sop.length === 0) {
    return {
      ok: false,
      detectedDepartment: departmentKey,
      error: `Workbook "${fileName}" has empty required data (Cases: ${cases.length}, Events: ${events.length}, SOP: ${sop.length}).`,
    };
  }

  const data: PS03WorkbookData = {
    departmentKey,
    fileName,
    employees,
    cases,
    events,
    sop,
    policies,
    warnings,
  };
  return { ok: true, kind: 'ps03', data };
}

function parseBeforeItBreaksWorkbook(
  workbook: XLSX.WorkBook,
  fileName: string
): ParsedWorkbook {
  const requiredSheets = ['Components', 'Dependencies', 'Changes'];
  const missing = requiredSheets.filter((s) => !findSheetName(workbook, s));
  if (missing.length > 0) {
    return {
      ok: false,
      detectedDepartment: 'before',
      error: `Missing required sheet(s) in "${fileName}": ${missing.join(', ')}. Expected Components, Dependencies, Telemetry, Changes, Rules.`,
    };
  }

  const warnings: string[] = [];

  const compRows = readSheetObjects(workbook, findSheetName(workbook, 'Components')!);
  const components: ComponentRow[] = [];
  for (const r of compRows) {
    if (isRowBlank(r)) continue;
    const component_id = strCell(r.component_id);
    if (!component_id) {
      warnings.push('Skipped Component row with blank component_id.');
      continue;
    }
    components.push({
      component_id,
      name: strCell(r.name, component_id),
      domain: strCell(r.domain, 'Platform'),
      type: strCell(r.type, 'Service'),
      criticality: strCell(r.criticality, 'Tier-2'),
      version: strCell(r.version, '1.0'),
      owner: strCell(r.owner, 'Platform Team'),
    });
  }

  const depRows = readSheetObjects(workbook, findSheetName(workbook, 'Dependencies')!);
  const dependencies: DependencyRow[] = [];
  for (let i = 0; i < depRows.length; i++) {
    const r = depRows[i];
    if (isRowBlank(r)) continue;
    const consumer_id = strCell(r.consumer_id);
    const provider_id = strCell(r.provider_id);
    if (!consumer_id || !provider_id) {
      warnings.push(`Skipped malformed Dependency row #${i + 2}.`);
      continue;
    }
    const rawStrength = strCell(r.strength, 'Hard').toLowerCase();
    const strength: EdgeStrength = rawStrength === 'soft' ? 'Soft' : 'Hard';

    const rawEvidence = strCell(r.evidence, 'Unknown').toLowerCase();
    let evidence: EdgeEvidence = 'Unknown';
    if (rawEvidence === 'confirmed') evidence = 'Confirmed';
    else if (rawEvidence === 'observed') evidence = 'Observed';
    else if (rawEvidence === 'inferred') evidence = 'Inferred';

    dependencies.push({
      edge_id: strCell(r.edge_id, `EDGE-${i + 1}`),
      consumer_id,
      provider_id,
      contract_type: strCell(r.contract_type, 'API'),
      strength,
      evidence,
    });
  }

  const telemetry: TelemetryRow[] = [];
  const telSheet = findSheetName(workbook, 'Telemetry');
  if (telSheet) {
    for (let i = 0; i < readSheetObjects(workbook, telSheet).length; i++) {
      const r = readSheetObjects(workbook, telSheet)[i];
      if (isRowBlank(r)) continue;
      const consumer_id = strCell(r.consumer_id);
      const provider_id = strCell(r.provider_id);
      if (!consumer_id || !provider_id) continue;
      telemetry.push({
        observation_id: strCell(r.observation_id, `OBS-${i + 1}`),
        timestamp: strCell(r.timestamp),
        consumer_id,
        provider_id,
        calls: numCell(r.calls, 0),
        status: strCell(r.status, 'OK'),
        latency_ms: numCell(r.latency_ms, 0),
      });
    }
  }

  const changeRows = readSheetObjects(workbook, findSheetName(workbook, 'Changes')!);
  const changes: ChangeRow[] = [];
  for (let i = 0; i < changeRows.length; i++) {
    const r = changeRows[i];
    if (isRowBlank(r)) continue;
    const component_id = strCell(r.component_id);
    if (!component_id) {
      warnings.push(`Skipped Change row #${i + 2} missing component_id.`);
      continue;
    }
    changes.push({
      change_id: strCell(r.change_id, `CHG-${i + 1}`),
      component_id,
      change_type: strCell(r.change_type, 'Unavailable'),
      description: strCell(r.description),
      urgency: strCell(r.urgency, 'High'),
    });
  }

  const rules: string[] = [];
  const rulesSheet = findSheetName(workbook, 'Rules');
  if (rulesSheet) {
    for (const r of readSheetObjects(workbook, rulesSheet)) {
      if (isRowBlank(r)) continue;
      rules.push(Object.values(r).map((v) => strCell(v)).filter(Boolean).join(' — '));
    }
  }

  if (components.length === 0) {
    return {
      ok: false,
      detectedDepartment: 'before',
      error: `Workbook "${fileName}" has zero valid components.`,
    };
  }

  const data: BeforeItBreaksWorkbookData = {
    departmentKey: 'before',
    fileName,
    components,
    dependencies,
    telemetry,
    changes,
    rules,
    warnings,
  };
  return { ok: true, kind: 'before', data };
}

/**
 * Convert an array of flat records into a downloadable CSV string.
 */
export function toCsvString(headers: string[], rows: Array<Array<string | number>>): string {
  const escape = (val: string | number) => {
    const s = String(val ?? '');
    if (/[",\n]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
    return s;
  };
  return [headers.map(escape).join(','), ...rows.map((r) => r.map(escape).join(','))].join('\n');
}
