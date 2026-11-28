import type {
  ActivityBottleneck,
  CaseRow,
  CaseTag,
  DeviationFinding,
  DeviationVerdictType,
  EventLogRow,
  GroupBottleneck,
  PS03AnalysisResult,
  PS03WorkbookData,
  PendingSopStep,
  ProcessEdge,
  ReconstructedCase,
  ReconstructedStep,
  SopRow,
  WhatIfResult,
} from './types';

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function arraysEqual(a: string[], b: string[]): boolean {
  return a.length === b.length && a.every((v, idx) => v === b[idx]);
}

function isRequiredControl(controlValue: string): boolean {
  return /\b(required|mandatory|yes|true|gate|critical)\b/i.test(controlValue.trim());
}

function isApprovalActivity(activity: string, sopControlMap: Map<string, string>): boolean {
  if (/approv|sign.?off|authori[sz]/i.test(activity)) return true;
  const ctrl = sopControlMap.get(activity) || '';
  return /approv/i.test(ctrl);
}

/**
 * Group SOP rows dynamically by route name and sort each route by sequence.
 * Never hardcodes step names.
 */
export function extractSopRoutes(sopRows: SopRow[]): {
  routes: Record<string, SopRow[]>;
  standardRouteName: string;
  standardActivities: string[];
  alternativeRoutes: Array<{ name: string; activities: string[] }>;
  requiredControls: string[];
  controlMap: Map<string, string>;
} {
  const grouped: Record<string, SopRow[]> = {};
  const controlMap = new Map<string, string>();

  for (const row of sopRows) {
    const routeName = row.route.trim() || 'Standard';
    if (!grouped[routeName]) grouped[routeName] = [];
    grouped[routeName].push(row);
    if (!controlMap.has(row.activity) || isRequiredControl(row.control)) {
      controlMap.set(row.activity, row.control);
    }
  }

  for (const routeName of Object.keys(grouped)) {
    grouped[routeName].sort((a, b) => a.sequence - b.sequence);
  }

  const routeNames = Object.keys(grouped);
  const standardRouteName =
    routeNames.find((r) => r.toLowerCase() === 'standard') || routeNames[0] || 'Standard';

  const standardRows = grouped[standardRouteName] || [];
  const standardActivities = standardRows.map((r) => r.activity);

  const requiredControls = standardRows
    .filter((r) => isRequiredControl(r.control))
    .map((r) => r.activity);

  const alternativeRoutes = routeNames
    .filter((name) => name !== standardRouteName)
    .map((name) => ({
      name,
      activities: grouped[name].map((r) => r.activity),
    }));

  return {
    routes: grouped,
    standardRouteName,
    standardActivities,
    alternativeRoutes,
    requiredControls,
    controlMap,
  };
}

/**
 * Policy P1 & P2:
 * Pair Start and Complete by case_id + step_instance, sort by timestamp,
 * and compute waitMinutes = start - prior completion (or Cases.opened_at for first step).
 */
