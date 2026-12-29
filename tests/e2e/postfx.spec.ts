import { expect, test, type Page } from '@playwright/test';

/* eslint-disable @typescript-eslint/no-explicit-any */

async function softFilmCounts(page: Page): Promise<{ instances: number; cameraPipelines: number }> {
  return page.evaluate(() => {
    const game = (window as any).__DECODING_SEASONS__;
    const pipelineManager = game.renderer?.pipelines;
    const scene = game.scene.getScene('Game');
    return {
      instances:
        pipelineManager?.postPipelineInstances?.filter((p: any) => p.name === 'SoftFilm').length ??
        0,
      cameraPipelines:
        scene?.cameras?.main?.postPipelines?.filter((p: any) => p.name === 'SoftFilm').length ?? 0,
    };
  });
}

test('SoftFilm pipeline is released on scene shutdown and not duplicated across restarts', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(`pageerror: ${error.message}`));

  await page.goto('/');
  await page.waitForFunction(() => Boolean((window as any).__DECODING_SEASONS__?.isBooted));
  await expect
    .poll(() => page.evaluate(() => (window as any).__DECODING_SEASONS__.scene.isActive('Title')), {
      timeout: 15_000,
      intervals: [200],
    })
    .toBe(true);

  const webgl = await page.evaluate(() =>
    Boolean((window as any).__DECODING_SEASONS__.renderer?.pipelines),
  );
  test.skip(!webgl, 'SoftFilm only runs on the WebGL renderer');

  expect(await softFilmCounts(page)).toEqual({ instances: 0, cameraPipelines: 0 });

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
  expect(await softFilmCounts(page)).toEqual({ instances: 1, cameraPipelines: 1 });

  for (let i = 0; i < 3; i++) {
    await page.evaluate(() => {
      const game = (window as any).__DECODING_SEASONS__;
      const scene = game.scene.getScene('Game');
      (window as any).__oldGamePlayer = scene.player;
      scene.scene.restart({ levelId: '1-1', skipHint: true });
    });
    await page.waitForFunction(
      () => {
        const game = (window as any).__DECODING_SEASONS__;
        const scene = game.scene.getScene('Game');
        return (
          game.scene.isActive('Game') &&
          scene?.levelDef?.id === '1-1' &&
          scene?.player &&
          scene.player !== (window as any).__oldGamePlayer
        );
      },
      null,
      { timeout: 10_000 },
    );

    const counts = await softFilmCounts(page);
    expect(counts.instances, `SoftFilm instances after restart ${i + 1}`).toBe(1);
    expect(counts.cameraPipelines, `camera pipelines after restart ${i + 1}`).toBe(1);
  }

  expect(errors, errors.join('\n')).toEqual([]);
});
