import Phaser from 'phaser';
import { DEPTH } from '@/config/game';
import { screenView, type ScreenView } from '@/core/viewport';
import type { BackdropSpec, Theme } from '@/types';

/**
 * World 1's painted backdrops move at a quarter of the camera's speed, so the
 * landscape drifts gently behind the level instead of being glued to the tiles.
 */
const BACKDROP_SCROLL_FACTOR = 0.25;

/**
 * Where the artwork's sun should sit across the screen at the start of a level,
 * when the panorama is wide enough to place it there without exposing an edge
 * further along the level. Longer levels clamp to the nearest valid offset, so
 * the sun scrolls into view as the camera advances instead.
 */
const BACKDROP_SUN_SCREEN_X = 0.8;

/**
 * Seasonal painted backdrop (world 1), or the cheap procedural parallax:
 * three layers of shapes at different scroll factors. No update loop either
 * way - everything here is static art that Phaser's camera scroll moves.
 *
 * The procedural sun, cloud opacity and cloud density all come from the
 * theme, so each season reads differently (fierce summer sun, hidden storm
 * sun, pale winter). The painted backdrops already contain their own sky, sun
 * and weather, so when one is loaded it replaces those layers completely.
 *
 * Positions are derived from the zoomed camera's visible slice (`ScreenView`),
 * so the backdrop still fills the screen when `GameScene` restores the design
 * pixel scale on a large display.
 */
export function createBackground(
  scene: Phaser.Scene,
  theme: Theme,
  widthPx: number,
  view: ScreenView = screenView(scene),
): Phaser.GameObjects.GameObject[] {
  scene.cameras.main.setBackgroundColor(theme.sky);

  // Painted seasonal backdrop, if this theme has one and it finished loading.
  // A missing texture falls through to the drawn backdrop so the level is
  // still playable.
  if (theme.backdrop && scene.textures.exists(theme.backdrop.texture)) {
    return [createBackdrop(scene, theme.backdrop, widthPx, view)];
  }

  const objects: Phaser.GameObjects.GameObject[] = [];

  // Sun / moon, pinned to the camera.
  if (theme.sun.visible) {
    const cx = view.x + view.width - 150;
    const cy = view.y + 110;
    const radius = theme.sun.radius;
    const sun = scene.add.graphics().setScrollFactor(0).setDepth(DEPTH.hills - 1);
    sun.fillStyle(theme.sun.color, theme.sun.glow * 0.6);
    sun.fillCircle(cx, cy, radius);
    sun.fillStyle(theme.sun.color, theme.sun.glow);
    sun.fillCircle(cx, cy, radius * 0.65);
    sun.fillStyle(theme.sun.color, 0.95);
    sun.fillCircle(cx, cy, radius * 0.5);
    objects.push(sun);
  }

  // The parallax layers only move horizontally. Pinning Y to the camera keeps
  // the ground line glued to the viewport no matter how tall the level is.
  const maxScroll = Math.max(0, widthPx - view.width);
  const left = view.x;
  const right = view.x + view.width;
  const groundY = view.y + view.height;

  const farLead = maxScroll * 0.25;
  const far = scene.add.graphics().setScrollFactor(0.25, 0).setDepth(DEPTH.hills);
  far.fillStyle(theme.hillFar, 1);
  for (let x = left - farLead - 340; x < right + farLead + 340; x += 180) {
    far.fillEllipse(x, groundY - 6, 340, 220);
  }

  const nearLead = maxScroll * 0.45;
  const near = scene.add.graphics().setScrollFactor(0.45, 0).setDepth(DEPTH.hills + 1);
  near.fillStyle(theme.hillNear, 1);
  for (let x = left - nearLead - 220; x < right + nearLead + 220; x += 240) {
    near.fillEllipse(x, groundY + 18, 420, 210);
  }

  const cloudLead = maxScroll * 0.1;
  const clouds = scene.add.graphics().setScrollFactor(0.1, 0).setDepth(DEPTH.clouds);
  clouds.fillStyle(theme.cloud, theme.cloudAlpha);
  let seed = 3;
  for (let x = left - cloudLead - 160; x < right + cloudLead + 300; x += theme.cloudSpacing) {
    const y = view.y + 70 + ((seed = (seed * 7 + 5) % 11) / 11) * 110;
    clouds.fillEllipse(x, y, 150, 34);
    clouds.fillEllipse(x + 50, y - 12, 100, 30);
  }

  objects.push(far, near, clouds);
  return objects;
}

/**
 * Painted seasonal backdrop: one static image, bottom-anchored and scaled to
 * cover the visible slice without stretching.
 *
 * Scrolling is Phaser's scroll factor doing all the work. There is no update
 * loop, no tween and nothing allocated per frame, so the backdrop costs one
 * textured quad per frame no matter how long the level is - and it is never
 * re-decoded or re-scaled while playing (only on the debounced resize rebuild).
 *
 * The panorama is wider than a level, so where it starts is decided once here:
 *  - artwork with a sun (Summer, Autumn) is biased toward placing the sun on
 *    the right side of the screen at the start, and it drifts left into view
 *    as the camera advances;
 *  - artwork without one shows its middle;
 *  - the offset is clamped so neither image edge can scroll into view over the
 *    whole level, even on long levels or screens where the panorama barely has
 *    spare width. On long generated levels that clamp wins, and the sun enters
 *    the frame partway through the level instead of being visible at the start.
 */
function createBackdrop(
  scene: Phaser.Scene,
  backdrop: BackdropSpec,
  widthPx: number,
  view: ScreenView,
): Phaser.GameObjects.Image {
  const source = scene.textures.get(backdrop.texture).getSourceImage();
  const srcW = source.width;
  const srcH = source.height;

  // Cover the view: fit the height (the usual case), but never let the image
  // be narrower than the visible slice on very wide screens.
  const scale = Math.max(view.height / srcH, view.width / srcW);
  const drawW = srcW * scale;

  // Keep the parallax travel inside the image even when the panorama has
  // barely any spare width on screen.
  const pan = Math.max(0, widthPx - view.width);
  const spare = Math.max(0, drawW - view.width);
  const scrollFactor = pan > 0 ? Math.min(BACKDROP_SCROLL_FACTOR, spare / pan) : 0;
  const travel = scrollFactor * pan;

  const preferred =
    backdrop.sunX !== undefined
      ? BACKDROP_SUN_SCREEN_X * view.width - backdrop.sunX * drawW
      : (view.width - drawW) / 2;

  // `left` is the image's offset from the screen's left edge when the camera
  // is at the start of the level (world view X = 0). As the camera pans `p`
  // pixels right, Phaser shifts the image by `-scrollFactor * p`, so across
  // the whole pan the left edge must stay <= 0 and the right edge
  // (`left - travel + drawW`) must stay >= view.width.
  const left = Phaser.Math.Clamp(preferred, view.width - drawW + travel, 0);

  // X is placed in camera space at scroll 0; Y is pinned to the camera
  // (scroll factor 0) and anchored to the bottom edge of the view.
  return scene.add
    .image(view.x + left - view.x * scrollFactor, view.y + view.height, backdrop.texture)
    .setOrigin(0, 1)
    .setScale(scale)
    .setDepth(DEPTH.hills)
    .setScrollFactor(scrollFactor, 0);
}
