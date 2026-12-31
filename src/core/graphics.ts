import Phaser from 'phaser';
import { resolveTheme } from '@/config/theme';
import { screenView, type ScreenView } from '@/core/viewport';
import { highGraphics } from '@/systems/quality';
import {
  createBakedScenery,
  createBakedMenuScenery,
} from '@/core/bakedScenery';
import type { Theme } from '@/types';

/* Seeded value noise; `p` makes it repeat so tiles stay seamless. */
let salt = 0;
const salts = new WeakMap<Phaser.Scene, number>();
const hash = (x: number, y: number) => {
  const n = Math.sin((x + salt) * 127.1 + y * 311.7) * 43758.5453;
  return n - Math.floor(n);
};
export function noise(x: number, y: number, p = 256): number {
  const xi = Math.floor(x), yi = Math.floor(y);
  const u = (x - xi) ** 2 * (3 - 2 * (x - xi)), v = (y - yi) ** 2 * (3 - 2 * (y - yi));
  const h = (a: number, b: number) => hash(((a % p) + p) % p, ((b % p) + p) % p);
  const top = h(xi, yi) * (1 - u) + h(xi + 1, yi) * u;
  const bottom = h(xi, yi + 1) * (1 - u) + h(xi + 1, yi + 1) * u;
  return top * (1 - v) + bottom * v;
}

/** Bakes normal lighting, roughness and AO into a canvas texture. Scales RGB evenly, so hue and saturation hold. */
export function bakeMaterial(scene: Phaser.Scene, key: string): void {
  const tex = scene.textures.get(key);
  if (!(tex instanceof Phaser.Textures.CanvasTexture)) return;
  const { width: w, height: h } = tex;
  const ctx = tex.getContext();
  const img = ctx.getImageData(0, 0, w, h);
  const d = img.data;
  const height = new Float32Array(w * h);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      height[y * w + x] = ((d[i]! + d[i + 1]! + d[i + 2]!) / 765) * 0.5 + noise(x / 4, y / 4, 8) * 0.5;
    }
  const at = (x: number, y: number) => height[((y + h) % h) * w + ((x + w) % w)]!;
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      if (!d[i + 3]) continue;
      const nx = at(x - 1, y) - at(x + 1, y), ny = at(x, y - 1) - at(x, y + 1);
      const light = -nx * 0.6 - ny * 0.8; // sun from upper left
      const rough = noise(x / 8, y / 8, 4);
      const around = (at(x - 2, y) + at(x + 2, y) + at(x, y - 2) + at(x, y + 2)) / 4;
      const ao = 1 - Math.max(0, around - at(x, y)) * 0.5;
      const k = (1 + light * (0.35 - rough * 0.2)) * ao;
      for (let c = 0; c < 3; c++) d[i + c] = d[i + c]! * k;
    }
  ctx.putImageData(img, 0, 0);
  tex.refresh();
}

/* Seasonal obstacle looks. Same 32px size, so hitboxes are unchanged. */
const SPIKES: Record<string, [string, string]> = {
  summer: ['#2f9e57', '#eaffb0'],
  rainy: ['#4a6cf0', '#c4f1ff'],
  autumn: ['#a8481f', '#ffc15e'],
  winter: ['#6fc8f5', '#ffffff'],
};

export const spikeKey = (theme?: string): string => (theme && theme in SPIKES ? `spike-${theme}` : 'spike');

/** Themes with their own one-way / moving platform skins. */
export const PLATFORM_SKIN_THEMES = [
  'spring',
  'summer',
  'rainy',
  'autumn',
  'winter',
  'dusk',
] as const;
export type PlatformSkinTheme = (typeof PLATFORM_SKIN_THEMES)[number];

/** Dusk keeps the carved stone slab already drawn in textures.ts. */
export function isPlatformSkinTheme(theme: unknown): theme is PlatformSkinTheme {
  return typeof theme === 'string' && (PLATFORM_SKIN_THEMES as readonly string[]).includes(theme);
}

export function onewaySkinKey(theme: PlatformSkinTheme): string {
  return theme === 'dusk' ? 'tile-stone-oneway' : `oneway-${theme}`;
}

export function platformSkinKey(theme: PlatformSkinTheme): string {
  return `platform-${theme}`;
}

interface PlankPalette {
  body: string;
  top: string;
  shade: string;
  seam: string;
  accent: string;
  support: string;
}

const PLANK_PALETTES: Record<PlatformSkinTheme, PlankPalette> = {
  spring: {
    body: '#b9783f',
    top: '#76c96a',
    shade: '#855126',
    seam: 'rgba(35, 70, 25, 0.35)',
    accent: '#ffb7d5',
    support: '#5d7a3a',
  },
  summer: {
    body: '#c7863b',
    top: '#ffd66b',
    shade: '#8c571f',
    seam: 'rgba(80, 40, 0, 0.32)',
    accent: '#fff0a8',
    support: '#a8672a',
  },
  rainy: {
    body: '#3e6177',
    top: '#8ecbe0',
    shade: '#264253',
    seam: 'rgba(0, 20, 35, 0.45)',
    accent: '#c4f1ff',
    support: '#1b3140',
  },
  autumn: {
    body: '#a9552c',
    top: '#f5a623',
    shade: '#733419',
    seam: 'rgba(50, 15, 0, 0.38)',
    accent: '#ffc15e',
    support: '#5e2a15',
  },
  winter: {
    body: '#7fb4d8',
    top: '#ffffff',
    shade: '#4f7fa3',
    seam: 'rgba(30, 60, 90, 0.35)',
    accent: '#dff4ff',
    support: '#5f90b5',
  },
  dusk: {
    body: '#514250',
    top: '#c28e9b',
    shade: '#342a3f',
    seam: 'rgba(20, 12, 28, 0.55)',
    accent: '#d2a3ae',
    support: '#271e34',
  },
};

