import { expect, test, type Page } from '@playwright/test';

const isActive = (page: Page, key: string) =>
  page.evaluate(
    (k) => Boolean((window as { __DECODING_SEASONS__?: any }).__DECODING_SEASONS__?.scene.isActive(k)),
    key,
  );

async function waitForBoot(page: Page): Promise<void> {
  await page.goto('/');
  await page.waitForFunction(() =>
    Boolean(
      (window as { __DECODING_SEASONS__?: { isBooted?: boolean } }).__DECODING_SEASONS__?.isBooted,
    ),
  );
}

async function newGame(page: Page): Promise<void> {
  await openTitle(page);
  await page.waitForTimeout(500);
  await page.keyboard.press('Enter');
}

test('New Game always replays the intro, even after it has been seen', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));

  await newGame(page);
  await expect.poll(() => isActive(page, 'Cutscene')).toBe(true);
  // Press through every line (and the wordless beat) to the end.
  for (let i = 0; i < 16; i++) {
    await page.keyboard.press('Enter');
    await page.waitForTimeout(60);
  }
  await expect.poll(() => isActive(page, 'Game')).toBe(true);
  expect(await isActive(page, 'Cutscene')).toBe(false);

  await newGame(page);
  await expect.poll(() => isActive(page, 'Cutscene')).toBe(true);
  await page.keyboard.press('Escape');
  await expect.poll(() => isActive(page, 'Game')).toBe(true);
  expect(await isActive(page, 'Cutscene')).toBe(false);
  expect(errors).toEqual([]);
});

async function finishLevel(page: Page, levelId: string): Promise<void> {
  await page.evaluate((id) => {
    const scenes = (window as { __DECODING_SEASONS__?: any }).__DECODING_SEASONS__.scene;
    for (const key of ['Title', 'Result', 'Hud', 'Hint', 'Game']) scenes.stop(key);
    scenes.start('Game', { levelId: id, skipHint: true });
  }, levelId);
  await expect.poll(() => isActive(page, 'Game')).toBe(true);
  await page.waitForTimeout(400);
  await page.evaluate(() => {
    const game = (window as { __DECODING_SEASONS__?: any }).__DECODING_SEASONS__.scene.getScene('Game');
    game.player.body.reset(game.level.goal.x, game.level.goal.y - 30);
  });
  await expect.poll(() => isActive(page, 'Result'), { timeout: 8000 }).toBe(true);
  await page.waitForTimeout(400);
}

async function openTitle(page: Page): Promise<void> {
  await waitForBoot(page);
  await expect.poll(() => isActive(page, 'Title'), { timeout: 15_000 }).toBe(true);
}

test('a season chat plays once, and its keys and taps do not reach the results', async ({
  page,
}) => {
  await openTitle(page);
  await finishLevel(page, '1-1');
  await expect.poll(() => isActive(page, 'Cutscene')).toBe(true);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(300);
  expect(await isActive(page, 'Cutscene')).toBe(false);
  expect(await isActive(page, 'Result')).toBe(true);

  await finishLevel(page, '1-1');
  expect(await isActive(page, 'Cutscene')).toBe(false);

  // Tap through another chat on top of the "Next" button.
  await finishLevel(page, '1-2');
  const next = await page.evaluate(() => {
    const result = (window as { __DECODING_SEASONS__?: any }).__DECODING_SEASONS__.scene.getScene('Result');
    const button = result.children.list.find((o: any) =>
      o.list?.some((child: any) => child.text === 'Next'),
    );
    return { x: button.x as number, y: button.y as number };
  });
  for (let i = 0; i < 24 && (await isActive(page, 'Cutscene')); i++) {
    await page.mouse.click(next.x, next.y);
    await page.waitForTimeout(150);
  }
  expect(await isActive(page, 'Cutscene')).toBe(false);
  expect(await isActive(page, 'Result')).toBe(true);

  // Input comes back afterwards.
  await page.keyboard.press('Escape');
  await expect.poll(() => isActive(page, 'LevelSelect')).toBe(true);
});

test('1-5 ends with its chat and then the drop into Core.dll', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));

  await openTitle(page);
  await finishLevel(page, '1-5');
  const seen = () =>
    page.evaluate(
      () => JSON.parse(localStorage.getItem('decoding-seasons.save.v1') ?? '{}').seenScenes ?? [],
    );
  for (let i = 0; i < 30 && !(await seen()).includes('drop'); i++) {
    await page.keyboard.press('Enter');
    await page.waitForTimeout(100);
  }
  expect(await seen()).toEqual(['chat-1-5', 'drop']);
  await page.waitForTimeout(300);
  expect(await isActive(page, 'Cutscene')).toBe(false);
  expect(await isActive(page, 'Result')).toBe(true);
  expect(errors).toEqual([]);
});

