# Game Ending Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** After beating 2-1, play a happy ending that shows everything fixed.

**Architecture:** A new `ending` cutscene is queued after `epilogue` over the results screen. It reuses `CutsceneScene` and existing code-drawn sprites, so no new assets are needed.

**Tech Stack:** Phaser 3.90, TypeScript 5.9, Vitest, Playwright.

**Spec:** the Design section below.

## Design (needs approval)

Today the game ends on the `epilogue` dialogue over the results screen. The script's passing seasons and "End." were never built. The ending shows only the five World 1 seasons.

| Beat | What happens |
|---|---|
| 1 | Skies pass: Spring, Summer, Rainy, Autumn, Winter |
| 2 | System: `Redeploying v2.0… Wednesday, 9:00 AM.` |
| 3 | System: `5 seasons OK. 0 errors.` |
| 4 | Party: Patch and the five season guides on a sunny meadow, hopping, confetti |
| 5 | Old Compiler: `It all compiles. Every season.` |
| 6 | Sunny Daemon: `No loops, no leaks. I might even nap.` |
| 7 | Frozen Thread: `Nobody is waiting on anybody. Come join us.` |
| 8 | Patch: `Ship it. Not on a Friday.` |
| 9 | `THE END`, stays until Enter or tap |

Lines 2, 3 and 5-8 are new script and need your sign-off.

## Global Constraints

- No new image or audio files.
- Only the five World 1 seasons and their guides appear. No Hush, The Error or Garbage Collector.
- With reduced motion: no hops or confetti, and the skies change without fades.
- Skip and Esc work on every beat.
- The save format does not change.

## Review Focus

- Phone landscape (568x320): all six characters stay on screen, above the text box (Task 2).
- Skipping `epilogue` still plays `ending` (Task 3).
- Resize or rotation mid-scene keeps the current sky and party (Task 3).
- Existing boss e2e tests must not be blocked by the new overlay (Task 3).
- "THE END" does not auto-advance (Tasks 1 and 3).

---

### Task 1: Script and queue

**Files:**
- Modify: `src/content/cutscenes.ts`
- Test: `tests/unit/cutscenes.test.ts`

**Interfaces:**
- Produces: cutscene id `'ending'`; effects `'seasons' | 'party' | 'the-end'`; `Beat.hold?: boolean`

- [ ] **Step 1: Write the failing tests** (replace the old `2-1` assertion)

```ts
expect(scenesAfter('2-1')).toEqual(['epilogue', 'ending']);

it('ends on a held THE END card', () => {
  expect(CUTSCENES.ending.at(-1)).toEqual({ effects: ['the-end'], hold: true });
});
```

- [ ] **Step 2:** Run `npm test -- cutscenes`. Expected: FAIL.
- [ ] **Step 3:** Add the effects, `hold` and the beats from the Design table (beat 1 is `seasons`, beat 4 is `party`, beat 9 is `the-end` with `hold: true`). Change `STORY_AFTER` to `Partial<Record<string, CutsceneId[]>>` and have `scenesAfter` spread it.
- [ ] **Step 4:** Run `npm test -- cutscenes`. Expected: PASS.
- [ ] **Step 5:** Commit `feat: add ending script`.

### Task 2: Party line-up layout

**Files:**
- Create: `src/ui/endingLayout.ts`
- Test: `tests/unit/endingLayout.test.ts`

**Interfaces:**
- Produces: `endingLineup(w: number, h: number): Actor[]`, where `Actor = { texture: string; x: number; y: number; scale: number; originY: number; width: number }`

Order: spring, summer, rainy, Patch, autumn, winter. Cell width is `min(w / 6, 96)`. Scale is cell width divided by an art width of 80. `originY`: keepers 0.75, Patch 46/64. Floor `y` is `h - 184` when `isCompactViewport(w, h)`, else `h - 240 * uiScale(w, h)`.

- [ ] **Step 1: Write the failing test**

```ts
it.each([[568, 320], [844, 390], [1280, 720]])('fits %ix%i', (w, h) => {
  const actors = endingLineup(w, h);
  expect(actors).toHaveLength(6);
  actors.forEach((a, i) => {
    expect(a.x - a.width / 2).toBeGreaterThanOrEqual(0);
    expect(a.x + a.width / 2).toBeLessThanOrEqual(w);
    expect(a.y).toBeLessThan(h - 176);
    if (i) expect(a.x - a.width / 2).toBeGreaterThanOrEqual(
      actors[i - 1]!.x + actors[i - 1]!.width / 2 - 0.01);
  });
});
```

- [ ] **Step 2:** Run `npm test -- endingLayout`. Expected: FAIL.
- [ ] **Step 3:** Implement `endingLineup`.
- [ ] **Step 4:** Run `npm test -- endingLayout`. Expected: PASS.
- [ ] **Step 5:** Commit `feat: add ending line-up layout`.

### Task 3: Draw the ending

**Files:**
- Modify: `src/scenes/CutsceneScene.ts`
- Test: `tests/e2e/cutscene.spec.ts`
- Modify: `tests/e2e/{all-levels,boss-arena,boss-backdrop,regressions}.spec.ts` (add `'ending'` to `seenScenes`)

**Interfaces:**
- Consumes: Task 1 ids and effects; `endingLineup` from Task 2

- [ ] **Step 1: Write the failing test.** It uses the helpers already in the spec file.

```ts
test('2-1 ends with the epilogue, then the ending, which holds on THE END', async ({ page }) => {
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
  const onEnd = () => page.evaluate(() => {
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
  expect(await isActive(page, 'Result')).toBe(true);
});
```

- [ ] **Step 2:** Run `npx playwright test tests/e2e/cutscene.spec.ts --grep "THE END" --workers=1`. Expected: FAIL.
- [ ] **Step 3:** In `showBeat`, skip the wordless timer when `beat.hold`; give the `seasons` beat 3500 ms (700 ms per sky).
- [ ] **Step 4:** Add `drawSeasons(w, h)`. Pick the sky from elapsed time since the beat began, so a resize does not restart it. Colors come from `THEMES`.
- [ ] **Step 5:** Add `drawParty(w, h)`, drawn for the `party` beat and every later beat (same pattern as `fall`). Use `endingLineup`, the `-wave` or `-idle` animations, and staggered hop and confetti tweens.
- [ ] **Step 6:** Draw the `THE END` text in `MENU_FONT` near the top of the party.
- [ ] **Step 7:** Add `'ending'` to the four specs' `seenScenes`, then run `npm run typecheck && npm test && npm run test:e2e -- --workers=1`. Expected: the new test passes, with no new failures against a baseline run taken before Task 1.
- [ ] **Step 8:** Commit `feat: draw the game ending`.

### Task 4: Records

**Files:**
- Modify: `docs/PROGRESS.md`, `README.md`, `CUTSCENE_PLAN.md` (in project knowledge)

- [ ] **Step 1:** Add a dated log entry, mention the ending in the README, and add the approved script as scene 10.
- [ ] **Step 2:** Play it once: New Game, open 2-1, press F9. Check it on a phone in landscape.
- [ ] **Step 3:** Commit `docs: record game ending`.
