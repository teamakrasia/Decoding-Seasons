import { describe, expect, it } from 'vitest';
import { BOSS_TUNING } from '@/config/boss';
import { GAME } from '@/config/game';
import { TUNING } from '@/config/physics';
import { kindForChar } from '@/data/legend';
import { getLevel } from '@/levels/worlds';
import type { LevelDef } from '@/types';
import {
  bossDropReachPx,
  bossPlatformPaths,
  findBossDropSpots,
  findBossSafeSpot,
} from '@/utils/bossArena';

const TILE = GAME.TILE_SIZE;

function bossLevel(): LevelDef {
  const level = getLevel('2-1');
  if (!level) throw new Error('2-1 The Error level is missing');
  return level;
}

function kindAt(level: LevelDef, tileX: number, tileY: number) {
  const row = level.map[tileY];
  if (!row) return null;
  return kindForChar(level, row[tileX] ?? '.');
}

describe('boss arena layout', () => {
  it('has no pre-placed bottles, coffee, or power-ups', () => {
    const objects = bossLevel().objects ?? [];
    expect(objects.filter((object) => object.type === 'pickup.bottle')).toEqual([]);
    expect(objects.filter((object) => object.type === 'pickup.coffee')).toEqual([]);
    expect(objects.filter((object) => object.type === 'powerup')).toEqual([]);
  });

  it('adds vertical and horizontal moving platforms in clear lanes', () => {
    const level = bossLevel();
    const objects = level.objects ?? [];
    const moving = objects.filter((object) => object.type === 'platform.moving');
    expect(moving).toHaveLength(3);
    expect(moving.some((object) => Number(object.dy ?? 0) !== 0)).toBe(true);
    expect(
      moving.some(
        (object) => Number(object.dx ?? 0) !== 0 && Number(object.dy ?? 0) === 0,
      ),
    ).toBe(true);

    const paths = bossPlatformPaths(level);
    expect(paths).toHaveLength(3);
    for (const path of paths) {
      expect(path.left).toBeGreaterThanOrEqual(TILE * 2);
      expect(path.right).toBeLessThanOrEqual((level.map[0]?.length ?? 0) * TILE - TILE * 2);
      expect(path.top).toBeGreaterThanOrEqual(0);
      expect(path.bottom).toBeLessThanOrEqual(level.map.length * TILE);

      // The platform body never sweeps through solid walls or static decks.
      const x0 = Math.floor((path.left + 0.01) / TILE);
      const x1 = Math.floor((path.right - 0.01) / TILE);
      const y0 = Math.floor((path.top + 0.01) / TILE);
      const y1 = Math.floor((path.bottom - 0.01) / TILE);
      for (let x = x0; x <= x1; x++) {
        for (let y = y0; y <= y1; y++) {
          expect(kindAt(level, x, y), `moving platform overlaps ${x},${y}`).toBeNull();
        }
      }
    }
  });

  it('keeps the existing 2-1 coin save keys stable', () => {
    const coins = (bossLevel().objects ?? []).filter((object) => object.type === 'coin');
    expect(coins).toHaveLength(12);
    expect(coins.map((coin) => coin.id)).toEqual([
      '8',
      '9',
      '10',
      '11',
      '12',
      '13',
      '14',
      '15',
      '16',
      '17',
      '18',
      '19',
    ]);
  });
});

