/**
 * Pure layout helpers for the main menu's decorative actors (Patch, the
 * platforms he walks past, and the bugs patrolling them).
 *
 * Keeping this geometry separate from `TitleScene` lets the menu place its
 * sprites around whatever space the title and buttons actually occupy, so the
 * decorations never hide behind the UI or run off screen on phones and short
 * windows.
 */

export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** Menu UI footprint measured by `TitleScene.createMenu()`. */
export interface TitleMenuLayout {
  /** True when the compact 2x3 button grid was used. */
  compact: boolean;
  /** Outer bounds of the title text. */
  title: Rect;
  /** Outer bounds of every menu button. */
  buttons: Rect[];
}

export interface TitlePlatformLayout {
  x: number;
  y: number;
  width: number;
}

export interface TitleWalkerLayout {
  /** Feet (platform top) Y. */
  y: number;
  scale: number;
  /** Centre-X range that keeps the bug fully on its platform. */
  minX: number;
  maxX: number;
  speed: number;
  dir: 1 | -1;
}

export interface TitleHeroLayout {
  x: number;
  y: number;
  scale: number;
  speed: number;
  minX: number;
  maxX: number;
  dir: 1 | -1;
}

export interface TitleDecorLayout {
  hero: TitleHeroLayout;
  platforms: TitlePlatformLayout[];
  walkers: TitleWalkerLayout[];
}

/** Gap between the bottom edge of the screen and the ground line. */
export const GROUND_INSET = 54;
export const PLATFORM_HEIGHT = 44;

/** All drawn art uses the HD sheets, whose base scale is 0.33 * 3. */
const SHEET_SCALE = 0.99;
const HERO_SHEET_HEIGHT = 95;
const HERO_SHEET_REACH = 66;
const BUG_SHEET_HEIGHT = 58;
const BUG_SHEET_HALF_WIDTH = 42;

const HERO_SCALE = 0.86;
const MIN_HERO_SCALE = 0.44;
const MIN_BUG_SCALE = 0.46;
const MAX_BUG_SCALE = 0.74;

const OBSTACLE_GAP = 12;
const WALKER_PAD = 5;
const HERO_MIN_TRAVEL = 28;

const clamp = (value: number, min: number, max: number): number =>
  Math.max(min, Math.min(max, value));

function overlaps(a: Rect, b: Rect, gap = 0): boolean {
  return (
    a.x < b.x + b.width + gap &&
    b.x < a.x + a.width + gap &&
    a.y < b.y + b.height + gap &&
    b.y < a.y + a.height + gap
  );
}

/** Scale for a bug sprite on a platform of `width`, shrinking on tiny ledges. */
export function bugScaleForPlatform(width: number): number {
  let scale = clamp(width / 300, MIN_BUG_SCALE, MAX_BUG_SCALE);
  if (walkerPad(scale) * 2 + 18 > width) {
    const maxPad = Math.max(8, (width - 18) / 2);
    scale = clamp(
      (maxPad - WALKER_PAD) / (BUG_SHEET_HALF_WIDTH * SHEET_SCALE),
      0.28,
      MAX_BUG_SCALE,
    );
  }
  return scale;
}

function walkerPad(scale: number): number {
  return BUG_SHEET_HALF_WIDTH * SHEET_SCALE * scale + WALKER_PAD;
}

function bugHeight(width: number): number {
  return BUG_SHEET_HEIGHT * SHEET_SCALE * bugScaleForPlatform(width);
}

function platformFootprint(platform: TitlePlatformLayout): Rect {
  const bug = bugHeight(platform.width);
  return {
    x: platform.x,
    y: platform.y - bug,
    width: platform.width,
    height: PLATFORM_HEIGHT + bug,
  };
}

function menuObstacles(menu: TitleMenuLayout): Rect[] {
  return [menu.title, ...menu.buttons];
}

function platformFits(
  platform: TitlePlatformLayout,
  w: number,
  groundY: number,
  obstacles: Rect[],
): boolean {
  const foot = platformFootprint(platform);
  if (foot.x < 2 || foot.x + foot.width > w - 2) return false;
  if (platform.y + PLATFORM_HEIGHT > groundY - 12) return false;
  if (foot.y < 6) return false;
  return !obstacles.some((obstacle) => overlaps(foot, obstacle, 4));
}

