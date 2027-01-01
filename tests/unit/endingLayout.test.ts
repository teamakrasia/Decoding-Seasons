import { describe, expect, it } from 'vitest';
import { endingLineup } from '@/ui/endingLayout';

/** Mirrors groundHeight() from menuTheme.ts: the grass platform the party stands on. */
const grassLine = (h: number): number => h - Math.min(96, Math.max(44, h * 0.085));

describe('ending line-up', () => {
  it.each([[568, 320], [844, 390], [1280, 720]])('fits %ix%i', (w, h) => {
    const actors = endingLineup(w, h);
    expect(actors).toHaveLength(6);
    actors.forEach((a, i) => {
      expect(a.x - a.width / 2).toBeGreaterThanOrEqual(0);
      expect(a.x + a.width / 2).toBeLessThanOrEqual(w);
      // Feet stand on the grass platform, not floating or below the bottom edge.
      expect(a.y).toBeCloseTo(grassLine(h) + 2, 5);
      expect(a.y).toBeLessThan(h);
      if (i) {
        expect(a.x - a.width / 2).toBeGreaterThanOrEqual(
          actors[i - 1]!.x + actors[i - 1]!.width / 2 - 0.01,
        );
      }
    });
  });
});
