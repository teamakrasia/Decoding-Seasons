import { type C, TAU, wave, path, oval, eyes, pose, glitch } from './draw';
import { bossSheet, bossShots } from './boss';

export type AnimDef = [frames: number, fps: number, repeat: number];
export interface Sheet {
  key: string; size: number; footY: number; scale: number; faces: 'left' | 'right';
  anims: Record<string, AnimDef>;
  /** t runs 0..1 across the animation. */
  draw(c: C, anim: string, t: number): void;
}
interface Look { body: string; dark: string; lite: string; trim: string }

/* ---------- hooded figure: hero and keepers ---------- */
function figure(c: C, k: Look, o: { open?: number; sway?: number; legs?: [number, number, number, number]; scarf?: number } = {}) {
  const [ax, ay, bx, by] = o.legs ?? [-12, 0, 12, 0];
  if (o.scarf !== undefined) {
    const w = 9 * wave(o.scarf), v = 7 * wave(o.scarf, 0.3);
    path(c, `M-12 -44Q-36 ${-36 + w} -66 ${-46 + v}L-56 -40L-64 ${-30 + v}Q-36 ${-20 + w} -8 -34Z`, '#25d6f2');
  }
  for (const [x, y] of [[ax, ay], [bx, by]]) {
    path(c, `M${x / 2} -16L${x} ${y - 5}`, undefined, '#2a1d3a', 8); oval(c, x + 2, y - 4, 10, 5, '#2a1d3a');
  }
  const s = o.sway ?? 0;
  path(c, `M-30 -10Q-28 -62 0 -92Q28 -62 30 -10Q${s} ${0 + s / 3} -30 -10Z`, k.body);
  path(c, `M0 -92Q28 -62 30 -10L8 -6Q18 -50 0 -92Z`, k.dark);
  path(c, 'M-22 -56Q-16 -76 -2 -88', undefined, k.lite, 3);
  c.setLineDash([4, 4]); path(c, 'M-25 -13Q0 -5 25 -13', undefined, k.lite, 2); c.setLineDash([]);
  oval(c, 0, -58, 19, 17, k.lite); oval(c, 0, -57, 16, 14, '#151a3a'); eyes(c, 2, -58, '#fff3b0', 6, o.open ?? 1);
  path(c, 'M-21 -42Q0 -32 21 -42L18 -35Q0 -25 -18 -35Z', k.trim); oval(c, 0, -34, 4, 4, '#ffd34d');
  path(c, 'M-20 -28L20 -18', undefined, '#6b4a2b', 4); path(c, 'M10 -24h15v13h-15Z', '#8a5a30');
}
const HERO: Look = { body: '#35358a', dark: '#22225c', lite: '#6f6fd0', trim: '#25d6f2' };
const blink = (t: number) => (t > 0.84 && t < 0.92 ? 0.15 : 1);

