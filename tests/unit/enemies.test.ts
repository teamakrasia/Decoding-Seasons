import { describe, expect, it } from 'vitest';
import { ENEMIES, ENEMY_PLACEMENT } from '@/config/enemies';

describe('new enemy tunables', () => {
  it('matches the Memory Leak spec', () => {
    expect(ENEMIES.leak.type).toBe('enemy.leak');
    expect(ENEMIES.leak.speed).toBe(40);
    expect(ENEMIES.leak.puddleIntervalMs).toBe(1200);
    expect(ENEMIES.leak.puddleWarnMs).toBe(300);
    expect(ENEMIES.leak.puddleActiveMs).toBe(2500);
    expect(ENEMIES.leak.maxPuddles).toBe(3);
  });

  it('matches the Race Condition spec', () => {
    expect(ENEMIES.race.type).toBe('enemy.race');
    expect(ENEMIES.race.amplitude).toBe(48);
    expect(ENEMIES.race.periodMs).toBe(2000);
    expect(ENEMIES.race.afterimageMs).toBe(250);
    expect(ENEMIES.race.patrolRange).toBeGreaterThan(0);
  });

  it('matches the Null Pointer spec', () => {
    expect(ENEMIES.null.type).toBe('enemy.null');
    expect(ENEMIES.null.outlineMs).toBe(2000);
    expect(ENEMIES.null.solidMs).toBe(1500);
    expect(ENEMIES.null.flickerMs).toBe(400);
    expect(ENEMIES.null.dashSpeed).toBeGreaterThan(0);
  });

  it('introduces the new enemies in leak, race, null order', () => {
    expect(ENEMY_PLACEMENT.introOrder).toEqual(['enemy.leak', 'enemy.race', 'enemy.null']);
    expect(ENEMY_PLACEMENT.raceClearRadiusTiles).toBeGreaterThan(0);
  });
});
