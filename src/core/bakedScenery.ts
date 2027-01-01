import Phaser from 'phaser';
import { resolveTheme } from '@/config/theme';
import { screenView, type ScreenView } from '@/core/viewport';
import type { Theme } from '@/types';

/** Convert a Phaser RGB color number to a CSS rgba string. */
function colorToCSS(c: number, alpha = 1): string {
  const r = (c >> 16) & 0xff;
  const g = (c >> 8) & 0xff;
  const b = c & 0xff;
  return `rgba(${r},${g},${b},${alpha})`;
}

/** Local mix of two RGB color numbers (same as graphics.ts). */
function mix(a: number, b: number, t: number): number {
  return (
    [16, 8, 0].reduce(
      (out, n) =>
        out |
        (Math.round(((a >> n) & 255) * (1 - t) + ((b >> n) & 255) * t) << n),
      0,
    ) >>> 0
  );
}

/** Seeded hash/noise matching graphics.ts, using a per-scene salt. */
function makeNoise(salt: number) {
  const hash = (x: number, y: number) => {
    const n = Math.sin((x + salt) * 127.1 + y * 311.7) * 43758.5453;
    return n - Math.floor(n);
  };
  const noise = (x: number, y: number, p = 256): number => {
    const xi = Math.floor(x);
    const yi = Math.floor(y);
    const u = (x - xi) ** 2 * (3 - 2 * (x - xi));
    const v = (y - yi) ** 2 * (3 - 2 * (y - yi));
    const h = (a: number, b: number) => hash(((a % p) + p) % p, ((b % p) + p) % p);
    const top = h(xi, yi) * (1 - u) + h(xi + 1, yi) * u;
    const bottom = h(xi, yi + 1) * (1 - u) + h(xi + 1, yi + 1) * u;
    return top * (1 - v) + bottom * v;
  };
  return { hash, noise };
}

/** Vertical alpha gradient fill (replaces fillGradientStyle with one color, varying alpha). */
function fillAlphaGradient(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  color: number,
  alphaTop: number,
  alphaBottom: number,
): void {
  const grad = ctx.createLinearGradient(x, y, x, y + h);
  grad.addColorStop(0, colorToCSS(color, alphaTop));
  grad.addColorStop(1, colorToCSS(color, alphaBottom));
  ctx.fillStyle = grad;
  ctx.fillRect(x, y, w, h);
}

/** Vertical color gradient fill. */
function fillColorGradient(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  topColor: number,
  bottomColor: number,
): void {
  const grad = ctx.createLinearGradient(x, y, x, y + h);
  grad.addColorStop(0, colorToCSS(topColor));
  grad.addColorStop(1, colorToCSS(bottomColor));
  ctx.fillStyle = grad;
  ctx.fillRect(x, y, w, h);
}

/**
 * Bakes a drawing into a canvas texture. The draw function receives a 2D
 * context and the texture dimensions. Any existing texture with `key` is
 * removed first so repeated bakes (e.g. on resize) never leak keys.
 */
export function bakeTexture(
  scene: Phaser.Scene,
  key: string,
  width: number,
  height: number,
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void,
): void {
  if (scene.textures.exists(key)) scene.textures.remove(key);
  const tex = scene.textures.createCanvas(
    key,
    Math.max(1, Math.ceil(width)),
    Math.max(1, Math.ceil(height)),
  )!;
  const ctx = tex.getContext();
  draw(ctx, tex.width, tex.height);
  tex.refresh();
}

/** Removes baked textures by key. Safe to call on keys that don't exist. */
export function clearBakedTextures(scene: Phaser.Scene, keys: string[]): void {
  for (const key of keys) {
    if (scene.textures.exists(key)) scene.textures.remove(key);
  }
}

/** Safe max texture width for mobile GPUs (many phones cap at 4096). */
function maxTextureWidth(scene: Phaser.Scene): number {
  const renderer = scene.renderer as unknown as { gl?: WebGLRenderingContext; getMaxTextureSize?: () => number };
  let max = 4096;
  if (renderer && typeof renderer.getMaxTextureSize === 'function') {
    max = renderer.getMaxTextureSize();
  } else if (renderer && renderer.gl) {
    const glMax = renderer.gl.getParameter(renderer.gl.MAX_TEXTURE_SIZE);
    if (typeof glMax === 'number' && glMax > 0) max = glMax;
  }
  // Keep chunks conservative for old phones/canvas memory.
  return Math.max(1024, Math.min(max, 2048));
}

/** Texture key prefix for baked scenery layers. */
const LAYER_KEY = (scene: Phaser.Scene, i: number, salt = '') => `baked-scenery-${(scene.sys.settings as any).key}${salt ? `-${salt}` : ''}-${i}`;

/** Texture key prefix for baked spring sky layers. */
const SKY_KEY = (scene: Phaser.Scene, i: number, salt = '') => `baked-spring-sky-${(scene.sys.settings as any).key}${salt ? `-${salt}` : ''}-${i}`;