const hero: Sheet = {
  key: 'hero-v2', size: 64, footY: 46, scale: 0.33, faces: 'right',
  anims: {
    idle: [8, 6, -1], run: [10, 16, -1], jump: [3, 14, 0], fall: [3, 10, -1], land: [4, 20, 0],
    air: [8, 24, 0], stomp: [4, 20, 0], hurt: [3, 10, 0], death: [6, 10, 0],
    wallslide: [4, 12, -1], climb: [6, 10, -1], walljump: [3, 18, 0], dash: [4, 22, 0], grapple: [4, 10, -1],
    attack1: [4, 22, 0], attack2: [4, 22, 0], attack3: [5, 24, 0], attackUp: [4, 20, 0], attackDown: [4, 20, 0],
  },
  draw(c, a, t) {
    if (a === 'idle') pose(c, 1 + 0.02 * wave(t), 1 - 0.03 * wave(t), 0, 0, () => figure(c, HERO, { scarf: t, open: blink(t) }));
    else if (a === 'run') {
      const l = (p: number): [number, number] => [18 * wave(t, p), -Math.max(0, 11 * wave(t, p + 0.25))];
      pose(c, 1, 1 - 0.04 * Math.abs(wave(t)), 0.14, 5 * Math.abs(wave(t)), () => figure(c, HERO, { scarf: t * 2, sway: -10 * wave(t), legs: [...l(0), ...l(0.5)] }));
    } else if (a === 'jump') pose(c, 0.9 - 0.02 * t, 1.12, 0.06, 0, () => figure(c, HERO, { scarf: t, sway: -8, legs: [-8, -4, 10, -14] }));
    else if (a === 'fall') pose(c, 0.95, 1.06, -0.05, 0, () => figure(c, HERO, { scarf: t * 2, sway: 10, legs: [-16, -6, 14, -2] }));
    else if (a === 'land') { const k = 1 - t; pose(c, 1 + 0.25 * k, 1 - 0.28 * k, 0, 0, () => figure(c, HERO, { scarf: t, legs: [-18, 0, 18, 0] })); }
    else if (a === 'air') { c.save(); c.translate(0, -46); c.rotate(t * TAU); c.translate(0, 46); pose(c, 0.92, 0.92, 0, 4, () => figure(c, HERO, { scarf: t * 2, legs: [-8, -14, 8, -14] })); c.restore(); }
    else if (a === 'stomp') pose(c, 1.2 - 0.2 * t, 0.8 + 0.2 * t, 0, 0, () => figure(c, HERO, { scarf: t, legs: [-16, -8, 16, -8] }));
    else if (a === 'hurt') pose(c, 1, 0.96, -0.3 + 0.1 * t, 4, () => figure(c, HERO, { scarf: t * 2, open: 0.2 }));
    // ---- advanced movement poses -------------------------------------------
    else if (a === 'wallslide') {
      const k = wave(t * 2);
      for (let i = 0; i < 3; i++) {
        const p = (t + i / 3) % 1;
        c.globalAlpha = 1 - p;
        oval(c, 42 + 4 * p, -24 - 30 * p, 2.5, 2.5, '#c9fbff');
      }
      c.globalAlpha = 1;
      pose(c, 1.04, 0.92 + 0.02 * k, 0.16, 3, () => {
        figure(c, HERO, { scarf: t * 2, sway: 12, legs: [-8, -8 - 3 * k, 12, -14] });
        path(c, 'M24 -58L42 -46M-24 -42L-38 -28', undefined, HERO.body, 7);
        oval(c, 42, -46, 5, 5, HERO.lite);
      });
    } else if (a === 'climb') {
      const up = wave(t);
      pose(c, 0.96, 1, 0.03 * wave(t), 0, () => {
        figure(c, HERO, { scarf: t * 2, sway: 4 * wave(t), legs: [-8, -8 - 6 * up, 8, -8 + 6 * up] });
        path(c, `M-20 -58L-30 ${-82 + 8 * up}M20 -58L30 ${-82 - 8 * up}`, undefined, HERO.body, 7);
        oval(c, -30, -82 + 8 * up, 5, 5, HERO.lite);
        oval(c, 30, -82 - 8 * up, 5, 5, HERO.lite);
      });
    } else if (a === 'walljump') {
      for (let i = 0; i < 3; i++) {
        c.globalAlpha = (1 - t) * 0.8;
        path(c, `M-32 -44L${-58 - 10 * t - i * 6} ${-34 - i * 12}`, undefined, '#c9fbff', 3);
      }
      c.globalAlpha = 1;
      pose(c, 0.94, 1.08, -0.2 - 0.15 * t, 4, () => figure(c, HERO, { scarf: t * 2, sway: -14, legs: [-14, -16 - 6 * t, 8, -10] }));
    } else if (a === 'dash') {
      for (let i = 0; i < 4; i++) {
        c.globalAlpha = (1 - t) * (0.7 - i * 0.12);
        path(c, `M${-24 - i * 6} ${-58 + i * 12}L${-92 - i * 8} ${-58 + i * 12}`, undefined, i % 2 ? '#25d6f2' : '#c9fbff', 4 - i * 0.5);
      }
      c.globalAlpha = 1;
      pose(c, 1.28 - 0.1 * t, 0.78 + 0.06 * t, 0.42, 8, () => figure(c, HERO, { scarf: t * 2, sway: -16, legs: [-20, -4, -6, -10] }));
    } else if (a === 'grapple') {
      const swing = Math.sin(t * TAU) * 0.12;
      pose(c, 0.96, 1.04, -0.1 + swing, 6, () => {
        figure(c, HERO, { scarf: t * 2, sway: 8, legs: [-12, -8, 6, -12] });
        path(c, 'M18 -58L34 -84', undefined, HERO.body, 7);
        oval(c, 35, -86, 5, 5, HERO.lite);
      });
    }
    // ---- melee attacks ------------------------------------------------------
    else if (a === 'attack1') {
      c.globalAlpha = 1 - t * 0.75;
      path(c, `M18 -72Q${78 + 10 * t} -62 82 -22Q54 -42 18 -42Z`, '#25d6f2');
      c.globalAlpha = 1 - t * 0.5;
      path(c, `M22 -66Q${74 + 8 * t} -58 76 -28`, undefined, '#e8fdff', 5);
      c.globalAlpha = 1;
      pose(c, 1.06 + 0.06 * Math.sin(t * Math.PI), 0.94, 0.14, 2, () => {
        figure(c, HERO, { scarf: t * 2, sway: -12, legs: [-16, -2, 14, -2] });
        path(c, 'M22 -56L66 -44', undefined, HERO.lite, 8);
        path(c, 'M22 -56L66 -44', undefined, '#e8fdff', 3);
      });
    } else if (a === 'attack2') {
      c.globalAlpha = 1 - t * 0.7;
      path(c, 'M34 -12Q88 -24 78 -80Q56 -44 24 -42Z', '#25d6f2');
      c.globalAlpha = 1 - t * 0.45;
      path(c, 'M88 -28Q80 -60 70 -72', undefined, '#e8fdff', 5);
      c.globalAlpha = 1;
      pose(c, 0.98, 1.06, -0.18, 4, () => {
        figure(c, HERO, { scarf: t * 2, sway: -10, legs: [-12, -4, 12, -10] });
        path(c, 'M22 -50L64 -72', undefined, HERO.lite, 8);
        path(c, 'M22 -50L64 -72', undefined, '#e8fdff', 3);
      });
    } else if (a === 'attack3') {
      c.globalAlpha = 1 - t * 0.65;
      path(c, 'M-34 -64Q10 -112 82 -76Q38 -62 22 -26Z', '#25d6f2');
      c.globalAlpha = 1 - t * 0.4;
      path(c, 'M-24 -70Q16 -100 72 -78', undefined, '#e8fdff', 5);
      c.globalAlpha = 1;
      pose(c, 1.1, 0.92, -0.45 + 0.9 * t, 3, () => {
        figure(c, HERO, { scarf: t * 2, sway: -14, legs: [-18, -4, 14, -8] });
        path(c, 'M20 -56L72 -40', undefined, HERO.lite, 8);
        path(c, 'M20 -56L72 -40', undefined, '#e8fdff', 3);
      });
    } else if (a === 'attackUp') {
      c.globalAlpha = 1 - t * 0.7;
      path(c, 'M-24 -84Q6 -138 38 -86Q8 -98 -12 -60Z', '#c9fbff');
      c.globalAlpha = 1 - t * 0.4;
      path(c, 'M-14 -94Q6 -124 26 -96', undefined, '#ffffff', 4);
      c.globalAlpha = 1;
      pose(c, 0.94, 1.1, -0.08, 5, () => {
        figure(c, HERO, { scarf: t * 2, sway: -6, legs: [-10, -8, 10, -8] });
        path(c, 'M4 -64L16 -114', undefined, HERO.lite, 8);
        path(c, 'M4 -64L16 -114', undefined, '#e8fdff', 3);
      });
    } else if (a === 'attackDown') {
      const dip = Math.sin(t * Math.PI);
      c.globalAlpha = 1 - t * 0.7;
      path(c, 'M-18 8Q22 -8 50 -38Q32 -2 -6 18Z', '#c9fbff');
      c.globalAlpha = 1 - t * 0.4;
      path(c, 'M40 -32Q24 -8 2 10', undefined, '#ffffff', 4);
      c.globalAlpha = 1;
      pose(c, 1.02, 0.94 + 0.06 * dip, 0.1, 2, () => {
        figure(c, HERO, { scarf: t * 2, sway: 10, legs: [-14, -2, 14, -14] });
        path(c, 'M18 -48L34 6', undefined, HERO.lite, 8);
        path(c, 'M18 -48L34 6', undefined, '#e8fdff', 3);
      });
    } else { c.globalAlpha = 1 - t * 0.8; pose(c, 1 - 0.4 * t, 1 - 0.4 * t, -t * TAU * 0.6, 20 * wave(t / 2), () => figure(c, HERO, { open: 0.15 })); }
  },
};

