import type {
  BeforeItBreaksResult,
  BeforeItBreaksWorkbookData,
  DependencyRow,
  ImpactRisk,
  ImpactedComponent,
  MitigationAction,
} from './types';

const RISK_SCORE: Record<ImpactRisk, number> = {
  Uncertain: 1,
  Degraded: 2,
  High: 3,
};

const SCORE_TO_RISK: Record<number, ImpactRisk> = {
  1: 'Uncertain',
  2: 'Degraded',
  3: 'High',
};

/**
 * Rule R4:
 * Hard + Confirmed/Observed => High
 * Unknown or Inferred => Uncertain
 * Soft + Confirmed/Observed => Degraded
 */
export function classifyEdgeRisk(edge: DependencyRow): ImpactRisk {
  if (edge.evidence === 'Unknown' || edge.evidence === 'Inferred') {
    return 'Uncertain';
  }
  if (edge.strength === 'Soft') {
    return 'Degraded';
  }
  return 'High';
}

/**
 * Rule R2:
 * "Unavailable" affects all first-hop contract types.
 * "<X> incompatible" affects only first-hop edges whose contract_type matches X.
 */
export function edgeMatchesFirstHopChange(
  edge: DependencyRow,
  changeType: string
): boolean {
  const normalized = changeType.trim().toLowerCase();
  if (!normalized || normalized === 'unavailable' || normalized.includes('outage')) {
    return true;
  }
  const match = normalized.match(/^([a-z0-9_-]+)\s+incompatible/);
  if (match) {
    const expectedContract = match[1].toLowerCase();
    return edge.contract_type.trim().toLowerCase() === expectedContract;
  }
  // Fallback if custom change label includes a contract type name
  return edge.contract_type.trim().toLowerCase() === normalized;
}

/**
 * Rules R1 - R5:
 * - R1: Consumer relies on provider; impact travels provider -> consumer.
 * - R2: First-hop contract filter for "<X> incompatible".
 * - R3: After first hop, all downstream contract types may be exposed.
 * - R4: Edge risk classification.
 * - R5: Weakest link along path (min), strongest path across paths (max),
 *       changed component itself is High, cycles terminate cleanly.
 */
