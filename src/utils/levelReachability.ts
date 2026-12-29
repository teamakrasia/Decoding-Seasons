import { GAME } from '@/config/game';
import { TUNING } from '@/config/physics';
import { kindForChar } from '@/data/legend';
import { lineOfSightClear } from '@/entities/movement/moves';
import type { LevelDef } from '@/types';

/**
 * Conservative passability check for generated and trial levels.
 *
 * It models base movement (no power-ups) with a safety margin on every heroic
 * input: walking/stepping between adjacent supports, up/down hops, a jump plus
 * one air dash over a gap, climbing vines to ledges near their top, and
 * pull-grapple anchors followed by a release + air dash. Swing points are
 * treated as optional shortcuts rather than required routes.
 */

const TILE = GAME.TILE_SIZE;
const ONEWAY_TOP_OFFSET = 6; // matches LevelManager's visible plank body
const MOVING_PLATFORM_TOP_OFFSET = 6; // matches MovingPlatform body (cy * tile + 6)
const MOVING_PLATFORM_HALF_WIDTH = 48; // 96px body
/** Vertical safety margin so a climb never relies on frame-perfect jumps. */
const RISE_MARGIN = 12;
/** Player body from PLAYER_SPEC (16x25), used for gap / landing estimates. */
const PLAYER_HALF_WIDTH = 8;
const PLAYER_FEET_TO_CENTER = 12.5;
/** Keep spare reach on dashes/grapples so a route never needs pixel-perfect timing. */
const REACH_SAFETY = 0.9;

type SupportKind = 'ground' | 'oneway' | 'moving';

interface Support {
  h: number;
  kind: SupportKind;
}

interface VineRun {
  /** World y of the top edge of the highest tile. */
  top: number;
  /** World y of the bottom edge of the lowest tile. */
  bottom: number;
}

