import { describe, expect, it } from 'vitest';
import { crowdSides } from '@/utils/crowd';

const at = (x: number, y = 0) => ({ x, y });

describe('crowdSides', () => {
  it('tells a head-on pair which side the other is on', () => {
    expect(crowdSides([at(0), at(20)], 34, 20)).toEqual([1, -1]);
  });

  it('splits an exactly stacked pair', () => {
    expect(crowdSides([at(5), at(5)], 34, 20)).toEqual([1, -1]);
  });

  it('marks an enemy with neighbours on both sides', () => {
    expect(crowdSides([at(0), at(20), at(40)], 34, 20)).toEqual([1, 2, -1]);
  });

  it('ignores enemies that are far apart or on another deck', () => {
    expect(crowdSides([at(0), at(40), at(0, 64)], 34, 20)).toEqual([0, 0, 0]);
  });
});
