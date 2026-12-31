import { isBossLevel } from '@/levels/worlds';
import type { LevelDef, Season } from '@/types';

/**
 * Music keys used by `src/core/audio.ts` and the scene wiring. Kept in a small,
 * Phaser-free module so the selection logic can be unit tested.
 */
export const MUSIC = {
  menu: 'music-menu',
  spring: 'music-spring',
  summer: 'music-summer',
  rainy: 'music-rainy',
  autumn: 'music-autumn',
  winter: 'music-winter',
  boss: 'music-boss',
  level: 'music-level',
  resultClear: 'music-result-clear',
  resultGameover: 'music-result-gameover',
  cutscene: 'music-cutscene',
  ending: 'music-ending',
  bossCutscene: 'music-boss-cutscene',
  bossFinalCutscene: 'music-boss-final-cutscene',
  bossDefeatCutscene: 'music-boss-defeat-cutscene',
  afterBoss: 'music-after-boss',
} as const;

export type MusicKey = (typeof MUSIC)[keyof typeof MUSIC];

/** Public path of each music file, preloaded by BootScene. */
export const MUSIC_ASSETS: Record<MusicKey, string> = {
  [MUSIC.menu]: 'audio/menu.mp3',
  [MUSIC.spring]: 'audio/level-spring.mp3',
  [MUSIC.summer]: 'audio/level-summer.mp3',
  [MUSIC.rainy]: 'audio/level-rainy.mp3',
  [MUSIC.autumn]: 'audio/level-autumn.mp3',
  [MUSIC.winter]: 'audio/level-winter.mp3',
  [MUSIC.boss]: 'audio/boss.mp3',
  [MUSIC.level]: 'audio/level.mp3',
  [MUSIC.resultClear]: 'audio/result-clear.mp3',
  [MUSIC.resultGameover]: 'audio/result-gameover.mp3',
  [MUSIC.cutscene]: 'audio/cutscene.mp3',
  [MUSIC.ending]: 'audio/ending.wav',
  [MUSIC.bossCutscene]: 'audio/boss-cutscene.mp3',
  [MUSIC.bossFinalCutscene]: 'audio/boss-final-cutscene.mp3',
  [MUSIC.bossDefeatCutscene]: 'audio/boss-defeat-cutscene.mp3',
  [MUSIC.afterBoss]: 'audio/after-boss.mp3',
};

/** Mix levels per context, keeping the original menu/level/boss balance. */
export const MUSIC_VOLUME = {
  menu: 0.32,
  level: 0.3,
  boss: 0.34,
  result: 0.3,
  cutscene: 0.28,
  ending: 0.34,
  bossCutscene: 0.3,
  bossFinalCutscene: 0.34,
  bossDefeatCutscene: 0.28,
  afterBoss: 0.3,
} as const;

const SEASON_MUSIC: Record<Season, MusicKey> = {
  spring: MUSIC.spring,
  summer: MUSIC.summer,
  rainy: MUSIC.rainy,
  autumn: MUSIC.autumn,
  winter: MUSIC.winter,
};

/**
 * Pick the music for a level: boss levels get the boss theme, other levels
 * their season's theme. Unknown/missing seasons fall back to the legacy
 * `level.mp3` track.
 */
export function musicForLevel(level?: Pick<LevelDef, 'season' | 'objects'> | null): MusicKey {
  if (!level) return MUSIC.level;
  if (isBossLevel(level as LevelDef)) return MUSIC.boss;
  return (level.season && SEASON_MUSIC[level.season]) || MUSIC.level;
}

/** Music volume for a level track (boss is slightly louder than seasonal). */
export function musicVolumeForLevel(key: MusicKey): number {
  return key === MUSIC.boss ? MUSIC_VOLUME.boss : MUSIC_VOLUME.level;
}
