import { ENEMY_PLACEMENT, type NewEnemyType } from '@/config/enemies';
import { generationFor, pickupMaxGapTiles, SEASON_DRINK_SECONDS } from '@/config/generation';
import type { LevelDef, PowerUpKind, Season, SpawnSpec } from '@/types';

type Rng = () => number;

function mulberry32(seed: number): Rng {
  let t = seed >>> 0;
  return () => {
    t += 0x6d2b79f5;
    let r = Math.imul(t ^ (t >>> 15), t | 1);
    r ^= r + Math.imul(r ^ (r >>> 7), r | 61);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

function int(rng: Rng, min: number, max: number): number {
  return Math.floor(rng() * (max - min + 1)) + min;
}
function pick<T>(rng: Rng, items: T[]): T {
  return items[Math.floor(rng() * items.length)];
}

/* ------------------------------------------------------------ layout rules */

/** Solid ground fills the bottom two rows; its walkable top is row 15. */
const FLOOR_TOP_ROW = 15;
const FLOOR_BOTTOM_ROW = 16;
/** Empty tile the player (and pickups/coins) occupy while standing on ground. */
const GROUND_STAND_ROW = 14;
/** One-way bridge height used over every gap and spike strip (rise = 90px). */
const BRIDGE_ROW = 12;
const SPAWN_X = 2;
/** Columns 0..SPAWN_SAFE_END are the spawn safe zone. */
const SPAWN_SAFE_END = 12;
/** The last GOAL_SAFE_LEN columns are the goal safe zone. */
const GOAL_SAFE_LEN = 14;
const GOAL_X_OFFSET = 4;
/** First / exclusive end columns available for section content. */
const PLAY_START = 14;
const PLAY_END_OFFSET = 16;
/** Flat rest tiles between the four sections. */
const REST_TILES = 6;
const SECTION_COUNT = 4;

export type SectionKind = 'introduce' | 'practise' | 'combine' | 'final';
export type FeatureKind = 'gap' | 'platform' | 'spikes' | 'spring' | 'moving';

export interface LevelSection {
  kind: SectionKind;
  start: number;
  end: number;
  features: FeatureKind[];
}

export interface LevelRestArea {
  start: number;
  end: number;
}

/** A guaranteed solo introduction spot for one of the new enemies. */
export interface EnemyIntro {
  type: NewEnemyType;
  x: number;
}

/** Extra build metadata, used by the generator unit tests. */
export interface GeneratedLevelMeta {
  sections: LevelSection[];
  restAreas: LevelRestArea[];
  enemyIntros: EnemyIntro[];
}

interface BuildCtx {
  rng: Rng;
  width: number;
  height: number;
  season: Season;
  levelId: string;
  grid: string[][];
  objects: SpawnSpec[];
  maxGap: number;
  /** Feature kinds placed so far, newest last (max run of two). */
  recentFeatures: FeatureKind[];
}

function setTile(ctx: BuildCtx, x: number, y: number, ch: string): void {
  if (x < 0 || x >= ctx.width || y < 0 || y >= ctx.height) return;
  ctx.grid[y][x] = ch;
}
function getTile(ctx: BuildCtx, x: number, y: number): string {
  if (x < 0 || x >= ctx.width || y < 0 || y >= ctx.height) return '#';
  return ctx.grid[y][x];
}
function fillSolid(ctx: BuildCtx, x0: number, x1: number, y0: number, y1: number): void {
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) setTile(ctx, x, y, '#');
}
function fillGround(ctx: BuildCtx, x0: number, x1: number): void {
  fillSolid(ctx, x0, x1, FLOOR_TOP_ROW, FLOOR_BOTTOM_ROW);
}
function clearColumn(ctx: BuildCtx, x: number): void {
  for (let y = 0; y < ctx.height; y++) setTile(ctx, x, y, '.');
}
function solidAt(ctx: BuildCtx, x: number, y: number): boolean {
  return getTile(ctx, x, y) === '#';
}
function hasFloor(ctx: BuildCtx, x: number): boolean {
  return solidAt(ctx, x, FLOOR_TOP_ROW);
}
function occupied(ctx: BuildCtx, x: number, y: number): boolean {
  return ctx.objects.some((o) => Math.round(Number(o.x)) === x && Math.round(Number(o.y)) === y);
}

/* -------------------------------------------------------------- enemies */

function enemyPoolFor(levelId: string): SpawnSpec[] {
  if (levelId === '1-1')
    return [
      { type: 'enemy.chaser', x: 0, y: 0 },
      { type: 'enemy.walker', x: 0, y: 0 },
    ];
  if (levelId === '1-2')
    return [
      { type: 'enemy.chaser', x: 0, y: 0 },
      { type: 'enemy.jumper', x: 0, y: 0 },
      { type: 'enemy.leak', x: 0, y: 0 },
    ];
  if (levelId === '1-3')
    return [
      { type: 'enemy.chaser', x: 0, y: 0 },
      { type: 'enemy.jumper', x: 0, y: 0 },
      { type: 'enemy.shooter', x: 0, y: 0 },
      { type: 'enemy.race', x: 0, y: 0 },
    ];
  if (levelId === '1-4')
    return [
      { type: 'enemy.chaser', x: 0, y: 0, speedMultiplier: 1.75 },
      { type: 'enemy.jumper', x: 0, y: 0 },
      { type: 'enemy.shooter', x: 0, y: 0 },
      { type: 'enemy.null', x: 0, y: 0 },
    ];
  if (levelId === '1-5')
    return [
      { type: 'enemy.chaser', x: 0, y: 0 },
      { type: 'enemy.jumper', x: 0, y: 0 },
      { type: 'enemy.shooter', x: 0, y: 0, mobile: true },
      { type: 'enemy.leak', x: 0, y: 0 },
      { type: 'enemy.race', x: 0, y: 0 },
      { type: 'enemy.null', x: 0, y: 0 },
    ];
  return [
    { type: 'enemy.chaser', x: 0, y: 0 },
    { type: 'enemy.jumper', x: 0, y: 0 },
    { type: 'enemy.shooter', x: 0, y: 0, mobile: levelId === '2-2' },
  ];
}

/* -------------------------------------------------------------- features */

interface SectionBounds {
  start: number;
  end: number;
}

interface FeatureResult {
  kind: FeatureKind;
  nextX: number;
}

function featureSpacing(ctx: BuildCtx, difficulty: number): number {
  if (difficulty === 0) return int(ctx.rng, 3, 5);
  if (difficulty === 1) return int(ctx.rng, 2, 4);
  if (difficulty === 2) return int(ctx.rng, 2, 3);
  return int(ctx.rng, 1, 3);
}

/** Place a one-way bridge tile where the cell is still empty. */
function bridgeAt(ctx: BuildCtx, x: number): void {
  if (getTile(ctx, x, BRIDGE_ROW) === '.') setTile(ctx, x, BRIDGE_ROW, '=');
}

/**
 * Pit with a guaranteed one-way bridge one jump above. The bridge overlaps the
 * ground on both sides by a tile, so it can be crossed with a straight-up jump
 * even in a full headwind.
 */
function featGap(
  ctx: BuildCtx,
  x: number,
  difficulty: number,
  bounds: SectionBounds,
): FeatureResult | null {
  const gap = difficulty === 0 ? 2 : int(ctx.rng, 2, Math.min(3, ctx.maxGap));
  const landing = x + gap;
  if (x - 1 < bounds.start || landing + 1 > bounds.end - 1) return null;

  for (let gx = x; gx < landing; gx++) clearColumn(ctx, gx);
  // Only give the gentlest introductory gap a safety bridge; later gaps must be jumped/dashed.
  if (difficulty === 0 && ctx.levelId === '1-1') {
    for (let bx = x - 1; bx <= landing; bx++) bridgeAt(ctx, bx);
  }
  return { kind: 'gap', nextX: landing + 1 + featureSpacing(ctx, difficulty) };
}

/** Raised one-way platform run at a height the base jump can reach. */
function featPlatform(
  ctx: BuildCtx,
  x: number,
  difficulty: number,
  bounds: SectionBounds,
): FeatureResult | null {
  const len = difficulty === 0 ? int(ctx.rng, 3, 4) : int(ctx.rng, 3, 6);
  // Rows 13 (58px rise) and 12 (90px rise) are both inside the 111px base jump.
  const row = difficulty === 0 ? 13 : difficulty === 1 ? pick(ctx.rng, [13, 12, 11]) : pick(ctx.rng, [13, 12, 11, 10]);
  if (x + len > bounds.end - 1) return null;

  for (let px = x; px < x + len; px++) {
    if (getTile(ctx, px, row) === '.') setTile(ctx, px, row, '=');
  }
  return { kind: 'platform', nextX: x + len + featureSpacing(ctx, difficulty) };
}

/** Floor spikes with a guaranteed bridge over the whole strip plus landings. */
function featSpikes(
  ctx: BuildCtx,
  x: number,
  difficulty: number,
  bounds: SectionBounds,
): FeatureResult | null {
  const len = difficulty === 0 ? 2 : int(ctx.rng, 2, 3);
  if (x - 2 < bounds.start || x + len + 1 > bounds.end - 1) return null;

  for (let sx = x; sx < x + len; sx++) {
    if (hasFloor(ctx, sx) && getTile(ctx, sx, GROUND_STAND_ROW) === '.') {
      setTile(ctx, sx, GROUND_STAND_ROW, '^');
    }
  }
  // Spikes should force a jump, dash, or downward pogo — no automatic bridge over every strip.
  if (difficulty === 0 && ctx.levelId === '1-1') {
    for (let bx = x - 1; bx <= x + len; bx++) bridgeAt(ctx, bx);
  }
  return { kind: 'spikes', nextX: x + len + 2 + featureSpacing(ctx, difficulty) };
}

/** Bounce pad on flat ground. */
function featSpring(
  ctx: BuildCtx,
  x: number,
  difficulty: number,
  bounds: SectionBounds,
): FeatureResult | null {
  if (x + 1 > bounds.end - 1) return null;
  if (!hasFloor(ctx, x) || getTile(ctx, x, GROUND_STAND_ROW) !== '.') return null;
  setTile(ctx, x, GROUND_STAND_ROW, 'S');
  return { kind: 'spring', nextX: x + 1 + featureSpacing(ctx, difficulty) };
}

/** Pit crossed by a moving platform (sweeps from one landing side to the other). */
function featMoving(
  ctx: BuildCtx,
  x: number,
  difficulty: number,
  bounds: SectionBounds,
): FeatureResult | null {
  const gap = 3;
  const landing = x + gap;
  if (x - 1 < bounds.start || landing + 1 > bounds.end - 1) return null;
  if (gap > ctx.maxGap) return null;

  for (let gx = x; gx < landing; gx++) clearColumn(ctx, gx);
  ctx.objects.push({
    type: 'platform.moving',
    x,
    y: 13,
    dx: gap - 1,
    dy: 0,
    speed: 80,
  });
  return { kind: 'moving', nextX: landing + 1 + featureSpacing(ctx, difficulty) };
}

const FEATURE_BUILDERS: Record<
  FeatureKind,
  (ctx: BuildCtx, x: number, difficulty: number, bounds: SectionBounds) => FeatureResult | null
> = {
  gap: featGap,
  platform: featPlatform,
  spikes: featSpikes,
  spring: featSpring,
  moving: featMoving,
};

interface SectionProfile {
  kind: SectionKind;
  pool: FeatureKind[];
}

const SECTION_PROFILES: SectionProfile[] = [
  {
    kind: 'introduce',
    pool: ['gap', 'gap', 'platform', 'platform', 'spikes', 'spikes', 'spring', 'spring'],
  },
  {
    kind: 'practise',
    pool: ['gap', 'gap', 'platform', 'platform', 'spikes', 'spikes', 'spring', 'moving'],
  },
  {
    kind: 'combine',
    pool: ['gap', 'gap', 'platform', 'platform', 'spikes', 'spikes', 'moving', 'spring'],
  },
  {
    kind: 'final',
    pool: ['gap', 'gap', 'platform', 'spikes', 'spikes', 'moving', 'moving', 'spring'],
  },
];

function chooseFeatureKind(ctx: BuildCtx, pool: FeatureKind[]): FeatureKind {
  const unique = [...new Set(pool)];
  const last = ctx.recentFeatures;
  const allowed = unique.filter(
    (kind) =>
      !(last.length >= 2 && last[last.length - 1] === kind && last[last.length - 2] === kind),
  );
  return pick(ctx.rng, allowed.length > 0 ? allowed : unique);
}

function buildSection(ctx: BuildCtx, section: LevelSection, difficulty: number): void {
  const profile = SECTION_PROFILES[difficulty];
  const bounds: SectionBounds = { start: section.start, end: section.end };
  let x = section.start + 2;

  while (x <= section.end - 3) {
    let placed = false;
    for (let attempt = 0; attempt < 6 && !placed; attempt++) {
      const kind = chooseFeatureKind(ctx, profile.pool);
      // Respect the "no feature more than twice in a row" rule even if a
      // randomly chosen kind does not fit near the section edge.
      const result = FEATURE_BUILDERS[kind](ctx, x, difficulty, bounds);
      if (!result) continue;
      section.features.push(kind);
      ctx.recentFeatures.push(kind);
      if (ctx.recentFeatures.length > 2) ctx.recentFeatures.shift();
      x = result.nextX;
      placed = true;
    }
    if (!placed) break;
  }
}

/* ------------------------------------------------------------ pickups */

function pickupColumnFree(ctx: BuildCtx, x: number, placed: number[]): boolean {
  if (x < 6 || x > ctx.width - 7) return false;
  if (!hasFloor(ctx, x)) return false;
  if (getTile(ctx, x, GROUND_STAND_ROW) !== '.') return false;
  if (occupied(ctx, x, GROUND_STAND_ROW)) return false;
  return placed.every((px) => Math.abs(px - x) >= 2);
}

/** Find a valid ground column near `center`, or null within `radius`. */
function findPickupColumn(
  ctx: BuildCtx,
  center: number,
  radius: number,
  placed: number[],
): number | null {
  for (let offset = 0; offset <= radius; offset++) {
    for (const dir of offset === 0 ? [0] : [-1, 1]) {
      const x = center + offset * dir;
      if (pickupColumnFree(ctx, x, placed)) return x;
    }
  }
  return null;
}

function placeSeasonPickups(ctx: BuildCtx): void {
  // Bottles only in summer, coffee only in winter. Spring/rainy/autumn get
  // no seasonal drinks — static pickups in level JSON are the authority.
  const season = ctx.season;
  if (season !== 'summer' && season !== 'winter') return;

  const type = season === 'summer' ? 'pickup.bottle' : 'pickup.coffee';
  const maxGap = pickupMaxGapTiles(season, SEASON_DRINK_SECONDS[season]);
  const startX = SPAWN_X;
  const goalX = ctx.width - GOAL_X_OFFSET;
  const span = goalX - startX;

  // Aim for ~75% of the maximum gap between consecutive drinks; the remaining
  // budget absorbs the random jitter and nudge onto valid ground.
  const targetGap = Math.max(1, maxGap * 0.75);
  const intervals = Math.max(1, Math.ceil(span / targetGap));
  const spacing = span / intervals;
  const count = Math.max(0, intervals - 1);
  const jitter = spacing * 0.12;

  const placed: number[] = [];
  for (let i = 1; i <= count; i++) {
    const ideal = Math.round(startX + i * spacing + (ctx.rng() * 2 - 1) * jitter);
    const x = findPickupColumn(ctx, ideal, 4, placed);
    if (x === null) continue;
    placed.push(x);
  }

  // Safety net: repair any gap wider than the allowed maximum by inserting a
  // drink at the latest valid column that keeps the next hop legal.
  placed.sort((a, b) => a - b);
  for (let pass = 0; pass < 8; pass++) {
    const points = [startX, ...placed, goalX];
    let repaired = false;
    for (let i = 0; i < points.length - 1; i++) {
      if (points[i + 1] - points[i] <= maxGap) continue;
      const hi = Math.min(goalX - 2, points[i] + maxGap);
      for (let x = Math.floor(hi); x > points[i] + 1; x--) {
        if (pickupColumnFree(ctx, x, placed)) {
          placed.push(x);
          repaired = true;
          break;
        }
      }
      if (repaired) break;
    }
    if (!repaired) break;
    placed.sort((a, b) => a - b);
  }

  for (const x of placed) {
    ctx.objects.push({ type, x, y: GROUND_STAND_ROW });
  }
}

function placePowerups(ctx: BuildCtx, count: number): void {
  const pool: PowerUpKind[] = ['pepper', 'shield', 'doublejump', 'magnet', 'health'];
  const pickKind = (): PowerUpKind =>
    ctx.season === 'rainy'
      ? pick(ctx.rng, ['shield', 'pepper', 'health'] as PowerUpKind[])
      : ctx.season === 'autumn'
        ? pick(ctx.rng, ['pepper', 'shield', 'doublejump'] as PowerUpKind[])
        : ctx.season === 'winter'
          ? pick(ctx.rng, ['doublejump', 'shield', 'health'] as PowerUpKind[])
          : ctx.season === 'summer'
            ? pick(ctx.rng, ['pepper', 'shield', 'magnet'] as PowerUpKind[])
            : pick(ctx.rng, pool);

  const startX = PLAY_START + 4;
  const endX = ctx.width - GOAL_X_OFFSET - 12;
  const mid = Math.floor(ctx.width / 2);
  const span = endX - startX;
  const placed: number[] = [];

  const search = (from: number, to: number): number | null => {
    if (to < from) return null;
    const target = int(ctx.rng, from, to);
    for (let offset = 0; offset <= to - from; offset++) {
      for (const dir of offset === 0 ? [0] : [-1, 1]) {
        const candidate = target + offset * dir;
        if (candidate < from || candidate > to) continue;
        if (!pickupColumnFree(ctx, candidate, placed)) continue;
        if (!placed.every((px) => Math.abs(px - candidate) >= 4)) continue;
        return candidate;
      }
    }
    return null;
  };

  for (let i = 0; i < count; i++) {
    const slotStart = startX + (span * i) / count;
    const slotEnd = startX + (span * (i + 1)) / count;
    let lo = Math.ceil(slotStart) + 1;
    let hi = Math.floor(slotEnd) - 1;
    // Guarantee one power-up strictly before the midpoint and one strictly
    // after it, even when there are only two.
    if (count >= 2 && i === 0) hi = Math.min(hi, mid - 1);
    if (count >= 2 && i === count - 1) lo = Math.max(lo, mid + 1);

    let x: number | null = lo <= hi ? search(lo, hi) : null;

    // Fall back to the whole half (or whole playable span) for this slot.
    if (x === null) {
      const isFirst = count >= 2 && i === 0;
      const isLast = count >= 2 && i === count - 1;
      const fbLo = isLast ? mid + 1 : startX;
      const fbHi = isFirst ? mid - 1 : endX;
      x = search(fbLo, fbHi);
    }

    if (x === null) continue;
    placed.push(x);
    ctx.objects.push({ type: 'powerup', kind: pickKind(), x, y: GROUND_STAND_ROW });
  }
}

/* -------------------------------------------------------------- enemies */

function canPlaceEnemy(
  ctx: BuildCtx,
  x: number,
  chosen: number[],
  minSeparation: number,
  restAreas: LevelRestArea[],
): boolean {
  if (x < PLAY_START || x > ctx.width - PLAY_END_OFFSET) return false;
  if (restAreas.some((r) => x >= r.start && x < r.end)) return false;
  // A three-tile plain ground pad: keeps enemies off bridges, off spikes, and
  // out of the narrow 1-2 tile ledges between hazards.
  for (let dx = -1; dx <= 1; dx++) {
    if (!hasFloor(ctx, x + dx)) return false;
    if (getTile(ctx, x + dx, GROUND_STAND_ROW) !== '.') return false;
  }
  if (occupied(ctx, x, GROUND_STAND_ROW)) return false;
  if (chosen.some((cx) => Math.abs(cx - x) < minSeparation)) return false;
  return true;
}

function isNewEnemyType(type: string): type is NewEnemyType {
  return (ENEMY_PLACEMENT.introOrder as readonly string[]).includes(type);
}

/** Solid floor with no hazard or gap across `x ± radius`. */
function hasFlatGroundPad(ctx: BuildCtx, x: number, radius: number): boolean {
  for (let dx = -radius; dx <= radius; dx++) {
    const cx = x + dx;
    if (cx < PLAY_START || cx > ctx.width - PLAY_END_OFFSET) return false;
    if (!hasFloor(ctx, cx)) return false;
    if (getTile(ctx, cx, GROUND_STAND_ROW) !== '.') return false;
  }
  return true;
}

/**
 * True when the columns `x ± radius` also have no overhead platform, bridge or
 * solid tile in the flyer's vertical band. Ground features only occupy rows 12
 * and 13, so checking rows 8..13 keeps the whole air band clear.
 */
function hasClearOverhead(ctx: BuildCtx, x: number, radius: number): boolean {
  for (let dx = -radius; dx <= radius; dx++) {
    const cx = x + dx;
    for (let y = 8; y <= 13; y++) {
      if (getTile(ctx, cx, y) !== '.') return false;
    }
  }
  return true;
}

/**
 * Race Condition drifts inside a three-column flat pad with clear air and no
 * moving platform sweeping through its patrol, so it never blocks a jump.
 */
/** True when a moving platform's swept body (3 tiles wide) comes near `x ± radius`. */
function movingPlatformNear(ctx: BuildCtx, x: number, radius: number): boolean {
  const margin = radius + 2;
  return ctx.objects.some((o) => {
    if (String(o.type) !== 'platform.moving') return false;
    const ox = Number(o.x);
    const dx = Number(o.dx ?? 0);
    // The 96px sprite is centred on tile `ox` and sweeps to `ox + dx`.
    const left = Math.min(ox, ox + dx) - 1;
    const right = Math.max(ox, ox + dx) + 1;
    return left <= x + margin && right >= x - margin;
  });
}

function isRaceSpotClear(ctx: BuildCtx, x: number): boolean {
  const radius = ENEMY_PLACEMENT.raceClearRadiusTiles;
  if (!hasFlatGroundPad(ctx, x, radius)) return false;
  if (!hasClearOverhead(ctx, x, radius)) return false;
  return !movingPlatformNear(ctx, x, radius);
}

function findIntroSpot(
  ctx: BuildCtx,
  type: NewEnemyType,
  restAreas: LevelRestArea[],
  reserved: number[],
): number | null {
  const clearance = ENEMY_PLACEMENT.introClearanceTiles;
  const pad = ENEMY_PLACEMENT.introFlatTiles;
  const minX = PLAY_START;
  const maxX = ctx.width - PLAY_END_OFFSET;
  // Intros always step left-to-right in `introOrder`, so their order along
  // the level matches the order they are taught.
  const scanStart =
    reserved.length > 0 ? Math.max(...reserved) + clearance + 1 : minX;

  // Intros prefer left-to-right in `introOrder` (so their order along the
  // level matches the order they are taught). If the space after the previous
  // intro is too crowded, wrap around and use a quiet spot before it instead.
  const ranges: Array<[number, number]> = [
    [scanStart, maxX],
    [minX, Math.min(scanStart - 1, maxX)],
  ];

  // Prefer a spot with literally nothing else nearby; if the level is busy,
  // retry with clear ground and air still guaranteed (hazards, gaps, spikes
  // and springs are map tiles, so they must be cleared via the flat pad).
  for (const strict of [true, false]) {
    for (const [from, to] of ranges) {
      for (let x = from; x <= to; x++) {
        if (reserved.some((rx) => Math.abs(rx - x) <= clearance)) continue;
        if (!canPlaceEnemy(ctx, x, [], 0, restAreas)) continue;
        if (!hasFlatGroundPad(ctx, x, pad)) continue;
        if (type === 'enemy.race') {
          // Prefer a fully clear intro window; when the level is dense, keep
          // the patrol pad columns themselves clear of overhead tiles (the
          // race's body plus drift stays within x ± 1 column).
          const airRadius = strict ? pad : ENEMY_PLACEMENT.raceClearRadiusTiles;
          if (!hasClearOverhead(ctx, x, airRadius)) continue;
          if (movingPlatformNear(ctx, x, ENEMY_PLACEMENT.raceClearRadiusTiles)) continue;
        } else if (strict && !hasClearOverhead(ctx, x, pad)) {
          continue;
        }
        const blocked = ctx.objects.some((o) => {
          if (Math.abs(Math.round(Number(o.x)) - x) > clearance) return false;
          if (strict) return true;
          const objectType = String(o.type);
          return objectType.startsWith('enemy.') || objectType.startsWith('platform.');
        });
        if (blocked) continue;
        return x;
      }
    }
  }
  return null;
}

/**
 * Guaranteed last resort for a crowded seed: choose a flat ground window
 * outside rest areas with nothing else within the intro clearance, then clear
 * hazards and overhead bridges/platforms inside the window so the new enemy
 * still gets a quiet solo introduction. Gaps are never filled and rest areas
 * stay enemy-free, so reachability and pacing rules are preserved.
 */
function carveIntroSpot(
  ctx: BuildCtx,
  type: NewEnemyType,
  restAreas: LevelRestArea[],
  reserved: number[],
): number | null {
  const clearance = ENEMY_PLACEMENT.introClearanceTiles;
  const pad = ENEMY_PLACEMENT.introFlatTiles;
  const minX = PLAY_START + pad;
  const maxX = ctx.width - PLAY_END_OFFSET - pad;
  const scanStart = reserved.length > 0 ? Math.max(...reserved) + clearance + 1 : minX;
  const ranges: Array<[number, number]> = [
    [Math.min(scanStart, maxX), maxX],
    [minX, Math.min(scanStart - 1, maxX)],
  ];

  for (const [from, to] of ranges) {
    for (let x = from; x <= to; x++) {
      if (reserved.some((rx) => Math.abs(rx - x) <= clearance)) continue;
      if (restAreas.some((r) => x + pad >= r.start && x - pad < r.end)) continue;
      if (ctx.objects.some((o) => Math.abs(Math.round(Number(o.x)) - x) <= clearance)) {
        continue;
      }
      if (type === 'enemy.race' && movingPlatformNear(ctx, x, clearance)) continue;

      let floor = true;
      for (let dx = -pad; dx <= pad; dx++) {
        if (!hasFloor(ctx, x + dx)) {
          floor = false;
          break;
        }
      }
      if (!floor) continue;

      for (let dx = -pad; dx <= pad; dx++) {
        const cx = x + dx;
        const stand = getTile(ctx, cx, GROUND_STAND_ROW);
        if (stand === '^' || stand === 'S') setTile(ctx, cx, GROUND_STAND_ROW, '.');
        for (let y = 8; y <= 13; y++) {
          if (getTile(ctx, cx, y) === '=') setTile(ctx, cx, y, '.');
        }
      }
      return x;
    }
  }
  return null;
}

function placeEnemies(
  ctx: BuildCtx,
  cfg: { enemyCount: [number, number] },
  restAreas: LevelRestArea[],
): EnemyIntro[] {
  const [emin, emax] = cfg.enemyCount;
  const target = int(ctx.rng, emin, emax);
  const pool = enemyPoolFor(ctx.levelId);
  const chosen: number[] = [];
  const intros: EnemyIntro[] = [];
  const introX = new Map<NewEnemyType, number>();
  const minX = PLAY_START;
  const maxX = ctx.width - PLAY_END_OFFSET;
  const clearance = ENEMY_PLACEMENT.introClearanceTiles;

  // 1. Introduce every new enemy once, in order, on quiet flat ground before
  // any mixed enemy types are scattered through the level.
  for (const type of ENEMY_PLACEMENT.introOrder) {
    const spec = pool.find((item) => item.type === type);
    if (!spec) continue;
    const spot = findIntroSpot(ctx, type, restAreas, intros.map((intro) => intro.x));
    const x =
      spot ?? carveIntroSpot(ctx, type, restAreas, intros.map((intro) => intro.x));
    if (x === null) continue;
    intros.push({ type, x });
    introX.set(type, x);
    chosen.push(x);
    ctx.objects.push({ ...spec, x, y: GROUND_STAND_ROW });
  }

  const nearIntro = (x: number): boolean =>
    intros.some((intro) => Math.abs(intro.x - x) <= clearance);

  const specAllowedAt = (spec: SpawnSpec, x: number): boolean => {
    const type = String(spec.type);
    if (isNewEnemyType(type)) {
      const intro = introX.get(type);
      // Mixed appearances of a new enemy only start after its solo intro.
      if (intro === undefined || x <= intro + clearance) return false;
    }
    if (type === 'enemy.race') return isRaceSpotClear(ctx, x);
    return true;
  };

  const tryPlace = (x: number, minSeparation: number): boolean => {
    if (!canPlaceEnemy(ctx, x, chosen, minSeparation, restAreas)) return false;
    if (nearIntro(x)) return false;
    const allowed = pool.filter((spec) => specAllowedAt(spec, x));
    if (allowed.length === 0) return false;
    chosen.push(x);
    ctx.objects.push({ ...pick(ctx.rng, allowed), x, y: GROUND_STAND_ROW });
    return true;
  };

  // Relax spacing in passes so enemies prefer to stay spread out.
  for (const minSeparation of [8, 5, 3]) {
    if (chosen.length >= target) break;
    let guard = 0;
    while (chosen.length < target && guard < 6000) {
      guard++;
      const x = int(ctx.rng, minX, maxX);
      tryPlace(x, minSeparation);
    }
  }

  // Deterministic sweep from a random offset: guarantees the configured
  // minimum count even if the random probes get unlucky, while still keeping
  // rest areas, spawn/goal zones, intros and hazards clear.
  if (chosen.length < target) {
    const span = maxX - minX + 1;
    const offset = int(ctx.rng, 0, span - 1);
    for (let i = 0; i < span && chosen.length < target; i++) {
      const x = minX + ((offset + i) % span);
      tryPlace(x, 2);
    }
  }

  return intros;
}

/* ---------------------------------------------------------------- coins */

/** Row a coin can float at on the highest surface in column `x`, or null. */
function coinSurfaceRow(ctx: BuildCtx, x: number): number | null {
  if (x < 0 || x >= ctx.width) return null;
  for (let y = 8; y <= 13; y++) {
    if (getTile(ctx, x, y) === '=') return y - 1;
  }
  if (hasFloor(ctx, x) && getTile(ctx, x, GROUND_STAND_ROW) === '.') {
    return GROUND_STAND_ROW;
  }
  return null;
}

function canPlaceCoin(ctx: BuildCtx, x: number, y: number): boolean {
  if (x < 5 || x > ctx.width - 6) return false;
  if (getTile(ctx, x, y) !== '.') return false;
  if (occupied(ctx, x, y)) return false;
  return true;
}

function placeCoins(ctx: BuildCtx, cfg: { coinClusters: number }, sections: LevelSection[]): void {
  const total = cfg.coinClusters;
  const perSection = sections.map(() => Math.floor(total / sections.length));
  let remainder = total - perSection.reduce((a, b) => a + b, 0);
  while (remainder > 0) {
    perSection[int(ctx.rng, 0, sections.length - 1)]++;
    remainder--;
  }

  for (let s = 0; s < sections.length; s++) {
    const section = sections[s];
    let placed = 0;
    let attempts = 0;
    while (placed < perSection[s] && attempts < 200) {
      attempts++;
      const x = int(ctx.rng, section.start + 1, Math.max(section.start + 1, section.end - 4));
      const row = coinSurfaceRow(ctx, x);
      if (row === null) continue;
      const run = Math.min(int(ctx.rng, 2, 3), section.end - 1 - x);
      const spots: Array<[number, number]> = [];
      for (let k = 0; k < run; k++) {
        const xk = x + k;
        if (coinSurfaceRow(ctx, xk) !== row) break;
        if (!canPlaceCoin(ctx, xk, row)) break;
        spots.push([xk, row]);
      }
      if (spots.length < 2) continue;
      for (const [cx, cy] of spots) ctx.objects.push({ type: 'coin', x: cx, y: cy });
      placed++;
    }

    // Fallback: if the random clusters did not all land, scan for single spots.
    let scanAttempts = 0;
    while (placed < perSection[s] && scanAttempts < 400) {
      scanAttempts++;
      const x = int(ctx.rng, section.start + 1, Math.max(section.start + 1, section.end - 2));
      const row = coinSurfaceRow(ctx, x);
      if (row === null || !canPlaceCoin(ctx, x, row)) continue;
      ctx.objects.push({ type: 'coin', x, y: row });
      placed++;
    }
  }
}

/* --------------------------------------------------------------- builder */

export function generateLevel(template: LevelDef, seed: number): LevelDef {
  return generateLevelWithMeta(template, seed).level;
}

export function generateLevelWithMeta(
  template: LevelDef,
  seed: number,
): { level: LevelDef; meta: GeneratedLevelMeta } {
  // Keep handcrafted boss arena stable.
  if (template.id === '2-1' && template.world === 2) {
    return {
      level: structuredClone(template),
      meta: { sections: [], restAreas: [], enemyIntros: [] },
    };
  }

  const season = (template.season ?? 'spring') as Season;
  const cfg = generationFor(template.id, season);
  const rng = mulberry32(seed ^ hashString(template.id));
  const width = cfg.width;
  const height = cfg.height;
  const grid = Array.from({ length: height }, () => Array.from({ length: width }, () => '.'));
  const ctx: BuildCtx = {
    rng,
    width,
    height,
    season,
    levelId: template.id,
    grid,
    objects: [],
    maxGap: cfg.maxGap,
    recentFeatures: [],
  };

  // Base ground everywhere, then carve features over it.
  fillGround(ctx, 0, width - 1);

  // Split the playable span into four sections with flat rest areas between.
  const playStart = PLAY_START;
  const playEnd = width - PLAY_END_OFFSET;
  const usable = playEnd - playStart - REST_TILES * (SECTION_COUNT - 1);
  const baseLen = Math.floor(usable / SECTION_COUNT);
  const extra = usable - baseLen * SECTION_COUNT;
  const sectionKinds: SectionKind[] = ['introduce', 'practise', 'combine', 'final'];

  const sections: LevelSection[] = [];
  const restAreas: LevelRestArea[] = [];
  let cursor = playStart;
  for (let i = 0; i < SECTION_COUNT; i++) {
    const len = baseLen + (i >= SECTION_COUNT - extra ? 1 : 0);
    const section: LevelSection = {
      kind: sectionKinds[i],
      start: cursor,
      end: cursor + len,
      features: [],
    };
    buildSection(ctx, section, i);
    sections.push(section);
    cursor += len;
    if (i < SECTION_COUNT - 1) {
      restAreas.push({ start: cursor, end: cursor + REST_TILES });
      cursor += REST_TILES;
    }
  }

  // Rest areas are flat and clear: strip anything that might have spilled in.
  for (const rest of restAreas) {
    for (let x = rest.start; x < rest.end; x++) {
      if (getTile(ctx, x, GROUND_STAND_ROW) !== '.') setTile(ctx, x, GROUND_STAND_ROW, '.');
      if (getTile(ctx, x, BRIDGE_ROW) === '=') setTile(ctx, x, BRIDGE_ROW, '.');
    }
  }

  // Start and end safe zones stay flat runway with no hazards.
  for (let x = 0; x <= SPAWN_SAFE_END; x++) {
    fillGround(ctx, x, x);
    setTile(ctx, x, GROUND_STAND_ROW, '.');
  }
  for (let x = width - GOAL_SAFE_LEN; x < width; x++) {
    fillGround(ctx, x, x);
    setTile(ctx, x, GROUND_STAND_ROW, '.');
  }

  // NPC from template (or default).
  const npc = (template.objects ?? []).find((o) => String(o.type).startsWith('npc.'));
  ctx.objects.push(
    npc
      ? { ...npc, x: 3, y: GROUND_STAND_ROW }
      : { type: 'npc.keeper', x: 3, y: GROUND_STAND_ROW, name: 'Guide', lines: ['Keep moving.'] },
  );

  placeSeasonPickups(ctx);
  placePowerups(ctx, cfg.powerups);
  const enemyIntros = placeEnemies(ctx, cfg, restAreas);
  placeCoins(ctx, cfg, sections);

  // Optional vine towers and grapple points. Nothing here is solid on the sides,
  // so the ground route is never blocked.
  let n = 0;
  for (let x = PLAY_START + 8; x < width - PLAY_END_OFFSET - 8; x += 36, n++) {
    if (restAreas.some((r) => x + 3 >= r.start && x <= r.end)) continue;
    const free = [6, 7, 8].every((y) => [0, 1, 2, 3].every((d) => getTile(ctx, x + d, y) === '.'));
    if (!free || ctx.objects.some((o) => Math.round(Number(o.x)) === x)) continue;
    // Keep enemy introductions and patrol pads uncluttered.
    if (ctx.objects.some((o) => String(o.type).startsWith('enemy.') && Math.abs(Number(o.x) - x - 1) < 9)) continue;
    if (n % 3 === 0) {
      for (let y = 8; y <= GROUND_STAND_ROW; y++) if (getTile(ctx, x, y) === '.') setTile(ctx, x, y, 'V');
      for (let d = 1; d <= 3; d++) setTile(ctx, x + d, 8, 'L');
      ctx.objects.push({ type: 'coin', x: x + 2, y: 7 }, { type: 'coin', x: x + 3, y: 7 });
    } else {
      setTile(ctx, x + 1, 7, n % 3 === 1 ? 'o' : 'O');
      ctx.objects.push({ type: 'coin', x: x + 1, y: 5 });
    }
  }

  // Goal.
  const goalX = width - GOAL_X_OFFSET;
  for (let i = goalX - 2; i < width; i++) {
    fillGround(ctx, i, i);
    setTile(ctx, i, GROUND_STAND_ROW, '.');
  }
  ctx.objects.push({ type: 'goal', x: goalX, y: GROUND_STAND_ROW });

  // Final cleanup: drop anything that ended up inside solid/hazard tiles,
  // off the map, or floating without floor support.
  const cleaned = ctx.objects.filter((o) => {
    const ox = Math.round(Number(o.x));
    const oy = Math.round(Number(o.y));
    if (ox < 1 || ox >= width - 1 || oy < 1 || oy >= height - 1) return false;
    const t = getTile(ctx, ox, oy);
    if (t === '#' || t === '^') return false;
    if (String(o.type).startsWith('enemy.') && !hasFloor(ctx, ox)) return false;
    return true;
  });

  return {
    level: {
      ...template,
      tileSize: template.tileSize,
      season,
      playerStart: { x: SPAWN_X, y: 13 },
      legend: { '#': 'solid', '=': 'oneway', '^': 'spike', S: 'spring', L: 'oneway', V: 'climb', o: 'anchor', O: 'swing' },
      map: ctx.grid.map((row) => row.join('')),
      objects: cleaned,
    },
    meta: { sections, restAreas, enemyIntros },
  };
}

function hashString(value: string): number {
  let h = 2166136261;
  for (let i = 0; i < value.length; i++) {
    h ^= value.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}
