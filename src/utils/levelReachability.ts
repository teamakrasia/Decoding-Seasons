import { GAME } from '@/config/game';
import { TUNING } from '@/config/physics';
import { kindForChar } from '@/data/legend';
import type { LevelDef } from '@/types';

/**
 * Conservative passability check for generated levels.
 *
 * It models only moves that work in the worst case (slippery ground and a full
 * headwind): walking/stepping down between adjacent columns and straight-up or
 * adjacent-column jumps for climbs that fit inside the real jump height. Every
 * gap / spike strip in generated levels is bridged, so a level that passes this
 * check never needs a horizontal leap into the wind.
 */

const TILE = GAME.TILE_SIZE;
const ONEWAY_TOP_OFFSET = 6; // matches LevelManager's visible plank body
const MOVING_PLATFORM_TOP_OFFSET = 6; // matches MovingPlatform body (cy * tile + 6)
const MOVING_PLATFORM_HALF_WIDTH = 48; // 96px body
/** Vertical safety margin so a climb never relies on frame-perfect jumps. */
const RISE_MARGIN = 12;

type SupportKind = 'ground' | 'oneway' | 'moving';

interface Support {
  h: number;
  kind: SupportKind;
}

function maxJumpRise(): number {
  const height = (TUNING.jumpVelocity * TUNING.jumpVelocity) / (2 * TUNING.gravity);
  return height - RISE_MARGIN;
}

/** Build the list of standable surfaces per tile column. */
function collectSupports(level: LevelDef): Support[][] {
  const width = level.map[0]?.length ?? 0;
  const height = level.map.length;
  const supports: Support[][] = Array.from({ length: width }, () => []);

  const add = (x: number, support: Support): void => {
    if (x < 0 || x >= width) return;
    const list = supports[x];
    if (list.some((s) => s.kind === support.kind && Math.abs(s.h - support.h) < 0.5)) return;
    list.push(support);
  };

  for (let x = 0; x < width; x++) {
    for (let y = 0; y < height; y++) {
      const kind = kindForChar(level, level.map[y][x] ?? '.');
      if (kind === 'solid') {
        const above = y > 0 ? kindForChar(level, level.map[y - 1][x] ?? '.') : null;
        if (above === 'solid') continue;
        // Standing tile is the one directly above the ground block. Spikes
        // there make the surface unusable.
        if (above === 'spike') continue;
        add(x, { kind: 'ground', h: y * TILE });
      } else if (kind === 'oneway') {
        const above = y > 0 ? kindForChar(level, level.map[y - 1][x] ?? '.') : null;
        if (above === 'spike') continue;
        add(x, { kind: 'oneway', h: y * TILE + ONEWAY_TOP_OFFSET });
      }
    }
  }

  // Moving platforms cover a swept range of columns as they tween.
  for (const object of level.objects ?? []) {
    if (object.type !== 'platform.moving') continue;
    const cx = Number(object.x);
    const cy = Number(object.y);
    const dx = Number(object.dx ?? 0);
    const dy = Number(object.dy ?? 0);
    if (!Number.isFinite(cx) || !Number.isFinite(cy)) continue;
    if (!Number.isFinite(dx) || !Number.isFinite(dy) || Math.abs(dy) > 0.001) continue;
    const top = cy * TILE + MOVING_PLATFORM_TOP_OFFSET;
    const startCenter = (cx + 0.5) * TILE;
    const endCenter = (cx + dx + 0.5) * TILE;
    const left = Math.min(startCenter, endCenter) - MOVING_PLATFORM_HALF_WIDTH;
    const right = Math.max(startCenter, endCenter) + MOVING_PLATFORM_HALF_WIDTH;
    const c0 = Math.floor(left / TILE);
    const c1 = Math.ceil(right / TILE) - 1;
    for (let x = c0; x <= c1; x++) add(x, { kind: 'moving', h: top });
  }

  return supports;
}

/**
 * True when a player can get from `playerStart` to the goal using only base
 * movement (no power-ups) under worst-case seasonal movement modifiers.
 */
export function isGoalReachable(level: LevelDef): boolean {
  const width = level.map[0]?.length ?? 0;
  if (width === 0) return false;
  const goal = (level.objects ?? []).find((object) => object.type === 'goal');
  if (!goal) return false;

  const supports = collectSupports(level);
  const goalX = Math.round(Number(goal.x));
  if (goalX < 0 || goalX >= width) return false;

  const startX = Math.round(level.playerStart.x);
  if (startX < 0 || startX >= width) return false;
  const startList = supports[startX];
  if (startList.length === 0) return false;
  const startSupport = startList.reduce((a, b) => (b.h > a.h ? b : a));

  const maxRise = maxJumpRise();
  const visited = new Set<string>();
  const queue: Array<{ x: number; h: number }> = [{ x: startX, h: startSupport.h }];
  visited.add(`${startX}:${startSupport.h}`);

  while (queue.length > 0) {
    const current = queue.pop()!;
    const currentSupports = supports[current.x];
    const currentSupport = currentSupports.find((s) => Math.abs(s.h - current.h) < 0.5);
    if (!currentSupport) continue;

    const push = (x: number, h: number): void => {
      const key = `${x}:${h}`;
      if (visited.has(key)) return;
      visited.add(key);
      queue.push({ x, h });
    };

    // Same-column climb through a one-way platform from below.
    for (const target of currentSupports) {
      if (target === currentSupport) continue;
      if (target.kind !== 'oneway') continue;
      const rise = current.h - target.h;
      if (rise > 0 && rise <= maxRise) push(current.x, target.h);
    }

    // Adjacent columns: walk, step/fall down, or hop up onto a nearby surface.
    for (const dx of [-1, 1]) {
      const nx = current.x + dx;
      if (nx < 0 || nx >= width) continue;
      for (const target of supports[nx]) {
        if (Math.abs(target.h - current.h) < 0.5) {
          push(nx, target.h);
        } else if (target.h > current.h) {
          push(nx, target.h);
        } else {
          const rise = current.h - target.h;
          if (rise <= maxRise) push(nx, target.h);
        }
      }
    }
  }

  return supports[goalX].some(
    (support) => support.kind === 'ground' && visited.has(`${goalX}:${support.h}`),
  );
}
