import { describe, expect, it } from 'vitest';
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
          for (let x = 12; x < width - 12; x++) {
            if (map[15][x] !== '#') {
              const bridged = map[12][x] === '=' || movingCols.has(x);
              expect(bridged, `${label} gap column ${x} bridged`).toBe(true);
            }
            if (map[14][x] === '^') {
              expect(map[12][x], `${label} spike column ${x} bridged`).toBe('=');
            }
          }
          for (let y = 0; y <= 11; y++) {
            expect(map[y].includes('='), `${label} row ${y} has no unreachable platform`).toBe(
              false,
            );
          }
        }
      }
    },
    TEST_TIMEOUT_MS,
  );
});