export function reconstructSingleCase(
  caseMeta: CaseRow,
  caseEvents: EventLogRow[],
  sopInfo: ReturnType<typeof extractSopRoutes>,
  activityToDepartment: Map<string, string>
): ReconstructedCase {
  const warningsAppliedIncomplete = caseMeta.status.trim().toLowerCase() !== 'completed';

  // P1: Pair Start and Complete by case_id + step_instance
  const instanceBuckets = new Map<
    string,
    { starts: EventLogRow[]; completes: EventLogRow[] }
  >();

  const sortedEvents = [...caseEvents].sort((a, b) => a.timestamp - b.timestamp);

  for (const ev of sortedEvents) {
    const key = ev.step_instance || `${ev.activity}::${ev.event_id}`;
    if (!instanceBuckets.has(key)) {
      instanceBuckets.set(key, { starts: [], completes: [] });
    }
    const bucket = instanceBuckets.get(key)!;
    if (ev.lifecycle === 'Start') bucket.starts.push(ev);
    else bucket.completes.push(ev);
  }

  interface RawPaired {
    step_instance: string;
    activity: string;
    actor_id: string;
    department: string;
    system: string;
    startTime: number | null;
    completeTime: number | null;
    sortKey: number;
    status: 'done' | 'in_progress';
  }

  const paired: RawPaired[] = [];
  for (const [stepInstance, bucket] of instanceBuckets.entries()) {
    const firstStart = bucket.starts[0] ?? null;
    const lastComplete = bucket.completes[bucket.completes.length - 1] ?? null;
    const refEvent = firstStart ?? lastComplete;
    if (!refEvent) continue;

    const startTime = firstStart ? firstStart.timestamp : lastComplete!.timestamp;
    const completeTime = lastComplete ? lastComplete.timestamp : null;
    paired.push({
      step_instance: stepInstance,
      activity: refEvent.activity,
      actor_id: (lastComplete ?? firstStart)!.actor_id,
      department: (lastComplete ?? firstStart)!.department,
      system: (lastComplete ?? firstStart)!.system,
      startTime,
      completeTime,
      sortKey: startTime,
      status: lastComplete ? 'done' : 'in_progress',
    });
  }

  paired.sort((a, b) => a.sortKey - b.sortKey);

  // P2: Compute waitMinutes & workMinutes
  let priorCompletionMs = caseMeta.opened_at;
  const steps: ReconstructedStep[] = [];
  let totalWait = 0;
  let totalWork = 0;
  let longestWaitStep: string | null = null;
  let longestWaitMinutes = 0;
  let hasUnclosedStep = false;

  for (const p of paired) {
    const stepStart = p.startTime ?? priorCompletionMs;
    const waitMinutes = round2(Math.max(0, (stepStart - priorCompletionMs) / 60000));
    let workMinutes = 0;

    if (p.completeTime !== null) {
      workMinutes = round2(Math.max(0, (p.completeTime - stepStart) / 60000));
      priorCompletionMs = Math.max(priorCompletionMs, p.completeTime);
    } else {
      hasUnclosedStep = true;
    }

    totalWait += waitMinutes;
    totalWork += workMinutes;
    if (waitMinutes > longestWaitMinutes) {
      longestWaitMinutes = waitMinutes;
      longestWaitStep = p.activity;
    }

    steps.push({
      step_instance: p.step_instance,
      activity: p.activity,
      actor_id: p.actor_id,
      department: p.department,
      system: p.system,
      startTime: p.startTime,
      completeTime: p.completeTime,
      waitMinutes,
      workMinutes,
      status: p.status,
    });
  }

  const orderedPath = steps.map((s) => s.activity);
  const lastEventMs = sortedEvents.length
    ? sortedEvents[sortedEvents.length - 1].timestamp
    : caseMeta.opened_at;
  const totalElapsedMinutes = round2(Math.max(0, (lastEventMs - caseMeta.opened_at) / 60000));

  // Policy P4: Incomplete if status != Completed or any step lacks Complete
  const isIncomplete = warningsAppliedIncomplete || hasUnclosedStep || steps.length === 0;

  // Classification (Policies P3, P4, P5)
  const tags: CaseTag[] = [];
  if (isIncomplete) {
    tags.push('Incomplete');
  } else {
    const isStandard = arraysEqual(orderedPath, sopInfo.standardActivities);
    if (isStandard) {
      tags.push('Standard');
    } else {
      const matchedAlt = sopInfo.alternativeRoutes.find((alt) =>
        arraysEqual(orderedPath, alt.activities)
      );
      const isApprovedAuth =
        caseMeta.route_authorization.trim().toLowerCase() === 'approved';

      if (matchedAlt) {
        // P3: approved alternative valid only if route_authorization = "Approved"
        tags.push(isApprovedAuth ? 'Authorized alternative' : 'Unauthorized route');
      } else {
        // Check Missing control (Required SOP activity absent), Repeat approval, Rework loop
        const seenCounts = new Map<string, number>();
        for (const act of orderedPath) {
          seenCounts.set(act, (seenCounts.get(act) || 0) + 1);
        }

        const missingRequired = sopInfo.requiredControls.filter(
          (req) => !seenCounts.has(req)
        );
        if (missingRequired.length > 0) {
          tags.push('Missing control');
        }

        let hasRepeatApproval = false;
        let hasReworkLoop = false;
        for (const [act, count] of seenCounts.entries()) {
          if (count > 1) {
            if (isApprovalActivity(act, sopInfo.controlMap)) {
              hasRepeatApproval = true;
            } else {
              hasReworkLoop = true;
            }
          }
        }
        if (hasRepeatApproval) tags.push('Repeat approval');
        if (hasReworkLoop) tags.push('Rework loop');

        if (tags.length === 0) {
          tags.push('Other deviation');
        }
      }
    }
  }

  // Pending SOP steps for Employee view
  const standardRows = sopInfo.routes[sopInfo.standardRouteName] || [];
  const completedSet = new Set(
    steps.filter((s) => s.status === 'done').map((s) => s.activity)
  );
  const inProgressSet = new Set(
    steps.filter((s) => s.status === 'in_progress').map((s) => s.activity)
  );

  const pendingSteps: PendingSopStep[] = standardRows
    .filter((r) => !completedSet.has(r.activity) && !inProgressSet.has(r.activity))
    .map((r) => ({
      sequence: r.sequence,
      activity: r.activity,
      expectedDepartment: activityToDepartment.get(r.activity) || 'Operations',
      control: r.control,
    }));

  const currentInProgress = steps.find((s) => s.status === 'in_progress');
  let nextUp: { activity: string; department: string } | null = null;
  if (currentInProgress) {
    nextUp = {
      activity: currentInProgress.activity,
      department: currentInProgress.department,
    };
  } else if (pendingSteps.length > 0) {
    nextUp = {
      activity: pendingSteps[0].activity,
      department: pendingSteps[0].expectedDepartment,
    };
  }

  return {
    case_id: caseMeta.case_id,
    priority: caseMeta.priority,
    complexity: caseMeta.complexity,
    channel: caseMeta.channel,
    site: caseMeta.site,
    opened_at_iso: caseMeta.opened_at_iso,
    status: caseMeta.status,
    route_authorization: caseMeta.route_authorization,
    steps,
    orderedPath,
    totalWaitMinutes: round2(totalWait),
    totalWorkMinutes: round2(totalWork),
    totalElapsedMinutes,
    longestWaitStep,
    longestWaitMinutes: round2(longestWaitMinutes),
    tags,
    primaryClassification: tags[0],
    isIncomplete,
    pendingSteps,
    nextUp,
  };
}

