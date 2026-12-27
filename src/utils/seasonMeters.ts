import { SEASON_TUNING } from '@/config/seasons';

/** Optional boss-arena meter pressure; regular levels omit it. */
export interface SeasonMeterHaste {
  readonly drainMul: number;
  readonly freezeMul: number;
  readonly summerStart: number;
  readonly winterStart: number;
}

/** Meter level applied when a season starts (ordinary vs boss-tuned). */
export function seasonMeterStart(
  season: 'summer' | 'winter',
  current: number,
  haste?: SeasonMeterHaste,
): number {
  if (season === 'summer') {
    return haste ? haste.summerStart : Math.max(current, 0.6);
  }
  return haste ? haste.winterStart : Math.min(current, 0.4);
}

/** Per-second meter rate for summer water drain / winter freeze. */
export function seasonMeterRate(
  season: 'summer' | 'winter',
  haste?: SeasonMeterHaste,
): number {
  if (season === 'summer') {
    return SEASON_TUNING.summer.drainPerSec * (haste?.drainMul ?? 1);
  }
  return SEASON_TUNING.winter.freezePerSec * (haste?.freezeMul ?? 1);
}