export function analyzeBeforeItBreaks(
  workbook: BeforeItBreaksWorkbookData,
  componentId: string,
  changeType: string,
  changeDescription = ''
): BeforeItBreaksResult | null {
  const compMap = new Map(workbook.components.map((c) => [c.component_id, c]));
  const root = compMap.get(componentId);
  if (!root) return null;

  // R1: provider -> outgoing edges to consumers
  const outgoing = new Map<string, DependencyRow[]>();
  for (const dep of workbook.dependencies) {
    if (!outgoing.has(dep.provider_id)) outgoing.set(dep.provider_id, []);
    outgoing.get(dep.provider_id)!.push(dep);
  }

  // Modified widest-path Dijkstra (max of min edge risk) with cycle termination
  interface QueueNode {
    id: string;
    score: number;
    pathIds: string[];
    edges: DependencyRow[];
  }

  const bestScore = new Map<string, number>();
  const bestPathIds = new Map<string, string[]>();
  const bestEdges = new Map<string, DependencyRow[]>();

  bestScore.set(componentId, RISK_SCORE.High);
  bestPathIds.set(componentId, [componentId]);
  bestEdges.set(componentId, []);

  const queue: QueueNode[] = [
    {
      id: componentId,
      score: RISK_SCORE.High,
      pathIds: [componentId],
      edges: [],
    },
  ];

  while (queue.length > 0) {
    // Pop highest-risk path first
    queue.sort((a, b) => b.score - a.score || a.pathIds.length - b.pathIds.length);
    const current = queue.shift()!;

    if (current.score < (bestScore.get(current.id) ?? 0)) {
      continue;
    }

    const isFirstHop = current.pathIds.length === 1;
    const neighbors = outgoing.get(current.id) || [];

    for (const edge of neighbors) {
      // R2 at hop 1; R3 at hop >= 2
      if (isFirstHop && !edgeMatchesFirstHopChange(edge, changeType)) {
        continue;
      }

      const targetId = edge.consumer_id;
      // Prevent cycles back through current path or root
      if (current.pathIds.includes(targetId)) continue;

      const edgeScore = RISK_SCORE[classifyEdgeRisk(edge)];
      // R5: weakest link along the path
      const candidateScore = Math.min(current.score, edgeScore);
      const prevBest = bestScore.get(targetId) ?? 0;

      // R5: strongest path wins across multiple paths
      if (candidateScore > prevBest) {
        const nextPathIds = [...current.pathIds, targetId];
        const nextEdges = [...current.edges, edge];
        bestScore.set(targetId, candidateScore);
        bestPathIds.set(targetId, nextPathIds);
        bestEdges.set(targetId, nextEdges);
        queue.push({
          id: targetId,
          score: candidateScore,
          pathIds: nextPathIds,
          edges: nextEdges,
        });
      }
    }
  }

  // Telemetry evidence index per consumer
  const telemetryByConsumer = new Map<
    string,
    { totalCalls: number; errorObservations: number; maxLatencyMs: number; latencies: number[] }
  >();
  for (const t of workbook.telemetry) {
    if (!telemetryByConsumer.has(t.consumer_id)) {
      telemetryByConsumer.set(t.consumer_id, {
        totalCalls: 0,
        errorObservations: 0,
        maxLatencyMs: 0,
        latencies: [],
      });
    }
    const bucket = telemetryByConsumer.get(t.consumer_id)!;
    bucket.totalCalls += t.calls;
    if (!['ok', '200', 'healthy', 'success'].includes(t.status.trim().toLowerCase())) {
      bucket.errorObservations += 1;
    }
    bucket.maxLatencyMs = Math.max(bucket.maxLatencyMs, t.latency_ms);
    bucket.latencies.push(t.latency_ms);
  }

  const impacted: ImpactedComponent[] = [];
  const riskCounts: Record<ImpactRisk, number> = { High: 0, Degraded: 0, Uncertain: 0 };
  const activeEdgeIds = new Set<string>();

  for (const [compId, score] of bestScore.entries()) {
    const comp = compMap.get(compId) ?? {
      component_id: compId,
      name: compId,
      domain: 'External',
      type: 'Service',
      criticality: 'Unknown',
      version: '-',
      owner: 'Unassigned',
    };
    const risk = SCORE_TO_RISK[score];
    riskCounts[risk] += 1;

    const pathIds = bestPathIds.get(compId) || [compId];
    const edges = bestEdges.get(compId) || [];
    for (const e of edges) activeEdgeIds.add(e.edge_id);

    const tel = telemetryByConsumer.get(compId);
    const avgLatency =
      tel && tel.latencies.length
        ? Math.round(tel.latencies.reduce((a, b) => a + b, 0) / tel.latencies.length)
        : 0;

    impacted.push({
      component: comp,
      risk,
      isChangedRoot: compId === componentId,
      hopCount: pathIds.length - 1,
      explainingPathIds: pathIds,
      explainingPathLabels: pathIds.map((id) => compMap.get(id)?.name || id),
      explainingEdges: edges,
      telemetryEvidence: {
        totalCalls: tel?.totalCalls ?? 0,
        errorObservations: tel?.errorObservations ?? 0,
        maxLatencyMs: tel?.maxLatencyMs ?? 0,
        avgLatencyMs: avgLatency,
      },
    });
  }

  impacted.sort(
    (a, b) =>
      RISK_SCORE[b.risk] - RISK_SCORE[a.risk] ||
      a.hopCount - b.hopCount ||
      a.component.name.localeCompare(b.component.name)
  );

  // Build actionable mitigation & test recommendations
  const highConsumers = impacted.filter((i) => !i.isChangedRoot && i.risk === 'High');
  const uncertainNodes = impacted.filter((i) => i.risk === 'Uncertain');
  const degradedNodes = impacted.filter((i) => i.risk === 'Degraded');

  const mitigations: MitigationAction[] = [];
  if (highConsumers.length > 0) {
    mitigations.push({
      priority: 'Immediate',
      title: 'Run contract & regression tests on High-risk consumers first',
      detail: `${highConsumers.length} downstream consumer(s) have Hard Confirmed/Observed paths from ${root.name}. Execute pre-release contract verification before rollout.`,
      targetComponents: highConsumers.map((h) => h.component.name),
      nature: 'Observed',
    });
  }
  if (uncertainNodes.length > 0) {
    mitigations.push({
      priority: 'Verify',
      title: 'Audit Unknown / Inferred dependency edges',
      detail: `${uncertainNodes.length} component(s) sit behind Inferred or Unknown evidence links. Confirm runtime calls in staging telemetry before assuming safety.`,
      targetComponents: uncertainNodes.map((u) => u.component.name),
      nature: 'Assumption',
    });
  }
  if (degradedNodes.length > 0) {
    mitigations.push({
      priority: 'Preventive',
      title: 'Validate fallback & circuit-breaker behavior for Soft dependencies',
      detail: `${degradedNodes.length} consumer(s) have Soft Confirmed/Observed links and should degrade gracefully rather than fail hard.`,
      targetComponents: degradedNodes.map((d) => d.component.name),
      nature: 'Observed',
    });
  }
  if (mitigations.length === 0) {
    mitigations.push({
      priority: 'Preventive',
      title: 'Add consumer-driven contract tests',
      detail: `No downstream consumers matched "${changeType}" at hop 1. Keep contract tests active to guard future integrations.`,
      targetComponents: [root.name],
      nature: 'Observed',
    });
  }

  return {
    changedComponent: root,
    changeType,
    changeDescription,
    impacted,
    riskCounts,
    mitigations,
    activeEdgeIds: Array.from(activeEdgeIds),
  };
}
