import { expect, test, type Page } from '@playwright/test';

/**
 * End-to-end coverage for the advanced movement + action combat overhaul:
 * dash i-frames, vine climbing with column snap and cliff exit, wall slide and
 * wall jump, pull/swing grapple, melee combos, up/down/pogo and dash attacks,
 * and melee damage on the boss during its stunned window.
 */

// Software WebGL in CI is slow enough that a 180 ms attack expires between
// frames. The canvas renderer keeps frame times close to real gameplay so the
// timing-sensitive combo / dash checks are meaningful.
test.use({
  viewport: { width: 480, height: 270 },
  launchOptions: { args: ['--disable-webgl', '--disable-gpu'] },
});

function collectErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(`pageerror: ${error.message}`));
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(`console: ${message.text()}`);
  });
  return errors;
}

async function startLevel(page: Page, levelId: string, seed = 7): Promise<void> {
  await page.goto('/');
  await page.waitForFunction(() => {
    const game = (window as { __DECODING_SEASONS__?: { isBooted?: boolean } }).__DECODING_SEASONS__;
    return Boolean(game?.isBooted);
  });
  await page.waitForTimeout(700);
  await page.evaluate(
    ({ id, runSeed }) => {
      const game = (window as { __DECODING_SEASONS__?: any }).__DECODING_SEASONS__;
      for (const key of ['Title', 'Result', 'LevelSelect', 'Hud', 'Hint', 'Pause', 'Game']) {
        try {
          game.scene.stop(key);
        } catch {
          // Scene was not running.
        }
      }
      game.scene.start('Game', { levelId: id, seed: runSeed, skipHint: true });
    },
    { id: levelId, runSeed: seed },
  );
  await page.waitForFunction(
    (id) => {
      const game = (window as { __DECODING_SEASONS__?: any }).__DECODING_SEASONS__;
      const scene = game.scene.getScene('Game');
      return game.scene.isActive('Game') && scene?.levelDef?.id === id && Boolean(scene.player?.body);
    },
    levelId,
    { timeout: 10000 },
  );
  await page.waitForTimeout(450);
}

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    const key = 'decoding-seasons.save.v1';
    if (localStorage.getItem(key)) return;
    const seenScenes = ['boss-intro', 'boss-last-hp', 'definition', 'epilogue'];
    localStorage.setItem(key, JSON.stringify({ version: 1, unlocked: ['1-1'], best: {}, seenScenes }));
    // A generous combo window keeps the combo test deterministic under software
    // rendering; default timing is covered by the tuning tests and manual play.
    localStorage.setItem('decoding-seasons.tuning.v1', JSON.stringify({ comboWindowMs: 2500 }));
  });
});

