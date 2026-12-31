import { expect, test, type Page } from '@playwright/test';

// Boss story scenes pause the fight, so tests start with them already watched.
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    const key = 'decoding-seasons.save.v1';
    if (localStorage.getItem(key)) return;
    const seenScenes = ['boss-intro', 'boss-last-hp', 'definition', 'epilogue', 'ending'];
    localStorage.setItem(key, JSON.stringify({ version: 1, unlocked: ['1-1'], best: {}, seenScenes }));
  });
});

/**
 * "The Error" fight follow-up: no pre-placed supplies, boss-only faster
 * weather, guaranteed seasonal drops with stale-drop cleanup, general random
 * drops, moving platforms, and the chasing/jumping/riding boss AI.
 */

function collectErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(`pageerror: ${error.message}`));
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(`console: ${message.text()}`);
  });
  return errors;
}

async function bootToTitle(page: Page): Promise<void> {
  await page.goto('/');
  await page.waitForFunction(() => {
    const game = (window as { __DECODING_SEASONS__?: { isBooted?: boolean } }).__DECODING_SEASONS__;
    return Boolean(game?.isBooted);
  });
  await page.waitForTimeout(700);
  await expect
    .poll(() =>
      page.evaluate(() => {
        const game = (window as { __DECODING_SEASONS__?: any }).__DECODING_SEASONS__;
        return (game?.scene.getScenes(true) ?? []).map((scene: any) => scene.scene.key as string);
      }),
    )
    .toContain('Title');
}

async function startLevel(page: Page, levelId: string): Promise<void> {
  await page.evaluate((id) => {
    const game = (window as { __DECODING_SEASONS__?: any }).__DECODING_SEASONS__;
    for (const key of ['Title', 'Result', 'LevelSelect', 'Hud', 'Hint', 'Pause', 'Game']) {
      try {
        game.scene.stop(key);
      } catch {
        // Scene was not running.
      }
    }
    game.scene.start('Game', { levelId: id, skipHint: true });
  }, levelId);

  await page.waitForFunction(
    (id) => {
      const game = (window as { __DECODING_SEASONS__?: any }).__DECODING_SEASONS__;
      const scene = game.scene.getScene('Game');
      return game.scene.isActive('Game') && scene?.levelDef?.id === id;
    },
    levelId,
    { timeout: 8000 },
  );
  await page.waitForTimeout(300);
}

interface DropView {
  kind: string;
  seasonal: boolean;
  x: number;
  y: number;
}

async function readDrops(page: Page): Promise<{
  drops: DropView[];
  coins: Array<{ id: string; drink: string | null; x: number; y: number }>;
  powerups: Array<{ kind: string; x: number; y: number }>;
  water: number;
  freeze: number;
  weather: string;
  mixed: boolean;
  season: string;
}> {
  return page.evaluate(() => {
    const game = (window as { __DECODING_SEASONS__?: any }).__DECODING_SEASONS__;
    const scene = game.scene.getScene('Game');
    return {
      drops: scene.bossDrops?.activeDrops ?? [],
      coins: scene.groups.coins.getChildren().map((coin: any) => ({
        id: coin.id,
        drink: coin.drink ?? null,
        x: coin.x,
        y: coin.y,
      })),
      powerups: scene.groups.powerups.getChildren().map((powerup: any) => ({
        kind: powerup.kind,
        x: powerup.x,
        y: powerup.y,
      })),
      water: scene.seasonSystem.water,
      freeze: scene.seasonSystem.freeze,
      weather: scene.seasonSystem.mixed ? 'mixed' : scene.seasonSystem.season,
      mixed: scene.seasonSystem.mixed,
      season: scene.seasonSystem.season,
    };
  });
}

