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

  it('starts the boss arena closer to danger and doubles both harmful meters', () => {
    const haste = BOSS_TUNING.weatherHaste;
    expect(haste.drainMul).toBe(2);
    expect(haste.freezeMul).toBe(2);
    expect(haste.summerStart).toBeLessThan(0.6);
    expect(haste.winterStart).toBeGreaterThan(0.4);

    expect(seasonMeterStart('summer', 1, haste)).toBe(haste.summerStart);
    expect(seasonMeterStart('winter', 0, haste)).toBe(haste.winterStart);
    expect(seasonMeterRate('summer', haste)).toBe(
      SEASON_TUNING.summer.drainPerSec * haste.drainMul,
    );
    expect(seasonMeterRate('winter', haste)).toBe(
      SEASON_TUNING.winter.freezePerSec * haste.freezeMul,
    );
    expect(seasonMeterRate('summer', haste)).toBeGreaterThan(seasonMeterRate('summer'));
    expect(seasonMeterRate('winter', haste)).toBeGreaterThan(seasonMeterRate('winter'));
  });

  it('still resets a repeated season to its dangerous starting level', () => {
    const haste = BOSS_TUNING.weatherHaste;
    // applySeason feeds the current meter back into the start helper; boss
    // haste ignores it and restores the phase's lower starting pressure.
    expect(seasonMeterStart('summer', 0.9, haste)).toBe(haste.summerStart);
    expect(seasonMeterStart('winter', 0.1, haste)).toBe(haste.winterStart);
  });
});
