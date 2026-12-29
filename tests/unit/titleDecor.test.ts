import { describe, expect, it } from 'vitest';
import {
  GROUND_INSET,
  PLATFORM_HEIGHT,
  bugScaleForPlatform,
  layoutTitleDecor,
  type Rect,
  type TitleMenuLayout,
} from '@/ui/titleDecor';

/** Sprite sheet constants mirrored from `titleDecor.ts` to check footprint. */
const BUG_HALF_WIDTH = 42 * 0.99;

function overlaps(a: Rect, b: Rect): boolean {
  return (
    a.x < b.x + b.width &&
    b.x < a.x + a.width &&
    a.y < b.y + b.height &&
    b.y < a.y + a.height
  );
}

function footprint(menu: TitleMenuLayout): Rect[] {
  return [menu.title, ...menu.buttons];
}

function heroRect(x: number, y: number, scale: number): Rect {
  const width = 64 * 0.99 * scale * 0.5;
  const height = 95 * 0.99 * scale;
  return { x: x - width / 2, y: y - height, width, height };
}

/** Representative footprints matching what `TitleScene.createMenu` produces. */
const DESKTOP_1280: TitleMenuLayout = {
  compact: false,
  title: { x: 120, y: 98, width: 523, height: 58 },
  buttons: Array.from({ length: 6 }, (_, i) => ({
    x: 260,
    y: 196 + i * 60,
    width: 240,
    height: 50,
  })),
};

const COMPACT_LANDSCAPE_844: TitleMenuLayout = {
  compact: true,
  title: { x: 243, y: 56, width: 357, height: 40 },
  buttons: Array.from({ length: 6 }, (_, i) => ({
    x: i % 2 === 0 ? 198 : 426,
    y: 120 + Math.floor(i / 2) * 60,
    width: 220,
    height: 48,
  })),
};

const COMPACT_PORTRAIT_390: TitleMenuLayout = {
  compact: true,
  title: { x: 85, y: 285, width: 220, height: 30 },
  buttons: Array.from({ length: 6 }, (_, i) => ({
    x: i % 2 === 0 ? 32 : 199,
    y: 330 + Math.floor(i / 2) * 60,
    width: 159,
    height: 52,
  })),
};

const CASES: Array<[string, number, number, TitleMenuLayout]> = [
  ['desktop 1280x720', 1280, 720, DESKTOP_1280],
  ['compact landscape 844x390', 844, 390, COMPACT_LANDSCAPE_844],
  ['compact portrait 390x844', 390, 844, COMPACT_PORTRAIT_390],
];

describe('title menu decoration layout', () => {
  for (const [label, w, h, menu] of CASES) {
    describe(label, () => {
      const decor = layoutTitleDecor(w, h, menu);
      const groundY = h - GROUND_INSET;
      const obstacles = footprint(menu);

      it('keeps every platform on screen above the ground', () => {
        for (const platform of decor.platforms) {
          expect(platform.x).toBeGreaterThanOrEqual(0);
          expect(platform.x + platform.width).toBeLessThanOrEqual(w);
          expect(platform.y).toBeGreaterThan(0);
          expect(platform.y + PLATFORM_HEIGHT).toBeLessThan(groundY);
          expect(platform.width).toBeGreaterThanOrEqual(80);
        }
      });

      it('keeps platforms and bugs clear of the title and menu buttons', () => {
        for (const platform of decor.platforms) {
          const scale = bugScaleForPlatform(platform.width);
          const bugHeight = 58 * 0.99 * scale;
          const rect: Rect = {
            x: platform.x,
            y: platform.y - bugHeight,
            width: platform.width,
            height: PLATFORM_HEIGHT + bugHeight,
          };
          for (const obstacle of obstacles) {
            expect(overlaps(rect, obstacle)).toBe(false);
          }
        }
      });

      it('keeps each bug fully on its platform and grounded on the top edge', () => {
        expect(decor.walkers).toHaveLength(decor.platforms.length);
        decor.walkers.forEach((walker, index) => {
          const platform = decor.platforms[index]!;
          const halfWidth = BUG_HALF_WIDTH * walker.scale;
          expect(walker.y).toBe(platform.y);
          expect(walker.minX - halfWidth).toBeGreaterThanOrEqual(platform.x - 0.001);
          expect(walker.maxX + halfWidth).toBeLessThanOrEqual(
            platform.x + platform.width + 0.001,
          );
          expect(walker.minX).toBeLessThanOrEqual(walker.maxX);
        });
      });

      it('keeps Patch inside the screen and clear of menu UI', () => {
        const { hero } = decor;
        expect(hero.y).toBe(groundY);
        const rect = heroRect(hero.x, hero.y, hero.scale);
        expect(rect.x).toBeGreaterThanOrEqual(0);
        expect(rect.x + rect.width).toBeLessThanOrEqual(w);
        for (const obstacle of obstacles) {
          expect(overlaps(rect, obstacle)).toBe(false);
        }
        const [min, max] = [hero.minX, hero.maxX].sort((a, b) => a - b);
        expect(hero.x).toBeGreaterThanOrEqual(min);
        expect(hero.x).toBeLessThanOrEqual(max);
      });
    });
  }

  it('produces usable scenery on common desktop sizes', () => {
    for (const [w, h] of [
      [1920, 1080],
      [1440, 900],
      [1024, 768],
      [800, 600],
    ] as const) {
      const scale = Math.min(1, w / 1280);
      const menu: TitleMenuLayout = {
        compact: false,
        title: { x: 120 * scale, y: 98, width: 523 * scale, height: 58 },
        buttons: Array.from({ length: 6 }, (_, i) => ({
          x: 260 * scale,
          y: 196 + i * 60,
          width: 240 * scale,
          height: 50,
        })),
      };
      const decor = layoutTitleDecor(w, h, menu);
      expect(decor.platforms.length).toBeGreaterThan(0);
      for (const p of decor.platforms) {
        expect(p.x + p.width).toBeLessThanOrEqual(w);
        expect(p.y).toBeGreaterThan(0);
      }
    }
  });

  it('does not crash on tiny windows', () => {
    const menu: TitleMenuLayout = {
      compact: true,
      title: { x: 8, y: 8, width: 200, height: 24 },
      buttons: [{ x: 8, y: 40, width: 200, height: 160 }],
    };
    const decor = layoutTitleDecor(320, 240, menu);
    expect(decor.hero.x).toBeGreaterThanOrEqual(0);
    expect(decor.hero.x).toBeLessThanOrEqual(320);
    expect(decor.walkers).toHaveLength(decor.platforms.length);
  });
});