/**
 * Full PS-03 analysis across all cases in a workbook.
 */
export function analyzePS03Workbook(workbook: PS03WorkbookData): PS03AnalysisResult {
  const sopInfo = extractSopRoutes(workbook.sop);

  // Infer expected department per activity from observed Event_Log rows
  const deptVotes = new Map<string, Map<string, number>>();
  for (const ev of workbook.events) {
    if (!deptVotes.has(ev.activity)) deptVotes.set(ev.activity, new Map());
    const map = deptVotes.get(ev.activity)!;
    map.set(ev.department, (map.get(ev.department) || 0) + 1);
  }
  const activityToDepartment = new Map<string, string>();
  for (const [act, counts] of deptVotes.entries()) {
    let bestDept = 'Operations';
    let bestCount = -1;
    for (const [dept, cnt] of counts.entries()) {
      if (cnt > bestCount) {
        bestCount = cnt;
        bestDept = dept;
      }
    }
    activityToDepartment.set(act, bestDept);
  }

  // Group events by case_id
  const eventsByCase = new Map<string, EventLogRow[]>();
  for (const ev of workbook.events) {
    if (!eventsByCase.has(ev.case_id)) eventsByCase.set(ev.case_id, []);
    eventsByCase.get(ev.case_id)!.push(ev);
  }

  const cases: ReconstructedCase[] = workbook.cases.map((c) =>
    reconstructSingleCase(c, eventsByCase.get(c.case_id) || [], sopInfo, activityToDepartment)
  );

  const completedCases = cases.filter((c) => !c.isIncomplete);
  const incompleteCases = cases.filter((c) => c.isIncomplete);

  const standardCases = completedCases.filter((c) => c.tags.includes('Standard'));
  const standardAvgMinutes = standardCases.length
    ? round2(
        standardCases.reduce((sum, c) => sum + c.totalElapsedMinutes, 0) /
          standardCases.length
      )
    : completedCases.length
      ? round2(
          completedCases.reduce((sum, c) => sum + c.totalElapsedMinutes, 0) /
            completedCases.length
        )
      : 0;

  const overallAvgElapsedMinutes = completedCases.length
    ? round2(
        completedCases.reduce((sum, c) => sum + c.totalElapsedMinutes, 0) /
          completedCases.length
      )
    : 0;

  // Deviation Verdicts (5% threshold + rule-based Harmful for Missing control & Unauthorized route)
  const deviationTypes: Array<Exclude<CaseTag, 'Standard' | 'Incomplete'>> = [
    'Authorized alternative',
    'Unauthorized route',
    'Repeat approval',
    'Rework loop',
    'Missing control',
    'Other deviation',
  ];

  const deviations: DeviationFinding[] = [];
  for (const devType of deviationTypes) {
    // Policy P4: only completed cases enter violation/deviation verdicts
    const matching = completedCases.filter((c) => c.tags.includes(devType));
    if (matching.length === 0) continue;

    const avgCycle = round2(
      matching.reduce((sum, c) => sum + c.totalElapsedMinutes, 0) / matching.length
    );
    const deltaPct =
      standardAvgMinutes > 0
        ? round2(((avgCycle - standardAvgMinutes) / standardAvgMinutes) * 100)
        : 0;

    let verdict: DeviationVerdictType;
    let verdictBasis: 'Rule-based' | '5% threshold';
    let explanation: string;

    if (devType === 'Missing control' || devType === 'Unauthorized route') {
      verdict = 'Harmful';
      verdictBasis = 'Rule-based';
      explanation =
        devType === 'Missing control'
          ? `Rule-based Harmful: ${matching.length} completed case(s) omitted a Required SOP control (${sopInfo.requiredControls.join(', ') || 'control gate'}).`
          : `Rule-based Harmful: ${matching.length} completed case(s) executed an alternative route without route_authorization = "Approved" (Policy P3).`;
    } else {
      verdictBasis = '5% threshold';
      if (deltaPct >= 5) {
        verdict = 'Harmful';
        explanation = `Correlated with ${deltaPct}% slower average cycle time (${avgCycle}m vs ${standardAvgMinutes}m Standard baseline, exceeding +5% threshold).`;
      } else if (deltaPct <= -5) {
        verdict = 'Beneficial';
        explanation = `Correlated with ${Math.abs(deltaPct)}% faster average cycle time (${avgCycle}m vs ${standardAvgMinutes}m Standard baseline, beating -5% threshold).`;
      } else {
        verdict = 'Needs review';
        explanation = `Within ±5% of Standard baseline (${avgCycle}m vs ${standardAvgMinutes}m, ${deltaPct > 0 ? '+' : ''}${deltaPct}%). Requires domain review (Policy P5).`;
      }
    }

    deviations.push({
      deviationType: devType,
      caseCount: matching.length,
      caseIds: matching.map((c) => c.case_id),
      avgCycleMinutes: avgCycle,
      standardAvgMinutes,
      deltaPct,
      verdict,
      verdictBasis,
      nature: 'Observed',
      explanation,
    });
  }

  // Bottlenecks by Activity, Department, Actor
  const actMap = new Map<
    string,
    { waits: number[]; works: number[]; cases: Set<string> }
  >();
  const deptMap = new Map<string, { waits: number[]; cases: Set<string> }>();
  const actorMap = new Map<string, { waits: number[]; cases: Set<string> }>();

  for (const c of cases) {
    for (const s of c.steps) {
      if (!actMap.has(s.activity)) {
        actMap.set(s.activity, { waits: [], works: [], cases: new Set() });
      }
      const ab = actMap.get(s.activity)!;
      ab.waits.push(s.waitMinutes);
      ab.works.push(s.workMinutes);
      ab.cases.add(c.case_id);

      if (!deptMap.has(s.department)) deptMap.set(s.department, { waits: [], cases: new Set() });
      const db = deptMap.get(s.department)!;
      db.waits.push(s.waitMinutes);
      db.cases.add(c.case_id);

      if (!actorMap.has(s.actor_id)) actorMap.set(s.actor_id, { waits: [], cases: new Set() });
      const acb = actorMap.get(s.actor_id)!;
      acb.waits.push(s.waitMinutes);
      acb.cases.add(c.case_id);
    }
  }

  const activityBottlenecks: ActivityBottleneck[] = Array.from(actMap.entries())
    .map(([activity, d]) => {
      const totalWait = d.waits.reduce((a, b) => a + b, 0);
      const totalWork = d.works.reduce((a, b) => a + b, 0);
      return {
        activity,
        occurrences: d.waits.length,
        totalWaitMinutes: round2(totalWait),
        avgWaitMinutes: round2(totalWait / d.waits.length),
        maxWaitMinutes: round2(Math.max(...d.waits)),
        avgWorkMinutes: round2(totalWork / d.works.length),
        caseIds: Array.from(d.cases),
      };
    })
    .sort((a, b) => b.totalWaitMinutes - a.totalWaitMinutes);

  const toGroupBottlenecks = (
    map: Map<string, { waits: number[]; cases: Set<string> }>
  ): GroupBottleneck[] =>
    Array.from(map.entries())
      .map(([groupName, d]) => {
        const totalWait = d.waits.reduce((a, b) => a + b, 0);
        return {
          groupName,
          occurrences: d.waits.length,
          totalWaitMinutes: round2(totalWait),
          avgWaitMinutes: round2(totalWait / d.waits.length),
          caseIds: Array.from(d.cases),
        };
      })
      .sort((a, b) => b.totalWaitMinutes - a.totalWaitMinutes);

  // Process Map: Directly-Follows Graph
  const allowedEdges = new Set<string>();
  for (const routeRows of Object.values(sopInfo.routes)) {
    const acts = routeRows.map((r) => r.activity);
    for (let i = 0; i < acts.length - 1; i++) {
      allowedEdges.add(`${acts[i]}->${acts[i + 1]}`);
    }
  }

  const edgeBuckets = new Map<
    string,
    { source: string; target: string; caseIds: Set<string> }
  >();
  const nodeSet = new Set<string>(sopInfo.standardActivities);

  for (const c of cases) {
    for (const act of c.orderedPath) nodeSet.add(act);
    for (let i = 0; i < c.orderedPath.length - 1; i++) {
      const source = c.orderedPath[i];
      const target = c.orderedPath[i + 1];
      const id = `${source}->${target}`;
      if (!edgeBuckets.has(id)) {
        edgeBuckets.set(id, { source, target, caseIds: new Set() });
      }
      edgeBuckets.get(id)!.caseIds.add(c.case_id);
    }
  }

  const processEdges: ProcessEdge[] = Array.from(edgeBuckets.entries())
    .map(([id, b]) => ({
      id,
      source: b.source,
      target: b.target,
      caseCount: b.caseIds.size,
      caseIds: Array.from(b.caseIds),
      allowedBySop: allowedEdges.has(id),
      isLoop: b.source === b.target,
    }))
    .sort((a, b) => b.caseCount - a.caseCount);

  return {
    departmentKey: workbook.departmentKey,
    fileName: workbook.fileName,
    sopRoutes: sopInfo.routes,
    standardActivities: sopInfo.standardActivities,
    requiredControls: sopInfo.requiredControls,
    cases,
    completedCaseCount: completedCases.length,
    incompleteCaseCount: incompleteCases.length,
    standardAvgMinutes,
    overallAvgElapsedMinutes,
    deviations,
    activityBottlenecks,
    departmentBottlenecks: toGroupBottlenecks(deptMap),
    actorBottlenecks: toGroupBottlenecks(actorMap),
    processNodes: Array.from(nodeSet),
    processEdges,
    warnings: workbook.warnings,
  };
}

