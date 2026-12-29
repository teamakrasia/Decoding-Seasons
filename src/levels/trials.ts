import type { LevelDef } from '@/types';

export type TrialKind = 'wall' | 'rock-climb' | 'chasm' | 'dash';
export interface Trial { kind: TrialKind; x: number; width: number }

const WIDTH: Record<TrialKind, number> = { wall: 10, 'rock-climb': 22, chasm: 20, dash: 15 };
const ORDER: TrialKind[] = ['rock-climb', 'wall', 'dash', 'chasm'];
const SPACING = 65;

/**
 * Which trials a level introduces. Every level now includes mandatory floating
 * rock climbing sections where you must attach, climb up/down, and jump onward.
 */
const PROGRESSION: Record<string, TrialKind[]> = {
  '1-1': ['rock-climb', 'wall'],
  '1-2': ['rock-climb', 'dash', 'wall'],
};

function trialKindsFor(levelId: string): TrialKind[] {
  return PROGRESSION[levelId] ?? ORDER;
}

/** One column of a trial, top to bottom. */
function column(kind: TrialKind, i: number, height: number): string {
  const col = Array.from({ length: height }, (_, y): string => (y >= 15 ? '#' : '.'));
  if (kind === 'rock-climb') {
    // Floating rock island trial over an open pit:
    //   cols 0..6:   starting ledge with vine 'V' at col 6 (rows 5..14)
    //   cols 7..17:  open pit beneath the hanging floating rocks
    //   cols 7..9:   floating rock 1 (rows 5..12) with climbable 'V' on right face (col 10)
    //   cols 13..15: high hanging rock 2 (rows 4..10) with climbable 'V' on left face (col 13)
    //   cols 18..21: exit ledge
    if (i >= 7 && i < 18) for (let y = 15; y < height; y++) col[y] = '.';
    if (i === 6) for (let y = 5; y <= 14; y++) col[y] = 'V';
    if (i >= 7 && i <= 9) for (let y = 5; y <= 12; y++) col[y] = '#';
    if (i === 10) for (let y = 5; y <= 12; y++) col[y] = 'V';
    if (i === 13) for (let y = 4; y <= 10; y++) col[y] = 'V';
    if (i >= 14 && i <= 15) for (let y = 4; y <= 10; y++) col[y] = '#';
  } else if (kind === 'wall') {
    // A cliff with a vine on its left face: climb the vine, hop right onto
    // the ledge, then walk along the plateau back down to the ground.
    if (i === 4) for (let y = 5; y <= 14; y++) col[y] = 'V';
    if (i >= 5) for (let y = 7; y < height; y++) col[y] = '#';
  } else {
    // Dash pit: 6 tiles wide (too wide for a plain jump, comfortable with a
    // jump + air dash). Chasm: 10 tiles wide with a pull anchor above the
    // middle at a height reachable from the left ledge (pull in, release with
    // momentum / air-dash onto the far side).
    const end = kind === 'chasm' ? 14 : 10;
    if (i >= 4 && i < end) for (let y = 15; y < height; y++) col[y] = '.';
    if (kind === 'chasm' && i === 10) col[10] = 'o';
  }
  return col.join('');
}

/** A seam is plain flat ground on both sides with no object nearby. */
function isSeam(level: LevelDef, x: number): boolean {
  const plain = [x - 2, x - 1, x, x + 1].every((c) =>
    level.map.every((row, y) => row[c] === (y >= 15 ? '#' : '.')),
  );
  return plain && !(level.objects ?? []).some((o) => Math.abs(Number(o.x) - x) < 3);
}

/**
 * Splices mandatory traversal trials into flat ground: a wall only vines get
 * over, a pit that needs a dash, and a chasm that needs the grapple.
 */
export function addTrials(level: LevelDef): { level: LevelDef; trials: Trial[] } {
  const width = level.map[0].length;
  const seams: number[] = [];
  for (let x = 24, last = -SPACING; x < width - 24; x++) {
    if (x - last >= SPACING && isSeam(level, x)) {
      seams.push(x);
      last = x;
    }
  }
  let map = level.map;
  let objects = [...(level.objects ?? [])];
  const trials: Trial[] = [];
  let shift = 0;
  const kinds = trialKindsFor(level.id);
  seams.forEach((seam, n) => {
    const kind = kinds[n % kinds.length]!;
    const w = WIDTH[kind];
    const x = seam + shift;
    const cols = Array.from({ length: w }, (_, i) => column(kind, i, map.length));
    map = map.map((row, y) => row.slice(0, x) + cols.map((c) => c[y]).join('') + row.slice(x));
    objects = objects.map((o) => (Number(o.x) >= x ? { ...o, x: Number(o.x) + w } : o));
    if (kind === 'wall') objects.push({ type: 'coin', x: x + 7, y: 6 });
    if (kind === 'rock-climb') {
      objects.push({ type: 'coin', x: x + 8, y: 4 });
      objects.push({ type: 'coin', x: x + 14, y: 3 });
    }
    // Flyers guard every other trial.
    if (n % 2 === 1) objects.push({ type: 'enemy.swooper', x: x + Math.floor(w / 2), y: 4 });
    trials.push({ kind, x, width: w });
    shift += w;
  });
  const legend = { ...level.legend, V: 'climb' as const, o: 'anchor' as const };
  return { level: { ...level, legend, map, objects }, trials };
}