test('movement: dash, vine climb exit, wall jump and pull/swing grapple', async ({ page }) => {
  const errors = collectErrors(page);
  await startLevel(page, '1-1', 7);

  const result = await page.evaluate(async () => {
    const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
    const frames = async (n: number) => {
      for (let i = 0; i < n; i++) await new Promise((resolve) => requestAnimationFrame(resolve));
    };
    const key = (code: string, down: boolean) =>
      window.dispatchEvent(new KeyboardEvent(down ? 'keydown' : 'keyup', { code, bubbles: true, cancelable: true }));
    const game = (window as { __DECODING_SEASONS__?: any }).__DECODING_SEASONS__;
    const scene = game.scene.getScene('Game');
    const p = scene.player;

    // Remove enemies so the movement checks are deterministic.
    for (const enemy of [...scene.groups.enemies.getChildren()]) {
      enemy.alive = false;
      if (enemy.body) enemy.body.enable = false;
      enemy.setActive(false).setVisible(false);
    }

    // --- dash: speed, duration and dash i-frames --------------------------
    while (!p.body.blocked.down) await frames(1);
    await frames(2);
    const dashStartX = p.x;
    key('ArrowRight', true);
    await frames(2);
    key('ShiftLeft', true);
    await frames(1);
    const dash = {
      active: p.dashing,
      invulnerable: p.isInvulnerable(scene.time.now),
      vx: p.body.velocity.x,
    };
    let peakDashVx = p.body.velocity.x;
    const dashWaitStart = scene.time.now;
    while (p.dashing && scene.time.now - dashWaitStart < 1000) {
      peakDashVx = Math.max(peakDashVx, p.body.velocity.x);
      await frames(1);
    }
    key('ShiftLeft', false);
    await frames(2);
    key('ArrowRight', false);
    const dashDistance = p.x - dashStartX;
    await wait(550);

    // --- vine climb + cliff exit -----------------------------------------
    const map: string[] = scene.levelDef.map;
    const tile = scene.level.tileSize;
    let vineCol = -1;
    for (let x = 0; x < map[0].length; x++) {
      if (map[10]?.[x] === 'V' && map[8]?.[x + 1] === '#') {
        vineCol = x;
        break;
      }
    }
    if (vineCol < 0) throw new Error('wall trial vine column not found');
    const vineX = (vineCol + 0.5) * tile;
    const cliffLeft = (vineCol + 1) * tile;
    p.body.reset(vineX, 430);
    while (!p.body.blocked.down) await frames(1);
    await frames(2);
    const climbStartY = p.y;

    key('ArrowUp', true);
    for (let i = 0; i < 90 && !p.traversal.climbing; i++) await frames(1);
    const attached = { climbing: p.traversal.climbing, snapError: Math.abs(p.x - vineX) };
    for (let i = 0; i < 240 && p.traversal.climbing; i++) await frames(1);
    const climbEndY = p.y;
    key('ArrowUp', false);
    key('ArrowRight', true);
    for (let i = 0; i < 180 && !(p.body.blocked.down && p.y < climbStartY - 120); i++) await frames(1);
    key('ArrowRight', false);
    const plateau = { x: p.x, y: p.y, onFloor: p.body.blocked.down };

    // --- wall slide + wall jump on the cliff face -------------------------
    p.body.reset(cliffLeft - 8 - 1, 300);
    p.body.setVelocity(0, 0);
    key('ArrowRight', true);
    let wallSlideVy = 0;
    for (let i = 0; i < 90 && !p.body.blocked.right; i++) await frames(1);
    await frames(4);
    wallSlideVy = p.body.velocity.y;
    const sliding = p.body.blocked.right && !p.body.blocked.down;
    key('Space', true);
    await frames(2);
    key('Space', false);
    const wallJump = { vx: p.body.velocity.x, vy: p.body.velocity.y };
    key('ArrowRight', false);
    await frames(8);

    // --- pull grapple to a synthetic anchor above flat ground -------------
    p.body.reset(vineX - tile * 3, 430);
    while (!p.body.blocked.down) await frames(1);
    await frames(2);
    const groundY = p.y;
    scene.level.anchors.length = 0;
    scene.level.anchors.push({ x: p.x, y: groundY - 180, swing: false });
    key('KeyE', true);
    for (let i = 0; i < 12 && !p.traversal.hook; i++) await frames(1);
    const pullAttached = { hook: Boolean(p.traversal.hook), mode: p.traversal.grappleMode };
    for (let i = 0; i < 120 && p.traversal.hook; i++) await frames(1);
    const pullEndY = p.y;
    key('KeyE', false);
    await frames(4);

    // --- swing grapple ----------------------------------------------------
    p.body.reset(vineX - tile * 3, 430);
    while (!p.body.blocked.down) await frames(1);
    await frames(2);
    scene.level.anchors.length = 0;
    scene.level.anchors.push({ x: p.x, y: p.y - 140, swing: true });
    key('KeyE', true);
    for (let i = 0; i < 12 && !p.traversal.hook; i++) await frames(1);
    const swingAttached = { hook: Boolean(p.traversal.hook), mode: p.traversal.grappleMode };
    const swingStartX = p.x;
    key('ArrowRight', true);
    await frames(30);
    key('ArrowRight', false);
    const swing = {
      x: p.x,
      hook: Boolean(p.traversal.hook),
      mode: p.traversal.grappleMode,
    };
    key('KeyE', false);
    await frames(3);
    const released = !p.traversal.hook;

    return {
      dash,
      peakDashVx,
      dashDistance,
      attached,
      climbed: climbStartY - climbEndY,
      climbEndY,
      plateau,
      sliding,
      wallSlideVy,
      wallJump,
      groundY,
      pullAttached,
      pullEndY,
      swingAttached,
      swingStartX,
      swing,
      released,
    };
  });

  expect(result.dash.active).toBe(true);
  expect(result.dash.invulnerable).toBe(true);
  expect(result.dash.vx).toBeGreaterThan(500);
  expect(result.peakDashVx).toBeGreaterThan(500);
  expect(result.dashDistance).toBeGreaterThan(50);
  expect(result.attached.climbing).toBe(true);
  expect(result.attached.snapError).toBeLessThan(2);
  expect(result.climbed).toBeGreaterThan(230);
  expect(result.plateau.onFloor).toBe(true);
  expect(result.plateau.x).toBeGreaterThan(0);
  expect(Math.round(result.plateau.y)).toBeLessThan(260);
  expect(result.sliding).toBe(true);
  expect(result.wallSlideVy).toBeLessThanOrEqual(210);
  expect(result.wallJump.vy).toBeLessThan(-300);
  expect(result.wallJump.vx).toBeLessThan(-100);
  expect(result.pullAttached).toEqual({ hook: true, mode: 'pull' });
  expect(result.groundY - result.pullEndY).toBeGreaterThan(100);
  expect(result.swingAttached).toEqual({ hook: true, mode: 'swing' });
  expect(result.swing.hook).toBe(true);
  expect(result.swing.mode).toBe('swing');
  expect(Math.abs(result.swing.x - result.swingStartX)).toBeGreaterThan(4);
  expect(result.released).toBe(true);
  expect(errors, errors.join('\n')).toEqual([]);
});

