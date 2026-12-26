import { expect, test, type Page } from '@playwright/test';

const isActive = (page: Page, key: string) =>
  page.evaluate(
    (k) => Boolean((window as { __DECODING_SEASONS__?: any }).__DECODING_SEASONS__?.scene.isActive(k)),
    key,
  );

async function newGame(page: Page): Promise<void> {
  await page.goto('/');
  await expect.poll(() => isActive(page, 'Title')).toBe(true);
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
  await page.goto('/');
  await expect.poll(() => isActive(page, 'Title')).toBe(true);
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
