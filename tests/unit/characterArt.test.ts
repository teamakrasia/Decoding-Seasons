import { describe, expect, it } from 'vitest';
import { SHEETS, renderSheet } from '@/art/sheets';

/** Canvas stand-in: every drawing call is accepted and ignored. */
const context = new Proxy({}, { get: () => () => undefined, set: () => true });

describe('character art sheets', () => {
  it('fit inside small-device texture limits', () => {
    Object.assign(globalThis, { Path2D: class {} });
    for (const sheet of SHEETS) {
      const make = (width: number, height: number) => ({ width, height, getContext: () => context }) as unknown as HTMLCanvasElement;
      const { canvas, total, at } = renderSheet(sheet, make);
      expect(canvas.width, sheet.key).toBeLessThanOrEqual(2048);
      expect(canvas.height, sheet.key).toBeLessThanOrEqual(2048);
      const last = at(total - 1);
      expect(last.x + sheet.size).toBeLessThanOrEqual(canvas.width);
      expect(last.y + sheet.size).toBeLessThanOrEqual(canvas.height);
    }
  });
});