/* ---------- season keepers ---------- */
function keeper(season: string, k: Look, lamp: string, hat: (c: C) => void): Sheet {
  return {
    key: `keeper-${season}`, size: 64, footY: 48, scale: 0.3, faces: 'right',
    anims: { idle: [8, 6, -1], talk: [6, 10, -1], wave: [8, 12, 0] },
    draw(c, a, t) {
      const talk = a === 'talk', w = a === 'wave' ? wave(t * 2) : 0;
      pose(c, 1, 1 - (talk ? 0.06 * Math.abs(wave(t)) : 0.025 * wave(t)), talk ? 0.04 * wave(t) : 0, a === 'wave' ? 4 * Math.abs(w) : 0, () => {
        figure(c, k, { open: blink(t) }); hat(c);
        pose(c, 1, 1, 0.25 * w, 0, () => {
          path(c, 'M36 -75V0', undefined, '#6b4a2b', 5);
          c.globalAlpha = 0.25 + 0.15 * wave(t); oval(c, 36, -72, 18, 18, lamp); c.globalAlpha = 1; oval(c, 36, -72, 8, 8, lamp);
        });
      });
      for (let i = 0; i < 4; i++) { const p = (t + i / 4) % 1; c.globalAlpha = 1 - p; oval(c, -42 + i * 24 - 8 * p, -104 + 60 * p, 3, 3, lamp); }
      c.globalAlpha = 1;
    },
  };
}
const keepers: Sheet[] = [
  keeper('collector', { body: '#8a5cd6', dark: '#62399f', lite: '#c9a8ff', trim: '#62399f' }, '#d9c2ff', (c) => { path(c, 'M-26 -84L-18 -108H18L26 -84Z', '#3d2a66'); oval(c, 0, -96, 5, 5, '#7dffb0'); }),
  keeper('spring', { body: '#f27fb2', dark: '#cc5a92', lite: '#ffc3dc', trim: '#cc5a92' }, '#fff0a8', (c) => { for (let i = 0; i < 5; i++) { oval(c, -14 + i * 7, -90 + (i % 2) * 4, 6, 6, '#fff'); oval(c, -14 + i * 7, -90 + (i % 2) * 4, 2, 2, '#ffd34d'); } }),
  keeper('summer', { body: '#ffb02e', dark: '#e08612', lite: '#ffd98a', trim: '#e08612' }, '#fff6c2', (c) => { path(c, 'M-40 -80Q0 -132 40 -80Z', '#f5d67a'); path(c, 'M-28 -91Q0 -103 28 -91', undefined, '#c0392b', 4); }),
  keeper('rainy', { body: '#2f9fd0', dark: '#1f789f', lite: '#86d4f2', trim: '#1f789f' }, '#b8f3ff', (c) => { path(c, 'M-32 -76Q2 -126 42 -82Q5 -93 -32 -76Z', '#54c46a'); path(c, 'M-24 -82Q4 -103 34 -86', undefined, '#2e8b4c', 2); }),
  keeper('autumn', { body: '#e2592f', dark: '#b63c1c', lite: '#ff9a6e', trim: '#b63c1c' }, '#ffd166', (c) => { path(c, 'M-27 -84Q0 -114 27 -87L0 -92Z', '#7a3b1d'); oval(c, 17, -98, 4, 4, '#ffd34d'); }),
  keeper('winter', { body: '#7d86d9', dark: '#5c63ad', lite: '#c3c9ff', trim: '#5c63ad' }, '#e8fbff', (c) => { path(c, 'M-20 -58Q0 -108 20 -58', undefined, '#fff', 10); }),
];