describe('boss drop spots', () => {
  it('only derives floor and reachable static-platform candidates', () => {
    const level = bossLevel();
    const spots = findBossDropSpots(level);
    expect(spots.length).toBeGreaterThan(0);
    expect(spots.some((spot) => spot.surface === 'floor')).toBe(true);
    expect(spots.some((spot) => spot.surface === 'platform')).toBe(true);

    const groundTop = 15 * TILE;
    const jumpHeight =
      (TUNING.jumpVelocity * TUNING.jumpVelocity) / (2 * TUNING.gravity);

    for (const spot of spots) {
      const kind = kindAt(level, spot.tileX, spot.tileY);
      expect(kind, `spot ${spot.tileX},${spot.tileY}`).toMatch(/^(solid|oneway)$/);
      // Headroom above the pickup.
      expect(kindAt(level, spot.tileX, spot.tileY - 1)).toBeNull();
      expect(kindAt(level, spot.tileX, spot.tileY - 2)).toBeNull();
      // Not pressed against a wall.
      expect(kindAt(level, spot.tileX - 1, spot.tileY - 1)).toBeNull();
      expect(kindAt(level, spot.tileX + 1, spot.tileY - 1)).toBeNull();

      const top = spot.surface === 'floor' ? groundTop : spot.tileY * TILE + 6;
      if (spot.surface === 'floor') {
        expect(kind).toBe('solid');
        expect(top).toBe(groundTop);
      } else {
        expect(kind).toBe('oneway');
        expect(top).toBeLessThan(groundTop);
        // Every platform candidate is directly reachable in a single base jump.
        expect(groundTop - top).toBeLessThanOrEqual(jumpHeight);
        expect(groundTop - top).toBeLessThanOrEqual(bossDropReachPx());
      }
      expect(spot.x).toBe(spot.tileX * TILE + TILE / 2);
      expect(spot.y).toBe(top - TILE / 2);
    }
  });

  it('avoids the NPC, the exit, and every moving-platform path', () => {
    const level = bossLevel();
    const spots = findBossDropSpots(level);
    const objects = level.objects ?? [];
    const protectedObjects = objects.filter(
      (object) => object.type === 'npc.keeper' || object.type === 'goal',
    );
    const clearance = 2.5 * TILE;
    for (const spot of spots) {
      for (const object of protectedObjects) {
        const ox = Number(object.x) * TILE + TILE / 2;
        const oy = Number(object.y) * TILE + TILE / 2;
        expect(Math.hypot(spot.x - ox, spot.y - oy), object.type).toBeGreaterThanOrEqual(
          clearance,
        );
      }
      for (const path of bossPlatformPaths(level)) {
        const inside =
          spot.x >= path.left - 16 &&
          spot.x <= path.right + 16 &&
          spot.y >= path.top - 24 &&
          spot.y <= path.bottom + 24;
        expect(inside, `spot ${spot.tileX},${spot.tileY} in moving path`).toBe(false);
      }
    }
  });

  it('picks a clear floor landing spot well away from the boss', () => {
    const level = bossLevel();
    const bossX = 34 * TILE + TILE / 2;
    const spot = findBossSafeSpot(level, bossX);
    expect(spot).not.toBeNull();
    expect(spot!.floorY).toBe(15 * TILE);
    expect(Math.abs(spot!.x - bossX)).toBeGreaterThanOrEqual(3 * TILE);

    const tileX = Math.floor(spot!.x / TILE);
    expect(kindAt(level, tileX, 15)).toBe('solid');
    expect(kindAt(level, tileX, 14)).toBeNull();
    expect(kindAt(level, tileX, 13)).toBeNull();
    expect(kindAt(level, tileX - 1, 14)).toBeNull();
    expect(kindAt(level, tileX + 1, 14)).toBeNull();
  });

  it('schedules seasonal drops early enough for the boss meters', () => {
    const { drainMul, freezeMul, summerStart, winterStart } = BOSS_TUNING.weatherHaste;
    const drain = 0.045 * drainMul;
    const freeze = 0.05 * freezeMul;
    const timeToHeatHarmMs = (summerStart / drain) * 1000;
    const timeToFreezeMs = ((1 - winterStart) / freeze) * 1000;
    expect(timeToHeatHarmMs).toBeGreaterThan(BOSS_TUNING.drops.seasonDelayMs);
    expect(timeToFreezeMs).toBeGreaterThan(BOSS_TUNING.drops.seasonDelayMs);
    // A bottle restores half the water; a coffee warms for 6 seconds. Both
    // must outlast the delay to the first guaranteed seasonal drop.
    // At least 18 s to find a drink, so the weather never feels instant.
    expect(timeToHeatHarmMs).toBeGreaterThan(18_000);
    expect(timeToFreezeMs).toBeGreaterThan(18_000);
    expect(BOSS_TUNING.drops.seasonRefreshMs).toBeGreaterThanOrEqual(
      BOSS_TUNING.drops.seasonDelayMs,
    );
    expect(BOSS_TUNING.drops.maxActive).toBeGreaterThanOrEqual(1);
    expect(BOSS_TUNING.drops.generalPool).toEqual([
      'pepper',
      'doublejump',
      'shield',
      'magnet',
      'health',
    ]);
    expect(BOSS_TUNING.drops.seasonDrops).toEqual({
      summer: 'bottle',
      winter: 'coffee',
    });
  });
});