function compactPlatforms(
  w: number,
  groundY: number,
  menu: TitleMenuLayout,
  obstacles: Rect[],
): TitlePlatformLayout[] {
  const menuBottom = Math.max(...obstacles.map((rect) => rect.y + rect.height));
  const heroHeight = HERO_SHEET_HEIGHT * SHEET_SCALE * HERO_SCALE;
  const margin = clamp(w * 0.04, 14, 34);

  // Portrait / tall windows: stack a pair of ledges in the clear band between
  // the button grid and the ground-level hero.
  if (groundY - menuBottom >= heroHeight + 14) {
    const width = Math.min(w - margin * 2, clamp(w * 0.42, 136, 240));
    if (width < 96) return [];
    const bug = bugHeight(width);
    const heroTop = groundY - heroHeight;
    const minTop = menuBottom + 10 + bug;
    const maxTop = heroTop - 14 - PLATFORM_HEIGHT;
    const spacing = PLATFORM_HEIGHT + bug + 10;

    const tops: number[] = [];
    if (minTop <= maxTop) {
      if (minTop + spacing <= maxTop) tops.push(minTop, minTop + spacing);
      else tops.push(minTop);
    }
    return tops.map((y, index) => {
      const x =
        tops.length > 1
          ? index === 0
            ? margin
            : w - margin - width
          : (w - width) / 2;
      return { x: Math.max(2, x), y, width };
    });
  }

  // Landscape phones / short windows: the menu fills the middle vertically,
  // so tuck the ledges into the right-hand gutter and let the hero patrol the
  // left-hand gutter.
  const obstacleRight = Math.max(...obstacles.map((rect) => rect.x + rect.width));
  const rightMargin = Math.max(12, margin * 0.75);
  const bandLeft = obstacleRight + 12;
  const bandRight = w - rightMargin;
  const bandWidth = bandRight - bandLeft;
  if (bandWidth < 76) return [];

  const width = Math.min(190, bandWidth);
  const lowerY = groundY - 72;
  const upperWidth = Math.max(70, width * 0.86);
  const spacing = PLATFORM_HEIGHT + bugHeight(width) + 12;
  const upper: TitlePlatformLayout = {
    x: bandRight - upperWidth,
    y: lowerY - spacing,
    width: upperWidth,
  };
  const lower: TitlePlatformLayout = { x: bandLeft, y: lowerY, width };

  const out: TitlePlatformLayout[] = [];
  if (platformFits(upper, w, groundY, obstacles)) out.push(upper);
  if (platformFits(lower, w, groundY, obstacles)) out.push(lower);
  return out;
}

function desktopPlatforms(
  w: number,
  h: number,
  groundY: number,
  menu: TitleMenuLayout,
  obstacles: Rect[],
): TitlePlatformLayout[] {
  if (menu.buttons.length === 0) return [];
  const buttonsRight = Math.max(...menu.buttons.map((rect) => rect.x + rect.width));
  const margin = clamp(w * 0.025, 16, 32);
  const bandLeft = buttonsRight + 24;
  const bandRight = w - margin;
  const bandWidth = bandRight - bandLeft;
  if (bandWidth < 130) return [];

  const count = bandWidth >= 360 && h >= 580 ? 3 : 2;
  const unit =
    count === 3 ? clamp(bandWidth * 0.36, 140, 260) : clamp(bandWidth * 0.58, 140, 260);
  const widths =
    count === 3
      ? [
          Math.min(unit, bandWidth),
          Math.min(clamp(unit * 0.86, 125, 225), bandWidth),
          Math.min(clamp(unit * 0.76, 115, 200), bandWidth),
        ]
      : [
          Math.min(unit, bandWidth),
          Math.min(clamp(unit * 0.82, 120, 210), bandWidth),
        ];
  const xs =
    count === 3
      ? [
          bandLeft,
          bandLeft + (bandWidth - widths[1]!) * 0.5,
          bandRight - widths[2]!,
        ]
      : [bandLeft, bandRight - widths[1]!];

  const heroHeight = HERO_SHEET_HEIGHT * SHEET_SCALE * HERO_SCALE;
  const lowestOffset = Math.max(
    heroHeight + 16 + PLATFORM_HEIGHT,
    clamp(h * 0.195, 142, 170),
  );
  const levelGap = clamp(h * 0.125, 62, 92);

  return widths.map((width, index) => ({
    x: Math.round(xs[index]!),
    y: Math.round(groundY - lowestOffset - index * levelGap),
    width: Math.round(width),
  }));
}