/**
 * One-way jump plank for a theme. The walkable face starts at y=6 and ends at
 * y=14, exactly matching the 8px static strip built by `LevelManager`.
 */
function drawOnewaySkin(ctx: CanvasRenderingContext2D, theme: PlatformSkinTheme): void {
  const p = PLANK_PALETTES[theme];
  ctx.clearRect(0, 0, 32, 32);

  ctx.fillStyle = p.support;
  ctx.fillRect(6, 14, 3, 4);
  ctx.fillRect(23, 14, 3, 4);

  ctx.fillStyle = p.body;
  ctx.fillRect(0, 6, 32, 8);
  ctx.fillStyle = p.top;
  ctx.fillRect(0, 6, 32, 3);
  ctx.fillStyle = p.shade;
  ctx.fillRect(0, 12, 32, 2);
  ctx.fillStyle = p.seam;
  ctx.fillRect(0, 6, 1, 8);
  ctx.fillRect(31, 6, 1, 8);

  if (theme === 'spring') {
    // Moss tufts and a blossom bud on top.
    ctx.fillStyle = p.shade;
    ctx.fillRect(4, 8, 2, 2);
    ctx.fillRect(21, 8, 2, 2);
    ctx.fillStyle = p.accent;
    ctx.fillRect(11, 7, 2, 2);
    ctx.fillRect(26, 6, 2, 2);
  } else if (theme === 'summer') {
    // Sun-bleached rope lashings.
    ctx.fillStyle = p.seam;
    ctx.fillRect(5, 6, 2, 8);
    ctx.fillRect(25, 6, 2, 8);
    ctx.fillStyle = p.accent;
    ctx.fillRect(5, 8, 2, 1);
    ctx.fillRect(25, 8, 2, 1);
  } else if (theme === 'rainy') {
    // Wet highlight streak and beads.
    ctx.fillStyle = p.accent;
    ctx.fillRect(2, 9, 12, 1);
    ctx.fillRect(19, 10, 9, 1);
    ctx.fillStyle = p.top;
    ctx.fillRect(8, 13, 2, 2);
    ctx.fillRect(22, 13, 2, 2);
  } else if (theme === 'autumn') {
    // Fallen leaf resting on the plank.
    ctx.fillStyle = p.accent;
    ctx.beginPath();
    ctx.moveTo(17, 9);
    ctx.lineTo(23, 10);
    ctx.lineTo(19, 12);
    ctx.lineTo(15, 11);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = p.shade;
    ctx.fillRect(5, 7, 6, 1);
  } else if (theme === 'winter') {
    // Icicles hanging under the snow cap.
    ctx.fillStyle = p.accent;
    for (const x of [3, 10, 17, 25]) {
      ctx.beginPath();
      ctx.moveTo(x, 14);
      ctx.lineTo(x + 2, 14);
      ctx.lineTo(x + 1, 18);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = p.shade;
    ctx.fillRect(0, 11, 32, 1);
  } else {
    // Dusk: carved stone face with a centre mortar joint.
    ctx.fillStyle = PLANK_PALETTES.dusk.shade;
    ctx.fillRect(0, 15, 32, 2);
    ctx.fillStyle = '#805f76';
    ctx.fillRect(0, 9, 32, 2);
    ctx.fillStyle = '#342a3f';
    ctx.fillRect(15, 9, 2, 7);
    ctx.fillStyle = '#675261';
    ctx.fillRect(17, 11, 1, 4);
  }
}

/** Moving platform art per theme. Same 96x24 footprint; walkable face at y=2. */
function drawPlatformSkin(ctx: CanvasRenderingContext2D, theme: PlatformSkinTheme): void {
  const p = PLANK_PALETTES[theme];
  ctx.clearRect(0, 0, 96, 24);

  ctx.fillStyle = p.body;
  ctx.beginPath();
  ctx.moveTo(5, 2);
  ctx.arcTo(96, 2, 96, 20, 5);
  ctx.arcTo(96, 20, 0, 20, 5);
  ctx.arcTo(0, 20, 0, 2, 5);
  ctx.arcTo(0, 2, 96, 2, 5);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = p.top;
  ctx.fillRect(2, 3, 92, 5);
  ctx.fillStyle = p.shade;
  ctx.fillRect(2, 17, 92, 3);

  if (theme === 'dusk') {
    ctx.fillStyle = p.accent;
    ctx.fillRect(2, 3, 92, 1);
    ctx.fillStyle = p.shade;
    for (const x of [24, 48, 72]) ctx.fillRect(x, 4, 2, 13);
    ctx.fillStyle = '#675261';
    for (const x of [10, 36, 60, 84]) ctx.fillRect(x, 9, 4, 1);
  } else {
    // Shared fastening bolts; the trim differs per season.
    ctx.fillStyle = p.seam;
    for (const x of [10, 48, 86]) {
      ctx.beginPath();
      ctx.arc(x, 12, 2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  if (theme === 'spring') {
    // Hanging moss and a pink blossom.
    ctx.fillStyle = '#4f9e56';
    for (const x of [18, 30, 62, 78]) ctx.fillRect(x, 20, 4, 2 + (x % 3));
    ctx.fillStyle = p.accent;
    ctx.fillRect(40, 4, 4, 3);
    ctx.fillRect(52, 9, 3, 2);
  } else if (theme === 'summer') {
    // Rope wraps near both ends.
    ctx.fillStyle = p.accent;
    for (const x of [14, 15, 16, 78, 79, 80]) ctx.fillRect(x, 3, 1, 16);
    ctx.fillStyle = p.shade;
    ctx.fillRect(38, 4, 20, 1);
  } else if (theme === 'rainy') {
    // Rain sheen and droplets dripping off the edge.
    ctx.fillStyle = p.accent;
    ctx.fillRect(8, 9, 26, 1);
    ctx.fillRect(56, 10, 24, 1);
    ctx.fillStyle = p.top;
    for (const x of [22, 44, 70]) ctx.fillRect(x, 20, 2, 3);
  } else if (theme === 'autumn') {
    // Leaf scuffs and a bright amber trim.
    ctx.fillStyle = p.accent;
    for (const x of [20, 44, 70]) {
      ctx.beginPath();
      ctx.moveTo(x, 8);
      ctx.lineTo(x + 7, 10);
      ctx.lineTo(x + 2, 12);
      ctx.lineTo(x - 4, 10);
      ctx.closePath();
      ctx.fill();
    }
  } else if (theme === 'winter') {
    // Snow lounges on top and icicles hang below.
    ctx.fillStyle = p.top;
    for (const x of [8, 30, 56, 78]) ctx.fillRect(x, 1, 12, 4);
    ctx.fillStyle = p.accent;
    for (const x of [6, 20, 36, 52, 66, 82]) {
      ctx.beginPath();
      ctx.moveTo(x, 20);
      ctx.lineTo(x + 4, 20);
      ctx.lineTo(x + 2, 24);
      ctx.closePath();
      ctx.fill();
    }
  }
}

export function createObstacleSkins(scene: Phaser.Scene): void {
  for (const [season, [base, tip]] of Object.entries(SPIKES)) {
    const key = `spike-${season}`;
    if (scene.textures.exists(key)) continue;
    const tex = scene.textures.createCanvas(key, 32, 32)!;
    const ctx = tex.getContext();
    [2, 12, 22].forEach((x, i) => {
      const top = 14 + (i % 2) * 3;
      const g = ctx.createLinearGradient(0, top, 0, 32);
      g.addColorStop(0, tip);
      g.addColorStop(1, base);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(x, 32);
      ctx.lineTo(x + 4, top);
      ctx.lineTo(x + 8, 32);
      ctx.fill();
      // summer cactus arms, autumn thorn barbs
      if (season === 'summer') ctx.fillRect(x, 22 + i, 8, 2);
      if (season === 'autumn') ctx.fillRect(x + 5, 23, 4, 1);
    });
    tex.refresh();
  }

  for (const theme of PLATFORM_SKIN_THEMES) {
    if (theme !== 'dusk') {
      const onewayKey = onewaySkinKey(theme);
      if (!scene.textures.exists(onewayKey)) {
        const tex = scene.textures.createCanvas(onewayKey, 32, 32)!;
        drawOnewaySkin(tex.getContext(), theme);
        tex.refresh();
      }
    }
    const platformKey = platformSkinKey(theme);
    if (!scene.textures.exists(platformKey)) {
      const tex = scene.textures.createCanvas(platformKey, 96, 24)!;
      drawPlatformSkin(tex.getContext(), theme);
      tex.refresh();
    }
  }
}

const mix = (a: number, b: number, t: number): number =>
  [16, 8, 0].reduce((out, n) => out | (Math.round(((a >> n) & 255) * (1 - t) + ((b >> n) & 255) * t) << n), 0);

/**
 * Animates the scenery: anything added sways around its own origin (the foot of
 * a tree or stem). One update listener drives them all and skips what is off
 * screen. `run` is for other per-frame motion, such as wing beats.
 */
export function createSway(scene: Phaser.Scene, view: ScreenView) {
  type Prop = Phaser.GameObjects.Graphics | Phaser.GameObjects.Image;
  const props: Array<{ prop: Prop; angle: number; phase: number }> = [];
  const tasks: Array<(t: number) => void> = [];
  let t = 0;
  const update = (_time: number, delta: number): void => {
    t += Math.min(delta, 50) / 1000;
    // Autumn and boss wind gusts push the whole scene over.
    const gust = Math.sign((scene as { seasonSystem?: { windForce: number } }).seasonSystem?.windForce ?? 0);
    const scrollX = scene.cameras.main.scrollX;
    const leftBound = view.x - 120;
    const rightBound = view.x + view.width + 120;
    for (let i = 0; i < props.length; i++) {
      const p = props[i]!;
      const x = p.prop.x - scrollX * p.prop.scrollFactorX;
      const visible = x > leftBound && x < rightBound;
      if (p.prop.visible !== visible) p.prop.visible = visible;
      if (!visible) continue;
      // A slow breeze travelling across the land, plus a quicker flutter.
      const breeze = Math.sin(t * 1.6 - p.phase * 0.009) * 0.7 + Math.sin(t * 3.7 + p.phase) * 0.3;
      p.prop.angle = (breeze + gust * 1.5) * p.angle;
    }
    for (const task of tasks) task(t);
  };
  return {
    add(prop: Prop, angle: number, phase: number): void {
      props.push({ prop, angle, phase });
    },
    run(task: (t: number) => void): void {
      tasks.push(task);
    },
    /** `owner` is any backdrop object: destroying it stops the animation. */
    start(owner: Phaser.GameObjects.GameObject): void {
      const stop = (): void => {
        scene.events.off(Phaser.Scenes.Events.UPDATE, update);
        scene.events.off(Phaser.Scenes.Events.SHUTDOWN, stop);
      };
      scene.events.on(Phaser.Scenes.Events.UPDATE, update);
      scene.events.once(Phaser.Scenes.Events.SHUTDOWN, stop);
      owner.once(Phaser.GameObjects.Events.DESTROY, stop);
    },
  };
}

type Sway = ReturnType<typeof createSway>;

/** Alto-style depth: peaks, forests, cabins, mist, birds, glow. All behind tiles. */
export function createScenery(
  scene: Phaser.Scene,
  theme: Theme,
  widthPx: number,
  view: ScreenView = screenView(scene),
): Phaser.GameObjects.GameObject[] {
  if (!salts.has(scene)) {
    salts.set(scene, 1 + Math.floor(Math.random() * 10000));
    scene.events.once('shutdown', () => salts.delete(scene));
  }
  salt = salts.get(scene)!;
  const scroll = Math.max(0, widthPx - view.width);
  const bottom = view.y + view.height;
  const out: Phaser.GameObjects.GameObject[] = [];
  const season = theme.drawn ?? theme.backdrop?.texture.split('-').pop() ?? '';
  const high = highGraphics();
  const sway = createSway(scene, view);
  const step = high ? 12 : 24;
  const layer = (i: number, factor: number, base: number, amp: number, wave: number, trees: number) => {
    const depth = -49 + i * 2;
    const color = mix(theme.sky, mix(theme.hillNear, 0x14102a, i * 0.1), 0.35 + i * 0.16);
    const g = scene.add.graphics().setScrollFactor(factor, 0).setDepth(depth);
    const ridge = (x: number) => {
      const n = noise(x / wave, i * 9) * 0.75 + noise(x / (wave / 4), i * 5) * 0.25;
      return bottom - view.height * (base + amp * (i ? n : n * n * 1.6));
    };
    const end = view.x + view.width + scroll * factor + 60;
    for (let x = view.x - 60; x < end; x += step) {
      g.fillStyle(color).fillPoints([{ x, y: ridge(x) }, { x: x + step + 1, y: ridge(x + step) }, { x: x + step + 1, y: bottom }, { x, y: bottom }] as Phaser.Math.Vector2[], true);
    }
    // surface as actually drawn, so props sit on it
    const start = view.x - 60;
    const surface: Ridge = (x) => {
      const x0 = start + Math.floor((x - start) / step) * step;
      return ridge(x0) + ((ridge(x0 + step) - ridge(x0)) * (x - x0)) / step;
    };
    if (season === 'winter') {
      const line = bottom - view.height * (base + amp * 0.55);
      const thick = (x: number) => (i ? 4 : 4 + Math.max(0, line - ridge(x)) * (0.45 + noise(x / 45, 3) * 0.3));
      g.fillStyle(mix(color, 0xffffff, 0.6));
      for (let x = start; x < end; x += step)
        g.fillPoints([{ x, y: ridge(x) }, { x: x + step, y: ridge(x + step) }, { x: x + step, y: ridge(x + step) + thick(x + step) }, { x, y: ridge(x) + thick(x) }] as Phaser.Math.Vector2[], true);
    }
    // Low keeps only the silhouettes: no per-tree objects, props or swaying.
    if (high && trees)
      for (let x = view.x - 40; x < end; x += trees) {
        const r = hash(x, i);
        if (noise(x / 130, i + 3) < 0.35) continue;
        const px = x + r * trees, y = ridge(px) + 5, h = (14 + r * 30) * (0.6 + i * 0.25);
        const tree = scene.add.graphics({ x: px, y }).setScrollFactor(factor, 0).setDepth(depth + 0.1);
        tree.fillStyle(color);
        if (hash(i, x) < 0.75) {
          for (let t = 0; t < 3; t++)
            tree.fillTriangle(-h * (0.34 - t * 0.07), -h * t * 0.3, 0, -h * (0.6 + t * 0.3), h * (0.34 - t * 0.07), -h * t * 0.3);
        } else {
          tree.fillRect(-1, -h * 0.6, 3, h * 0.6);
          tree.fillCircle(0, -h * 0.75, h * 0.3).fillCircle(-h * 0.18, -h * 0.6, h * 0.22);
        }
        sway.add(tree, 2.5, px);
        out.push(tree);
      }
    // cabins with lit windows on the middle ridges
    if (i === 2 || i === 3) {
      const cabins = scene.add.graphics().setScrollFactor(factor, 0).setDepth(depth + 0.2);
      out.push(cabins);
      for (let x = view.x + 200; x < end; x += 520) {
        const y = ridge(x) + 8, s = 12 + i * 4;
        cabins.fillStyle(color).fillRect(x, y - s, s * 1.6, s).fillTriangle(x - 4, y - s, x + s * 0.8, y - s * 1.8, x + s * 1.6 + 4, y - s);
        cabins.fillStyle(0xffd27a).fillRect(x + s * 0.3, y - s * 0.7, 4, 5).fillRect(x + s, y - s * 0.7, 4, 5);
      }
    }
    if (high) decorate(g, season, i, surface, view.x - hash(i, 99) * 300, end, out, sway);
    // mist at the foot of each layer separates the depths
    const mist = scene.add.graphics().setScrollFactor(factor, 0).setDepth(depth + 0.6);
    mist.fillGradientStyle(theme.sky, theme.sky, theme.sky, theme.sky, 0, 0, 0.45, 0.45);
    mist.fillRect(view.x - 60, bottom - view.height * base, end - view.x + 60, view.height * base);
    out.push(g, mist);
  };
  // Both Low and High bake the 5-layer ridges, trees, cabins, flowers and mist
  // into chunked canvas textures so even High stays smooth on laptops and phones.
  const windmillHubs: Array<{ x: number; y: number }> = [];
  const baked = createBakedScenery(scene, theme, widthPx, view, high, windmillHubs);
  if (!high) {
    salt = 0;
    return baked;
  }
  out.push(...baked);

  // High-graphics animated foreground foliage: bake tiny reusable sprite textures
  // ONCE per season, then spawn lightweight Image sprites (1-2 batched WebGL draw
  // calls instead of hundreds of per-frame Graphics objects).
  const css = (c: number) => `#${(c & 0xffffff).toString(16).padStart(6, '0')}`;
  const ensureTex = (key: string, w: number, h: number, draw: (ctx: CanvasRenderingContext2D) => void) => {
    if (scene.textures.exists(key)) return;
    const tex = scene.textures.createCanvas(key, w, h);
    if (!tex) return;
    draw(tex.getContext());
    tex.refresh();
  };

  const leafPalettes: Record<string, number[]> = {
    spring: [0xff9ec4, 0xffc4dc, 0xf57fb0],
    summer: [0x3fae5a, 0x6fcf5f, 0x2f8f55],
    autumn: [0xe8622c, 0xf5a623, 0xc23b32],
  };
  const leaves = leafPalettes[season];
  const treeKey = `__sway-tree-${season}`;
  ensureTex(treeKey, 56, 72, (ctx) => {
    if (leaves) {
      ctx.fillStyle = '#4a2f35';
      ctx.fillRect(25, 34, 6, 38);
      for (const [cx, cy, r, ci] of [
        [28, 22, 16, 0],
        [16, 30, 12, 1],
        [40, 30, 12, 2],
        [24, 16, 10, 1],
      ] as const) {
        ctx.fillStyle = css(leaves[ci]!);
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      const trunkColor = mix(theme.sky, mix(theme.hillNear, 0x14102a, 0.4), 0.72);
      ctx.fillStyle = css(trunkColor);
      for (let t = 0; t < 3; t++) {
        ctx.beginPath();
        ctx.moveTo(28 - (20 - t * 4), 68 - t * 18);
        ctx.lineTo(28, 32 - t * 16);
        ctx.lineTo(28 + (20 - t * 4), 68 - t * 18);
        ctx.closePath();
        ctx.fill();
      }
    }
  });

  const tuftKey = `__sway-tuft-${season}`;
  ensureTex(tuftKey, 24, 28, (ctx) => {
    const blade = season === 'winter' ? 0xcde4f2 : season === 'autumn' ? 0xd98a2b : 0x3f9455;
    ctx.strokeStyle = css(blade);
    ctx.lineWidth = 2.5;
    ctx.lineCap = 'round';
    for (const [dx, dy] of [[-7, 10], [-2, 4], [3, 6], [7, 11]] as const) {
      ctx.beginPath();
      ctx.moveTo(12, 27);
      ctx.quadraticCurveTo(12 + dx * 0.4, 16, 12 + dx, dy);
      ctx.stroke();
    }
    if (season === 'spring' || season === 'summer') {
      const petal = season === 'spring' ? '#ff9ec4' : '#ffe066';
      ctx.fillStyle = petal;
      ctx.beginPath();
      ctx.arc(14, 7, 3.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fff8d6';
      ctx.beginPath();
      ctx.arc(14, 7, 1.3, 0, Math.PI * 2);
      ctx.fill();
    }
  });

  const spawnSwayLayer = (
    idx: number,
    factor: number,
    base: number,
    amp: number,
    wave: number,
    spacing: number,
    key: string,
    maxAngle: number,
    depthOffset: number,
    scaleBase: number,
  ) => {
    const start = Math.min(view.x, view.x - view.x * factor) - 120;
    const end = view.x + view.width + scroll * factor + Math.abs(view.x) + 120;
    const depth = -49 + idx * 2 + depthOffset;
    const ridge = (x: number) => {
      const n = noise(x / wave, idx * 9) * 0.75 + noise(x / (wave / 4), idx * 5) * 0.25;
      return bottom - view.height * (base + amp * n);
    };
    for (let x = start; x < end; x += spacing) {
      const r = hash(x, idx + 17);
      if (r < 0.32) continue;
      const px = x + r * spacing * 0.7;
      const py = ridge(px) + 6;
      const img = scene.add
        .image(px, py, key)
        .setOrigin(0.5, 1)
        .setScale(scaleBase * (0.78 + r * 0.44))
        .setScrollFactor(factor, 0)
        .setDepth(depth);
      sway.add(img, maxAngle, px);
      out.push(img);
    }
  };

  // Animated swaying trees on layer 3 and grass/blossom tufts on layer 4.
  spawnSwayLayer(3, 0.42, 0.11, 0.12, 150, 128, treeKey, 3.2, 0.35, 0.85);
  spawnSwayLayer(4, 0.6, 0.02, 0.09, 120, 64, tuftKey, 6.0, 0.4, 0.95);

  // Spinning windmill blades on Spring & Rainy using exact hub coords from bakedScenery.
  if (windmillHubs.length > 0) {
    const bladeKey = '__windmill-blades';
    ensureTex(bladeKey, 88, 88, (ctx) => {
      ctx.strokeStyle = '#f4ecd8';
      ctx.lineWidth = 5;
      ctx.beginPath();
      for (let k = 0; k < 4; k++) {
        ctx.moveTo(44, 44);
        ctx.lineTo(44 + Math.cos(k * 1.57) * 38, 44 + Math.sin(k * 1.57) * 38);
      }
      ctx.stroke();
      ctx.fillStyle = '#5a4a72';
      ctx.beginPath();
      ctx.arc(44, 44, 4, 0, Math.PI * 2);
      ctx.fill();
    });
    for (const hub of windmillHubs) {
      const blades = scene.add
        .image(hub.x, hub.y, bladeKey)
        .setScrollFactor(0.28, 0)
        .setDepth(-49 + 2 * 2 + 0.7);
      scene.tweens.add({
        targets: blades,
        angle: 360,
        duration: season === 'rainy' ? 2500 : 6000,
        repeat: -1,
      });
      blades.once('destroy', () => scene.tweens.killTweensOf(blades));
      out.push(blades);
    }
  }

  // Lightweight High-graphics living accents on top of the baked layers.
  const glow = (x: number, y: number, r: number, color: number, depth: number) => {
    const g = scene.add.graphics({ x, y }).setScrollFactor(0).setDepth(depth).setBlendMode(Phaser.BlendModes.ADD);
    for (let k = 4; k > 0; k--) g.fillStyle(color, 0.05).fillCircle(0, 0, (r * k) / 4);
    out.push(g);
    return g;
  };
  if (theme.sun.visible) glow(view.x + view.width * 0.8, view.y + view.height * 0.16, 120, theme.sun.color, -50);
  const drift = (target: Phaser.GameObjects.Graphics, dx: number, dy: number, duration: number) => {
    scene.tweens.add({ targets: target, x: target.x + dx, y: target.y + dy, duration, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    target.once('destroy', () => scene.tweens.killTweensOf(target));
  };
  // Pre-drawn static V birds animated via scaleY wingbeat (no per-frame clear/retriangulation).
  for (let n = 0; n < 6; n++) {
    const b = scene.add.graphics({ x: view.x + view.width * (0.1 + hash(0, 6) * 0.6 + n * 0.05), y: view.y + view.height * (0.2 + hash(n, 5) * 0.1) });
    b.setScrollFactor(0).setDepth(-42);
    b.lineStyle(2, 0x241c38, 0.8);
    b.beginPath().moveTo(-6, -4).lineTo(-3, -2).lineTo(0, 0).lineTo(3, -2).lineTo(6, -4).strokePath();
    sway.run((t: number) => {
      const gliding = (t * 0.25 + n * 0.31) % 1 > 0.8;
      b.scaleY = gliding ? 0.35 : 0.25 + 0.9 * Math.sin(t * (9 + (n % 3)) + n * 1.7);
    });
    drift(b, 180, 14, 14000 + n * 300);
    out.push(b);
  }
  out.push(...skyLife(scene, season, view));
  sway.start(out[0]!);
  salt = 0;
  return out;
}

/** Soft angled shadows cast on solid ground only; they fade with height. */
export function attachShadows(
  scene: Phaser.Scene,
  targets: () => Phaser.GameObjects.GameObject[],
  solids: Phaser.Physics.Arcade.StaticGroup,
): void {
  if (!highGraphics()) return;
  const g = scene.add.graphics().setDepth(4);
  const draw = () => {
    g.clear();
    for (const target of targets()) {
      const body = target.body as Phaser.Physics.Arcade.Body | null;
      if (!target.active || !body) continue;
      const x = body.center.x + 6;
      const hits = scene.physics
        .overlapRect(x - 1, body.bottom - 2, 2, 162, false, true)
        .filter((b) => solids.contains(b.gameObject!));
      if (!hits.length) continue;
      const ground = Math.min(...hits.map((b) => b.y));
      const fade = 1 - Math.max(0, ground - body.bottom) / 160;
      for (let i = 0; i < 3; i++)
        g.fillStyle(0x10081c, 0.1 * fade).fillEllipse(x, ground + 2, body.width * (1.5 - i * 0.3), 9 - i * 2);
    }
  };
  scene.events.on('postupdate', draw);
  scene.events.once('shutdown', () => scene.events.off('postupdate', draw));
}

type G = Phaser.GameObjects.Graphics;
type Ridge = (x: number) => number;

/** Seasonal props standing on the middle ridges (layers 1-3). */
function decorate(g: G, season: string, i: number, ridge: Ridge, from: number, end: number, out: Phaser.GameObjects.GameObject[], sway: Sway): void {
  if (i < 1 || i > 3) return;
  const add = (x: number, y: number, depth: number) => {
    const prop = g.scene.add.graphics({ x, y }).setScrollFactor(g.scrollFactorX, 0).setDepth(depth);
    out.push(prop);
    return prop;
  };
  const s = 0.5 + i * 0.25;
  const dot = (color: number, x: number, y: number, r: number) => g.fillStyle(color).fillCircle(x, y, r);

  // canopy trees: blossom in spring, fire colours in autumn
  const canopy: Record<string, number[]> = { spring: [0xff9ec4, 0xffc4dc, 0xf57fb0], summer: [0x3fae5a, 0x6fcf5f, 0x2f8f55], autumn: [0xe8622c, 0xf5a623, 0xc23b32] };
  const leaves = canopy[season];
  if (leaves)
    for (let x = from + i * 40; x < end; x += 150) {
      const y = ridge(x) + 6, h = (30 + hash(x, i) * 22) * s;
      // trunk and branches stay planted; the crown sways on top of them
      const trunk = add(x, y, g.depth + 0.3);
      trunk.fillStyle(0x4a2f35).fillRect(-2, -h, 5, h);
      trunk.lineStyle(2, 0x4a2f35).lineBetween(0, -h * 0.6, -h * 0.22, -h * 0.95).lineBetween(1, -h * 0.72, h * 0.24, -h * 1.02);
      trunk.fillStyle(0x6b4750).fillRect(-1, -h * 0.85, 1, h * 0.7);
      const crown = add(x, y, g.depth + 0.31);
      for (let k = 0; k < 7; k++) {
        const cx = (hash(x, k) - 0.5) * h, cy = -h - (hash(k, x) - 0.3) * h * 0.6;
        const color = leaves[k % 3]!;
        crown.fillStyle(color).fillCircle(cx, cy, h * 0.25);
        crown.fillStyle(mix(color, 0xffffff, 0.3)).fillCircle(cx - h * 0.07, cy - h * 0.08, h * 0.09);
        crown.fillStyle(mix(color, 0x4a2f35, 0.22));
        for (let j = 0; j < 3; j++)
          crown.fillRect(cx + (hash(k + j, x) - 0.5) * h * 0.3, cy + hash(x, k + j) * h * 0.14, 2, 2);
      }
      sway.add(crown, 2.2, x);
    }

  for (let x = from + 60; x < end; x += 34) {
    const r = hash(x, i + 20), y = ridge(x) + 6;
    if (season === 'summer' && hash(x, 77) > 0.25) continue;
    if (season === 'spring' || season === 'summer') {
      const h = (8 + r * 8) * s;
      const stem = add(x, y, g.depth + 0.4);
      stem.lineStyle(2, 0x2f7d46).lineBetween(0, 0, 0, -h);
      stem.fillStyle(0x3f9455).fillEllipse(-3 * s, -h * 0.4, 6 * s, 3 * s).fillEllipse(3 * s, -h * 0.55, 6 * s, 3 * s);
      const sunflower = season === 'summer' && r > 0.5;
      const color = sunflower ? 0xffd23f : [0xff6fa5, 0xffffff, 0xffe066][Math.floor(r * 3)]!;
      const size = (sunflower ? 3 : 2.1) * s;
      const petals = sunflower ? 8 : 5;
      stem.fillStyle(color);
      for (let k = 0; k < petals; k++) {
        const a = (k / petals) * Math.PI * 2;
        stem.fillCircle(Math.cos(a) * size, -h + Math.sin(a) * size, size * 0.8);
      }
      stem.fillStyle(sunflower ? 0x6b3f1d : color === 0xffe066 ? 0xd9822b : 0xffd34d).fillCircle(0, -h, size * 0.75);
      sway.add(stem, 9, x * 2.3);
    } else if (season === 'autumn' && r > 0.6) {
      g.fillStyle(0xf2761e).fillEllipse(x, y - 5 * s, 15 * s, 11 * s);
      g.fillStyle(0x3f6b2a).fillRect(x - 1, y - 13 * s, 3, 4 * s);
    } else if (season === 'winter' && i === 3 && r > 0.86) {
      g.fillStyle(0xe8f2fa).fillEllipse(x, y + 1, 30 * s, 9 * s);
      dot(0xffffff, x, y - 6 * s, 8 * s);
      dot(0xffffff, x, y - 17 * s, 5.5 * s);
      g.fillStyle(0xf28c28).fillTriangle(x, y - 18 * s, x + 9 * s, y - 16 * s, x, y - 15 * s);
      g.fillStyle(0xd93a4a).fillRect(x - 5 * s, y - 13 * s, 10 * s, 3);
    } else if (season === 'rainy') {
      const tuft = add(x, y, g.depth + 0.4);
      tuft.lineStyle(2, 0x1f4d52);
      for (let k = -1; k < 2; k++) tuft.lineBetween(0, 0, k * 5, -(10 + r * 14) * s);
      sway.add(tuft, 11, x * 2.3);
      if (r > 0.9) g.fillStyle(0x8fd0ff, 0.5).fillEllipse(x, y + 3, 46 * s, 6);
    }
  }

  // one landmark per stretch: windmill (spring, rainy), lamp posts (rainy, winter)
  const marks = add(0, 0, g.depth + 0.5);
  if (i === 2)
    for (let x = from + 420; x < end; x += 760) {
      const y = ridge(x) + 6;
      if (season === 'spring' || season === 'rainy') {
        marks.fillStyle(0x5a4a72).fillTriangle(x - 16, y, x, y - 80, x + 16, y);
        const blades = g.scene.add.graphics({ x, y: y - 76 }).setScrollFactor(g.scrollFactorX, 0).setDepth(g.depth + 0.7);
        blades.lineStyle(5, 0xf4ecd8);
        for (let k = 0; k < 4; k++) blades.lineBetween(0, 0, Math.cos(k * 1.57) * 38, Math.sin(k * 1.57) * 38);
        g.scene.tweens.add({ targets: blades, angle: 360, duration: season === 'rainy' ? 2500 : 6000, repeat: -1 });
        blades.once('destroy', () => blades.scene.tweens.killTweensOf(blades));
        out.push(blades);
      }
      if (season === 'rainy' || season === 'winter') {
        const foot = ridge(x + 92) + 10;
        marks.fillStyle(mix(0x221c36, 0xffffff, season === 'winter' ? 0.8 : 0.1)).fillEllipse(x + 92, foot, 26, 8);
        marks.fillStyle(0x221c36).fillRect(x + 90, y - 46, 4, foot - y + 46);
        marks.fillStyle(0xffd27a, 0.25).fillCircle(x + 92, y - 48, 18);
        marks.fillStyle(0xffd27a).fillCircle(x + 92, y - 48, 5);
      }
    }
}

/** Seasonal sky and drifting life, pinned to the camera. */
function skyLife(scene: Phaser.Scene, season: string, view: ScreenView): G[] {
  const out: G[] = [];
  const add = (x: number, y: number, depth: number) => {
    const g = scene.add.graphics({ x, y }).setScrollFactor(0).setDepth(depth);
    g.once('destroy', () => scene.tweens.killTweensOf(g));
    out.push(g);
    return g;
  };
  const px = (f: number) => view.x + view.width * f;
  const py = (f: number) => view.y + view.height * f;
  const tween = (g: G, props: object, duration: number, yoyo = false) =>
    scene.tweens.add({ targets: g, ...props, duration, yoyo, repeat: -1 });

  if (season === 'winter') {
    // aurora ribbons
    [0x5dffc0, 0x6fd8ff, 0xb48cff].forEach((color, k) => {
      const g = add(view.x, py(0.08 + k * 0.05), -51);
      for (let x = 0; x < view.width; x += 14)
        g.fillStyle(color, 0.14).fillRect(x, Math.sin(x / 110 + k * 2) * 24, 14, 50 + noise(x / 60, k) * 50);
      tween(g, { alpha: 0.35 }, 3000 + k * 900, true);
    });
  }
  if (season === 'rainy') {
    const bolt = add(px(0.1 + hash(5, 43) * 0.7), py(0.05), -50).lineStyle(3, 0xeaf4ff);
    bolt.beginPath().moveTo(0, 0).lineTo(-16, 50).lineTo(2, 54).lineTo(-22, 118).strokePath();
    bolt.setAlpha(0);
    tween(bolt, { alpha: { from: 0, to: 1 }, repeatDelay: 6000 }, 90, true);
  }
  if (season === 'summer')
    [0xff5d5d, 0x4db8ff].forEach((color, k) => {
      const g = add(px(0.1 + k * 0.4 + hash(k, 41) * 0.3), py(0.15 + hash(k, 42) * 0.2), -47);
      g.fillStyle(color).fillCircle(0, 0, 22 - k * 6);
      g.fillStyle(0xffffff, 0.7).fillEllipse(0, 0, 14 - k * 4, 44 - k * 12);
      g.fillStyle(0x6b3f1d).fillRect(-5, 30 - k * 7, 10, 7);
      g.lineStyle(1, 0x6b3f1d).lineBetween(-12 + k * 4, 16 - k * 4, -5, 30 - k * 7).lineBetween(12 - k * 4, 16 - k * 4, 5, 30 - k * 7);
      tween(g, { y: g.y - 22, x: g.x + 40 }, 6000 + k * 1500, true);
    });

  // falling petals / leaves / flakes, or fluttering butterflies
  const falling: Record<string, number[]> = { spring: [0xffb7d5, 0xffffff], autumn: [0xf5a623, 0xd9482b], winter: [0xffffff, 0xdff2ff] };
  const colors = falling[season] ?? (season === 'summer' ? [0xffd23f, 0xff8a3d] : undefined);
  if (!colors) return out;
  const flutter = season === 'summer';
  for (let n = 0; n < (flutter ? 6 : 24); n++) {
    const g = add(px(hash(n, 31)), flutter ? py(0.5 + hash(n, 32) * 0.25) : view.y - 10, -41);
    g.fillStyle(colors[n % 2]!, 0.85);
    if (flutter) g.fillEllipse(-3, 0, 6, 8).fillEllipse(3, 0, 6, 8);
    else g.fillEllipse(0, 0, season === 'winter' ? 4 : 7, 4);
    if (flutter) {
      tween(g, { x: g.x + 50, y: g.y - 30 }, 2200 + n * 200, true);
      tween(g, { scaleX: 0.3 }, 140, true);
    } else
      scene.tweens.add({ targets: g, x: g.x - 90, y: py(1), angle: 360, duration: 7000 + hash(n, 33) * 6000, delay: hash(n, 34) * 7000, repeat: -1 });
  }
  return out;
}

/** Spring scenery for the menus, packed between their sky and ground layers. */
export function createMenuScenery(scene: Phaser.Scene, w: number, h: number): void {
  if (highGraphics()) {
    const view = { x: 0, y: 0, width: w, height: h } as ScreenView;
    for (const object of createScenery(scene, resolveTheme('spring'), w, view)) {
      const layer = object as Phaser.GameObjects.Graphics;
      layer.setDepth(3 + (layer.depth + 51) / 100);
    }
  } else {
    // Low: baked static scenery, no sway or per-object animation.
    createBakedMenuScenery(scene, w, h);
  }
}