test('combat: side combo, up attack, down pogo, dash attack and enemy HP', async ({ page }) => {
  const errors = collectErrors(page);
  await startLevel(page, '1-1', 7);

  const result = await page.evaluate(async () => {
    const frames = async (n: number) => {
      for (let i = 0; i < n; i++) await new Promise((resolve) => requestAnimationFrame(resolve));
    };
    const key = (code: string, down: boolean) =>
      window.dispatchEvent(new KeyboardEvent(down ? 'keydown' : 'keyup', { code, bubbles: true, cancelable: true }));
    const game = (window as { __DECODING_SEASONS__?: any }).__DECODING_SEASONS__;
    const scene = game.scene.getScene('Game');
    const p = scene.player;
    const all = [...scene.groups.enemies.getChildren()];
    const waitFor = async (predicate: () => boolean, maxFrames = 90) => {
      for (let i = 0; i < maxFrames; i++) {
        if (predicate()) return true;
        await frames(1);
      }
      return predicate();
    };

    // Leave exactly one grounded bug as a training dummy with plenty of HP.
    const dummy = all.find(
      (e: any) => e.crowds && e.texture?.key === 'foe-bug' && typeof e.body?.setSize === 'function',
    );
    if (!dummy) throw new Error('no ground bug enemy found');
    for (const enemy of all) {
      if (enemy === dummy) continue;
      enemy.alive = false;
      if (enemy.body) enemy.body.enable = false;
      enemy.setActive(false).setVisible(false);
    }
    dummy.hp = 10;
    dummy.maxHp = 10;
    dummy.knockbackX = 0;
    dummy.speed = 0;
    // Chasers have a separate leap timer; keep the dummy planted.
    dummy.nextLeapAt = 1e12;
    dummy.leapAt = 0;
    await waitFor(() => p.body.blocked.down, 60);
    await frames(2);
    const groundY = p.y;
    const baseX = p.x;

    const resetPair = (offsetX = 44, offsetY = 2, gravity = true) => {
      p.body.reset(baseX, groundY);
      p.body.setVelocity(0, 0);
      dummy.alive = true;
      dummy.body.enable = true;
      dummy.body.setAllowGravity(gravity);
      dummy.body.reset(baseX + offsetX, groundY + offsetY);
      dummy.body.setVelocity(0, 0);
    };
    const waitReady = async () => {
      await waitFor(() => !scene.combat.attacking, 20);
      // readyAt is private in TS but a plain field at runtime.
      await waitFor(() => scene.time.now >= scene.combat.readyAt, 60);
    };
    const pressAttack = async () => {
      key('KeyJ', true);
      let kind: string | undefined;
      for (let i = 0; i < 8 && !kind; i++) {
        await frames(1);
        kind = scene.combat.activeKind;
      }
      key('KeyJ', false);
      return String(kind);
    };
    const faceRight = async () => {
      key('ArrowRight', true);
      await frames(1);
      key('ArrowRight', false);
      resetPair();
    };

    // --- three-hit side combo --------------------------------------------
    const kinds: string[] = [];
    const hpAfter: number[] = [];
    for (let i = 0; i < 3; i++) {
      await waitReady();
      await faceRight();
      const beforeHp = dummy.hp;
      const kind = await pressAttack();
      await waitFor(() => dummy.hp < beforeHp, 8);
      kinds.push(kind);
      hpAfter.push(beforeHp - dummy.hp);
    }

    // --- up attack --------------------------------------------------------
    await waitReady();
    resetPair(0, -64, false);
    await frames(1);
    key('ArrowUp', true);
    await frames(1);
    const upBefore = dummy.hp;
    const upKind = await pressAttack();
    await waitFor(() => dummy.hp < upBefore, 8);
    const upDamage = upBefore - dummy.hp;
    key('ArrowUp', false);

    // --- down attack pogo -------------------------------------------------
    await waitReady();
    p.body.reset(baseX, 180);
    p.body.setVelocity(0, 0);
    dummy.body.enable = true;
    dummy.body.reset(baseX, 240);
    dummy.body.setAllowGravity(false);
    dummy.body.setVelocity(0, 0);
    await frames(1);
    key('ArrowDown', true);
    await frames(1);
    const downBefore = dummy.hp;
    key('KeyJ', true);
    let downKind: string | undefined;
    let pogoVy = 0;
    for (let i = 0; i < 12; i++) {
      await frames(1);
      pogoVy = Math.min(pogoVy, p.body.velocity.y);
      downKind = downKind ?? scene.combat.activeKind;
      if (downKind && dummy.hp < downBefore) break;
    }
    key('KeyJ', false);
    key('ArrowDown', false);
    const downDamage = downBefore - dummy.hp;

    // --- dash attack ------------------------------------------------------
    await waitReady();
    resetPair(64, 2, true);
    await frames(2);
    key('ArrowRight', true);
    await frames(1);
    const dashBefore = dummy.hp;
    key('ShiftLeft', true);
    key('KeyJ', true);
    await frames(1);
    const dashKind = String(scene.combat.activeKind);
    key('KeyJ', false);
    key('ShiftLeft', false);
    await waitFor(() => dummy.hp < dashBefore, 8);
    const dashHit = dummy.hp < dashBefore;
    key('ArrowRight', false);

    // --- kill with melee --------------------------------------------------
    await waitReady();
    await waitFor(() => !p.isHurt(scene.time.now) && !p.dead, 60);
    dummy.hp = 1;
    resetPair(44, 2, true);
    await frames(2);
    key('ArrowRight', true);
    await frames(1);
    key('ArrowRight', false);
    resetPair(44, 2, true);
    await frames(1);
    const killKind = await pressAttack();
    await waitFor(() => !dummy.alive, 10);
    const killed = !dummy.alive;

    return {
      kinds,
      hpAfter,
      upKind,
      upDamage,
      downKind: String(downKind),
      downDamage,
      pogoVy,
      dashKind,
      dashHit,
      killKind,
      dummyHp: dummy.hp,
      playerDead: p.dead,
      killed,
    };
  });

  expect(result.kinds).toEqual(['side1', 'side2', 'side3']);
  expect(result.hpAfter).toEqual([1, 1, 1]);
  expect(result.upKind).toBe('up');
  expect(result.upDamage).toBe(1);
  expect(result.downKind).toBe('down');
  expect(result.downDamage).toBe(1);
  expect(result.pogoVy).toBeLessThan(-200);
  expect(result.dashKind).toBe('dash');
  expect(result.dashHit).toBe(true);
  expect(result.killed).toBe(true);
  expect(errors, errors.join('\n')).toEqual([]);
});

