import { isCompactViewport } from '@/systems/device';

/** Mirrors groundHeight() from menuTheme.ts without importing Phaser (keeps unit tests Node-safe). */
const groundHeight = (h: number): number => Math.min(96, Math.max(44, h * 0.085));

export interface Actor {
  texture: string;
  x: number;
  /** Where the feet stand. */
  y: number;
  scale: number;
  originY: number;
  width: number;
}

/** HD character sheets are 64 px * HD (3) = 192 px per frame. */
const ART_WIDTH = 192;
const KEEPER_FEET = 0.75;
const HERO_FEET = 46 / 64;

const PARTY = [
  'keeper-spring-hd',
  'keeper-summer-hd',
  'keeper-rainy-hd',
  'hero-v2-hd',
  'keeper-autumn-hd',
  'keeper-winter-hd',
];

/** The five guides and Patch standing right on the Credits grass platform. */
export function endingLineup(w: number, h: number): Actor[] {
  const cell = Math.floor(Math.min(w / PARTY.length, isCompactViewport(w, h) ? 80 : 104));
  const left = (w - cell * PARTY.length) / 2;
  const y = h - groundHeight(h) + 2;
  return PARTY.map((texture, i) => ({
    texture,
    x: left + cell * (i + 0.5),
    y,
    scale: cell / ART_WIDTH,
    originY: texture.startsWith('hero') ? HERO_FEET : KEEPER_FEET,
    width: cell,
  }));
}
