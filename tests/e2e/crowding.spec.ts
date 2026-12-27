import { expect, test } from '@playwright/test';

/* eslint-disable @typescript-eslint/no-explicit-any */
test('ground enemies meeting head-on turn around instead of sticking', async ({ page }) => {
  await page.goto('/');
  await expect.poll(() => page.evaluate(() => (window as any).__DECODING_SEASONS__?.scene.isActive('Title'))).toBe(true);
  await page.evaluate(() => {
    (window as any).__DECODING_SEASONS__.scene.getScene('Title').scene.start('Game', { levelId: '1-1', skipHint: true });
  });
  await expect.poll(() => page.evaluate(() => (window as any).__DECODING_SEASONS__.scene.isActive('Game'))).toBe(true);

  // Put two walkers-or-chasers on the flat spawn pad, exactly on top of each other.
  await page.evaluate(() => {
    const scene = (window as any).__DECODING_SEASONS__.scene.getScene('Game');
    const [a, b] = scene.groups.enemies.getChildren();
    const x = scene.player.x + 260;
    for (const enemy of [a, b]) enemy.body.reset(x, scene.player.y);
  });

  await expect
    .poll(
      () =>
        page.evaluate(() => {
          const [a, b] = (window as any).__DECODING_SEASONS__.scene.getScene('Game').groups.enemies.getChildren();
          return Math.abs(a.x - b.x);
        }),
      // Headless software rendering runs the game clock slowly.
      { timeout: 15_000, intervals: [200] },
    )
    .toBeGreaterThanOrEqual(24);
});