test('chasm trial: pull-grapple the anchor and land on the far side', async ({ page }) => {
  const errors = collectErrors(page);
  await startLevel(page, '1-3', 7);

  const result = await page.evaluate(async () => {
    const frames = async (n: number) => {
      for (let i = 0; i < n; i++) await new Promise((resolve) => requestAnimationFrame(resolve));
    };
    const key = (code: string, down: boolean) =>
      window.dispatchEvent(new KeyboardEvent(down ? 'keydown' : 'keyup', { code, bubbles: true, cancelable: true }));
    const game = (window as { __DECODING_SEASONS__?: any }).__DECODING_SEASONS__;
    const scene = game.scene.getScene('Game');
    const p = scene.player;
    const tile = scene.level.tileSize;
    const map: string[] = scene.levelDef.map;

    for (const enemy of [...scene.groups.enemies.getChildren()]) {
      enemy.alive = false;
      if (enemy.body) enemy.body.enable = false;
      enemy.setActive(false).setVisible(false);
    }

    // Locate the trial's pull anchor (row 10) and the gap it spans below.
    let anchorCol = -1;
    for (let row = 0; row < map.length; row++) {
      for (let col = 0; col < map[row].length; col++) {
        if (map[row][col] === 'o') {
          const below = map[15] ?? '';
          if (below[col - 6] === '.' && below[col + 4] === '#') anchorCol = col;
        }
      }
    }
    if (anchorCol < 0) throw new Error('chasm anchor not found');

    const groundY = 15 * tile - 14;
    const leftEdge = (anchorCol - 6) * tile;
    const rightEdge = (anchorCol + 4) * tile;
    p.body.reset(leftEdge - 8, groundY);
    p.body.setVelocity(0, 0);
    for (let i = 0; i < 60 && !p.body.blocked.down; i++) await frames(1);
    await frames(2);

    key('ArrowRight', true);
    key('KeyE', true);
    let attached = false;
    for (let i = 0; i < 20 && !attached; i++) {
      await frames(1);
      attached = Boolean(p.traversal.hook);
    }
    const mode = p.traversal.grappleMode;
    let arrived = false;
    for (let i = 0; i < 120 && !arrived; i++) {
      await frames(1);
      arrived = !p.traversal.hook;
    }
    // Air-dash right immediately after the pull releases to carry onto the ledge.
    key('ShiftLeft', true);
    await frames(1);
    key('ShiftLeft', false);
    let landed = false;
    for (let i = 0; i < 120 && !landed; i++) {
      await frames(1);
      landed = p.body.blocked.down && p.x > rightEdge - 8 && Math.abs(p.y - groundY) < 8;
    }
    key('ArrowRight', false);
    key('KeyE', false);
    return { attached, mode, arrived, landed, x: p.x, rightEdge, dead: p.dead };
  });

  expect(result.attached).toBe(true);
  expect(result.mode).toBe('pull');
  expect(result.arrived).toBe(true);
  expect(result.landed).toBe(true);
  expect(result.x).toBeGreaterThan(result.rightEdge - 8);
  expect(result.dead).toBe(false);
  expect(errors, errors.join('\n')).toEqual([]);
});

