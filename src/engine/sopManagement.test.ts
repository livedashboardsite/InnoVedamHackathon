import { describe, expect, it } from 'vitest';
import { parseAlternativeRoutes, parseStepList } from '../components/SopManagementPanel';

describe('SopManagementPanel helpers', () => {
  it('parses comma-separated step lists and filters empty entries', () => {
    expect(parseStepList(' Step A , Step B, , Step C ')).toEqual([
      'Step A',
      'Step B',
      'Step C',
    ]);
    expect(parseStepList('   ,  ')).toEqual([]);
  });

  it('parses authorized alternative routes cleanly without JSON input', () => {
    expect(
      parseAlternativeRoutes(['Submit, FastTrack, Close', '   ', 'Intake, Approve'])
    ).toEqual([
      ['Submit', 'FastTrack', 'Close'],
      ['Intake', 'Approve'],
    ]);
  });
});
