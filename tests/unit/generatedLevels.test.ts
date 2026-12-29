import { describe, expect, it } from 'vitest';
import { ENEMY_PLACEMENT } from '@/config/enemies';
import { generationFor, pickupMaxGapTiles, SEASON_DRINK_SECONDS } from '@/config/generation';
import { GAME } from '@/config/game';
import { TUNING } from '@/config/physics';
import { SEASON_TUNING } from '@/config/seasons';
import { generateLevelWithMeta, type GeneratedLevelMeta } from '@/levels/generator';
import { getLevel } from '@/levels/worlds';
import type { LevelDef, Season } from '@/types';
import { isGoalReachable } from '@/utils/levelReachability';
import { validateLevel } from '@/utils/validateLevel';

const IDS = ['1-1', '1-2', '1-3', '1-4', '1-5'] as const;
const NEW_ENEMY_TYPES = ENEMY_PLACEMENT.introOrder;
const REQUIRED_NEW_ENEMIES: Record<(typeof IDS)[number], readonly string[]> = {
  '1-1': [],
  '1-2': ['enemy.leak'],
  '1-3': ['enemy.race'],
  '1-4': ['enemy.null'],
  '1-5': NEW_ENEMY_TYPES,
};
const SEEDS_PER_LEVEL = 200;
const SPAWN_SAFE_END = 12;
const GOAL_SAFE_LEN = 14;
const TEST_TIMEOUT_MS = 120_000;

interface Sample {
  seed: number;
  level: LevelDef;
  meta: GeneratedLevelMeta;
}

const cache = new Map<string, Sample[]>();

function samplesFor(id: string): Sample[] {
  const cached = cache.get(id);
  if (cached) return cached;
  const template = getLevel(id);
  if (!template) throw new Error(`missing level template ${id}`);
  const out: Sample[] = [];
  for (let i = 0; i < SEEDS_PER_LEVEL; i++) {
    const seed = 10_007 + IDS.indexOf(id as (typeof IDS)[number]) * 100_003 + i * 7_919;
    const { level, meta } = generateLevelWithMeta(template, seed);
    out.push({ seed, level, meta });
  }
  cache.set(id, out);
  return out;
}

function enemyObjects(level: LevelDef) {
  return (level.objects ?? []).filter((o) => String(o.type).startsWith('enemy.'));
}