test('2-1 holds still for the intro and the level tip, and a hit draws a taunt', async ({
  page,
}) => {
  await openTitle(page);
  await page.evaluate(() => {
    const scenes = (window as { __DECODING_SEASONS__?: any }).__DECODING_SEASONS__.scene;
    scenes.stop('Title');
    scenes.start('Game', { levelId: '2-1' });
  });
  const arena = () =>
    page.evaluate(() => {
      const scene = (window as { __DECODING_SEASONS__?: any }).__DECODING_SEASONS__.scene.getScene('Game');
      return { shots: scene.groups.projectiles.getChildren().length, water: scene.seasonSystem.water };
    });

  // Each wait is longer than the gap between the boss's volleys.
  await expect.poll(() => isActive(page, 'Cutscene')).toBe(true);
  await page.waitForTimeout(3000);
  expect(await arena()).toEqual({ shots: 0, water: 1 });

  await page.keyboard.press('Escape');
  await expect.poll(() => isActive(page, 'Hint')).toBe(true);
  const before = await arena();
  await page.waitForTimeout(3000);
  expect(await arena()).toEqual(before);
  await page.keyboard.press('Escape');

  // Read in the same step: the first autumn gust reuses the toast soon after.
  const toast = await page.evaluate(() => {
    const scenes = (window as { __DECODING_SEASONS__?: any }).__DECODING_SEASONS__.scene;
    scenes.getScene('Game').flipBossWeather('autumn');
    return scenes.getScene('Hud').toastText.text;
  });
  expect(toast).toBe("THE ERROR: “I'll take the wind.”");
});