test('boss takes melee damage during its stunned window and flips weather', async ({ page }) => {
  const errors = collectErrors(page);
  await startLevel(page, '2-1', 7);

  const result = await page.evaluate(async () => {
    const frames = async (n: number) => {
      for (let i = 0; i < n; i++) await new Promise((resolve) => requestAnimationFrame(resolve));
    };
    const key = (code: string, down: boolean) =>
      window.dispatchEvent(new KeyboardEvent(down ? 'keydown' : 'keyup', { code, bubbles: true, cancelable: true }));
    const game = (window as { __DECODING_SEASONS__?: any }).__DECODING_SEASONS__;
    const scene = game.scene.getScene('Game');
    const p = scene.player;
    const boss = scene.boss;
    if (!boss) throw new Error('boss missing');

    // Stop all enemy projectiles and pin the boss in its stunned window.
    for (const child of [...scene.groups.projectiles.getChildren()]) child.destroy();
    boss.body.setVelocity(0, 0);
    // Melee cannot hurt the boss while it is attacking.
    boss.mode = 'attack';
    const attackModeHit = boss.takeHit(1, { fromX: p.x, dir: 1 });
    const hpWhileAttacking = boss.hp;
    boss.mode = 'stunned';
    boss.modeUntil = scene.time.now + 12000;
    p.body.reset(boss.x - 58, boss.y + 14);
    p.body.setVelocity(0, 0);
    await frames(4);
    const originalSeason = scene.seasonSystem.season;
    const hpBefore = boss.hp;

    key('ArrowRight', true);
    await frames(1);
    key('ArrowRight', false);
    await frames(1);
    // Put the player back after the facing nudge if physics moved them.
    p.body.reset(boss.x - 58, boss.y + 14);
    p.body.setVelocity(0, 0);
    key('KeyJ', true);
    await frames(2);
    key('KeyJ', false);
    const kind = scene.combat.activeKind;
    await frames(2);
    return {
      kind,
      attackModeHit,
      hpWhileAttacking,
      hpBefore,
      hpAfter: boss.hp,
      modeAfter: boss.mode,
      originalSeason,
      weatherAfter: scene.seasonSystem.mixed ? 'mixed' : scene.seasonSystem.season,
      dead: scene.player.dead,
    };
  });

  expect(result.kind).toBe('side1');
  expect(result.attackModeHit).toBe('none');
  expect(result.hpWhileAttacking).toBe(12);
  expect(result.hpBefore).toBe(12);
  expect(result.hpAfter).toBe(11);
  expect(result.modeAfter).toBe('attack');
  expect(result.weatherAfter).not.toBe(result.originalSeason);
  expect(result.dead).toBe(false);
  expect(errors, errors.join('\n')).toEqual([]);
});
