import type { Season } from '@/types';

/** Boss arena weather phases, in the order the fight moves through them. */
export type BossPhase = 'summer' | 'autumn' | 'winter' | 'rainy' | 'victory';

export const BOSS_PHASES: readonly BossPhase[] = [
  'summer',
  'autumn',
  'winter',
  'rainy',
  'victory',
];

export interface BossArtLayer {
  /** Phaser texture key, registered in `PreloadScene`. */
  texture: string;
  /** File under `public/`, served from the site root. */
  path: string;
}

export interface BossPhaseArt {
  /** Weather overlay for the phase (veil, shimmer, gusts, rain, frost...). */
  weather: BossArtLayer;
  /** Encounter focal point (corruption backlight or the revealed exit). */
  focal: BossArtLayer;
}

export interface BossBackdropArt {
  /** Source frame size in Figma pixels; gameplay layers scale to cover the view. */
  width: number;
  height: number;
  sky: BossArtLayer;
  ridgelines: BossArtLayer;
  chamber: BossArtLayer;
  phases: Record<BossPhase, BossPhaseArt>;
}

/** Stops of the twilight sky gradient drawn behind the sky detail art. */
export const BOSS_SKY_STOPS: readonly { offset: number; color: string }[] = [
  { offset: 0, color: '#281d46' },
  { offset: 0.32, color: '#49325f' },
  { offset: 0.6, color: '#95647f' },
  { offset: 0.84, color: '#d39383' },
  { offset: 1, color: '#e7ad85' },
];

/**
 * "The Error" boss arena backdrop, derived from the DECODIN SEASONS Figma file's Boss
 * section (`40:768`). Every layer is a local 1645x922 PNG under
 * `public/backgrounds/world2/`:
 *
 *  - `twilight-sky.png` (`41:684`): sun, glow and clouds on the twilight gradient;
 *  - `twilight-ridgelines.png` (`41:692`): parallax ridgeline silhouettes;
 *  - `chamber.png` (`41:714`): stone ceiling, side walls and floor band, with the
 *    three baked jump platforms erased so the real one-way platforms show;
 *  - `weather-<phase>.png` / `focal-<phase>.png`: one weather overlay and one
 *    encounter focal layer per phase. Summer is amber heat/dust plus the
 *    corruption backlight; Autumn adds copper gusts and leaves; Winter adds cold
 *    haze, snow and frost; Rainy adds the storm veil, slanted rain and reflections;
 *    Victory clears the air and reveals the carved exit portal in the lower-right.
 */
export const BOSS_BACKDROP: BossBackdropArt = {
  width: 1645,
  height: 922,
  sky: { texture: 'bg-boss-sky', path: 'backgrounds/world2/twilight-sky.png' },
  ridgelines: {
    texture: 'bg-boss-ridgelines',
    path: 'backgrounds/world2/twilight-ridgelines.png',
  },
  chamber: { texture: 'bg-boss-chamber', path: 'backgrounds/world2/chamber.png' },
  phases: {
    summer: {
      weather: {
        texture: 'bg-boss-weather-summer',
        path: 'backgrounds/world2/weather-summer.png',
      },
      focal: { texture: 'bg-boss-focal-summer', path: 'backgrounds/world2/focal-summer.png' },
    },
    autumn: {
      weather: {
        texture: 'bg-boss-weather-autumn',
        path: 'backgrounds/world2/weather-autumn.png',
      },
      focal: { texture: 'bg-boss-focal-autumn', path: 'backgrounds/world2/focal-autumn.png' },
    },
    winter: {
      weather: {
        texture: 'bg-boss-weather-winter',
        path: 'backgrounds/world2/weather-winter.png',
      },
      focal: { texture: 'bg-boss-focal-winter', path: 'backgrounds/world2/focal-winter.png' },
    },
    rainy: {
      weather: {
        texture: 'bg-boss-weather-rainy',
        path: 'backgrounds/world2/weather-rainy.png',
      },
      focal: { texture: 'bg-boss-focal-rainy', path: 'backgrounds/world2/focal-rainy.png' },
    },
    victory: {
      weather: {
        texture: 'bg-boss-weather-victory',
        path: 'backgrounds/world2/weather-victory.png',
      },
      focal: {
        texture: 'bg-boss-focal-victory',
        path: 'backgrounds/world2/focal-victory.png',
      },
    },
  },
};

/** Every boss backdrop layer that must be preloaded (and filtered LINEAR). */
export function bossBackdropAssets(): BossArtLayer[] {
  const { sky, ridgelines, chamber, phases } = BOSS_BACKDROP;
  return [
    sky,
    ridgelines,
    chamber,
    ...BOSS_PHASES.flatMap((phase) => [phases[phase].weather, phases[phase].focal]),
  ];
}

/**
 * Map a level's starting season onto the boss backdrop phase. Spring and
 * Summer both open on the first corrupted phase; the boss's flips (`autumn`,
 * `winter`, `rainy`) match one-to-one, and `victory` is set separately.
 */
export function bossPhaseForSeason(season?: Season): BossPhase {
  if (season === 'autumn' || season === 'winter' || season === 'rainy') return season;
  return 'summer';
}
