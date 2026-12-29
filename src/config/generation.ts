import { GAME } from './game';
import { TUNING } from './physics';
import { SEASON_TUNING } from './seasons';
import type { Season } from '@/types';

export interface GenerationConfig {
  width: number;
  height: number;
  maxGap: number;
  enemyCount: [number, number];
  coinClusters: number;
  powerups: number;
}

const BASE: Record<string, GenerationConfig> = {
  // World 1 seasonal levels are long (about 1100 tiles), built from
  // four themed sections with flat rest areas between them.
  '1-1': { width: 1056, height: 17, maxGap: 3, enemyCount: [32, 48], coinClusters: 80, powerups: 8 },
  '1-2': { width: 1120, height: 17, maxGap: 3, enemyCount: [40, 56], coinClusters: 88, powerups: 16 },
  '1-3': { width: 1120, height: 17, maxGap: 3, enemyCount: [40, 56], coinClusters: 80, powerups: 16 },
  '1-4': { width: 1184, height: 17, maxGap: 3, enemyCount: [48, 64], coinClusters: 88, powerups: 16 },
  '1-5': { width: 1184, height: 17, maxGap: 3, enemyCount: [48, 64], coinClusters: 88, powerups: 16 },
  // World 2 stays on the original fixed-size arena profiles.
  '2-1': { width: 152, height: 17, maxGap: 3, enemyCount: [7, 9], coinClusters: 12, powerups: 2 },
  '2-2': { width: 152, height: 17, maxGap: 3, enemyCount: [7, 9], coinClusters: 12, powerups: 2 },
};

/**
 * Maximum seconds of uninterrupted running allowed between two seasonal drinks.
 * Summer water drains at 4.5%/s (a bottle restores 50%), winter freeze fills at
 * 5%/s (coffee clears it); these caps leave a generous safety margin.
 */
export const SEASON_DRINK_SECONDS = {
  summer: 8,
  winter: 14,
} as const;

/**
 * How many tiles a player can run in `seconds` at the given season's base speed
 * (no power-ups), rounded down. Derived from the live physics/season config so
 * retuning `maxRun` or a season speed multiplier moves the pickup spacing too.
 */
export function pickupMaxGapTiles(season: Season, seconds: number): number {
  const speed = TUNING.maxRun * SEASON_TUNING.speedMul[season];
  return Math.floor((speed * seconds) / GAME.TILE_SIZE);
}

export function generationFor(levelId: string, season: Season): GenerationConfig {
  const cfg = { ...(BASE[levelId] ?? BASE['1-1']) };
  // Rainy/winter are slower/slippery: keep gaps conservative.
  if (season === 'rainy' || season === 'winter') cfg.maxGap = Math.min(cfg.maxGap, 3);
  else cfg.maxGap = Math.min(cfg.maxGap, 4);
  return cfg;
}