/* ---------- enemies (face LEFT) ---------- */
function enemy(name: string, scale: number, anims: Record<string, AnimDef>, body: (c: C, a: string, t: number) => void, marks = true): Sheet {
  return {
    key: `foe-${name}`, size: 64, footY: 48, scale, faces: 'left', anims,
    draw(c, a, t) {
      if (a === 'death') {
        pose(c, 1 + t, Math.max(0.1, 1 - t), 0, 0, () => { c.globalAlpha = 1 - t; body(c, 'idle', 0); });
        for (let i = 0; i < 8; i++) { c.fillStyle = '#ff2e88'; c.globalAlpha = 1 - t; c.fillRect(Math.cos(i * TAU / 8) * 50 * t, -28 + Math.sin(i * TAU / 8) * 38 * t, 7, 7); }
        c.globalAlpha = 1; return;
      }
      body(c, a, t); if (marks) glitch(c, t);
    },
  };
}
const bug = enemy('bug', 0.33, { idle: [4, 6, -1], walk: [8, 14, -1], attack: [6, 16, 0], death: [6, 18, 0] }, (c, a, t) => {
  const bite = a === 'attack' ? Math.sin(t * Math.PI) : 0;
  [-24, 0, 24].forEach((x, i) => path(c, `M${x} -14L${x - 6 + (a === 'walk' ? 8 * wave(t, i / 3) : 0)} ${-2 - (a === 'walk' ? Math.max(0, 5 * wave(t, i / 3 + 0.25)) : 0)}`, undefined, '#2a1247', 6));
  pose(c, 1 + 0.12 * bite, 1, -0.12 * bite, a === 'walk' ? 2 * Math.abs(wave(t)) : 0, () => {
    path(c, 'M-38 -10Q-36 -60 4 -55Q40 -46 38 -10Z', '#6b2fa8'); path(c, 'M4 -54Q14 -32 10 -10', undefined, '#3d1a66', 3); path(c, 'M-4 -48Q22 -44 30 -24', undefined, '#a56be0', 3);
    path(c, `M-30 -42q-10 ${-26 + 6 * wave(t)} -22 -22M-16 -50q0 -24 ${-10 + 4 * wave(t, 0.5)} -28`, undefined, '#2a1247', 3);
    path(c, `M-38 -20l${-12 - 6 * bite} ${-4 * bite}l10 2M-36 -12l${-12 - 6 * bite} ${6 * bite}l11 -3`, undefined, '#2a1247', 4);
    eyes(c, -18, -30, bite > 0.3 ? '#ff2e88' : '#fff3b0', 8);
  });
});
const exception = enemy('exception', 0.35, { idle: [6, 8, -1], warn: [4, 14, 0], hop: [6, 12, 0], land: [4, 18, 0], death: [6, 18, 0] }, (c, a, t) => {
  let sx = 1 + 0.03 * wave(t), sy = 1 - 0.04 * wave(t);
  if (a === 'warn') { sx = 1 + 0.25 * t; sy = 1 - 0.3 * t; }
  if (a === 'hop') { sx = 0.85 + 0.1 * t; sy = 1.2 - 0.15 * t; }
  if (a === 'land') { sx = 1.3 - 0.3 * t; sy = 0.7 + 0.3 * t; path(c, `M${-40 - 24 * t} -2h16M${24 + 24 * t} -2h16`, undefined, '#fff', 3); }
  pose(c, sx, sy, 0, 0, () => {
    const d = a === 'hop' ? 6 : 0;
    path(c, `M-28 0L-48 ${-22 + d * 3}L-16 -20ZM28 0L48 ${-22 + d * 3}L16 -20Z`, '#c77700');
    oval(c, 0, -30, 31, 26, '#ffc61a'); oval(c, 0, -18, 19, 12, '#ffe58a'); path(c, 'M-20 -50L-13 -76L-2 -56L11 -76L19 -50Z', a === 'warn' && t > 0.4 ? '#ff2e88' : '#c77700');
    for (const [x, y] of [[-21, -26], [22, -22], [19, -40]]) oval(c, x, y, 3.5, 3.5, '#e89a00');
    eyes(c, -2, -35, '#2a1247', 10, blink(t)); path(c, 'M-10 -22l5 4l5 -4l5 4', undefined, '#2a1247', 2);
  });
});
const logger = enemy('logger', 0.35, { idle: [6, 8, -1], walk: [8, 10, -1], warn: [6, 15, 0], shoot: [5, 16, 0], death: [6, 18, 0] }, (c, a, t) => {
  const charge = a === 'warn' ? t : 0, kick = a === 'shoot' ? 1 - t : 0, step = a === 'walk' ? wave(t) : 0;
  path(c, `M0 0Q-20 -20 0 -40`, undefined, '#135f4a', 10);
  path(c, `M-6 -8q-32 ${-20 + 10 * step} -38 2q20 12 38 -2M-4 -14q30 ${-20 - 10 * step} 40 0q-20 12 -40 0`, '#2fae6a');
  pose(c, 1 - 0.1 * kick, 1 + 0.08 * kick, -0.14 * charge + 0.24 * kick + 0.05 * wave(t), 0, () => {
    oval(c, 0, -54, 28, 28, '#12a3a0'); path(c, 'M-12 -78q18 -6 32 12', undefined, '#5fe0d8', 4); path(c, 'M-8 -80q4 -22 22 -20q-4 18 -22 20Z', '#2fae6a');
    oval(c, -24, -50, 13 + 4 * charge, 13 + 4 * charge, '#0b4f57'); oval(c, -24, -50, 4 + 9 * charge, 4 + 9 * charge, '#ff2e88');
    eyes(c, 6, -62, charge > 0.5 ? '#ff2e88' : '#fff3b0');
    if (kick > 0.4) path(c, 'M-40 -50l-18 0M-38 -62l-13 -9M-38 -38l-13 9', undefined, '#fff', 3);
  });
});
const leak = enemy('leak', 0.37, { idle: [8, 8, -1], walk: [8, 10, -1], warn: [6, 20, 0], death: [6, 18, 0] }, (c, a, t) => {
  const swell = a === 'warn' ? t : 0;
  oval(c, 8, -3, 44 + 6 * wave(t), 7, '#9b35d6');
  pose(c, 1 + 0.1 * wave(t) + 0.2 * swell, 1 - 0.1 * wave(t) - 0.2 * swell, 0, 0, () => {
    path(c, 'M-32 -4Q-36 -40 -2 -68Q36 -40 30 -4Z', '#b449f0'); path(c, 'M-22 -28q2 -16 16 -27', undefined, '#e3b0ff', 5);
    [[12, -42, 5], [-18, -12, 3], [18, -14, 4]].forEach(([x, y, r], i) => oval(c, x, y - 8 * ((t + i / 3) % 1), r, r, '#d98cff'));
    eyes(c, -2, -28, '#23103a', 9, blink(t)); oval(c, -2, -16, 5, 4 + 3 * swell, '#23103a');
  });
  oval(c, 40, -34 + 30 * t, 5, 7, '#b449f0');
}, false);
const race = enemy('race', 0.44, { fly: [8, 20, -1], warn: [4, 16, 0], dive: [4, 16, -1], death: [6, 18, 0] }, (c, a, t) => {
  const moth = (x: number, p: number, alpha: number) => {
    c.save(); c.translate(x, 5 * wave(t, p)); c.globalAlpha = alpha; if (a === 'dive') c.rotate(-0.35);
    const f = a === 'dive' ? 0.6 : 0.55 + 0.45 * Math.abs(wave(t, p));
    c.save(); c.scale(f, 1);
    path(c, 'M0 -55Q-55 -98 -42 -44Q-32 -22 0 -44Q32 -22 42 -44Q55 -98 0 -55Z', a === 'warn' && t > 0.3 ? '#ff6a2e' : '#e8306f');
    for (const k of [-27, 27]) { oval(c, k, -60, 7, 7, '#ffd34d'); oval(c, k, -60, 3, 3, '#3a1030'); }
    c.restore(); oval(c, 0, -48, 11, 19, '#3a1030'); path(c, 'M-4 -65q-8 -16 -15 -13M4 -65q8 -16 15 -13', undefined, '#3a1030', 2); eyes(c, -1, -54, '#fff3b0', 5); c.restore();
  };
  moth(-6, 0, 1); c.globalAlpha = 1;
}, false);
const nul = enemy('null', 0.4, { ghost: [8, 6, -1], warn: [6, 15, -1], idle: [8, 8, -1], dash: [4, 18, -1], death: [6, 18, 0] }, (c, a, t) => {
  const d = 'M-24 -12Q-30 -78 0 -80Q30 -78 24 -12L8 -24L-6 -10Z';
  const flick = a === 'warn' && Math.floor(t * 6) % 2 === 0;
  pose(c, a === 'dash' ? 1.2 : 1, a === 'dash' ? 0.86 : 1, a === 'dash' ? -0.25 : 0, 4 + 4 * wave(t), () => {
    if (a === 'ghost' || flick) { c.setLineDash([6, 6]); c.lineDashOffset = -12 * t; path(c, d, undefined, '#2a1247', 3); c.setLineDash([]); return; }
    if (a === 'dash') for (const k of [1, 2]) { c.save(); c.translate(k * 18, 0); c.globalAlpha = 0.3 / k; path(c, d, '#ff2e88'); c.restore(); }
    path(c, d, '#201a45'); path(c, 'M6 -78l-7 13l8 8l-5 9', undefined, '#ff2e88', 2); oval(c, 0, -48, 17, 13, '#e9e6ff'); eyes(c, -2, -48, '#ff2e88', 7);
  });
}, false);

