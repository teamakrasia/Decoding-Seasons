/** The cream panel and level-select card previews, drawn in code. */
import { type C, path, oval } from './draw';

/** Same 855x546 layout as the old art, so the nine-slice numbers still fit. */
export function drawPanel(c: C, w: number, h: number): void {
  const ring = (inset: number, radius: number, color: string) => {
    c.fillStyle = color; c.beginPath(); c.roundRect(inset, inset, w - inset * 2, h - inset * 2, radius); c.fill();
  };
  ring(0, 62, '#813902'); ring(8, 54, '#c67f2f'); ring(28, 34, '#f4ebd0');
}

interface CardLook {
  sky: [string, string]; far: string; near: string; ground: string; grass: string;
  crown: string; crownLite: string; sun?: string;
}
export const CARD_LOOKS: Record<string, CardLook> = {
  spring: { sky: ['#6fcfe6', '#e4f7e4'], far: '#86c6c0', near: '#63ab8a', ground: '#a86f4f', grass: '#72bf4e', crown: '#f87fb0', crownLite: '#ffc3dc' },
  summer: { sky: ['#43bdf0', '#fff0b8'], far: '#8fc77a', near: '#4d9f55', ground: '#b57a3e', grass: '#a6cf37', crown: '#2f9e57', crownLite: '#6fca62', sun: '#ffd34d' },
  rainy: { sky: ['#4a5f9e', '#a9c0d8'], far: '#56789c', near: '#35617c', ground: '#5d5570', grass: '#3f9d7d', crown: '#1f7f78', crownLite: '#38a998' },
  autumn: { sky: ['#f59b5c', '#ffe3ae'], far: '#c97b63', near: '#a3523c', ground: '#7e4a30', grass: '#d9912f', crown: '#e2592f', crownLite: '#ffa53d', sun: '#fff0a8' },
  winter: { sky: ['#8fb4f0', '#eef6ff'], far: '#a9bce8', near: '#7e93cc', ground: '#6b7199', grass: '#f4fbff', crown: '#5d8fae', crownLite: '#e8f8ff' },
  error: { sky: ['#34204e', '#c47d78'], far: '#8a5f78', near: '#684763', ground: '#4b3a4c', grass: '#d18f8b', crown: '#5b4694', crownLite: '#9d86e0', sun: '#ffbe85' },
};

/** A small landscape of one season, 550x280. */
export function drawCard(c: C, w: number, h: number, id: string): void {
  const k = CARD_LOOKS[id]!;
  const sky = c.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, k.sky[0]); sky.addColorStop(1, k.sky[1]);
  c.fillStyle = sky; c.fillRect(0, 0, w, h);
  if (k.sun) { c.globalAlpha = 0.3; oval(c, 440, 62, 48, 48, k.sun); c.globalAlpha = 1; oval(c, 440, 62, 27, 27, k.sun); }
  for (const [x, y] of [[90, 52], [320, 78]] as const) { c.globalAlpha = 0.8; oval(c, x, y, 46, 12, '#fff'); oval(c, x + 8, y - 9, 26, 14, '#fff'); c.globalAlpha = 1; }
  path(c, 'M0 190Q60 120 120 168Q190 60 270 172Q350 100 420 165Q490 110 550 160V280H0Z', k.far);
  path(c, 'M0 215Q90 170 180 208Q290 160 390 212Q470 178 550 206V280H0Z', k.near);
  for (const [x, s] of [[58, 1], [130, 0.65], [486, 1.15]] as const) {
    c.fillStyle = '#5a3b33'; c.fillRect(x - 5 * s, 242 - 70 * s, 10 * s, 72 * s);
    oval(c, x, 242 - 82 * s, 34 * s, 30 * s, k.crown); oval(c, x - 20 * s, 242 - 66 * s, 22 * s, 20 * s, k.crown);
    oval(c, x + 10 * s, 242 - 92 * s, 19 * s, 17 * s, k.crownLite);
  }
  const slab = (x: number, y: number, sw: number, sh: number) => {
    c.fillStyle = k.ground; c.fillRect(x, y, sw, sh);
    c.fillStyle = k.grass; c.fillRect(x, y, sw, 9);
    for (let i = x + 6; i < x + sw - 6; i += 18) oval(c, i, y + 9, 5, 4, k.grass);
  };
  slab(0, 244, w, h - 244); slab(160, 190, 104, 18); slab(326, 134, 104, 18);
}