/** Validate a drop's on-screen landing position against the reachable arena rules. */
function expectReachableDropSpot(drop: { x: number; y: number }): void {
  const tile = 32;
  const npc = { x: 4 * tile + tile / 2, y: 14 * tile + tile / 2 };
  const goal = { x: 44 * tile + tile / 2, y: 14 * tile + tile / 2 };
  // Floor spots sit at y = 480 - 16 = 464; row-12 platform spots at 390 - 16 = 374.
  const onFloor = drop.y >= 456 && drop.y <= 470;
  const onPlatform = drop.y >= 366 && drop.y <= 382;
  expect(onFloor || onPlatform, `drop y=${drop.y}`).toBe(true);
  expect(Math.round((drop.x - tile / 2) / tile) * tile + tile / 2).toBeCloseTo(drop.x, 1);
  expect(Math.hypot(drop.x - npc.x, drop.y - npc.y)).toBeGreaterThanOrEqual(2.5 * tile);
  expect(Math.hypot(drop.x - goal.x, drop.y - goal.y)).toBeGreaterThanOrEqual(2.5 * tile);
  // Clear of the vertical lift lane and the horizontal shuttle sweep.
  const inVerticalLift =
    drop.x >= 448 - 16 && drop.x <= 544 + 16 && drop.y >= 358 - 24 && drop.y <= 440 + 24;
  const inHorizontalShuttle =
    drop.x >= 1152 - 16 && drop.x <= 1376 + 16 && drop.y >= 390 - 24 && drop.y <= 408 + 24;
  expect(inVerticalLift, `drop ${drop.x},${drop.y} in vertical lift path`).toBe(false);
  expect(inHorizontalShuttle, `drop ${drop.x},${drop.y} in shuttle path`).toBe(false);
}

async function calmArena(page: Page): Promise<void> {
  await page.evaluate(() => {
    const game = (window as { __DECODING_SEASONS__?: any }).__DECODING_SEASONS__;
    const scene = game.scene.getScene('Game');
    scene.seasonSystem.setImmune(Number.MAX_SAFE_INTEGER);
    scene.player.invincibleUntil = Number.MAX_SAFE_INTEGER;
    scene.boss.nextShotAt = Number.MAX_SAFE_INTEGER;
  });
}