/* ---------- projectiles and hazards (origin = centre; puddle = floor) ---------- */
function fx(key: string, size: number, footY: number, anims: Record<string, AnimDef>, draw: Sheet['draw']): Sheet {
  return { key, size, footY, scale: 1, faces: 'left', anims, draw };
}
const orb = fx('shot-orb', 32, 16, { fly: [6, 18, -1], hit: [5, 20, 0] }, (c, a, t) => {
  if (a === 'hit') { c.globalAlpha = 1 - t; for (let i = 0; i < 6; i++) oval(c, Math.cos(i * TAU / 6) * 13 * t, Math.sin(i * TAU / 6) * 13 * t, 3, 3, '#ff2e88'); return; }
  for (let i = 3; i > 0; i--) { c.globalAlpha = 0.6 - i * 0.15; oval(c, i * 4, 2 * wave(t, i / 4), 5 - i, 5 - i, '#ff2e88'); }
  c.globalAlpha = 1; oval(c, 0, 0, 7, 7, '#ff2e88'); oval(c, -1, -1, 3.5, 3.5, '#fff');
});
const puddle = fx('hazard-puddle', 32, 30, { warn: [4, 14, 0], active: [6, 8, -1], fade: [5, 12, 0] }, (c, a, t) => {
  if (a === 'warn') { c.setLineDash([3, 3]); c.beginPath(); c.ellipse(0, -3, 4 + 10 * t, 3, 0, 0, TAU); c.strokeStyle = '#ff2e88'; c.stroke(); c.setLineDash([]); return; }
  c.globalAlpha = a === 'fade' ? 1 - t : 1; oval(c, 0, -3, 14, 4, '#9b35d6');
  for (let i = 0; i < 3; i++) { const p = (t + i / 3) % 1; oval(c, -8 + i * 8, -4 - 8 * p, 2.5 * (1 - p), 2.5 * (1 - p), '#e3b0ff'); }
});

