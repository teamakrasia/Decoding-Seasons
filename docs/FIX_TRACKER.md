# Performance & Bug Fix Tracker

Working checklist for the step-by-step optimization and bug-fix pass. Update this file
whenever a step lands. Do not start the next step until the current one is verified.

- Branch: `fix/postfx`
- Started: 2026-12-27

## Status

| Step | Scope                                                                      | Status  |
| ---- | -------------------------------------------------------------------------- | ------- |
| 1    | Release `SoftFilm` post pipeline on camera destroy; avoid duplicate attach | Done    |
| 2    | Replace or simplify the expensive full-screen shader                       | Next    |
| 3    | Make the graphics quality setting cover all expensive effects              | Pending |
| 4    | Reduce scenery runtime work (visible-only updates, cheaper low tier)       | Pending |
| 5    | Bake static scenery into chunked layers                                    | Pending |
| 6    | Merge tile rendering and cache generated levels per seed                   | Pending |
| 7    | Remove per-frame shadow physics queries and enemy-spacing allocations      | Pending |
| 8    | Lighten ambience/sky particles and resize rebuilds                         | Pending |

## Completed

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
