/** Pure Canvas2D character art. Origin (0,0) = feet centre. No Phaser imports. */
export type C = CanvasRenderingContext2D;
export const TAU = Math.PI * 2;
export const wave = (t: number, p = 0) => Math.sin((t + p) * TAU);
export function path(c: C, d: string, fill?: string, stroke?: string, w = 2) {
  const p = new Path2D(d);
  if (fill) { c.fillStyle = fill; c.fill(p); }
  if (stroke) { c.strokeStyle = stroke; c.lineWidth = w; c.lineCap = 'round'; c.stroke(p); }
}
export function oval(c: C, x: number, y: number, rx: number, ry: number, fill: string) {
  c.fillStyle = fill; c.beginPath(); c.ellipse(x, y, Math.max(0.1, rx), Math.max(0.1, ry), 0, 0, TAU); c.fill();
}
export function eyes(c: C, x: number, y: number, col = '#fff3b0', gap = 6, open = 1) {
  for (const k of [-gap, gap]) { oval(c, x + k, y, 4, 5 * open, col); if (open > 0.5) oval(c, x + k + 1, y - 2, 1.4, 1.4, '#fff'); }
}
/** Squash/stretch and lean around the feet. */
export function pose(c: C, sx: number, sy: number, rot: number, lift: number, fn: () => void) {
  c.save(); c.translate(0, -lift); c.rotate(rot); c.scale(sx, sy); fn(); c.restore();
}
export function glitch(c: C, t: number) {
  [[32, -62, 8], [44, -46, 5], [-46, -40, 6]].forEach(([x, y, s], i) => {
    c.fillStyle = '#ff2e88'; c.globalAlpha = 0.4 + 0.6 * Math.abs(wave(t, i / 3));
    c.fillRect(x + 4 * wave(t * 2, i / 3), y, s, s);
  });
  c.globalAlpha = 1;
}