describe('generated levels (200 seeds per level)', () => {
  it(
    'uses the configured width and stays structurally valid',
    () => {
      for (const id of IDS) {
        const template = getLevel(id)!;
        const season = (template.season ?? 'spring') as Season;
        const cfg = generationFor(id, season);
        for (const { seed, level } of samplesFor(id)) {
          const label = `${id}#${seed}`;
          expect(level.map.length, label).toBe(cfg.height);
          expect(level.map[0].length, label).toBe(cfg.width);
          expect(
            level.map.every((row) => row.length === cfg.width),
            label,
          ).toBe(true);
          const result = validateLevel(level);
          expect(result.errors, `${label}: ${result.errors.join('; ')}`).toEqual([]);
          expect(level.map[15][2], `${label} spawn ground`).toBe('#');
          expect(level.map[14][2], `${label} spawn clear`).toBe('.');
        }
      }
    },
    TEST_TIMEOUT_MS,
  );

  it(
    'can always reach the goal without power-ups',
    () => {
      for (const id of IDS) {
        for (const { seed, level } of samplesFor(id)) {
          expect(isGoalReachable(level), `${id}#${seed} goal reachable`).toBe(true);
        }
      }
    },
    TEST_TIMEOUT_MS,
  );

  it(
    'keeps seasonal drinks within their time-based spacing and spread out',
    () => {
      // The spacing limit is derived from the real physics/season config.
      expect(pickupMaxGapTiles('summer', SEASON_DRINK_SECONDS.summer)).toBe(
        Math.floor((TUNING.maxRun * SEASON_TUNING.speedMul.summer * 8) / GAME.TILE_SIZE),
      );
      expect(pickupMaxGapTiles('winter', SEASON_DRINK_SECONDS.winter)).toBe(
        Math.floor((TUNING.maxRun * SEASON_TUNING.speedMul.winter * 14) / GAME.TILE_SIZE),
      );

      for (const id of IDS) {
        const template = getLevel(id)!;
        const season = (template.season ?? 'spring') as Season;
        const maxGap =
          season === 'summer' || season === 'winter'
            ? pickupMaxGapTiles(season, SEASON_DRINK_SECONDS[season])
            : 0;

        for (const { seed, level } of samplesFor(id)) {
          const label = `${id}#${seed}`;
          const objects = level.objects ?? [];
          const drinks = objects.filter((o) => o.type === 'pickup.bottle');
          const coffees = objects.filter((o) => o.type === 'pickup.coffee');

          if (season !== 'summer') expect(drinks, `${label} bottles`).toEqual([]);
          if (season !== 'winter') expect(coffees, `${label} coffees`).toEqual([]);
          if (season !== 'summer' && season !== 'winter') continue;

          const drinksOfType = season === 'summer' ? drinks : coffees;
          expect(drinksOfType.length, `${label} drink count`).toBeGreaterThanOrEqual(2);
          const xs = drinksOfType.map((o) => Number(o.x)).sort((a, b) => a - b);
          const width = level.map[0].length;
          const goalX = width - 4;
          const points = [Number(level.playerStart.x), ...xs, goalX];
          for (let i = 0; i < points.length - 1; i++) {
            expect(
              points[i + 1] - points[i],
              `${label} gap ${points[i]}->${points[i + 1]} <= ${maxGap}`,
            ).toBeLessThanOrEqual(maxGap);
          }
          // Spread over the full width: at least one drink in the first third
          // and one in the last third.
          expect(xs[0], `${label} early drink`).toBeLessThan(width / 3);
          expect(xs[xs.length - 1], `${label} late drink`).toBeGreaterThan((width * 2) / 3);
          // Every drink must sit on walkable ground.
          for (const drink of drinksOfType) {
            expect(level.map[15][Number(drink.x)], `${label} drink support`).toBe('#');
            expect(level.map[14][Number(drink.x)], `${label} drink tile`).toBe('.');
          }
        }
      }
    },
    TEST_TIMEOUT_MS,
  );

  it(
    'spreads power-ups over the full width',
    () => {
      for (const id of IDS) {
        const template = getLevel(id)!;
        const cfg = generationFor(id, (template.season ?? 'spring') as Season);
        for (const { seed, level } of samplesFor(id)) {
          const label = `${id}#${seed}`;
          const powerups = (level.objects ?? []).filter((o) => o.type === 'powerup');
          expect(powerups.length, `${label} powerups`).toBe(cfg.powerups);
          const xs = powerups.map((o) => Number(o.x)).sort((a, b) => a - b);
          const width = level.map[0].length;
          expect(xs[0], `${label} first powerup early`).toBeLessThan(width / 2);
          expect(xs[xs.length - 1], `${label} last powerup late`).toBeGreaterThan(width / 2);
        }
      }
    },
    TEST_TIMEOUT_MS,
  );

  it(
    'never places enemies inside the spawn or goal safe zones',
    () => {
      for (const id of IDS) {
        const template = getLevel(id)!;
        const cfg = generationFor(id, (template.season ?? 'spring') as Season);
        for (const { seed, level } of samplesFor(id)) {
          const label = `${id}#${seed}`;
          const width = level.map[0].length;
          const enemies = enemyObjects(level);
          expect(enemies.length, `${label} enemy count min`).toBeGreaterThanOrEqual(
            cfg.enemyCount[0],
          );
          expect(enemies.length, `${label} enemy count max`).toBeLessThanOrEqual(cfg.enemyCount[1]);
          for (const enemy of enemies) {
            const x = Number(enemy.x);
            expect(x, `${label} enemy ${x} > spawn zone`).toBeGreaterThan(SPAWN_SAFE_END);
            expect(x, `${label} enemy ${x} < goal zone`).toBeLessThan(width - GOAL_SAFE_LEN);
            expect(level.map[14][x], `${label} enemy tile`).toBe('.');
            expect(level.map[15][x], `${label} enemy floor`).toBe('#');
          }
        }
      }
    },
    TEST_TIMEOUT_MS,
  );

  it(
    'builds four sections with flat rest areas and no feature streak over two',
    () => {
      for (const id of IDS) {
        for (const { seed, level, meta } of samplesFor(id)) {
          const label = `${id}#${seed}`;
          expect(
            meta.sections.map((s) => s.kind),
            label,
          ).toEqual(['introduce', 'practise', 'combine', 'final']);
          expect(meta.restAreas.length, label).toBe(3);
          for (const section of meta.sections) {
            expect(section.features.length, `${label} ${section.kind} features`).toBeGreaterThan(0);
          }

          // No feature more than twice in a row across the whole level.
          const kinds = meta.sections.flatMap((s) => s.features);
          let run = 0;
          let previous = '';
          for (const kind of kinds) {
            run = kind === previous ? run + 1 : 1;
            previous = kind;
            expect(run, `${label} streak of ${kind}`).toBeLessThanOrEqual(2);
          }

          // Rest areas are flat and free of features/hazards/bridges.
          for (const rest of meta.restAreas) {
            expect(rest.end - rest.start, label).toBeGreaterThanOrEqual(4);
            for (let x = rest.start; x < rest.end; x++) {
              expect(level.map[14][x], `${label} rest ${x} clear`).toBe('.');
              expect(level.map[15][x], `${label} rest ${x} floor`).toBe('#');
              expect(level.map[12][x], `${label} rest ${x} no bridge`).toBe('.');
              expect(
                enemyObjects(level).some((e) => Math.round(Number(e.x)) === x),
                `${label} rest ${x} enemy-free`,
              ).toBe(false);
            }
          }
        }
      }
    },
    TEST_TIMEOUT_MS,
  );

  it(
    'bridges every gap and spike strip and only uses reachable platform rows',
    () => {
      for (const id of IDS) {
        for (const { seed, level } of samplesFor(id)) {
          const label = `${id}#${seed}`;
          const map = level.map;
          const width = map[0].length;
          // Columns swept by a moving platform body (96px wide, +6px top offset).
          const movingCols = new Set<number>();
          for (const object of level.objects ?? []) {
            if (object.type !== 'platform.moving') continue;
            const cx = Number(object.x);
            const dx = Number(object.dx ?? 0);
            const left = Math.floor(Math.min(cx + 0.5, cx + 0.5 + dx) - 1.5);
            const right = Math.ceil(Math.max(cx + 0.5, cx + 0.5 + dx) + 1.5) - 1;
            for (let x = left; x <= right; x++) movingCols.add(x);
          }
          // Only the opening 1-1 intro section keeps guaranteed safety bridges;
          // later sections/levels expect jumps, dashes, or spike pogoing.
          const introEnd = id === '1-1' ? Math.min(width - 12, 120) : 12;
          for (let x = 12; x < introEnd; x++) {
            if (map[15][x] !== '#') {
              const bridged = map[12][x] === '=' || movingCols.has(x);
              expect(bridged, `${label} intro gap column ${x} bridged`).toBe(true);
            }
            if (map[14][x] === '^') {
              expect(map[12][x], `${label} intro spike column ${x} bridged`).toBe('=');
            }
          }
          for (let y = 0; y <= 9; y++) {
            expect(map[y].includes('='), `${label} row ${y} has no unreachable platform`).toBe(
              false,
            );
          }
        }
      }
    },
    TEST_TIMEOUT_MS,
  );

  it(
    'uses the new enemy pools per level and keeps 1-1 to its original enemies',
    () => {
      for (const id of IDS) {
        const required = REQUIRED_NEW_ENEMIES[id];
        for (const { seed, level, meta } of samplesFor(id)) {
          const label = `${id}#${seed}`;
          const types = new Set(enemyObjects(level).map((o) => String(o.type)));
          expect(
            meta.enemyIntros.map((intro) => intro.type),
            `${label} intro order`,
          ).toEqual(required);
          for (let i = 1; i < meta.enemyIntros.length; i++) {
            const prev = meta.enemyIntros[i - 1]!;
            const curr = meta.enemyIntros[i]!;
            expect(
              Math.abs(curr.x - prev.x),
              `${label} ${curr.type} distant from ${prev.type}`,
            ).toBeGreaterThan(ENEMY_PLACEMENT.introClearanceTiles);
          }
          for (const type of required) {
            expect(types.has(type), `${label} includes ${type}`).toBe(true);
          }
          if (id === '1-1') {
            for (const type of NEW_ENEMY_TYPES) {
              expect(types.has(type), `${label} keeps out ${type}`).toBe(false);
            }
            for (const type of types) {
              expect(['enemy.chaser', 'enemy.walker'], `${label} ${type}`).toContain(type);
            }
          }
        }
      }
    },
    TEST_TIMEOUT_MS,
  );

  it(
    'introduces each new enemy once on flat clear ground before mixing it in',
    () => {
      const clearance = ENEMY_PLACEMENT.introClearanceTiles;
      const flat = ENEMY_PLACEMENT.introFlatTiles;
      for (const id of IDS) {
        for (const { seed, level, meta } of samplesFor(id)) {
          const label = `${id}#${seed}`;
          const map = level.map;
          const enemies = enemyObjects(level);
          const objects = level.objects ?? [];

          for (const intro of meta.enemyIntros) {
            const atSpot = enemies.filter((e) => Math.round(Number(e.x)) === intro.x);
            expect(atSpot, `${label} ${intro.type} at ${intro.x}`).toHaveLength(1);
            const placed = atSpot[0]!;
            expect(placed.type, `${label} intro type`).toBe(intro.type);

            // Flat, hazard-free runway around the intro: no gaps, spikes or
            // springs right next to the solo introduction.
            for (let dx = -flat; dx <= flat; dx++) {
              const cx = intro.x + dx;
              expect(map[15][cx], `${label} intro ${intro.x} floor ${cx}`).toBe('#');
              expect(map[14][cx], `${label} intro ${intro.x} stand ${cx}`).toBe('.');
            }

            // Flyers additionally need clear air over their patrol pad.
            if (intro.type === 'enemy.race') {
              const air = ENEMY_PLACEMENT.raceClearRadiusTiles;
              for (let dx = -air; dx <= air; dx++) {
                const cx = intro.x + dx;
                for (let y = 8; y <= 13; y++) {
                  expect(
                    map[y][cx],
                    `${label} race intro ${intro.x} clear row ${y} col ${cx}`,
                  ).toBe('.');
                }
              }
            }

            // Nothing else (enemy or moving platform) nearby.
            for (const object of objects) {
              if (object === placed) continue;
              const type = String(object.type);
              if (!type.startsWith('enemy.') && !type.startsWith('platform.')) continue;
              const ox = Number(object.x);
              expect(
                Math.abs(ox - intro.x),
                `${label} ${intro.type} intro ${intro.x} has ${type} at ${ox}`,
              ).toBeGreaterThan(clearance);
            }

            // Mixed appearances of this new enemy come only after its intro.
            for (const enemy of enemies) {
              if (enemy === placed || enemy.type !== intro.type) continue;
              expect(
                Number(enemy.x),
                `${label} mixed ${intro.type} before/next to intro ${intro.x}`,
              ).toBeGreaterThan(intro.x + clearance);
            }
          }
        }
      }
    },
    TEST_TIMEOUT_MS,
  );

  it(
    'never puts a Race Condition over a gap, spike strip or required jump',
    () => {
      const radius = ENEMY_PLACEMENT.raceClearRadiusTiles;
      for (const id of ['1-3', '1-5'] as const) {
        for (const { seed, level } of samplesFor(id)) {
          const label = `${id}#${seed}`;
          const map = level.map;
          const objects = level.objects ?? [];
          const races = enemyObjects(level).filter((o) => o.type === 'enemy.race');
          expect(races.length, `${label} race count`).toBeGreaterThan(0);
          for (const race of races) {
            const x = Math.round(Number(race.x));
            for (let dx = -radius; dx <= radius; dx++) {
              const cx = x + dx;
              expect(map[15][cx], `${label} race ${x} floor ${cx}`).toBe('#');
              expect(map[14][cx], `${label} race ${x} hazard ${cx}`).toBe('.');
              for (let y = 8; y <= 13; y++) {
                expect(map[y][cx], `${label} race ${x} overhead ${y},${cx}`).toBe('.');
              }
            }
            for (const object of objects) {
              if (object.type !== 'platform.moving') continue;
              const ox = Number(object.x);
              const dx = Number(object.dx ?? 0);
              const left = Math.min(ox, ox + dx) - 1;
              const right = Math.max(ox, ox + dx) + 1;
              expect(
                left <= x + radius && right >= x - radius,
                `${label} race ${x} swept by moving platform ${ox}+${dx}`,
              ).toBe(false);
            }
          }
        }
      }
    },
    TEST_TIMEOUT_MS,
  );
});
