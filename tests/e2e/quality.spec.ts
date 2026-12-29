import { expect, test, type Page } from '@playwright/test';

/* eslint-disable @typescript-eslint/no-explicit-any */

function collectErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(`pageerror: ${error.message}`));
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(`console: ${message.text()}`);
  });
  return errors;
}

test.describe('mobile low graphics profile', () => {
  test.use({
    viewport: { width: 844, height: 390 },
    hasTouch: true,
    isMobile: true,
  });

  test('defaults touch devices to low and skips expensive effects', async ({ page }) => {
    const errors = collectErrors(page);
    await page.goto('/');
    await page.waitForFunction(() => Boolean((window as any).__DECODING_SEASONS__?.isBooted));
    await expect
      .poll(() => page.evaluate(() => (window as any).__DECODING_SEASONS__.scene.isActive('Title')), {
        timeout: 15_000,
        intervals: [200],
      })
      .toBe(true);

    await page.evaluate(() => {
      const game = (window as any).__DECODING_SEASONS__;
      game.scene.getScene('Title').scene.start('Game', { levelId: '1-1', skipHint: true });
    });
    await page.waitForFunction(
      () => {
        const game = (window as any).__DECODING_SEASONS__;
        const scene = game.scene.getScene('Game');
        return game.scene.isActive('Game') && scene?.levelDef?.id === '1-1' && scene?.player;
      },
      null,
      { timeout: 10_000 },
    );

    const state = await page.evaluate(() => {
      const game = (window as any).__DECODING_SEASONS__;
      const scene = game.scene.getScene('Game');
      const background: Array<{ type?: string }> = scene.background ?? [];
      return {
        cameraPipelines: scene.cameras.main.postPipelines?.length ?? 0,
        ambienceEmitters: scene.ambience?.emitters?.length ?? -1,
        backgroundCount: background.length,
        // Low graphics bakes scenery into static Images; any live Graphics,
        // Text or TileSprite is expensive per-frame work that should be gone.
        backgroundLiveObjects: background.filter((o) => o.type !== 'Image').length,
      };
    });

    expect(state.cameraPipelines).toBe(0);
    expect(state.ambienceEmitters).toBe(0);
    // High builds >100 live scenery objects; Low bakes rich scenery into
    // chunked static images (one chunk per ~2048 px of parallax span) plus a
    // few sky layers, so the count scales with level width but stays static.
    expect(state.backgroundCount).toBeGreaterThan(0);
    expect(state.backgroundCount).toBeLessThanOrEqual(64);
    expect(state.backgroundLiveObjects).toBe(0);
    expect(errors, errors.join('\n')).toEqual([]);
  });
});