interface ReachAnchor {
  x: number;
  y: number;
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

/** Contiguous vertical runs of climb tiles per column. */
function collectVines(level: LevelDef): VineRun[][] {
  const width = level.map[0]?.length ?? 0;
  const height = level.map.length;
  const vines: VineRun[][] = Array.from({ length: width }, () => []);
  for (let x = 0; x < width; x++) {
    let start = -1;
    for (let y = 0; y <= height; y++) {
      const climb = y < height && kindForChar(level, level.map[y]?.[x] ?? '.') === 'climb';
      if (climb && start < 0) start = y;
      if (!climb && start >= 0) {
        vines[x].push({ top: start * TILE, bottom: y * TILE });
        start = -1;
      }
    }
  }
  return vines;
}

/** Pull-grapple anchor tile centres (swing points are optional shortcuts). */
function collectAnchors(level: LevelDef): ReachAnchor[] {
  const anchors: ReachAnchor[] = [];
  for (let y = 0; y < level.map.length; y++) {
    const row = level.map[y] ?? '';
    for (let x = 0; x < row.length; x++) {
      if (kindForChar(level, row[x] ?? '.') === 'anchor') {
        anchors.push({ x: (x + 0.5) * TILE, y: (y + 0.5) * TILE });
      }
    }
  }
  return anchors;
}

function isSolidAt(level: LevelDef, px: number, py: number): boolean {
  const tx = Math.floor(px / TILE);
  const ty = Math.floor(py / TILE);
  const row = level.map[ty];
  if (!row) return false;
  return kindForChar(level, row[tx] ?? '.') === 'solid';
}

/**
 * Horizontal reach of a running jump (plus one air dash) landing `toH` from
 * `fromH`. Returns null when the rise is too tall to land on.
 */
function leapReach(fromH: number, toH: number): number | null {
  const gravity = TUNING.gravity;
  const v = TUNING.jumpVelocity;
  const rise = fromH - toH;
  if (rise > maxJumpRise()) return null;
  const dy = toH - fromH;
  const disc = v * v + 2 * gravity * dy;
  if (disc < 0) return null;
  const t = (v + Math.sqrt(disc)) / gravity;
  const dashDistance = TUNING.dashSpeed * (TUNING.dashMs / 1000);
  return (TUNING.maxRun * t + dashDistance) * REACH_SAFETY;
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
  const vines = collectVines(level);
  const anchors = collectAnchors(level);
  const goalX = Math.round(Number(goal.x));
  if (goalX < 0 || goalX >= width) return false;

  const startX = Math.round(level.playerStart.x);
  if (startX < 0 || startX >= width) return false;
  const startList = supports[startX];
  if (startList.length === 0) return false;
  const startSupport = startList.reduce((a, b) => (b.h > a.h ? b : a));

  const maxRise = maxJumpRise();
  const gravity = TUNING.gravity;
  const dashDistance = TUNING.dashSpeed * (TUNING.dashMs / 1000);
  const climbHopRise = (TUNING.climbExitHop * TUNING.climbExitHop) / (2 * gravity);
  const mapBottom = level.map.length * TILE;
  const visited = new Set<string>();
  const queue: Array<{ x: number; h: number }> = [{ x: startX, h: startSupport.h }];
  visited.add(`${startX}:${startSupport.h}`);
  // There are only a handful of distinct heights per level, so cache the
  // jump/dash reach instead of recomputing it for every column pair.
  const leapCache = new Map<number, number | null>();
  const cachedLeapReach = (fromH: number, toH: number): number | null => {
    const key = fromH * 100000 + toH;
    if (leapCache.has(key)) return leapCache.get(key) ?? null;
    const reach = leapReach(fromH, toH);
    leapCache.set(key, reach);
    return reach;
  };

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

    // Wider gaps: a running jump with one air dash. Adjacent columns were
    // already covered above, so only look two or more columns away.
    const drop = Math.max(0, mapBottom - current.h);
    const maxLeapTime = (TUNING.jumpVelocity + Math.sqrt(TUNING.jumpVelocity ** 2 + 2 * gravity * drop)) / gravity;
    const maxLeapReach = (TUNING.maxRun * maxLeapTime + dashDistance) * REACH_SAFETY;
    const leapSpan = Math.max(2, Math.ceil((maxLeapReach + PLAYER_HALF_WIDTH * 2) / TILE));
    const from = current.x - leapSpan;
    const to = current.x + leapSpan;
    for (let nx = Math.max(0, from); nx <= Math.min(width - 1, to); nx++) {
      const cols = Math.abs(nx - current.x);
      if (cols < 2) continue;
      const gap = (cols - 1) * TILE;
      const required = gap + PLAYER_HALF_WIDTH * 2;
      for (const target of supports[nx]) {
        const reach = cachedLeapReach(current.h, target.h);
        if (reach !== null && required <= reach) push(nx, target.h);
      }
    }

    // Vines: latch on when standing inside a climbable run, climb to the top,
    // then step or hop onto nearby supports at or below the vine's top.
    const centerY = current.h - PLAYER_FEET_TO_CENTER;
    for (const run of vines[current.x] ?? []) {
      if (centerY < run.top || centerY >= run.bottom) continue;
      for (const dx of [-1, 0, 1]) {
        const nx = current.x + dx;
        if (nx < 0 || nx >= width) continue;
        for (const target of supports[nx]) {
          if (target.h < current.h && target.h >= run.top - climbHopRise) {
            push(nx, target.h);
          }
        }
      }
    }

    // Pull-grapple anchors: pull in, release with the arrival boost, then
    // steer and (optionally) air-dash onto a support in range.
    const fromX = (current.x + 0.5) * TILE;
    const fromY = current.h - PLAYER_FEET_TO_CENTER;
    for (const anchor of anchors) {
      const adx = anchor.x - fromX;
      if (Math.abs(adx) > TUNING.grappleRange) continue;
      const ady = anchor.y - fromY;
      if (anchor.y >= fromY - 8) continue;
      const dist = Math.hypot(adx, ady);
      if (dist > TUNING.grappleRange || dist < 1) continue;
      if (!lineOfSightClear({ x: fromX, y: fromY }, anchor, (px, py) => isSolidAt(level, px, py), 16)) {
        continue;
      }

      const nx = adx / dist;
      const ny = ady / dist;
      const immediate = dist <= TUNING.grappleMinLength;
      const len = Math.min(TUNING.grappleMinLength, dist);
      const startX = anchor.x - len * nx;
      const startY = anchor.y - len * ny;
      const priorSpeed = immediate ? 0 : TUNING.grapplePullSpeed;
      const speed = priorSpeed * 0.4 + TUNING.grappleReleaseBoost;
      const vx0 = nx * speed;
      const vy0 = ny * speed;
      const apexY = vy0 < 0 ? startY - (vy0 * vy0) / (2 * gravity) : startY;

      const bottom = mapBottom - startY;
      const discBottom = vy0 * vy0 + 2 * gravity * Math.max(0, bottom);
      const maxGrappleTime = (-vy0 + Math.sqrt(discBottom)) / gravity;
      const maxGrappleReach =
        (Math.max(Math.abs(vx0), TUNING.maxRun) * Math.max(0, maxGrappleTime) + dashDistance) *
        REACH_SAFETY;
      const c0 = Math.max(0, Math.floor((startX - maxGrappleReach) / TILE));
      const c1 = Math.min(width - 1, Math.floor((startX + maxGrappleReach) / TILE));
      for (let cx = c0; cx <= c1; cx++) {
        const colLeft = cx * TILE;
        const colRight = (cx + 1) * TILE;
        const horizontal = startX < colLeft ? colLeft - startX : startX > colRight ? startX - colRight : 0;
        if (horizontal > maxGrappleReach) continue;
        for (const target of supports[cx]) {
          const landY = target.h - PLAYER_FEET_TO_CENTER;
          if (landY < apexY - 0.5) continue;
          const dy = landY - startY;
          const disc = vy0 * vy0 + 2 * gravity * dy;
          if (disc < 0) continue;
          const t = (-vy0 + Math.sqrt(disc)) / gravity;
          if (t < 0) continue;
          const reach = (Math.max(Math.abs(vx0), TUNING.maxRun) * t + dashDistance) * REACH_SAFETY;
          if (horizontal <= reach) push(cx, target.h);
        }
      }
    }
  }

  return supports[goalX].some(
    (support) => support.kind === 'ground' && visited.has(`${goalX}:${support.h}`),
  );
}