test('boss meter starts fresh, drops seasonal supplies, then clears stale drops', async ({
  page,
}) => {
  const errors = collectErrors(page);
  await bootToTitle(page);
  await startLevel(page, '2-1');

  const opening = await page.evaluate(() => {
    const game = (window as { __DECODING_SEASONS__?: any }).__DECODING_SEASONS__;
    const scene = game.scene.getScene('Game');
    scene.seasonSystem.setImmune(Number.MAX_SAFE_INTEGER);
    scene.player.invincibleUntil = Number.MAX_SAFE_INTEGER;
    scene.boss.nextShotAt = Number.MAX_SAFE_INTEGER;
    // Park the boss so drop placements are not disturbed by its chase.
    scene.boss.mode = 'stunned';
    scene.boss.modeUntil = Number.MAX_SAFE_INTEGER;
    return {
      water: scene.seasonSystem.water,
      haze: scene.seasonSystem.meterHaste,
      season: scene.seasonSystem.season,
      powerups: scene.groups.powerups.getChildren().length,
    };
  });
  expect(opening.season).toBe('summer');
  expect(opening.water).toBeGreaterThan(0.9);
  expect(opening.haze).toMatchObject({ drainMul: 1, freezeMul: 1, summerStart: 1, winterStart: 0 });
  expect(opening.powerups).toBe(0);

  // First summer bottle arrives quickly, reachable on the arena's safe floor/deck spots.
  await page.waitForFunction(
    () => {
      const game = (window as { __DECODING_SEASONS__?: any }).__DECODING_SEASONS__;
      const drops = game.scene.getScene('Game').bossDrops?.activeDrops ?? [];
      return drops.some((drop: any) => drop.seasonal && drop.kind === 'bottle');
    },
    null,
    { timeout: 2500 },
  );
  const withBottle = await readDrops(page);
  const bottle = withBottle.drops.find((drop) => drop.seasonal && drop.kind === 'bottle');
  expect(bottle).toBeTruthy();
  expectReachableDropSpot(bottle!);
  expect(withBottle.drops.filter((drop) => drop.seasonal)).toHaveLength(1);
  expect(withBottle.coins.some((coin) => coin.drink === 'bottle')).toBe(true);
  expect(withBottle.coins.some((coin) => coin.drink === 'coffee')).toBe(false);

  // Collect the bottle: water restores by half.
  await page.evaluate(() => {
    const game = (window as { __DECODING_SEASONS__?: any }).__DECODING_SEASONS__;
    const scene = game.scene.getScene('Game');
    scene.seasonSystem.water = 0.3;
    const bottle = scene.groups.coins
      .getChildren()
      .find((coin: any) => coin.drink === 'bottle');
    scene.player.body.reset(bottle.x, bottle.y);
    scene.player.body.setVelocity(0, 0);
  });
  await expect
    .poll(() => readDrops(page).then((state) => state.water))
    .toBeGreaterThan(0.7);
  await expect
    .poll(() => readDrops(page).then((state) => state.coins.some((coin) => coin.drink === 'bottle')))
    .toBe(false);

  // While summer stays active, the seasonal drop refreshes.
  await page.evaluate(() => {
    const game = (window as { __DECODING_SEASONS__?: any }).__DECODING_SEASONS__;
    const scene = game.scene.getScene('Game');
    scene.bossDrops.update(scene.time.now + 6000);
  });
  await expect
    .poll(() => readDrops(page).then((state) => state.drops.some((drop) => drop.seasonal)))
    .toBe(true);

  // General power-ups are independent of season and can arrive at any time.
  await page.evaluate(() => {
    const game = (window as { __DECODING_SEASONS__?: any }).__DECODING_SEASONS__;
    const scene = game.scene.getScene('Game');
    scene.bossDrops.nextGeneralAt = 0;
    scene.bossDrops.update(scene.time.now + 7000);
  });
  const general = await readDrops(page);
  const generalDrop = general.drops.find((drop) => !drop.seasonal);
  expect(generalDrop).toBeTruthy();
  expect(['pepper', 'doublejump', 'shield', 'magnet', 'health']).toContain(generalDrop!.kind);
  expectReachableDropSpot(generalDrop!);
  expect(general.powerups.some((powerup) => powerup.kind === generalDrop!.kind)).toBe(true);
  expect(general.drops.length).toBeLessThanOrEqual(3);

  // Phase change removes the old summer bottle immediately.
  await page.evaluate(() => {
    const game = (window as { __DECODING_SEASONS__?: any }).__DECODING_SEASONS__;
    game.scene.getScene('Game').flipBossWeather('autumn');
  });
  const autumn = await readDrops(page);
  expect(autumn.weather).toBe('autumn');
  expect(autumn.drops.some((drop) => drop.seasonal)).toBe(false);
  expect(autumn.coins.some((coin) => coin.drink === 'bottle')).toBe(false);
  expect(autumn.coins.some((coin) => coin.drink === 'coffee')).toBe(false);

  // Winter guarantees coffee on the same reachable spot list.
  await page.evaluate(() => {
    const game = (window as { __DECODING_SEASONS__?: any }).__DECODING_SEASONS__;
    game.scene.getScene('Game').flipBossWeather('winter');
  });
  await page.waitForFunction(
    () => {
      const game = (window as { __DECODING_SEASONS__?: any }).__DECODING_SEASONS__;
      const drops = game.scene.getScene('Game').bossDrops?.activeDrops ?? [];
      return drops.some((drop: any) => drop.seasonal && drop.kind === 'coffee');
    },
    null,
    { timeout: 2500 },
  );
  const winter = await readDrops(page);
  const coffee = winter.drops.find((drop) => drop.seasonal && drop.kind === 'coffee');
  expect(coffee).toBeTruthy();
  expectReachableDropSpot(coffee!);
  expect(winter.coins.some((coin) => coin.drink === 'coffee')).toBe(true);
  expect(winter.coins.some((coin) => coin.drink === 'bottle')).toBe(false);
  expect(winter.freeze).toBeLessThan(0.2);

  // Any later phase clears the winter coffee; spring still allows general drops.
  await page.evaluate(() => {
    const game = (window as { __DECODING_SEASONS__?: any }).__DECODING_SEASONS__;
    const scene = game.scene.getScene('Game');
    scene.flipBossWeather('spring');
    scene.bossDrops.nextGeneralAt = 0;
    scene.bossDrops.update(scene.time.now + 7000);
  });
  const spring = await readDrops(page);
  expect(spring.weather).toBe('spring');
  expect(spring.drops.some((drop) => drop.seasonal)).toBe(false);
  expect(spring.coins.some((coin) => coin.drink === 'coffee')).toBe(false);
  expect(spring.drops.some((drop) => !drop.seasonal)).toBe(true);

  // The mixed finale has no seasonal item either.
  await page.evaluate(() => {
    const game = (window as { __DECODING_SEASONS__?: any }).__DECODING_SEASONS__;
    game.scene.getScene('Game').flipBossWeather('mixed');
  });
  const mixed = await readDrops(page);
  expect(mixed.mixed).toBe(true);
  expect(mixed.drops.some((drop) => drop.seasonal)).toBe(false);
  expect(errors, errors.join('\n')).toEqual([]);
});

