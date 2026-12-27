import type { BossWeatherPhase } from '@/config/bossBackdrop';
import type { PowerUpKind } from '@/types';

export type BossSeasonDrop = 'bottle' | 'coffee';
export type BossDropKind = PowerUpKind | BossSeasonDrop;

export const BOSS_TUNING = {
  name: 'THE ERROR',
  hp: 12,
  /** Horizontal chase speed while attacking, px/s. Kept below player max run. */
  chaseSpeed: 86,
  /** Boss jump impulse, px/s. Enough to climb the arena's two platform tiers. */
  jumpVelocity: 700,
  /** Minimum gap between voluntary jumps, ms. */
  jumpCooldownMs: 650,
  /** Fraction of the boss's theoretical jump height treated as a safe reach. */
  jumpReachFactor: 0.86,
  /** Longest sideways leap from the edge of one deck to another, px. */
  maxLeapPx: 170,
  /** How far above the boss the player must be before it climbs after them, px. */
  climbTriggerPx: 20,
  /** Clearance kept beside solid moving platforms before jumping to their top, px. */
  platformClearancePx: 8,
  /** How long the boss attacks before it becomes vulnerable. */
  attackMs: 2600,
  /** Window where a stomp deals damage. */
  vulnerableMs: 2000,
  /** Gap between thrown volleys while attacking. */
  shotIntervalMs: 850,
  projectileSpeed: 330,
  projectileLift: 150,
  projectileLifeMs: 5200,
  /** Projectiles per volley, and the wider fan used in the final phase. */
  shotsPerVolley: 2,
  finalPhaseShots: 3,
  /** Half-angle between projectiles in a fan, in degrees. */
  spreadDegrees: 9,
  /**
   * Weather applied after each non-lethal hit (11 HP down to 1 HP). The arena
   * opens in Summer from the level definition, then cycles the seasons twice
   * and ends with all five mixed for the final 1 HP phase. The killing blow
   * leaves the mixed weather playing through the defeat animation.
   */
  phases: [
    'autumn',
    'winter',
    'spring',
    'rainy',
    'summer',
    'autumn',
    'winter',
    'spring',
    'rainy',
    'summer',
    'mixed',
  ] as const satisfies readonly BossWeatherPhase[],
  /** Faster projectiles in the last phase (1 HP remaining, mixed weather). */
  finalPhaseSpeedMul: 1.25,
  /** How long the defeat animation plays in the mixed-weather finale. */
  defeatMs: 2200,

  /**
   * Meter starts for the arena. Each summer/winter phase begins fresh and
   * drains at the normal level rate (about 20 s to fail without a drink).
   */
  weatherHaste: {
    drainMul: 1,
    freezeMul: 1,
    summerStart: 1,
    winterStart: 0,
  },

  /** Dropped power-ups: no starting items, everything arrives during the fight. */
  drops: {
    /** Field cap, including the current seasonal drop. */
    maxActive: 3,
    /** First general power-up after the fight becomes active, ms. */
    generalStartDelayMs: 1200,
    /** Random gap range between general power-ups, ms. */
    generalIntervalMs: [3500, 5500] as [number, number],
    /** Delay before the first bottle/coffee of a harmful season, ms. */
    seasonDelayMs: 450,
    /** Re-drop interval while a harmful season continues, ms. */
    seasonRefreshMs: 3500,
    /** Preferred distance from the player for water/coffee, tiles. */
    seasonRangeTiles: [3, 14] as [number, number],
    /** Keep drops away from the player and boss when choosing a spot, tiles. */
    minPlayerDistanceTiles: 3,
    minBossDistanceTiles: 2,
    minDropSpacingTiles: 2,
    /** Only summer and winter need their restorative item. */
    seasonDrops: {
      summer: 'bottle',
      winter: 'coffee',
    } as const satisfies Partial<Record<BossWeatherPhase, BossSeasonDrop>>,
    /** Any of these can arrive at any time during the fight. */
    generalPool: [
      'pepper',
      'doublejump',
      'shield',
      'magnet',
      'health',
    ] as const satisfies readonly PowerUpKind[],
  },
} as const;