export const SHEETS: Sheet[] = [hero, ...keepers, bug, exception, logger, leak, race, nul, orb, puddle, bossSheet, ...bossShots];

/** Sharper copies for the big menu and dialogue sprites: same drawing, `HD` times the pixels. */
export const HD = 3;
export const hdSheets: Sheet[] = SHEETS.filter((s) => s.key === 'hero-v2' || s.key === 'foe-bug' || s.key.startsWith('keeper-') || s.key === 'foe-boss').map(
  (s) => ({ ...s, key: `${s.key}-hd`, size: s.size * HD, footY: s.footY * HD, scale: s.scale * HD }),
);

/** Widest sheet we bake. Phones often cap textures at 4096 px. */
const MAX_SHEET_PX = 2048;

/** A grid, filled left to right. Frames are numbered in the order anims are declared. */
export function renderSheet(s: Sheet, make: (w: number, h: number) => HTMLCanvasElement) {
  const total = Object.values(s.anims).reduce((n, [f]) => n + f, 0);
  const cols = Math.floor(MAX_SHEET_PX / s.size);
  const canvas = make(Math.min(total, cols) * s.size, Math.ceil(total / cols) * s.size);
  const at = (i: number) => ({ x: (i % cols) * s.size, y: Math.floor(i / cols) * s.size });
  const c = canvas.getContext('2d')!;
  const ranges: Record<string, number[]> = {};
  let i = 0;
  for (const [name, [frames, , repeat]] of Object.entries(s.anims)) {
    ranges[name] = [];
    for (let f = 0; f < frames; f++, i++) {
      const { x, y } = at(i);
      c.save(); c.beginPath(); c.rect(x, y, s.size, s.size); c.clip();
      c.translate(x + s.size / 2, y + s.footY); c.scale(s.scale, s.scale);
      s.draw(c, name, repeat === -1 ? f / frames : f / Math.max(1, frames - 1));
      c.restore();
      ranges[name].push(i);
    }
  }
  return { canvas, ranges, total, at };
}
