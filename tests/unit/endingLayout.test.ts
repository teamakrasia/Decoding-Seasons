import { describe, expect, it } from 'vitest';
import { endingLineup } from '@/ui/endingLayout';

describe('ending line-up', () => {
  it.each([[568, 320], [844, 390], [1280, 720]])('fits %ix%i', (w, h) => {
    const actors = endingLineup(w, h);
    expect(actors).toHaveLength(6);
    actors.forEach((a, i) => {
      expect(a.x - a.width / 2).toBeGreaterThanOrEqual(0);
      expect(a.x + a.width / 2).toBeLessThanOrEqual(w);
      expect(a.y).toBeLessThan(h - 176);
      if (i) {
        expect(a.x - a.width / 2).toBeGreaterThanOrEqual(
          actors[i - 1]!.x + actors[i - 1]!.width / 2 - 0.01,
        );
      }
    });
  });
});
