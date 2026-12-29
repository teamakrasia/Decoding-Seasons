import { describe, expect, it } from 'vitest';
import { validateLevel } from '@/utils/validateLevel';

function level(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    id: '1-1',
    world: 1,
    name: 'Test Level',
    playerStart: { x: 1, y: 1 },
    legend: { '#': 'solid', '^': 'spike' },
    map: ['#####', '#...#', '#...#', '#####'],
    objects: [{ type: 'goal', x: 3, y: 2 }],
    ...overrides,
  };
}

describe('validateLevel', () => {
  it('accepts a well-formed level', () => {
    const { errors, warnings } = validateLevel(level(), 'ok.json');
    expect(errors).toEqual([]);
    expect(warnings).toEqual([]);
  });

  it('rejects ragged rows', () => {
    const { errors } = validateLevel(level({ map: ['#####', '#...'] }));
    expect(errors.join('\n')).toContain('all rows must match');
  });

  it('rejects characters missing from the legend', () => {
    const { errors } = validateLevel(level({ map: ['#####', '#..X#', '#####', '#####'] }));
    expect(errors.join('\n')).toContain('"X"');
  });

  it('rejects a spawn inside a solid tile', () => {
    const { errors } = validateLevel(level({ playerStart: { x: 0, y: 0 } }));
    expect(errors.join('\n')).toContain('inside a solid tile');
  });

  it('rejects a level with no goal', () => {
    const { errors } = validateLevel(level({ objects: [] }));
    expect(errors.join('\n')).toContain('no `goal`');
  });

  it('rejects an unknown tile kind', () => {
    const { errors } = validateLevel(level({ legend: { '#': 'lava' } }));
    expect(errors.join('\n')).toContain('unknown tile kind');
  });

  it('warns about objects outside the map', () => {
    const { errors, warnings } = validateLevel(
      level({
        objects: [
          { type: 'goal', x: 3, y: 2 },
          { type: 'coin', x: 99, y: 2 },
        ],
      }),
    );
    expect(errors).toEqual([]);
    expect(warnings.join('\n')).toContain('outside the map');
  });

  it('rejects non-object input without throwing', () => {
    const { errors } = validateLevel(null);
    expect(errors.length).toBeGreaterThan(0);
  });

  it('rejects an empty map', () => {
    const { errors } = validateLevel(level({ map: [] }));
    expect(errors.join('\n')).toContain('non-empty');
  });

  it('accepts climb, anchor and swing tiles in a well-formed movement level', () => {
    const { errors, warnings } = validateLevel(
      level({
        legend: { '#': 'solid', '^': 'spike', V: 'climb', o: 'anchor', O: 'swing' },
        map: [
          '#######',
          '#.O...#',
          '#.#o#.#',
          '#.V...#',
          '#.V...#',
          '#######',
        ],
      }),
    );
    expect(errors).toEqual([]);
    expect(warnings).toEqual([]);
  });

  it('warns about isolated vines and boxed-in grapple anchors', () => {
    const { errors, warnings } = validateLevel(
      level({
        legend: { '#': 'solid', V: 'climb', o: 'anchor' },
        map: [
          '#######',
          '#.#o#.#',
          '#.###.#',
          '#.V...#',
          '#.....#',
          '#######',
        ],
      }),
    );
    expect(errors).toEqual([]);
    expect(warnings.join('\n')).toContain('climb tile at (2, 3)');
    expect(warnings.join('\n')).toContain('anchor tile at (3, 1)');
  });
});
