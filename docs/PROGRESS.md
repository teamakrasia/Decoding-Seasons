# Progress & Updates

Living record of significant changes to Decoding Seasons. Add new entries at the top of the [Log](#log) (newest first) and keep past entries intact. See `AGENTS.md` for the update rule.

## Current state

- Playable end to end: five seasonal levels (`1-1`–`1-5`) in World 1 (`Meadow.exe`) and the boss arena (`2-1`) in World 2 (`Core.dll`).
- Story: intro cutscene on New Game plus seasonal post-level chats (`src/content/cutscenes.ts`). The intro always replays on New Game; season chats play once per save.
- Persistence: `localStorage` keys `decoding-seasons.save.v1` (progress, bests, settings, seen cutscenes), `decoding-seasons.tuning.v1` (live tuning overrides), plus hardcore state (`src/systems/Hardcore.ts`).
- Tests: Vitest unit suite (`npm test`) and Playwright E2E suite (`npm run test:e2e`).
- Docs: `README.md`, `docs/*`, `AGENTS.md`, and this log.

## Log

### 2026-12-25 — Cutscenes, portrait fix, New Game replay, agent docs
- **Changed**
  - Added the cutscene system: story script (`src/content/cutscenes.ts`), `CutsceneScene` (portrait dialogue, typewriter, skip, shake/flicker effects), intro on New Game, and once-per-save seasonal chats overlaid on the Result screen (`save.seenScenes`).
  - Fixed Patch's cutscene portrait by using the real hero texture key `player-hero` instead of `demo-hero` (which no longer exists and left a blank portrait box).
  - New Game now always plays the intro cutscene: `playCutscene` accepts `{ replay: true }` and `TitleScene.startNewGame()` passes it. Season chats still play once per save.
  - Added `AGENTS.md` with project instructions, architecture map, workflows, and doc-maintenance rules.
  - Added `docs/PROGRESS.md` (this log).
- **Files**: `src/content/cutscenes.ts`, `src/scenes/CutsceneScene.ts`, `src/scenes/TitleScene.ts`, `src/scenes/ResultScene.ts`, `src/systems/SaveManager.ts`, `src/config/game.ts`, `src/main.ts`, `tests/unit/cutscenes.test.ts`, `tests/e2e/cutscene.spec.ts`, `tests/e2e/mobile.spec.ts`, `tests/e2e/smoke.spec.ts`, `AGENTS.md`, `docs/PROGRESS.md`
- **Verified**: `npm run typecheck`; `npm test` (55 passing); Playwright cutscene/mobile/smoke specs with `--workers=1`; browser check of Patch's portrait during a cutscene.

### 2026-12-25 — Restore single boss level and fix game name (`17b10af`)
- Renamed the project/game from `decodify` to `decoding-seasons` (save key `decodify.save.v1` → `decoding-seasons.save.v1`, tuning key, window global `__DECODIFY__` → `__DECODING_SEASONS__`, docs/PWA metadata).
- Restored World 2 to a single boss level (`2-1 The Error`), removing the extra World 2 level files and references.
- Updated README/docs to match.

### 2026-12-23 — Boss fight and World 2 level-select updates (`c15a2ad`, `bc03da8`)
- Updated boss fight behavior and added level-selection support for World 2.

### 2026-12-21 — World 1 backdrop polish (`11797ce`, `23e8844`)
- Layered World 1 backdrops and reused them on result screens; improved backgrounds for World 1 levels.

### 2026-12-16 — Input, hero sprite, and mobile fixes (`ff696a2`, `04deccb`, `32651c2`, `fdb0cd7`)
- Fixed gameplay input and collectible regressions; updated the hero sprite; prevented the fullscreen button from stealing Space focus; added phone support.

### 2026-12-13 — UI polish (`5062ba6`)
- Major and minor UI fixes and visual updates.

### 2026-12-08 — Audio, pause menu, hints, and boss phases (`8714bc8`, `95aaaa2`, `6d505f9`)
- Added stage/boss music and browser-synthesized SFX.
- Added the Figma-based pause menu and structured level hint cards.
- Fixed boss fight phases, autumn wind, and season meters.

### Earlier
- Built the six-level structure, seasonal hazards, power-ups, procedural generation, data-driven level/entity system, menus, save/progression, hardcore mode, and tests. See `git log` and `README.md` for details.
