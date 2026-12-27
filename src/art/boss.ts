import { TAU, wave, path, oval, type C } from './draw';
import type { Sheet } from './sheets';

const PINK = '#ff2e88', RED = '#ff4d5e';
function box(c: C, x: number, y: number, w: number, h: number, r: number, fill: string) {
  c.fillStyle = fill; c.beginPath(); c.roundRect(x, y, w, h, r); c.fill();
}
function label(c: C, s: string, x: number, y: number, size: number, col: string) {
  c.fillStyle = col; c.font = `bold ${size}px monospace`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(s, x, y);
}
type Face = 'angry' | 'charge' | 'dizzy' | 'hurt';
interface Pose { face: Face; t: number; walk?: number; raise?: number; dmg?: number; rage?: boolean; air?: number }

/** Origin = feet. Window spans y -68..-14, hitbox top is -56. */
function boss(c: C, { face, t, walk = 0, raise = 0, dmg = 0, rage = false, air = 0 }: Pose) {
  const bob = face === 'dizzy' ? 4 : 2 * wave(t);
  // cable legs with plug feet
  [-26, -9, 9, 26].forEach((x, i) => {
    const s = walk * 7 * wave(t, i / 4), up = walk * Math.max(0, 6 * wave(t, i / 4 + 0.25)) + air * 10; // air > 0 tucked, < 0 trailing
    path(c, `M${x * 0.7} -20Q${x * 1.3 + s} -14 ${x * 1.2 + s} ${-4 - up}`, undefined, '#2a1d4a', 6);
    box(c, x * 1.2 + s - 6, -6 - up, 12, 6, 3, '#6b4fb3');
  });
  c.save(); c.translate(0, bob);
  if (face === 'dizzy') c.rotate(0.07 * wave(t));
  // bracket hands { }
  for (const k of [-1, 1]) {
    const y = -40 - raise * 22 + 3 * wave(t, k * 0.25);
    path(c, `M${k * 40} -38Q${k * 46} ${y} ${k * 47} ${y}`, undefined, '#2a1d4a', 4);
    label(c, k < 0 ? '{' : '}', k * 50, y, 30, rage ? RED : '#b9a4ff');
  }
  box(c, -40, -68, 80, 54, 10, rage ? '#8c3566' : '#5b4694');
  box(c, -40, -68, 80, 13, 6, rage ? '#b04a78' : '#7b63bd');
  ['#ff5f57', '#febc2e', '#28c840'].forEach((col, i) => oval(c, -32 + i * 9, -61.5, 3, 3, col));
  path(c, 'M-37 -52V-22', undefined, '#9d86e0', 2);
  box(c, -34, -52, 68, 34, 6, '#160f2e');
  c.globalAlpha = 0.15; for (let y = -50; y < -20; y += 4) box(c, -33, y + ((t * 4) % 4), 66, 1, 0, '#b9a4ff'); c.globalAlpha = 1;
  if (face === 'dizzy') {
    label(c, '×   ×', 0, -40, 17, '#ffd166'); label(c, 'REBOOTING' + '.'.repeat(1 + Math.floor(t * 3) % 3), 0, -25, 8, '#ffd166');
  } else {
    const col = face === 'charge' ? '#fff' : face === 'hurt' ? '#fff' : RED;
    if (face === 'hurt') label(c, '>   <', 0, -40, 17, col);
    else for (const k of [-1, 1]) path(c, `M${k * 24} -47L${k * 6} -40L${k * 8} -34Q${k * 18} -32 ${k * 23} -38Z`, col);
    if (face === 'charge') { oval(c, 0, -26, 5 + 6 * t, 3 + 5 * t, PINK); oval(c, 0, -26, 2 + 3 * t, 1 + 2 * t, '#fff'); }
    else path(c, 'M-16 -25l5 -4l5 5l6 -6l6 6l5 -5l5 4', undefined, col, 2);
  }
  // cracks grow as HP drops
  ['M30 -52l-8 8l5 5l-9 7', 'M-34 -30l10 3l2 7l9 2', 'M-6 -68l5 12l-7 6', 'M34 -20l-12 -3l-3 -8', 'M-34 -48l9 6l-4 7'].slice(0, dmg)
    .forEach((d) => path(c, d, undefined, '#ffd9ec', 1.5));
  // warning-triangle crown
  if (face !== 'dizzy') { path(c, `M0 ${-86 - 2 * wave(t, 0.5)}l11 18h-22Z`, '#ffd166'); label(c, '!', 0, -74, 11, '#160f2e'); }
  else for (let i = 0; i < 3; i++) label(c, '✦', 24 * Math.cos((t + i / 3) * TAU), -76 + 6 * Math.sin((t + i / 3) * TAU), 13, '#ffd166');
  c.restore();
  for (let i = 0; i < (rage ? 9 : 4); i++) {
    const p = (t + i * 0.37) % 1; c.globalAlpha = 1 - p; box(c, (i % 2 ? 1 : -1) * (42 + (i % 4) * 4), -20 - 50 * p - (i % 3) * 8, 5, 5, 0, PINK);
  }
  c.globalAlpha = 1;
}