/** Texture key prefix for baked non-spring background layers. */
const BG_KEY = (scene: Phaser.Scene, i: number, salt = '') => `baked-bg-${(scene.sys.settings as any).key}${salt ? `-${salt}` : ''}-${i}`;

/**
 * Bakes one parallax layer into a canvas texture and returns an Image with
 * matching scroll factor and depth. All seasonal props (trees, cabins,
 * canopy, flowers, landmarks, snow, mist) are drawn into the texture once,
 * so there are no per-frame Graphics objects, sway, or particle emitters.
 */
/**
 * Bakes one parallax layer into chunked canvas textures (mobile GPU safe) and
 * returns Images with matching scroll factor and depth. All seasonal props are
 * drawn once, so there are no per-frame Graphics objects, sway, or emitters.
 */
function bakeSceneryLayer(
  scene: Phaser.Scene,
  theme: Theme,
  index: number,
  factor: number,
  base: number,
  amp: number,
  wave: number,
  trees: number,
  view: ScreenView,
  scroll: number,
  skipStaticBlades = false,
  keySalt = '',
): { images: Phaser.GameObjects.Image[]; keys: string[]; windmillHubs: Array<{ x: number; y: number }> } {
  const depth = -49 + index * 2;
  const color = mix(theme.sky, mix(theme.hillNear, 0x14102a, index * 0.1), 0.35 + index * 0.16);
  const bottom = view.y + view.height;
  const start = Math.min(view.x, view.x - view.x * factor) - 120;
  const end = view.x + view.width + scroll * factor + Math.abs(view.x) + 120;
  const texH = Math.ceil(view.height);
  const season = theme.drawn ?? theme.backdrop?.texture.split('-').pop() ?? '';
  const { hash, noise } = sceneNoise(scene);

  const maxW = maxTextureWidth(scene);
  const images: Phaser.GameObjects.Image[] = [];
  const keys: string[] = [];
  const windmillHubs: Array<{ x: number; y: number }> = [];
  for (let rawStart = start; rawStart < end; rawStart += maxW) {
    const chunkStart = Math.floor(rawStart);
    const chunkEnd = Math.ceil(Math.min(end, rawStart + maxW + 2));
    const texW = Math.max(1, chunkEnd - chunkStart);
    const key = `${LAYER_KEY(scene, index, keySalt)}-${chunkStart}`;
    keys.push(key);

    bakeTexture(scene, key, texW, texH, (ctx) => {
      const ridge = (x: number) => {
        const n = noise(x / wave, index * 9) * 0.75 + noise(x / (wave / 4), index * 5) * 0.25;
        return bottom - view.height * (base + amp * (index ? n : n * n * 1.6));
      };
      const toX = (x: number) => x - chunkStart;
      const toY = (y: number) => y - view.y;

      ctx.fillStyle = colorToCSS(color);
      ctx.beginPath();
      ctx.moveTo(toX(chunkStart), toY(bottom));
      ctx.lineTo(toX(chunkStart), toY(ridge(chunkStart)));
      const step = 12;
      for (let x = chunkStart; x <= chunkEnd; x += step) {
        ctx.lineTo(toX(x), toY(ridge(x)));
      }
      ctx.lineTo(toX(chunkEnd), toY(ridge(chunkEnd)));
      ctx.lineTo(toX(chunkEnd), toY(bottom));
      ctx.closePath();
      ctx.fill();

      if (season === 'winter') {
        const line = bottom - view.height * (base + amp * 0.55);
        const thick = (x: number) =>
          index ? 4 : 4 + Math.max(0, line - ridge(x)) * (0.45 + noise(x / 45, 3) * 0.3);
        ctx.fillStyle = colorToCSS(mix(color, 0xffffff, 0.6));
        for (let x = chunkStart; x <= chunkEnd; x += step) {
          ctx.beginPath();
          ctx.moveTo(toX(x), toY(ridge(x)));
          ctx.lineTo(toX(x + step), toY(ridge(x + step)));
          ctx.lineTo(toX(x + step), toY(ridge(x + step) + thick(x + step)));
          ctx.lineTo(toX(x), toY(ridge(x) + thick(x)));
          ctx.closePath();
          ctx.fill();
        }
      }

      if (trees > 0) {
        for (let x = start - 40; x < end; x += trees) {
          const r = hash(x, index);
          if (noise(x / 130, index + 3) < 0.35) continue;
          const px = x + r * trees;
          if (px < chunkStart - 80 || px > chunkEnd + 80) continue;
          const y = ridge(px) + 5;
          const h = (14 + r * 30) * (0.6 + index * 0.25);
          ctx.save();
          ctx.translate(px - chunkStart, y - view.y);
          ctx.fillStyle = colorToCSS(color);
          if (hash(index, x) < 0.75) {
            for (let t = 0; t < 3; t++) {
              ctx.beginPath();
              ctx.moveTo(-h * (0.34 - t * 0.07), -h * t * 0.3);
              ctx.lineTo(0, -h * (0.6 + t * 0.3));
              ctx.lineTo(h * (0.34 - t * 0.07), -h * t * 0.3);
              ctx.closePath();
              ctx.fill();
            }
          } else {
            ctx.fillRect(-1, -h * 0.6, 3, h * 0.6);
            ctx.beginPath();
            ctx.arc(0, -h * 0.75, h * 0.3, 0, Math.PI * 2);
            ctx.fill();
            ctx.beginPath();
            ctx.arc(-h * 0.18, -h * 0.6, h * 0.22, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.restore();
        }
      }

      if (index === 2 || index === 3) {
        ctx.fillStyle = colorToCSS(color);
        for (let x = start + 260; x < end; x += 520) {
          if (x < chunkStart - 80 || x > chunkEnd + 80) continue;
          const y = ridge(x) + 8;
          const s = 12 + index * 4;
          ctx.fillRect(x - chunkStart, y - s - view.y, s * 1.6, s);
          ctx.beginPath();
          ctx.moveTo(x - 4 - chunkStart, y - s - view.y);
          ctx.lineTo(x + s * 0.8 - chunkStart, y - s * 1.8 - view.y);
          ctx.lineTo(x + s * 1.6 + 4 - chunkStart, y - s - view.y);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = colorToCSS(0xffd27a);
          ctx.fillRect(x + s * 0.3 - chunkStart, y - s * 0.7 - view.y, 4, 5);
          ctx.fillRect(x + s - chunkStart, y - s * 0.7 - view.y, 4, 5);
          ctx.fillStyle = colorToCSS(color);
        }
      }

      if (index >= 1 && index <= 3) {
        const s = 0.5 + index * 0.25;
        const canopy: Record<string, number[]> = {
          spring: [0xff9ec4, 0xffc4dc, 0xf57fb0],
          summer: [0x3fae5a, 0x6fcf5f, 0x2f8f55],
          autumn: [0xe8622c, 0xf5a623, 0xc23b32],
        };
        const leaves = canopy[season];
        const surfaceStart = start;
        const surfaceStep = step;
        const surface = (x: number) => {
          const x0 = surfaceStart + Math.floor((x - surfaceStart) / surfaceStep) * surfaceStep;
          return ridge(x0) + ((ridge(x0 + surfaceStep) - ridge(x0)) * (x - x0)) / surfaceStep;
        };

        if (leaves) {
          for (let x = start + index * 40; x < end; x += 150) {
            if (x < chunkStart - 120 || x > chunkEnd + 120) continue;
            const y = surface(x) + 6;
            const h = (30 + hash(x, index) * 22) * s;
            ctx.fillStyle = colorToCSS(0x4a2f35);
            ctx.fillRect(x - 2 - chunkStart, y - h - view.y, 5, h);
            ctx.strokeStyle = colorToCSS(0x4a2f35);
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(x - chunkStart, -h * 0.6 + y - view.y);
            ctx.lineTo(x - h * 0.22 - chunkStart, -h * 0.95 + y - view.y);
            ctx.moveTo(x + 1 - chunkStart, -h * 0.72 + y - view.y);
            ctx.lineTo(x + h * 0.24 - chunkStart, -h * 1.02 + y - view.y);
            ctx.stroke();
            ctx.fillRect(x - 1 - chunkStart, -h * 0.85 + y - view.y, 1, h * 0.7);
            for (let k = 0; k < 7; k++) {
              const cx = (hash(x, k) - 0.5) * h;
              const cy = -h - (hash(k, x) - 0.3) * h * 0.6;
              const leafColor = leaves[k % 3]!;
              ctx.fillStyle = colorToCSS(leafColor);
              ctx.beginPath();
              ctx.arc(cx + x - chunkStart, cy + y - view.y, h * 0.25, 0, Math.PI * 2);
              ctx.fill();
              ctx.fillStyle = colorToCSS(mix(leafColor, 0xffffff, 0.3));
              ctx.beginPath();
              ctx.arc(cx - h * 0.07 + x - chunkStart, cy - h * 0.08 + y - view.y, h * 0.09, 0, Math.PI * 2);
              ctx.fill();
              ctx.fillStyle = colorToCSS(mix(leafColor, 0x4a2f35, 0.22));
              for (let j = 0; j < 3; j++) {
                ctx.fillRect(cx + (hash(k + j, x) - 0.5) * h * 0.3 + x - chunkStart, cy + hash(x, k + j) * h * 0.14 + y - view.y, 2, 2);
              }
            }
          }
        }

        for (let x = start + 60; x < end; x += 34) {
          if (x < chunkStart - 60 || x > chunkEnd + 60) continue;
          const r = hash(x, index + 20);
          const y = surface(x) + 6;
          if (season === 'summer' && hash(x, 77) > 0.25) continue;
          if (season === 'spring' || season === 'summer') {
            const h = (8 + r * 8) * s;
            ctx.strokeStyle = colorToCSS(0x2f7d46);
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(x - chunkStart, y - view.y);
            ctx.lineTo(x - chunkStart, -h + y - view.y);
            ctx.stroke();
            ctx.fillStyle = colorToCSS(0x3f9455);
            ctx.beginPath();
            ctx.ellipse(x - 3 * s - chunkStart, -h * 0.4 + y - view.y, 6 * s, 3 * s, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.beginPath();
            ctx.ellipse(x + 3 * s - chunkStart, -h * 0.55 + y - view.y, 6 * s, 3 * s, 0, 0, Math.PI * 2);
            ctx.fill();
            const sunflower = season === 'summer' && r > 0.5;
            const flowerColor = sunflower ? 0xffd23f : [0xff6fa5, 0xffffff, 0xffe066][Math.floor(r * 3)]!;
            const size = (sunflower ? 3 : 2.1) * s;
            const petals = sunflower ? 8 : 5;
            ctx.fillStyle = colorToCSS(flowerColor);
            for (let k = 0; k < petals; k++) {
              const a = (k / petals) * Math.PI * 2;
              ctx.beginPath();
              ctx.arc(x + Math.cos(a) * size - chunkStart, -h + Math.sin(a) * size + y - view.y, size * 0.8, 0, Math.PI * 2);
              ctx.fill();
            }
            ctx.fillStyle = colorToCSS(sunflower ? 0x6b3f1d : flowerColor === 0xffe066 ? 0xd9822b : 0xffd34d);
            ctx.beginPath();
            ctx.arc(x - chunkStart, -h + y - view.y, size * 0.75, 0, Math.PI * 2);
            ctx.fill();
          } else if (season === 'autumn' && r > 0.6) {
            ctx.fillStyle = colorToCSS(0xf2761e);
            ctx.beginPath();
            ctx.ellipse(x - chunkStart, y - 5 * s - view.y, 15 * s, 11 * s, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = colorToCSS(0x3f6b2a);
            ctx.fillRect(x - 1 - chunkStart, y - 13 * s - view.y, 3, 4 * s);
          } else if (season === 'winter' && index === 3 && r > 0.86) {
            ctx.fillStyle = colorToCSS(0xe8f2fa);
            ctx.beginPath();
            ctx.ellipse(x - chunkStart, y + 1 - view.y, 30 * s, 9 * s, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = colorToCSS(0xffffff);
            ctx.beginPath();
            ctx.arc(x - chunkStart, y - 6 * s - view.y, 8 * s, 0, Math.PI * 2);
            ctx.fill();
            ctx.beginPath();
            ctx.arc(x - chunkStart, y - 17 * s - view.y, 5.5 * s, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = colorToCSS(0xf28c28);
            ctx.beginPath();
            ctx.moveTo(x - chunkStart, y - 18 * s - view.y);
            ctx.lineTo(x + 9 * s - chunkStart, y - 16 * s - view.y);
            ctx.lineTo(x - chunkStart, y - 15 * s - view.y);
            ctx.closePath();
            ctx.fill();
            ctx.fillStyle = colorToCSS(0xd93a4a);
            ctx.fillRect(x - 5 * s - chunkStart, y - 13 * s - view.y, 10 * s, 3);
          } else if (season === 'rainy') {
            ctx.strokeStyle = colorToCSS(0x1f4d52);
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(x - chunkStart, y - view.y);
            ctx.lineTo(-5 + x - chunkStart, -(10 + r * 14) * s + y - view.y);
            ctx.moveTo(x - chunkStart, y - view.y);
            ctx.lineTo(5 + x - chunkStart, -(10 + r * 14) * s + y - view.y);
            ctx.moveTo(x - chunkStart, y - view.y);
            ctx.lineTo(x - chunkStart, -(10 + r * 14) * s + y - view.y);
            ctx.stroke();
            if (r > 0.9) {
              ctx.fillStyle = colorToCSS(0x8fd0ff, 0.5);
              ctx.beginPath();
              ctx.ellipse(x - chunkStart, y + 3 - view.y, 46 * s, 6, 0, 0, Math.PI * 2);
              ctx.fill();
            }
          }
        }

        if (index === 2) {
          for (let x = start + 420; x < end; x += 760) {
            if (x < chunkStart - 120 || x > chunkEnd + 120) continue;
            const y = surface(x) + 6;
            if (season === 'spring' || season === 'rainy') {
              ctx.fillStyle = colorToCSS(0x5a4a72);
              ctx.beginPath();
              ctx.moveTo(x - 16 - chunkStart, y - view.y);
              ctx.lineTo(x - chunkStart, y - 80 - view.y);
              ctx.lineTo(x + 16 - chunkStart, y - view.y);
              ctx.closePath();
              ctx.fill();
              if (skipStaticBlades) {
                // Only record once per tower (the chunk that owns its center X).
                if (x >= chunkStart && x < chunkEnd) {
                  windmillHubs.push({ x, y: y - 76 });
                }
              } else {
                ctx.strokeStyle = colorToCSS(0xf4ecd8);
                ctx.lineWidth = 5;
                ctx.beginPath();
                for (let k = 0; k < 4; k++) {
                  ctx.moveTo(x - chunkStart, y - 76 - view.y);
                  ctx.lineTo(x + Math.cos(k * 1.57) * 38 - chunkStart, y - 76 + Math.sin(k * 1.57) * 38 - view.y);
                }
                ctx.stroke();
              }
            }
            if (season === 'rainy' || season === 'winter') {
              const foot = surface(x + 92) + 10;
              ctx.fillStyle = colorToCSS(mix(0x221c36, 0xffffff, season === 'winter' ? 0.8 : 0.1));
              ctx.beginPath();
              ctx.ellipse(x + 92 - chunkStart, foot - view.y, 26, 8, 0, 0, Math.PI * 2);
              ctx.fill();
              ctx.fillStyle = colorToCSS(0x221c36);
              ctx.fillRect(x + 90 - chunkStart, y - 46 - view.y, 4, foot - y + 46);
              ctx.fillStyle = colorToCSS(0xffd27a, 0.25);
              ctx.beginPath();
              ctx.arc(x + 92 - chunkStart, y - 48 - view.y, 18, 0, Math.PI * 2);
              ctx.fill();
              ctx.fillStyle = colorToCSS(0xffd27a);
              ctx.beginPath();
              ctx.arc(x + 92 - chunkStart, y - 48 - view.y, 5, 0, Math.PI * 2);
              ctx.fill();
            }
          }
        }
      }

      fillAlphaGradient(
        ctx,
        toX(chunkStart),
        toY(bottom - view.height * base),
        chunkEnd - chunkStart + 2,
        view.height * base,
        theme.sky,
        0,
        0.45,
      );
    });

    const img = scene.add
      .image(chunkStart, view.y, key)
      .setOrigin(0, 0)
      .setScrollFactor(factor, 0)
      .setDepth(depth);
    images.push(img);
  }

  return { images, keys, windmillHubs };
}

/**
 * Low-graphics replacement for createScenery. Bakes each parallax layer
 * into static canvas textures and returns Images. Chunked for mobile GPU
 * texture-size limits.
 */
function sceneNoise(scene: Phaser.Scene) {
  const saltKey = `__bakedSalt__${(scene.sys.settings as any).key}`;
  let sceneSalt = (scene as any)[saltKey] as number | undefined;
  if (sceneSalt === undefined) {
    sceneSalt = 1 + Math.floor(Math.random() * 10000);
    (scene as any)[saltKey] = sceneSalt;
    scene.events.once('shutdown', () => {
      delete (scene as any)[saltKey];
    });
  }
  return makeNoise(sceneSalt);
}


/**
 * Low-graphics replacement for createScenery. Bakes each parallax layer
 * into static canvas textures and returns Images. Chunked for mobile GPU
 * texture-size limits.
 */
export function createBakedScenery(
  scene: Phaser.Scene,
  theme: Theme,
  widthPx: number,
  view: ScreenView = screenView(scene),
  skipStaticBlades = false,
  windmillHubs?: Array<{ x: number; y: number }>,
  keySalt = '',
): Phaser.GameObjects.Image[] {
  const scroll = Math.max(0, widthPx - view.width);
  const out: Phaser.GameObjects.Image[] = [];
  const layers: Array<[number, number, number, number, number, number]> = [
    [0, 0.08, 0.4, 0.3, 260, 0],
    [1, 0.16, 0.34, 0.16, 210, 26],
    [2, 0.28, 0.22, 0.15, 180, 30],
    [3, 0.42, 0.11, 0.12, 150, 36],
    [4, 0.6, 0.02, 0.09, 120, 48],
  ];

  const keys: string[] = [];
  for (const [i, factor, base, amp, wave, trees] of layers) {
    const baked = bakeSceneryLayer(scene, theme, i, factor, base, amp, wave, trees, view, scroll, skipStaticBlades, keySalt);
    keys.push(...baked.keys);
    out.push(...baked.images);
    if (windmillHubs) windmillHubs.push(...baked.windmillHubs);
  }

  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
    clearBakedTextures(scene, keys);
  });

  return out;
}

/**
 * Low-graphics replacement for createSpringSky. Bakes the sky bands, sun,
 * clouds, and mountain ranges into static textures. No drifting cloud
 * tweens, no per-frame cloud motion.
 */
export function createBakedSpringSky(
  scene: Phaser.Scene,
  theme: Theme,
  widthPx: number,
  view: ScreenView = screenView(scene),
  keySalt = '',
): Phaser.GameObjects.Image[] {
  const { hash, noise } = sceneNoise(scene);
  const out: Phaser.GameObjects.Image[] = [];
  const { x: left, y: top, width, height } = view;
  const scroll = Math.max(0, widthPx - width);
  const SKY = [0x6fcbe8, 0x9fdfe6, 0xd6f5e4, 0xfff1cf] as const;
  const HAZE = 0xc9efe6;

  const keys: string[] = [];

  // Sky bands.
  const skyKey = SKY_KEY(scene, 0, keySalt);
  keys.push(skyKey);
  bakeTexture(scene, skyKey, width, height, (ctx) => {
    const band = height / (SKY.length - 1);
    for (let i = 0; i < SKY.length - 1; i++) {
      fillColorGradient(ctx, 0, band * i, width, band + 1, SKY[i]!, SKY[i + 1]!);
    }
  });
  const skyImg = scene.add.image(left, top, skyKey).setOrigin(0, 0).setScrollFactor(0).setDepth(-56);
  out.push(skyImg);

  // Sun.
  const sunKey = SKY_KEY(scene, 1, keySalt);
  keys.push(sunKey);
  const sunRadius = 110;
  bakeTexture(scene, sunKey, sunRadius * 2, sunRadius * 2, (ctx) => {
    const cx = sunRadius;
    const cy = sunRadius;
    // Glow rings.
    for (let r = sunRadius; r > 34; r -= 15) {
      ctx.fillStyle = colorToCSS(theme.sun.color, 0.07);
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fill();
    }
    // Core.
    ctx.fillStyle = colorToCSS(0xfffbe4);
    ctx.beginPath();
    ctx.arc(cx, cy, 34, 0, Math.PI * 2);
    ctx.fill();
  });
  const sx = left + width * 0.8;
  const sy = top + height * 0.16;
  const sunImg = scene.add
    .image(sx, sy, sunKey)
    .setOrigin(0.5, 0.5)
    .setScrollFactor(0)
    .setDepth(-55);
  out.push(sunImg);

  // Clouds: soft puffs with cheap drift so Low isn't frozen.
  for (let n = 0; n < 2; n++) {
    const cloudKey = SKY_KEY(scene, 2 + n, keySalt);
    keys.push(cloudKey);
    const s = 0.6 + noise(n * 3.7, 1) * 0.8;
    const cloudW = Math.ceil(160 * s);
    const cloudH = Math.ceil(80 * s);
    bakeTexture(scene, cloudKey, cloudW, cloudH, (ctx) => {
      const ox = cloudW / 2;
      const oy = cloudH / 2 + 10 * s;
      ctx.fillStyle = colorToCSS(0xdcf3f2);
      // Rounded rect base.
      const rx = -66 * s + ox;
      const ry = -8 * s + oy;
      const rw = 132 * s;
      const rh = 20 * s;
      const rad = Math.min(10 * s, rh / 2);
      ctx.beginPath();
      ctx.moveTo(rx + rad, ry);
      ctx.arcTo(rx + rw, ry, rx + rw, ry + rh, rad);
      ctx.arcTo(rx + rw, ry + rh, rx, ry + rh, rad);
      ctx.arcTo(rx, ry + rh, rx, ry, rad);
      ctx.arcTo(rx, ry, rx + rw, ry, rad);
      ctx.closePath();
      ctx.fill();
      for (let k = 0; k < 5; k++) {
        const r = (11 + noise(n * 5 + k, 2) * 11) * s;
        ctx.beginPath();
        ctx.arc((k - 2) * 23 * s + ox, -(4 + noise(k, n + 4) * 8) * s + oy, r, 0, Math.PI * 2);
        ctx.fill();
      }
    });
    const cx = left + ((n + noise(n, 9)) / 2) * width;
    const cy = top + height * (0.08 + noise(n * 2.3, 5) * 0.24);
    const cloudImg = scene.add
      .image(cx, cy, cloudKey)
      .setOrigin(0.5, 0.5)
      .setScrollFactor(0)
      .setDepth(-54);
    // Cheap drift (2 tweens) so Low isn't frozen.
    scene.tweens.add({
      targets: cloudImg,
      x: left + width + 140,
      duration: Math.max(1000, ((left + width + 140 - cx) / (6 + s * 6)) * 1000),
      onComplete: (tween) => {
        tween.remove();
        cloudImg.x = left - 140;
        scene.tweens.add({
          targets: cloudImg,
          x: left + width + 140,
          duration: Math.max(1000, ((width + 280) / (6 + s * 6)) * 1000),
          repeat: -1,
        });
      },
    });
    cloudImg.once('destroy', () => scene.tweens.killTweensOf(cloudImg));
    out.push(cloudImg);
  }

  // Far ranges.
  const ranges = [
    { depth: -53, factor: 0.03, base: 0.5, amp: 0.3, wave: 190, color: mix(theme.hillFar, HAZE, 0.62) },
    { depth: -51, factor: 0.055, base: 0.42, amp: 0.24, wave: 150, color: mix(theme.hillNear, HAZE, 0.5) },
  ];
  for (const [rangeIndex, r] of ranges.entries()) {
    const rangeKey = SKY_KEY(scene, 4 + rangeIndex, keySalt);
    keys.push(rangeKey);
    const end = left + width + scroll * r.factor + 40;
    const texW = Math.ceil(end - (left - 40));
    const texH = Math.ceil(height);
    const ridge = (x: number) => {
      const peak = 1 - Math.abs(noise(x / r.wave, 20 + rangeIndex) * 2 - 1);
      return top + height * (1 - r.base - r.amp * (peak * 0.8 + noise(x / 37, 30 + rangeIndex) * 0.2));
    };
    bakeTexture(scene, rangeKey, texW, texH, (ctx) => {
      const ox = left - 40;
      const oy = top;
      ctx.fillStyle = colorToCSS(r.color);
      const step = 24;
      ctx.beginPath();
      ctx.moveTo(ox - ox, top + height - oy);
      for (let x = left - 40; x <= end; x += step) {
        ctx.lineTo(x - ox, ridge(x) - oy);
      }
      ctx.lineTo(end - ox, top + height - oy);
      ctx.closePath();
      ctx.fill();
      // Haze gradient at the foot (replaces fillGradientStyle).
      fillAlphaGradient(
        ctx,
        0,
        top + height * 0.4 - oy,
        end - left + 40,
        height * 0.3,
        HAZE,
        0,
        0.6,
      );
    });
    const rangeImg = scene.add
      .image(left - 40, top, rangeKey)
      .setOrigin(0, 0)
      .setScrollFactor(r.factor, 0)
      .setDepth(r.depth);
    out.push(rangeImg);
  }

  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
    clearBakedTextures(scene, keys);
  });

  return out;
}

/**
 * Low-graphics replacement for `createMenuScenery`. Bakes the spring scenery
 * layers into static textures at menu depths. No sway, no props animation.
 */
export function createBakedMenuScenery(
  scene: Phaser.Scene,
  w: number,
  h: number,
): void {
  const view = { x: 0, y: 0, width: w, height: h } as ScreenView;
  const theme = resolveTheme('spring');
  const images = createBakedScenery(scene, theme, w, view);
  for (const image of images) {
    image.setDepth(3 + (image.depth + 51) / 100);
  }
}

/**
 * Low-graphics replacement for the procedural non-spring background elements
 * (sun, far/near hills, clouds) in `createBackground`. Bakes each element
 * into a static texture.
 */
export function createBakedProceduralBackground(
  scene: Phaser.Scene,
  theme: Theme,
  widthPx: number,
  view: ScreenView,
  keySalt = '',
): Phaser.GameObjects.Image[] {
  const out: Phaser.GameObjects.Image[] = [];
  const keys: string[] = [];
  const { x: left, y: top, width, height } = view;
  const maxScroll = Math.max(0, widthPx - width);
  const groundY = top + height;

  // Sun / moon.
  if (theme.sun.visible) {
    const sunKey = BG_KEY(scene, 0, keySalt);
    keys.push(sunKey);
    const radius = theme.sun.radius;
    const sunTexW = Math.ceil(radius * 2.8);
    const sunTexH = Math.ceil(radius * 2.8);
    bakeTexture(scene, sunKey, sunTexW, sunTexH, (ctx) => {
      const cx = radius * 1.4;
      const cy = radius * 1.4;
      ctx.fillStyle = colorToCSS(theme.sun.color, theme.sun.glow * 0.6);
      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = colorToCSS(theme.sun.color, theme.sun.glow);
      ctx.beginPath();
      ctx.arc(cx, cy, radius * 0.65, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = colorToCSS(theme.sun.color, 0.95);
      ctx.beginPath();
      ctx.arc(cx, cy, radius * 0.5, 0, Math.PI * 2);
      ctx.fill();
    });
    const cx = left + width - 150;
    const cy = top + 110;
    const sun = scene.add
      .image(cx, cy, sunKey)
      .setOrigin(0.5, 0.5)
      .setScrollFactor(0)
      .setDepth(-51);
    out.push(sun);
  }

  const maxW = maxTextureWidth(scene);

  // Far hills (scroll factor 0.25).
  const farBase = BG_KEY(scene, 1, keySalt);
  const farLead = maxScroll * 0.25;
  const farTotalW = Math.ceil(width + farLead * 2 + 680);
  const farTexH = Math.ceil(height);
  const farOx = left - farLead - 340;
  for (let cx = 0; cx < farTotalW; cx += maxW) {
    const cw = Math.min(maxW, farTotalW - cx);
    const key = `${farBase}-${cx}`;
    keys.push(key);
    bakeTexture(scene, key, cw, farTexH, (ctx) => {
      ctx.fillStyle = colorToCSS(theme.hillFar);
      for (let x = farOx; x < left + width + farLead + 340; x += 180) {
        const lx = x - farOx - cx;
        if (lx < -400 || lx > cw + 400) continue;
        ctx.beginPath();
        ctx.ellipse(lx, height - 6, 340, 220, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    });
    out.push(scene.add.image(farOx + cx, top, key).setOrigin(0, 0).setScrollFactor(0.25, 0).setDepth(-50));
  }

  // Near hills (scroll factor 0.45).
  const nearBase = BG_KEY(scene, 2, keySalt);
  const nearLead = maxScroll * 0.45;
  const nearTotalW = Math.ceil(width + nearLead * 2 + 440);
  const nearTexH = Math.ceil(height);
  const nearOx = left - nearLead - 220;
  for (let cx = 0; cx < nearTotalW; cx += maxW) {
    const cw = Math.min(maxW, nearTotalW - cx);
    const key = `${nearBase}-${cx}`;
    keys.push(key);
    bakeTexture(scene, key, cw, nearTexH, (ctx) => {
      ctx.fillStyle = colorToCSS(theme.hillNear);
      for (let x = nearOx; x < left + width + nearLead + 220; x += 240) {
        const lx = x - nearOx - cx;
        if (lx < -500 || lx > cw + 500) continue;
        ctx.beginPath();
        ctx.ellipse(lx, height + 18, 420, 210, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    });
    out.push(scene.add.image(nearOx + cx, top, key).setOrigin(0, 0).setScrollFactor(0.45, 0).setDepth(-49));
  }

  // Clouds (scroll factor 0.1).
  const cloudBase = BG_KEY(scene, 3, keySalt);
  const cloudLead = maxScroll * 0.1;
  const cloudTotalW = Math.ceil(width + cloudLead * 2 + 460);
  const cloudTexH = Math.ceil(height);
  const cloudOx = left - cloudLead - 160;
  for (let cx = 0; cx < cloudTotalW; cx += maxW) {
    const cw = Math.min(maxW, cloudTotalW - cx);
    const key = `${cloudBase}-${cx}`;
    keys.push(key);
    bakeTexture(scene, key, cw, cloudTexH, (ctx) => {
      ctx.fillStyle = colorToCSS(theme.cloud, theme.cloudAlpha);
      let seed = 3;
      for (let x = cloudOx; x < left + width + cloudLead + 300; x += theme.cloudSpacing) {
        const lx = x - cloudOx - cx;
        const y = 70 + ((seed = (seed * 7 + 5) % 11) / 11) * 110;
        if (lx < -250 || lx > cw + 250) { continue; }
        ctx.beginPath();
        ctx.ellipse(lx, y, 150, 34, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.ellipse(lx + 50, y - 12, 100, 30, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    });
    out.push(scene.add.image(cloudOx + cx, top, key).setOrigin(0, 0).setScrollFactor(0.1, 0).setDepth(-40));
  }

  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
    clearBakedTextures(scene, keys);
  });

  return out;
}

/**
 * Creates a single drifting cloud TileSprite for Low graphics so the scene
 * is not fully frozen. Returns the TileSprite (caller keeps a reference and
 * destroys it on scene shutdown).
 */
export function createDriftingCloud(
  scene: Phaser.Scene,
  view: ScreenView,
  theme: Theme,
): Phaser.GameObjects.TileSprite | null {
  const backdrop = theme.backdrop;
  if (!backdrop || !backdrop.clouds) return null;
  if (!scene.textures.exists(backdrop.clouds.texture)) return null;
  const source = scene.textures.get(backdrop.clouds.texture).getSourceImage();
  const period = source.width;
  const scale = view.height / source.height;
  const drawH = source.height * scale;

  const clouds = scene.add
    .tileSprite(view.x, view.y, view.width, drawH, backdrop.clouds.texture)
    .setOrigin(0, 0)
    .setTileScale(scale, scale)
    .setScrollFactor(0)
    .setDepth(-40);

  const stripSpeed = (20 * source.height) / 720 / 1000;
  let drift = 0;
  const tick = (_time: number, delta: number): void => {
    drift = (drift + stripSpeed * Math.min(delta, 50)) % period;
    clouds.tilePositionX = drift === 0 ? 0 : period - drift;
  };
  scene.events.on(Phaser.Scenes.Events.UPDATE, tick);
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
    scene.events.off(Phaser.Scenes.Events.UPDATE, tick);
  });
  clouds.once(Phaser.GameObjects.Events.DESTROY, () => {
    scene.events.off(Phaser.Scenes.Events.UPDATE, tick);
  });

  return clouds;
}
