import Phaser from 'phaser';
import { DEPTH } from '@/config/game';
import { createSway, noise } from '@/core/graphics';
import type { ScreenView } from '@/core/viewport';
import { highGraphics } from '@/systems/quality';
import { createBakedSpringSky } from '@/core/bakedScenery';
import type { Theme } from '@/types';

const SKY = [0x6fcbe8, 0x9fdfe6, 0xd6f5e4, 0xfff1cf] as const;
const HAZE = 0xc9efe6;

const mix = (a: number, b: number, t: number): number =>
  [16, 8, 0].reduce((out, n) => out | (Math.round(((a >> n) & 255) * (1 - t) + ((b >> n) & 255) * t) << n), 0);

/** Spring layers behind the shared scenery: sky, sun, clouds and two hazy mountain ranges. */
export function createSpringSky(
  scene: Phaser.Scene,
  theme: Theme,
  widthPx: number,
  view: ScreenView,
): Phaser.GameObjects.GameObject[] {
  if (!highGraphics()) {
    // Low: baked static sky, sun, clouds, and ranges. No drift tweens.
    return createBakedSpringSky(scene, theme, widthPx, view);
  }
  const out: Phaser.GameObjects.GameObject[] = [];
  const high = highGraphics();
  const { x: left, y: top, width, height } = view;
  const scroll = Math.max(0, widthPx - width);
  const layer = (depth: number, factor: number) => {
    const g = scene.add.graphics().setScrollFactor(factor, 0).setDepth(depth);
    out.push(g);
    return g;
  };

  const sky = layer(-56, 0);
  const band = height / (SKY.length - 1);
  for (let i = 0; i < SKY.length - 1; i++) {
    sky.fillGradientStyle(SKY[i]!, SKY[i]!, SKY[i + 1]!, SKY[i + 1]!, 1);
    sky.fillRect(left, top + band * i, width, band + 1);
  }

  const sun = layer(-55, 0);
  const sx = left + width * 0.8;
  const sy = top + height * 0.16;
  if (high) for (let r = 110; r > 34; r -= 15) sun.fillStyle(theme.sun.color, 0.07).fillCircle(sx, sy, r);
  sun.fillStyle(0xfffbe4).fillCircle(sx, sy, 34);

  // Soft clouds, drifting slowly and wrapping on High; two static puffs on Low.
  const cloudCount = high ? 7 : 2;
  for (let n = 0; n < cloudCount; n++) {
    const cloud = scene.add.graphics().setScrollFactor(0).setDepth(-54);
    const s = 0.6 + noise(n * 3.7, 1) * 0.8;
    cloud.fillStyle(0xdcf3f2);
    cloud.fillRoundedRect(-66 * s, -8 * s, 132 * s, 20 * s, 10 * s);
    for (let k = 0; k < 5; k++) {
      const r = (11 + noise(n * 5 + k, 2) * 11) * s;
      cloud.fillCircle((k - 2) * 23 * s, -(4 + noise(k, n + 4) * 8) * s, r);
    }
    cloud.setPosition(left + ((n + noise(n, 9)) / cloudCount) * width, top + height * (0.08 + noise(n * 2.3, 5) * 0.24));
    if (high) {
      scene.tweens.add({
        targets: cloud,
        x: left + width + 140,
        duration: ((left + width + 140 - cloud.x) / (6 + s * 6)) * 1000,
        onComplete: (tween) => {
          tween.remove();
          cloud.x = left - 140;
          scene.tweens.add({ targets: cloud, x: left + width + 140, duration: ((width + 280) / (6 + s * 6)) * 1000, repeat: -1 });
        },
      });
      cloud.once('destroy', () => scene.tweens.killTweensOf(cloud));
    }
    out.push(cloud);
  }

  // Far ranges: paler and slower the farther they are.
  const ranges = [
    { depth: -53, factor: 0.03, base: 0.5, amp: 0.3, wave: 190, color: mix(theme.hillFar, HAZE, 0.62) },
    { depth: -51, factor: 0.055, base: 0.42, amp: 0.24, wave: 150, color: mix(theme.hillNear, HAZE, 0.5) },
  ];
  for (const [i, r] of ranges.entries()) {
    const g = layer(r.depth, r.factor);
    const start = Math.min(left, left - left * r.factor) - 120;
    const end = left + width + scroll * r.factor + Math.abs(left) + 120;
    const ridge = (x: number) => {
      const peak = 1 - Math.abs(noise(x / r.wave, 20 + i) * 2 - 1);
      return top + height * (1 - r.base - r.amp * (peak * 0.8 + noise(x / 37, 30 + i) * 0.2));
    };
    const step = high ? 12 : 24;
    const pts: Phaser.Math.Vector2[] = [new Phaser.Math.Vector2(start, top + height)];
    for (let x = start; x <= end; x += step) {
      pts.push(new Phaser.Math.Vector2(x, ridge(x)));
    }
    pts.push(new Phaser.Math.Vector2(end, ridge(end)));
    pts.push(new Phaser.Math.Vector2(end, top + height));
    g.fillStyle(r.color);
    g.fillPoints(pts, true);
    g.fillGradientStyle(HAZE, HAZE, HAZE, HAZE, 0, 0, 0.6, 0.6);
    g.fillRect(start, top + height * 0.4, end - start, height * 0.3);
  }
  return out;
}

/** Grass tufts and blossoms just behind the tiles, moving a little slower than the level. */
export function createSpringForeground(
  scene: Phaser.Scene,
  widthPx: number,
  view: ScreenView,
): Phaser.GameObjects.GameObject[] {
  // Low skips the long strip of swaying tufts entirely; it is pure decoration.
  if (!highGraphics()) return [];
  const factor = 0.82;
  const out: Phaser.GameObjects.GameObject[] = [];
  const sway = createSway(scene, view);
  const start = Math.min(view.x, view.x - view.x * factor) - 120;
  const end = view.x + view.width + Math.max(0, widthPx - view.width) * factor + Math.abs(view.x) + 120;
  const ground = view.y + view.height - 62;
  for (let x = start; x < end; x += 46) {
    const r = noise(x / 17, 41);
    if (noise(x / 210, 43) < 0.42) continue;
    const px = x + r * 30;
    const g = scene.add.graphics({ x: px, y: ground }).setScrollFactor(factor, 0).setDepth(DEPTH.tiles - 2);
    out.push(g);
    sway.add(g, 6, px * 2);
    g.lineStyle(3, r > 0.5 ? 0x3f9455 : 0x2f7d4b);
    for (let k = -2; k <= 2; k++) g.lineBetween(0, 0, k * 6, -14 - noise(px + k, 7) * 16);
    if (r > 0.62) {
      const bx = 5;
      const by = -26 - r * 8;
      g.fillStyle(r > 0.75 ? 0xff8fbd : 0xffffff);
      for (let k = 0; k < 5; k++) g.fillCircle(bx + Math.cos(k * 1.257) * 4, by + Math.sin(k * 1.257) * 4, 3);
      g.fillStyle(0xffd34d).fillCircle(bx, by, 2.5);
    }
  }
  if (out[0]) sway.start(out[0]);
  return out;
}
