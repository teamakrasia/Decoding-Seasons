import { describe, expect, it } from 'vitest';
import { BOSS_TUNING } from '@/config/boss';
import { SEASON_TUNING } from '@/config/seasons';
import { seasonMeterRate, seasonMeterStart } from '@/utils/seasonMeters';

describe('boss-only weather haste', () => {
  it('leaves ordinary levels on the original meter starts and rates', () => {
    expect(seasonMeterStart('summer', 1)).toBe(1);
    expect(seasonMeterStart('summer', 0.2)).toBe(0.6);
    expect(seasonMeterStart('winter', 0)).toBe(0);
    expect(seasonMeterStart('winter', 0.9)).toBe(0.4);
    expect(seasonMeterRate('summer')).toBe(SEASON_TUNING.summer.drainPerSec);
    expect(seasonMeterRate('winter')).toBe(SEASON_TUNING.winter.freezePerSec);
  });

  it('gives every boss weather phase a fresh meter at the normal rate', () => {
    const haste = BOSS_TUNING.weatherHaste;
    expect(seasonMeterStart('summer', 0.2, haste)).toBe(1);
    expect(seasonMeterStart('winter', 0.9, haste)).toBe(0);
    expect(seasonMeterRate('summer', haste)).toBe(SEASON_TUNING.summer.drainPerSec);
    expect(seasonMeterRate('winter', haste)).toBe(SEASON_TUNING.winter.freezePerSec);
  });
});