/**
 * What-if wait reduction simulator with transparent formula & explicit assumption.
 */
export function simulateWaitReduction(
  analysis: PS03AnalysisResult,
  activity: string,
  reductionPct: number
): WhatIfResult {
  const clampedPct = Math.max(0, Math.min(100, reductionPct));
  const completed = analysis.cases.filter((c) => !c.isIncomplete);
  const totalCasesEvaluated = completed.length || analysis.cases.length || 1;
  const targetCases = completed.length ? completed : analysis.cases;

  let affectedCaseCount = 0;
  let totalWaitSavedAcrossCases = 0;

  for (const c of targetCases) {
    const actWait = c.steps
      .filter((s) => s.activity === activity)
      .reduce((sum, s) => sum + s.waitMinutes, 0);
    if (actWait > 0) {
      affectedCaseCount++;
      totalWaitSavedAcrossCases += actWait * (clampedPct / 100);
    }
  }

  const savedPerAffected = affectedCaseCount
    ? round2(totalWaitSavedAcrossCases / affectedCaseCount)
    : 0;
  const savedAcrossAll = round2(totalWaitSavedAcrossCases / totalCasesEvaluated);
  const baseline = analysis.overallAvgElapsedMinutes || analysis.standardAvgMinutes;
  const newAvg = round2(Math.max(0, baseline - savedAcrossAll));

  return {
    activity,
    reductionPct: clampedPct,
    affectedCaseCount,
    totalCasesEvaluated,
    estimatedMinutesSavedPerAffectedCase: savedPerAffected,
    estimatedMinutesSavedAcrossAllCases: savedAcrossAll,
    newEstimatedAvgCycleMinutes: newAvg,
    baselineAvgCycleMinutes: baseline,
    formula: `Saved/case = (Σ wait("${activity}") × ${clampedPct}%) ÷ ${totalCasesEvaluated} completed cases`,
    observedBasis: `Observed ${round2(totalWaitSavedAcrossCases / (clampedPct / 100 || 1))} total queue minutes at "${activity}" across ${affectedCaseCount} case(s).`,
    assumption:
      'Assumption: Reducing queue wait at this step does not shift bottlenecks downstream or alter rework probability.',
  };
}
