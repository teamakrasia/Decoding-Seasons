import { describe, expect, it } from 'vitest';
import { MUSIC, musicForLevel } from '@/core/musicMap';
import type { LevelDef } from '@/types';

function level(overrides: Partial<LevelDef> = {}): LevelDef {
  return {
    id: '1-1',
    world: 1,
    name: 'Test',
    season: 'spring',
    ...overrides,
  } as LevelDef;
}

describe('musicForLevel', () => {
  it('boss level returns boss music', () => {
    const boss = level({
      id: '2-1',
      world: 2,
      objects: [{ type: 'enemy.boss', x: 0, y: 0 }],
    });
    expect(musicForLevel(boss)).toBe(MUSIC.boss);
  });

  it('spring returns seasonal track', () => {
    expect(musicForLevel(level({ season: 'spring' }))).toBe(MUSIC.spring);
  });
  it('summer returns seasonal track', () => {
    expect(musicForLevel(level({ season: 'summer' }))).toBe(MUSIC.summer);
  });
  it('rainy returns seasonal track', () => {
    expect(musicForLevel(level({ season: 'rainy' }))).toBe(MUSIC.rainy);
  });
  it('autumn returns seasonal track', () => {
    expect(musicForLevel(level({ season: 'autumn' }))).toBe(MUSIC.autumn);
  });
  it('winter returns seasonal track', () => {
    expect(musicForLevel(level({ season: 'winter' }))).toBe(MUSIC.winter);
  });

  it('missing season falls back to legacy level track', () => {
    expect(musicForLevel(level({ season: undefined }))).toBe(MUSIC.level);
  });

  it('null level falls back to legacy level track', () => {
    expect(musicForLevel(null)).toBe(MUSIC.level);
    expect(musicForLevel(undefined)).toBe(MUSIC.level);
  });
});