test('2-1 final phase hops Patch clear, transforms, then plays the last-hp chat', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));

  await openTitle(page);
  await page.evaluate(() => {
    const scenes = (window as { __DECODING_SEASONS__?: any }).__DECODING_SEASONS__.scene;
    scenes.stop('Title');
    scenes.start('Game', { levelId: '2-1', skipHint: true });
  });
  await expect.poll(() => isActive(page, 'Game')).toBe(true);
  await page.waitForTimeout(400);

  // Park the boss on the floor at 2 HP and drop Patch onto its stunned head.
  // The stomp takes it to 1 HP, which is the final-phase transition trigger.
  await page.evaluate(() => {
    const scene = (window as { __DECODING_SEASONS__?: any }).__DECODING_SEASONS__.scene.getScene('Game');
    const { boss, player } = scene;
    scene.seasonSystem.setImmune(Number.MAX_SAFE_INTEGER);
    scene.bossDrops.nextGeneralAt = Number.MAX_SAFE_INTEGER;
    scene.bossDrops.nextSeasonAt = Number.MAX_SAFE_INTEGER;
    scene.shieldCharges = 1;
    scene.showShield();
    boss.hp = 2;
    boss.mode = 'stunned';
    boss.modeUntil = scene.time.now + 5000;
    boss.nextShotAt = Number.MAX_SAFE_INTEGER;
    boss.nextJumpAt = Number.MAX_SAFE_INTEGER;
    boss.body.reset(34 * 32 + 16, 452);
    boss.body.setVelocity(0, 0);
    player.body.reset(boss.x, 402);
    player.body.setVelocity(0, 220);

    // Sample every animation frame during the scripted hop: the shield ring
    // must travel with Patch instead of staying behind on the boss while
    // updatePowerUps is skipped.
    const trace = { frames: 0, maxMove: 0, maxGap: 0 };
    (window as { __shieldTrace?: typeof trace }).__shieldTrace = trace;
    const tick = () => {
      const current = (window as { __DECODING_SEASONS__?: any }).__DECODING_SEASONS__.scene.getScene('Game');
      const ring = current.shieldRing;
      const mover = current.player;
      const flying = current.bossPhaseActive && !current.bossPhaseDialogueStarted;
      if (flying && ring) {
        trace.frames += 1;
        trace.maxMove = Math.max(trace.maxMove, Math.abs(mover.x - current.boss.x));
        trace.maxGap = Math.max(
          trace.maxGap,
          Math.hypot(ring.x - mover.x, ring.y - mover.y),
        );
      }
      if (trace.frames === 0 || flying) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });

  await expect
    .poll(
      () =>
        page.evaluate(() => {
          const scene = (window as { __DECODING_SEASONS__?: any }).__DECODING_SEASONS__.scene.getScene('Game');
          return scene.bossPhaseActive;
        }),
      { intervals: [20, 20, 40, 80], timeout: 3000 },
    )
    .toBe(true);

  // Dialogue waits for the transformation animation.
  expect(await isActive(page, 'Cutscene')).toBe(false);

  await expect.poll(() => isActive(page, 'Cutscene'), { timeout: 4000 }).toBe(true);
  const mid = await page.evaluate(() => {
    const scene = (window as { __DECODING_SEASONS__?: any }).__DECODING_SEASONS__.scene.getScene('Game');
    const { boss, player, shieldRing } = scene;
    return {
      paused: scene.physics.world.isPaused,
      weather: scene.seasonSystem.mixed ? 'mixed' : scene.seasonSystem.season,
      hp: boss.hp,
      bossX: boss.x,
      playerX: player.x,
      playerY: player.y,
      playerBottom: player.body.bottom,
      playerEnabled: player.body.enable,
      playerAngle: player.angle,
      dialogueOpen: scene.bossPhaseDialogueStarted,
      ringX: shieldRing?.x ?? null,
      ringY: shieldRing?.y ?? null,
      trace: (window as { __shieldTrace?: { frames: number; maxMove: number; maxGap: number } })
        .__shieldTrace,
    };
  });
  expect(mid.paused).toBe(true);
  expect(mid.weather).toBe('mixed');
  expect(mid.hp).toBe(1);
  expect(mid.dialogueOpen).toBe(true);
  expect(mid.playerEnabled).toBe(true);
  expect(mid.playerAngle).toBe(0);
  expect(mid.playerBottom).toBeGreaterThan(476);
  expect(mid.playerBottom).toBeLessThan(484);
  expect(Math.abs(mid.playerX - mid.bossX)).toBeGreaterThanOrEqual(3 * 32);
  expect(mid.ringX).not.toBeNull();
  expect(Math.abs((mid.ringX ?? 0) - mid.playerX)).toBeLessThan(2);
  expect(Math.abs((mid.ringY ?? 0) - mid.playerY)).toBeLessThan(2);
  expect(mid.trace?.frames).toBeGreaterThan(0);
  expect(mid.trace?.maxMove).toBeGreaterThan(10);
  expect(mid.trace?.maxGap).toBeLessThan(2);

  await page.keyboard.press('Escape');
  await expect.poll(() => isActive(page, 'Cutscene')).toBe(false);
  await expect
    .poll(() =>
      page.evaluate(() => {
        const scene = (window as { __DECODING_SEASONS__?: any }).__DECODING_SEASONS__.scene.getScene('Game');
        return scene.bossPhaseActive;
      }),
    )
    .toBe(false);

  const resumed = await page.evaluate(() => {
    const scene = (window as { __DECODING_SEASONS__?: any }).__DECODING_SEASONS__.scene.getScene('Game');
    const now = scene.time.now;
    return {
      paused: scene.physics.world.isPaused,
      invulnerable: scene.player.isInvulnerable(now),
      dead: scene.player.dead,
      bossMode: scene.boss.mode,
      inputEnabled: scene.input.enabled,
    };
  });
  expect(resumed.paused).toBe(false);
  expect(resumed.invulnerable).toBe(true);
  expect(resumed.dead).toBe(false);
  expect(resumed.bossMode).toBe('attack');
  expect(resumed.inputEnabled).toBe(true);
  expect(errors).toEqual([]);
});

test('2-1 ends with the epilogue, then the ending, which holds on THE END', async ({ page }) => {
  test.setTimeout(90_000);
  await openTitle(page);
  await page.evaluate(() => {
    const scenes = (window as any).__DECODING_SEASONS__.scene;
    scenes.stop('Title');
    scenes.start('Game', { levelId: '2-1', skipHint: true });
  });
  await expect.poll(() => isActive(page, 'Game')).toBe(true);
  await page.waitForTimeout(400);
  await page.keyboard.press('F9');
  await expect.poll(() => isActive(page, 'Cutscene'), { timeout: 8000 }).toBe(true);
  await page.keyboard.press('Escape'); // skip epilogue only
  await page.waitForTimeout(300);
  expect(await isActive(page, 'Cutscene')).toBe(true);
  const onEnd = () =>
    page.evaluate(() => {
      const s = (window as any).__DECODING_SEASONS__.scene.getScene('Cutscene');
      return s.children.list.some((o: any) => o.text === 'THE END');
    });
  for (let i = 0; i < 30 && !(await onEnd()); i++) {
    await page.keyboard.press('Enter');
    await page.waitForTimeout(100);
  }
  await page.setViewportSize({ width: 844, height: 390 });
  await page.waitForTimeout(3000);
  expect(await onEnd()).toBe(true);
  await page.keyboard.press('Enter');
  await expect.poll(() => isActive(page, 'Cutscene')).toBe(false);
  await expect.poll(() => isActive(page, 'Credits')).toBe(true);
});
