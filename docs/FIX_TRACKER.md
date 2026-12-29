# Performance & Bug Fix Tracker

Working checklist for the step-by-step optimization and bug-fix pass. Update this file
whenever a step lands. Do not start the next step until the current one is verified.

- Branch: `fix/postfx`
- Started: 2026-12-27

## Status

| Step | Scope                                                                      | Status  |
| ---- | -------------------------------------------------------------------------- | ------- |
| 1    | Release `SoftFilm` post pipeline on camera destroy; avoid duplicate attach | Done    |
| 2    | Replace or simplify the expensive full-screen shader                       | Done    |
| 3    | Make the graphics quality setting cover all expensive effects              | Done    |
| 3b   | Restore rich old background look on Low by baking static textures          | Done    |
| 4    | Reduce scenery runtime work (visible-only updates, cheaper low tier)       | Next    |
| 5    | Bake static scenery into chunked layers                                    | Pending |
| 6    | Merge tile rendering and cache generated levels per seed                   | Pending |
| 7    | Remove per-frame shadow physics queries and enemy-spacing allocations      | Pending |
| 8    | Lighten ambience/sky particles and resize rebuilds                         | Pending |

## Completed

### Step 3b - Baked rich background restoration for Low (Done)

- **Problem:** Step 3's Low profile was fast but visually too minimal (only 3
  static ridge strata and no rich scenery/sky details). The user asked to
  restore the old rich background look on Low.
- **Change:** added `src/core/bakedScenery.ts` which draws the rich scenery/sky
  composition once into canvas textures (gradient-safe) and renders them as a
  small set of Images with the same scroll factors/depths. Low now uses baked
  static layers instead of live per-frame Graphics/sway/particles:
  - `createScenery` (Low) bakes the full 5-layer scenery (ridges, trees,
    cabins, seasonal props, landmarks, mist) into static images;
  - `createSpringSky` (Low) bakes sky bands, sun, static clouds, and ranges;
  - non-spring procedural backgrounds bake sun/hills/clouds on Low;
  - menu/title scenery uses baked static spring scenery on Low;
  - weather particles and expensive postfx remain off on Low.
- **Assets:** `BOSS_COVER_CARD` now uses `public/cards/the-error.png`
  (`card-error-img`) loaded in `PreloadScene`.
- **Tests:** updated `tests/e2e/quality.spec.ts` (rich baked Low background,
  still <= 20 background objects, no postfx/weather emitters).
- **Verified:** `npm run typecheck`; `npm test` (18 files, 95 tests);
  `npm run build`; `npx playwright test tests/e2e/quality.spec.ts --workers=1`;
  `npx playwright test tests/e2e/smoke.spec.ts --workers=1` (2/2);
  `npx playwright test tests/e2e/mobile.spec.ts --workers=1`.
- **Status:** uncommitted on `fix/postfx`, pending user phone verification.

### Step 3 — Real low-graphics profile for phones (Done)

- **Problem:** the `High graphics` toggle only affected post-processing, glow
  and shadows. Phones still built and animated all scenery, spring sky/clouds,
  foreground tufts, weather particles, falling scenery and menu clouds, and
  older phone saves defaulted to High.
- **Change:** added `src/systems/quality.ts` and made Low a real profile across
  gameplay and menus:
  - touch-first devices default to Low; old touch saves without an explicit
    choice migrate to Low, while an explicit High choice still persists;
  - `createScenery` on Low keeps three static ridge strata and cabins, and skips
    trees, detailed props, windmills, sway updates, glow, birds, sky life and
    foreground tufts;
  - spring sky uses two static clouds, a plain sun and coarser ridges on Low;
  - `Ambience` and `SeasonSystem` skip weather particles on Low;
  - title/menu backdrops use fewer clouds and coarser sky gradients on Low.
- **Tests:** `tests/e2e/quality.spec.ts` emulates a touch phone, starts `1-1`
  and asserts no camera post pipeline, no weather emitters and a small static
  backdrop object count. Unit tests cover touch default, old-save migration and
  persistent explicit High.
- **Verified:** `npm run typecheck`; `npm test` (18 files, 95 tests);
  `npm run build`; `npx playwright test tests/e2e/quality.spec.ts --workers=1`
  passed; `tests/e2e/smoke.spec.ts` passed 2/2; `tests/e2e/mobile.spec.ts`
  passed. Still uncommitted on `fix/postfx` pending phone verification.

### Step 2 — Cheaper full-screen grading (Done)

- **Problem:** the `SoftFilm` fragment shader took 17 texture samples per pixel
  per frame (16 taps for bloom plus the base image), which is costly on phones.
- **Change:** the shader now takes a single base sample and applies only the
  gentle ACES blend. The 8-direction bloom loop and `uTexel` uniform are gone;
  existing additive glow sprites keep the bloom look.
- **Verified:** `npm run typecheck`; `npm test` (18 files, 91 tests);
  `npx playwright test tests/e2e/postfx.spec.ts --workers=1` passed; smoke suite
  passed 2/2 (the completion test that timed out at Step 1 now passes). Not
  committed yet — waiting for phone verification.

### Step 1 — SoftFilm pipeline lifecycle (Done)

- **Problem:** Phaser's `Camera.destroy()` does not reset post pipelines. Each
  `GameScene` create/restart added another `SoftFilm` instance to
  `renderer.pipelines.postPipelineInstances`.
- **Change:** `src/core/postfx.ts` now skips attaching when `SoftFilm` is already
  on the main camera, and resets the camera's post pipeline from the camera's
  `DESTROY` event so the pipeline is released on scene shutdown/restart.
- **Test:** `tests/e2e/postfx.spec.ts` attaches `SoftFilm`, restarts `1-1` three
  times, and checks that renderer and camera counts stay at 1.
- **Verified:** `npm run typecheck`; `npm test` (18 files, 91 tests);
  `npx playwright test tests/e2e/postfx.spec.ts --workers=1` passed.
  `tests/e2e/smoke.spec.ts` movement test passed; the completion test timed out
  in headless software rendering at existing low FPS and should be rechecked
  after Step 2, since this step only changes the shutdown path.
