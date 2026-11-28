import { describe, expect, it } from 'vitest';
import { parseLiveDfgToProcessMap } from './liveProcessAdapter';

describe('parseLiveDfgToProcessMap', () => {
  it('converts live directly_follows_graph into ProcessMapSvg nodes and edges', () => {
    const res = parseLiveDfgToProcessMap(
      {
        'IT_TICKET_CREATED -> IT_TICKET_ASSIGNED': 4,
        'IT_TICKET_ASSIGNED -> IT_TICKET_RESOLVED': 3,
        'IT_TICKET_RESOLVED -> IT_TICKET_CREATED': 1,
      },
      {
        domain: 'IT Support',
        standard_path: ['IT_TICKET_CREATED', 'IT_TICKET_ASSIGNED', 'IT_TICKET_RESOLVED'],
      }
    );

    expect(res.nodes).toEqual([
      'IT_TICKET_CREATED',
      'IT_TICKET_ASSIGNED',
      'IT_TICKET_RESOLVED',
    ]);
    expect(res.edges).toHaveLength(3);
    expect(res.edges[0].allowedBySop).toBe(true);
    expect(res.edges[2].allowedBySop).toBe(false);
    expect(res.edges[2].isLoop).toBe(true);
  });

  it('handles empty DFG and missing SOP without fabricating deviations', () => {
    const empty = parseLiveDfgToProcessMap({});
    expect(empty.nodes).toEqual([]);
    expect(empty.edges).toEqual([]);

    const noSop = parseLiveDfgToProcessMap({ 'A -> B': 2 }, null);
    expect(noSop.edges[0].allowedBySop).toBe(true);
    expect(noSop.standardActivities).toEqual([]);
  });
});