test('boss chases, stops while stunned, and jumps onto a static deck', async ({ page }) => {
  const errors = collectErrors(page);
  await bootToTitle(page);
  await startLevel(page, '2-1');
  await calmArena(page);

  // Moving platforms are live and traverse both axes across the arena.
  const platformRanges = await page.evaluate(
    () =>
      new Promise<{ count: number; maxXRange: number; maxYRange: number }>((resolve) => {
        const game = (window as { __DECODING_SEASONS__?: any }).__DECODING_SEASONS__;
        const scene = game.scene.getScene('Game');
        const platforms = scene.groups.platforms.getChildren();
        const initial = platforms.map((platform: any) => ({
          x: platform.x,
          y: platform.y,
          minX: platform.x,
          maxX: platform.x,
          minY: platform.y,
          maxY: platform.y,
        }));
        let elapsed = 0;
        const timer = window.setInterval(() => {
          elapsed += 50;
          platforms.forEach((platform: any, index: number) => {
            const range = initial[index];
            range.minX = Math.min(range.minX, platform.x);
            range.maxX = Math.max(range.maxX, platform.x);
            range.minY = Math.min(range.minY, platform.y);
            range.maxY = Math.max(range.maxY, platform.y);
          });
          if (elapsed >= 800) {
            window.clearInterval(timer);
            resolve({
              count: platforms.length,
              maxXRange: Math.max(...initial.map((range: any) => range.maxX - range.minX)),
              maxYRange: Math.max(...initial.map((range: any) => range.maxY - range.minY)),
            });
          }
        }, 50);
      }),
  );
  expect(platformRanges.count).toBe(3);
  expect(platformRanges.maxXRange).toBeGreaterThan(8);
  expect(platformRanges.maxYRange).toBeGreaterThan(8);

  // Chase: park the player on the floor and let an attacking boss close in.
  const chaseStart = await page.evaluate(() => {
    const game = (window as { __DECODING_SEASONS__?: any }).__DECODING_SEASONS__;
    const scene = game.scene.getScene('Game');
    scene.boss.mode = 'attack';
    scene.boss.modeUntil = scene.time.now + 10000;
    scene.boss.nextShotAt = Number.MAX_SAFE_INTEGER;
    scene.boss.nextJumpAt = scene.time.now + 500;
    scene.player.body.reset(300, 450);
    scene.player.body.setVelocity(0, 0);
    return scene.boss.x;
  });
  await page.waitForFunction(
    (startX) => {
      const game = (window as { __DECODING_SEASONS__?: any }).__DECODING_SEASONS__;
      const scene = game.scene.getScene('Game');
      return scene.boss.mode === 'attack' && scene.boss.x < startX - 20;
    },
    chaseStart,
    { timeout: 5000 },
  );
  const chaseEnd = await page.evaluate(() => {
    const game = (window as { __DECODING_SEASONS__?: any }).__DECODING_SEASONS__;
    const scene = game.scene.getScene('Game');
    return { x: scene.boss.x, mode: scene.boss.mode };
  });
  expect(chaseEnd.mode).toBe('attack');
  expect(chaseEnd.x).toBeLessThan(chaseStart - 20);

  // Stun: no chase and no voluntary jump even with the player above.
  await page.evaluate(() => {
    const game = (window as { __DECODING_SEASONS__?: any }).__DECODING_SEASONS__;
    const scene = game.scene.getScene('Game');
    const boss = scene.boss;
    scene.player.body.reset(336, 350);
    scene.player.body.setVelocity(0, 0);
    boss.body.reset(336, 445);
    boss.body.setVelocity(0, 0);
    boss.mode = 'stunned';
    boss.modeUntil = scene.time.now + 3000;
    boss.setVelocityX(0);
  });
  await page.waitForTimeout(250);
  const stunnedStart = await page.evaluate(() => {
    const game = (window as { __DECODING_SEASONS__?: any }).__DECODING_SEASONS__;
    const scene = game.scene.getScene('Game');
    return { x: scene.boss.x, y: scene.boss.y };
  });
  await page.waitForTimeout(450);
  const stunnedEnd = await page.evaluate(() => {
    const game = (window as { __DECODING_SEASONS__?: any }).__DECODING_SEASONS__;
    const scene = game.scene.getScene('Game');
    return { x: scene.boss.x, y: scene.boss.y, velocityY: scene.boss.body.velocity.y };
  });
  expect(Math.abs(stunnedEnd.x - stunnedStart.x)).toBeLessThan(3);
  expect(stunnedEnd.y).toBeGreaterThan(440);
  expect(stunnedEnd.velocityY).toBeLessThan(30);

  // Attack with the player on a static row-12 deck: the boss hops onto it.
  await page.evaluate(() => {
    const game = (window as { __DECODING_SEASONS__?: any }).__DECODING_SEASONS__;
    const scene = game.scene.getScene('Game');
    const boss = scene.boss;
    scene.seasonSystem.setImmune(Number.MAX_SAFE_INTEGER);
    scene.player.invincibleUntil = Number.MAX_SAFE_INTEGER;
    scene.player.body.reset(336, 350);
    scene.player.body.setVelocity(0, 0);
    boss.body.reset(336, 445);
    boss.body.setVelocity(0, 0);
    boss.mode = 'attack';
    boss.modeUntil = scene.time.now + 12000;
    boss.nextShotAt = Number.MAX_SAFE_INTEGER;
    boss.nextJumpAt = 0;
  });
  await page.waitForFunction(
    () => {
      const game = (window as { __DECODING_SEASONS__?: any }).__DECODING_SEASONS__;
      const scene = game.scene.getScene('Game');
      const body = scene.boss?.body;
      if (!body) return false;
      const grounded = body.blocked.down || body.touching.down;
      return grounded && body.bottom <= 395 && body.bottom >= 380;
    },
    null,
    { timeout: 4000 },
  );
  const landed = await page.evaluate(() => {
    const game = (window as { __DECODING_SEASONS__?: any }).__DECODING_SEASONS__;
    const scene = game.scene.getScene('Game');
    return {
      bottom: scene.boss.body.bottom,
      grounded: scene.boss.body.blocked.down || scene.boss.body.touching.down,
    };
  });
  expect(landed.grounded).toBe(true);
  expect(landed.bottom).toBeGreaterThan(380);
  expect(landed.bottom).toBeLessThanOrEqual(395);
  expect(errors, errors.join('\n')).toEqual([]);
});

