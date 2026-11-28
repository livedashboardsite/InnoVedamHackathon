import type { ProcessEdge } from '../engine/types';
import type { LiveSopInput } from '../types/processIntelligence';

export function parseLiveDfgToProcessMap(
  dfg: Record<string, number>,
  sop?: LiveSopInput | null
): {
  nodes: string[];
  edges: ProcessEdge[];
  standardActivities: string[];
} {
  const nodeSet = new Set<string>();
  const edges: ProcessEdge[] = [];
  const standardActivities = sop?.standard_path ?? [];

  const allowedPairs = new Set<string>();
  for (let i = 0; i < standardActivities.length - 1; i++) {
    allowedPairs.add(`${standardActivities[i]}->${standardActivities[i + 1]}`);
  }
  for (const alt of sop?.authorized_alternatives ?? []) {
    for (let i = 0; i < alt.length - 1; i++) {
      allowedPairs.add(`${alt[i]}->${alt[i + 1]}`);
    }
  }

  for (const [key, count] of Object.entries(dfg)) {
    const parts = key.split(' -> ');
    if (parts.length !== 2) continue;
    const [source, target] = parts;
    nodeSet.add(source);
    nodeSet.add(target);
    const id = `${source}->${target}`;
    const srcIdx = standardActivities.indexOf(source);
    const dstIdx = standardActivities.indexOf(target);
    const isLoop =
      source === target || (srcIdx !== -1 && dstIdx !== -1 && dstIdx < srcIdx);

    edges.push({
      id,
      source,
      target,
      caseCount: count,
      caseIds: [],
      allowedBySop: allowedPairs.size > 0 ? allowedPairs.has(id) : true,
      isLoop,
    });
  }

  return {
    nodes: Array.from(nodeSet),
    edges,
    standardActivities,
  };
}
