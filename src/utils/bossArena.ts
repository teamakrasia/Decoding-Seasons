import { GAME } from '@/config/game';
import { TUNING } from '@/config/physics';
import { kindForChar } from '@/data/legend';
import type { LevelDef, TileKind } from '@/types';

export interface BossDropSpot {
  /** World-space centre of the pickup at this spot, px. */
  x: number;
  y: number;
  tileX: number;
  tileY: number;
  surface: 'floor' | 'platform';
}

export interface BossPlatformPath {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

export interface BossSafeSpot {
  x: number;
  /** Top of the floor surface the player should land on, in world px. */
  floorY: number;
}

const BOSS_DROP_REACH_FACTOR = 0.9;
/** Padding around moving-platform sweeps; keeps drops clear of the bodies and riders. */
const PATH_MARGIN_X = 20;
const PATH_MARGIN_Y = 32;
/** Keep floor/platform drops away from the NPC and exit, px. */
const OBJECT_CLEARANCE_TILES = 2.5;

/** Safe vertical jump reach used when deciding which arena decks are reachable. */
export function bossDropReachPx(): number {
  return (
    ((TUNING.jumpVelocity * TUNING.jumpVelocity) / (2 * TUNING.gravity)) *
    BOSS_DROP_REACH_FACTOR
  );
}

/**
 * Swept body rectangles of every `platform.moving` object in the level.
 * MovingPlatform draws a 96x24 image with a 96x18 body offset 2px down, so
 * the body top sits 10px above the image centre. Both endpoints are included.
 */
export function bossPlatformPaths(def: LevelDef): BossPlatformPath[] {
  const tile = def.tileSize ?? GAME.TILE_SIZE;
  const paths: BossPlatformPath[] = [];

  for (const object of def.objects ?? []) {
    if (object.type !== 'platform.moving') continue;
    const x = Number(object.x);
    const y = Number(object.y);
    if (!Number.isFinite(x) || !Number.isFinite(y)) continue;
    const dx = Number(object.dx ?? 0);
    const dy = Number(object.dy ?? 0);
    if (!Number.isFinite(dx) || !Number.isFinite(dy)) continue;

    const centerX = (x + 0.5) * tile;
    const centerY = (y + 0.5) * tile;
    const left = centerX - 48;
    const right = centerX + 48;
    const top = centerY - 10;
    const bottom = top + 18;
    const alongX = dx * tile;
    const alongY = dy * tile;

    paths.push({
      left: Math.min(left, left + alongX),
      right: Math.max(right, right + alongX),
      top: Math.min(top, top + alongY),
      bottom: Math.max(bottom, bottom + alongY),
    });
  }
  return paths;
}

function kindAt(def: LevelDef, x: number, y: number): TileKind | null {
  const row = def.map[y];
  if (!row || x < 0 || x >= row.length) return null;
  return kindForChar(def, row[x] ?? '.');
}

function isOpen(def: LevelDef, x: number, y: number): boolean {
  return kindAt(def, x, y) === null;
}

function intersectsPath(
  x: number,
  y: number,
  paths: readonly BossPlatformPath[],
): boolean {
  return paths.some(
    (path) =>
      x >= path.left - PATH_MARGIN_X &&
      x <= path.right + PATH_MARGIN_X &&
      y >= path.top - PATH_MARGIN_Y &&
      y <= path.bottom + PATH_MARGIN_Y,
  );
}

/**
 * Reachable, unobstructed places a boss-fight pickup can land: the arena floor
 * and static platforms within a safe base jump of it. Every drop kind shares
 * this list, so a bottle/coffee/power-up can never spawn in a wall, on the high
 * tier that needs an intermediate platform, next to the NPC/exit, or inside a
 * moving platform's sweep.
 */
export function findBossDropSpots(def: LevelDef): BossDropSpot[] {
  const tile = def.tileSize ?? GAME.TILE_SIZE;
  const height = def.map.length;
  const width = def.map[0]?.length ?? 0;

  interface Surface {
    tileX: number;
    tileY: number;
    top: number;
    kind: 'solid' | 'oneway';
  }
  const surfaces: Surface[] = [];

  for (let x = 2; x < width - 2; x++) {
    for (let y = 2; y < height; y++) {
      const kind = kindAt(def, x, y);
      if (kind !== 'solid' && kind !== 'oneway') continue;
      // Two clear cells above give the pickup and a standing player headroom.
      if (!isOpen(def, x, y - 1) || !isOpen(def, x, y - 2)) continue;
      // Stay off surfaces pressed against a solid wall.
      if (!isOpen(def, x - 1, y - 1) || !isOpen(def, x + 1, y - 1)) continue;
      if (!isOpen(def, x - 1, y - 2) || !isOpen(def, x + 1, y - 2)) continue;
      const top = kind === 'solid' ? y * tile : y * tile + 6;
      surfaces.push({ tileX: x, tileY: y, top, kind });
    }
  }

  const groundTop = surfaces
    .filter((surface) => surface.kind === 'solid')
    .reduce((lowest, surface) => Math.max(lowest, surface.top), -Infinity);
  if (!Number.isFinite(groundTop)) return [];

  const reach = bossDropReachPx();
  const paths = bossPlatformPaths(def);
  const blockedObjects = (def.objects ?? []).filter(
    (object) => object.type === 'npc.keeper' || object.type === 'goal',
  );
  const clearance = OBJECT_CLEARANCE_TILES * tile;

  const spots: BossDropSpot[] = [];
  for (const surface of surfaces) {
    const isFloor = surface.kind === 'solid' && surface.top === groundTop;
    if (!isFloor) {
      // Only static platforms a base jump can climb straight onto from below.
      if (surface.kind !== 'oneway') continue;
      if (surface.top >= groundTop || groundTop - surface.top > reach) continue;
    }

    const x = surface.tileX * tile + tile / 2;
    const y = surface.top - tile / 2;
    if (paths.length > 0 && intersectsPath(x, y, paths)) continue;

    const nearArenaObject = blockedObjects.some((object) => {
      const objectX = Number(object.x) * tile + tile / 2;
      const objectY = Number(object.y) * tile + tile / 2;
      return Math.hypot(x - objectX, y - objectY) < clearance;
    });
    if (nearArenaObject) continue;

    spots.push({
      x,
      y,
      tileX: surface.tileX,
      tileY: surface.tileY,
      surface: isFloor ? 'floor' : 'platform',
    });
  }
  return spots;
}

/**
 * Picks a safe floor landing point for the boss final-phase cinematic.
 * Prefers a spot roughly `preferredDistanceTiles` from the boss (whichever
 * side fits) and falls back to the furthest available floor if the arena is
 * tight. Returns the floor top in world pixels so the caller can place the
 * player's feet on it.
 */
export function findBossSafeSpot(
  def: LevelDef,
  bossX: number,
  minDistanceTiles = 3,
  preferredDistanceTiles = 6,
): BossSafeSpot | null {
  const tile = def.tileSize ?? GAME.TILE_SIZE;
  const width = def.map[0]?.length ?? 0;
  const height = def.map.length;

  const floorCells: Array<{ x: number; top: number }> = [];
  for (let x = 2; x < width - 2; x++) {
    for (let y = 2; y < height; y++) {
      if (kindAt(def, x, y) !== 'solid') continue;
      // Standing room above, and no wall pinching either side of the landing.
      if (!isOpen(def, x, y - 1) || !isOpen(def, x, y - 2)) continue;
      if (!isOpen(def, x - 1, y - 1) || !isOpen(def, x + 1, y - 1)) continue;
      if (!isOpen(def, x - 1, y - 2) || !isOpen(def, x + 1, y - 2)) continue;
      floorCells.push({ x, top: y * tile });
    }
  }
  if (floorCells.length === 0) return null;

  const groundY = Math.max(...floorCells.map((cell) => cell.top));
  const floor = floorCells.filter((cell) => cell.top === groundY);
  if (floor.length === 0) return null;

  const minDistance = minDistanceTiles * tile;
  const preferred = preferredDistanceTiles * tile;
  const points = floor.map((cell) => ({ x: cell.x * tile + tile / 2, floorY: groundY }));
  const farEnough = points.filter((point) => Math.abs(point.x - bossX) >= minDistance);
  const candidates = farEnough.length > 0 ? farEnough : points;

  let best = candidates[0]!;
  let bestScore = Number.POSITIVE_INFINITY;
  for (const point of candidates) {
    const score = Math.abs(Math.abs(point.x - bossX) - preferred);
    if (score < bestScore) {
      best = point;
      bestScore = score;
    }
  }
  return best;
}
