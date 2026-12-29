import { describe, expect, it } from 'vitest';
import { generateLevel } from '@/levels/generator';
import { addTrials } from '@/levels/trials';
import { getLevel } from '@/levels/worlds';
import { isGoalReachable } from '@/utils/levelReachability';
import { validateLevel } from '@/utils/validateLevel';

const EXPECTED: Record<string, string[]> = {
  '1-1': ['rock-climb', 'wall'],
  '1-2': ['rock-climb', 'dash', 'wall'],
  '1-3': ['rock-climb', 'wall', 'dash', 'chasm'],
  '1-4': ['rock-climb', 'wall', 'dash', 'chasm'],
  '1-5': ['rock-climb', 'wall', 'dash', 'chasm'],
};

describe('traversal trials', () => {
  it('introduces trial kinds progressively while keeping rows even', () => {
    for (const id of ['1-1', '1-2', '1-3', '1-4', '1-5']) {
      for (let seed = 0; seed < 20; seed++) {
        const { level, trials } = addTrials(generateLevel(getLevel(id)!, seed));
        const kinds = [...new Set(trials.map((t) => t.kind))].sort();
        expect(kinds, `${id}#${seed}`).toEqual([...EXPECTED[id]!].sort());
        expect(new Set(level.map.map((r) => r.length)).size).toBe(1);
        expect(validateLevel(level, `${id}#${seed}`).errors, `${id}#${seed}`).toEqual([]);
        expect(isGoalReachable(level), `${id}#${seed} reachable`).toBe(true);
      }
    }
  });

  it('builds a dash pit wider than a plain jump and bridged by the far ledge', () => {
    const { level, trials } = addTrials(generateLevel(getLevel('1-2')!, 7));
    const dash = trials.find((t) => t.kind === 'dash');
    expect(dash).toBeTruthy();
    const x = dash!.x;
    expect(level.map[15][x + 3]).toBe('#');
    expect(level.map[15].slice(x + 4, x + 10)).toBe('......');
    expect(level.map[15][x + 10]).toBe('#');
  });

  it('places the chasm anchor in grapple range above the middle of the gap', () => {
    const { level, trials } = addTrials(generateLevel(getLevel('1-3')!, 7));
    const chasm = trials.find((t) => t.kind === 'chasm');
    expect(chasm).toBeTruthy();
    const x = chasm!.x;
    expect(level.map[10][x + 10]).toBe('o');
    expect(level.map[15][x + 3]).toBe('#');
    expect(level.map[15][x + 4]).toBe('.');
    expect(level.map[15][x + 13]).toBe('.');
    expect(level.map[15][x + 14]).toBe('#');
  });

  it('builds wall trials as a cliff with a vine on its face', () => {
    const { level, trials } = addTrials(generateLevel(getLevel('1-1')!, 7));
    const wall = trials.find((t) => t.kind === 'wall');
    expect(wall).toBeTruthy();
    const x = wall!.x;
    // Vine column sits beside the cliff, not on top of it.
    expect(level.map[10][x + 4]).toBe('V');
    expect(level.map[10][x + 5]).toBe('#');
    expect(level.map[8][x + 5]).toBe('#');
    expect(level.map[8][x + 9]).toBe('#');
    // The vine climbs above the cliff so the hero can step onto the plateau.
    expect(level.map[5][x + 4]).toBe('V');
    expect(level.map[5][x + 5]).toBe('.');
  });
});