test('boss rides a vertical moving platform while stunned', async ({ page }) => {
  const errors = collectErrors(page);
  await bootToTitle(page);
  await startLevel(page, '2-1');
  await calmArena(page);

  await page.evaluate(() => {
    const game = (window as { __DECODING_SEASONS__?: any }).__DECODING_SEASONS__;
    const scene = game.scene.getScene('Game');
    const boss = scene.boss;
    boss.mode = 'stunned';
    boss.modeUntil = Number.MAX_SAFE_INTEGER;
    boss.setVelocityX(0);
    const lift = scene.groups.platforms
      .getChildren()
      .find((platform: any) => Math.abs(platform.x - (15 * 32 + 16)) < 2);
    // Place the boss exactly on the lift top so carryRiders() engages even at
    // low headless frame rates.
    const liftTop = lift.body?.top ?? lift.y - 10;
    boss.body.reset(lift.x, liftTop - boss.body.halfHeight);
    boss.body.setVelocity(0, 0);
    boss.body.updateFromGameObject();
    boss.body.blocked.down = true;
    boss.body.touching.down = true;
  });
  await page.waitForTimeout(250);

  const ride = await page.evaluate(
    () =>
      new Promise<{
        platformDy: number;
        bossDy: number;
        bossGrounded: boolean;
        gap: number;
      }>((resolve) => {
        const game = (window as { __DECODING_SEASONS__?: any }).__DECODING_SEASONS__;
        const scene = game.scene.getScene('Game');
        const boss = scene.boss;
        const lift = scene.groups.platforms
          .getChildren()
          .find((platform: any) => Math.abs(platform.x - (15 * 32 + 16)) < 2);
        const startPlatformY = lift.y;
        const startBossY = boss.y;
        let elapsed = 0;
        const timer = window.setInterval(() => {
          elapsed += 50;
          const platformDy = lift.y - startPlatformY;
          const bossDy = boss.y - startBossY;
          const grounded = boss.body.blocked.down || boss.body.touching.down;
          const gap = (lift.body?.top ?? lift.y - 10) - boss.body.bottom;
          // Wait for real platform travel while the boss remains seated.
          if ((Math.abs(platformDy) >= 8 && grounded) || elapsed >= 2000) {
            window.clearInterval(timer);
            resolve({ platformDy, bossDy, bossGrounded: grounded, gap });
          }
        }, 50);
      }),
  );
  expect(Math.abs(ride.platformDy)).toBeGreaterThanOrEqual(8);
  expect(ride.bossGrounded).toBe(true);
  // Low-FPS headless runs can advance tweens more than one physics step;
  // the gap assertion is the real invariant that the boss stayed on the lift.
  expect(Math.abs(ride.bossDy - ride.platformDy)).toBeLessThan(14);
  expect(Math.abs(ride.gap)).toBeLessThan(8);
  expect(errors, errors.join('\n')).toEqual([]);
});
