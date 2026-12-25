import { describe, expect, it } from 'vitest';
import {
  isBossLevel,
  nextSelectableLevel,
  selectableLevels,
} from '@/levels/worlds';

describe('level progression', () => {
  it('shows five seasonal levels in World 1', () => {
    expect(selectableLevels(1).map((level) => level.id)).toEqual([
      '1-1',
      '1-2',
      '1-3',
      '1-4',
      '1-5',
    ]);
  });

  it('presents World 2 as two remix levels plus the boss', () => {
    const levels = selectableLevels(2);
    expect(levels).toHaveLength(3);
    expect(levels.map((level) => level.id)).toEqual(['2-1', '2-2', '2-3']);
    expect(isBossLevel(levels[0])).toBe(false);
    expect(isBossLevel(levels[1])).toBe(false);
    expect(levels[2].name).toBe('The Error');
    expect(isBossLevel(levels[2])).toBe(true);
  });

  it('chains World 1 into World 2 and unlocks The Error last', () => {
    expect(nextSelectableLevel('1-1')?.id).toBe('1-2');
    expect(nextSelectableLevel('1-5')?.id).toBe('2-1');
    expect(nextSelectableLevel('2-1')?.id).toBe('2-2');
    expect(nextSelectableLevel('2-2')?.id).toBe('2-3');
    expect(nextSelectableLevel('2-3')).toBeUndefined();
  });
});