function subtractIntervals(
  lo: number,
  hi: number,
  exclusions: [number, number][],
): [number, number][] {
  let segments: [number, number][] = [[lo, hi]];
  for (const [start, end] of exclusions) {
    const next: [number, number][] = [];
    for (const [a, b] of segments) {
      if (end <= a || start >= b) {
        next.push([a, b]);
        continue;
      }
      if (start > a) next.push([a, start]);
      if (end < b) next.push([end, b]);
    }
    segments = next;
  }
  return segments.filter(([a, b]) => b > a);
}

function heroInRange(
  segment: [number, number],
  scale: number,
  groundY: number,
): TitleHeroLayout {
  const [minX, maxX] = segment;
  const travel = maxX - minX;
  return {
    x: minX + travel * 0.25,
    y: groundY,
    scale,
    speed: travel < 4 ? 0 : clamp(travel * 0.38, 30, 150),
    minX,
    maxX,
    dir: 1,
  };
}

function layoutHero(
  w: number,
  groundY: number,
  menu: TitleMenuLayout,
  platforms: TitlePlatformLayout[],
): TitleHeroLayout {
  const obstacles = [...menuObstacles(menu), ...platforms.map(platformFootprint)];
  const margin = clamp(w * 0.025, 12, 28);

  let fallback: TitleHeroLayout | null = null;
  let widest = -1;

  for (let step = 0; step <= 12; step++) {
    const scale = Math.max(MIN_HERO_SCALE, HERO_SCALE - step * 0.04);
    const reach = HERO_SHEET_REACH * SHEET_SCALE * scale;
    const height = HERO_SHEET_HEIGHT * SHEET_SCALE * scale;
    const bandTop = groundY - height;
    const blockers = obstacles.filter(
      (obstacle) => obstacle.y < groundY - 2 && obstacle.y + obstacle.height > bandTop + 2,
    );
    const exclusions: [number, number][] = blockers.map((obstacle) => [
      obstacle.x - OBSTACLE_GAP - reach,
      obstacle.x + obstacle.width + OBSTACLE_GAP + reach,
    ]);
    const segments = subtractIntervals(
      margin + reach,
      w - margin - reach,
      exclusions,
    );
    if (segments.length === 0) {
      if (scale <= MIN_HERO_SCALE) break;
      continue;
    }
    const chosen = segments.find(([a, b]) => b - a >= HERO_MIN_TRAVEL);
    if (chosen) return heroInRange(chosen, scale, groundY);

    const widestSegment = segments.reduce((best, segment) =>
      segment[1] - segment[0] > best[1] - best[0] ? segment : best,
    );
    const travel = widestSegment[1] - widestSegment[0];
    if (travel > widest) {
      widest = travel;
      fallback = heroInRange(widestSegment, scale, groundY);
    }
    if (scale <= MIN_HERO_SCALE) break;
  }

  if (fallback) return fallback;

  // Last resort for extraordinarily tiny windows: keep Patch inside the view.
  const scale = MIN_HERO_SCALE;
  const reach = HERO_SHEET_REACH * SHEET_SCALE * scale;
  const x = clamp(w / 2, margin + reach, Math.max(margin + reach, w - margin - reach));
  return { x, y: groundY, scale, speed: 0, minX: x, maxX: x, dir: 1 };
}

/** Compute the hero, platform and bug placements for a menu footprint. */
export function layoutTitleDecor(
  w: number,
  h: number,
  menu: TitleMenuLayout,
): TitleDecorLayout {
  const groundY = h - GROUND_INSET;
  const obstacles = menuObstacles(menu);
  const platforms = (
    menu.compact
      ? compactPlatforms(w, groundY, menu, obstacles)
      : desktopPlatforms(w, h, groundY, menu, obstacles)
  ).filter((platform) => platformFits(platform, w, groundY, obstacles));

  const walkers: TitleWalkerLayout[] = platforms.map((platform, index) => {
    const scale = bugScaleForPlatform(platform.width);
    const pad = walkerPad(scale);
    const minX = platform.x + pad;
    const maxX = Math.max(minX, platform.x + platform.width - pad);
    return {
      y: platform.y,
      scale,
      minX,
      maxX,
      speed: clamp(platform.width * 0.22, 24, 46),
      dir: index % 2 === 0 ? 1 : -1,
    };
  });

  const hero = layoutHero(w, groundY, menu, platforms);
  return { hero, platforms, walkers };
}
