import { isCompactViewport } from '@/systems/device';
import { uiScale } from '@/ui/menuTheme';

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

/** The five guides and Patch in a row, above the dialogue box. */
export function endingLineup(w: number, h: number): Actor[] {
  const cell = Math.floor(Math.min(w / PARTY.length, 96));
  const left = (w - cell * PARTY.length) / 2;
  const y = isCompactViewport(w, h) ? h - 184 : h - 240 * uiScale(w, h);
  return PARTY.map((texture, i) => ({
    texture,
    x: left + cell * (i + 0.5),
    y,
    scale: cell / ART_WIDTH,
    originY: texture.startsWith('hero') ? HERO_FEET : KEEPER_FEET,
    width: cell,
  }));
}