export const bossSheet: Sheet = {
  key: 'foe-boss', size: 128, footY: 92, scale: 1, faces: 'left',
  anims: { idle: [8, 8, -1], walk: [8, 12, -1], warn: [4, 16, 0], throw: [5, 18, 0], stunned: [8, 10, -1], hurt: [4, 12, 0], rage: [8, 16, -1], jump: [4, 16, 0], rise: [4, 10, -1], fall: [4, 10, -1], land: [5, 18, 0], death: [14, 7, 0] },
  draw(c, a, t) {
    if (a === 'idle') boss(c, { face: 'angry', t });
    else if (a === 'walk') boss(c, { face: 'angry', t, walk: 1 });
    else if (a === 'warn') boss(c, { face: 'charge', t, raise: t });
    else if (a === 'throw') { c.save(); c.scale(1 + 0.1 * (1 - t), 1 - 0.1 * (1 - t)); boss(c, { face: 'charge', t: 1 - t, raise: 1 - t }); c.restore(); }
    else if (a === 'stunned') boss(c, { face: 'dizzy', t, dmg: 1 });
    else if (a === 'hurt') { c.save(); c.translate(5 * wave(t * 2), 0); boss(c, { face: 'hurt', t, dmg: 3 }); c.restore(); }
    else if (a === 'rage') boss(c, { face: 'angry', t, walk: 1, dmg: 5, rage: true });
    else if (a === 'jump') { c.save(); c.scale(1 + 0.16 * t, 1 - 0.2 * t); boss(c, { face: 'charge', t: 0.1 }); c.restore(); }
    else if (a === 'rise') { c.save(); c.scale(0.94, 1.04); boss(c, { face: 'angry', t, air: -1 + 0.15 * wave(t) });
      for (const x of [-30, 0, 30]) path(c, `M${x} ${12 + 8 * wave(t, x / 90)}v14`, undefined, PINK, 3); c.restore(); }
    else if (a === 'fall') boss(c, { face: 'angry', t, air: 1, raise: 0.8 + 0.2 * wave(t) });
    else if (a === 'land') { const k = 1 - t; c.save(); c.scale(1 + 0.24 * k, 1 - 0.26 * k); boss(c, { face: 'angry', t }); c.restore();
      c.globalAlpha = k; for (const s of [-1, 1]) for (let i = 0; i < 3; i++) oval(c, s * (34 + 24 * t + i * 5), -4 - i * 4 * t, 6 - i, 4 - i, '#fff'); c.globalAlpha = 1; }
    else {
      c.save(); c.globalAlpha = 1 - Math.max(0, t - 0.7) * 3; c.translate(4 * wave(t * 9) * (1 - t), 0); c.scale(1 + 0.3 * t, 1 - 0.75 * t * t);
      boss(c, { face: 'hurt', t: t % 1, dmg: 5 }); c.restore();
      for (let i = 0; i < 14; i++) { c.globalAlpha = 1 - t; box(c, Math.cos(i * 2.4) * 58 * t - 3, -38 + Math.sin(i * 2.4) * 48 * t, 7, 7, 1, i % 2 ? PINK : '#b9a4ff'); }
      c.globalAlpha = 1;
    }
  },
};

function glyph(word: 'null' | 'NaN', col: string): Sheet {
  return {
    key: `shot-${word.toLowerCase()}`, size: 48, footY: 24, scale: 1, faces: 'left',
    anims: { fly: [6, 14, -1], hit: [5, 20, 0] },
    draw(c, a, t) {
      if (a === 'hit') { c.globalAlpha = 1 - t; for (let i = 0; i < 8; i++) box(c, Math.cos(i * TAU / 8) * 20 * t - 2, Math.sin(i * TAU / 8) * 20 * t - 2, 5, 5, 1, col); c.globalAlpha = 1; return; }
      c.globalAlpha = 0.25 + 0.1 * wave(t); oval(c, 0, 0, 21, 15, col); c.globalAlpha = 1;
      box(c, -17, -10 + wave(t), 34, 20, 7, '#160f2e'); label(c, word, 0, 1 + wave(t), 13, col);
      for (let i = 0; i < 3; i++) box(c, 15 + i * 3, -8 + ((i * 7 + t * 16) % 16), 3, 3, 0, col);
    },
  };
}
export const bossShots: Sheet[] = [glyph('null', RED), glyph('NaN', '#ffd166')];
