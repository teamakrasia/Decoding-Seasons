# AGENTS.md

Instructions for AI agents and developers working in this repository.

## Project at a glance

Decoding Seasons is an offline-capable 2D platformer built with Phaser 3 (Arcade physics), TypeScript (strict), and Vite. The story follows Patch, a hotfix deployed into a codebase whose seasons stopped compiling. The game has six levels across two worlds: five seasonal stages (`1-1`–`1-5`) and one boss arena (`2-1`).

- Entry point: `src/main.ts` — registers all Phaser scenes and exposes `window.__DECODING_SEASONS__`.
- Source root: `src/` (import alias `@/` → `src/`).
- Story/data: `src/content/` (plain data) and `src/levels/` (level JSON + registries).
- Unit tests: `tests/unit/` (Vitest). E2E tests: `tests/e2e/` (Playwright).
- Player/reference docs: `README.md` and `docs/`.
- Update log: **`docs/PROGRESS.md`** — read it for recent changes; update it after significant work.

Before non-trivial changes, read `README.md` and the relevant guide: `docs/EXTENDING.md` for content extensions, `docs/LEVEL_FORMAT.md` for level JSON, `docs/CHARACTERS.md` / `docs/ASSETS.md` for art, and `docs/TUNING.md` for physics/config.

## Commands

| Task | Command | Notes |
| --- | --- | --- |
| Dev server | `npm run dev` | Vite dev server |
| Type-check | `npm run typecheck` | `tsc --noEmit` |
| Unit tests | `npm test` | Vitest run |
| E2E tests | `npm run test:e2e` | Builds + previews on port `4317`; Playwright drives Chromium |
| Single E2E spec | `npx playwright test tests/e2e/<spec> --workers=1` | Use `--workers=1` if boot timeouts appear |
| Build | `npm run build` | Type-check + `vite build` into `dist/` |
| Validate levels | `npm run validate` | Runs the level JSON validator |
| Format | `npm run format` | Prettier |

Notes:
- Playwright's webServer builds and previews the game itself; no dev server needs to be running first.
- If E2E tests time out waiting for `Title` to become active under default parallelism, that is usually boot slowness on a loaded machine. Re-run that spec with `--workers=1` to confirm before treating it as a regression.
- `dist/`, `node_modules/`, `test-results/`, and Playwright reports are generated and git-ignored. Do not commit them.

## Architecture map

| Area | Where | What lives there |
| --- | --- | --- |
| Scenes | `src/scenes/` | `BootScene`/`PreloadScene` (asset load), `TitleScene`, `LevelSelectScene`, `GameScene`, `HudScene`, `PauseScene`, `HintScene`, `ResultScene`, `TutorialScene`, `SettingsScene`, `HighScoreScene`, `CutsceneScene` |
| Systems | `src/systems/` | `SaveManager` (`save`), `GameState` (`gameState`), `InputManager` (`input`, `bindKeyOnce`), `LevelManager`, `SeasonSystem`, `Hardcore`, `MobileShell`, `device`, `FullscreenController` |
| Content | `src/content/` | `player.ts` (hero spec), `cutscenes.ts` (speakers, beats, story script), `index.ts` (entity registrations) |
| Entities | `src/entities/` | Player, NPC, pickups, enemies, boss, projectiles — registered by type string via `src/core/Registry.ts`; `movement/` (`Traversal.ts`, `moves.ts`) for wall/vine/grapple/dash rules; `combat/` (`MeleeCombat.ts`, `attack.ts`) for melee, combos, pogo and dash attacks |
| Levels | `src/levels/` | Level JSON under `world1/` and `world2/`; `worlds.ts` (world/level registry, unlocks, seeds); `generator.ts` (procedural layouts); `trials.ts` (progressive wall/dash/chasm traversal trials) |
| Config | `src/config/` | `game.ts` (dimensions, `SCENES`, save keys), `physics.ts` (`TUNING`), `seasons.ts`, `theme.ts`, `hardcore.ts`, `powerups.ts`, `boss.ts`, `generation.ts`, `backdrops.ts` |
| UI | `src/ui/` | Cream panels, `MenuButton`, toggles, touch controls, tuning panel, compact/mobile layout |
| Art | `src/art/` | Procedural sheets (`sheets.ts`, baked by `register.ts`), `heroMotion.ts` (hero animation selection, dust, afterimages), items/UI art |
| Core | `src/core/` | Textures (`TEX`), audio, animations, event bus, registry, backgrounds, viewport |
| Utils | `src/utils/` | Math helpers, level validation (including climb/anchor warnings), and `levelReachability` (passability checks with vines, air-dash and pull-grapple) |

Data flow basics:
- Levels are JSON specs; entities are created via `registerEntity('type', factory)` in `src/content/index.ts`. Unknown types warn and are skipped rather than crashing.
- Scene switching uses `SCENES` keys from `src/config/game.ts`. Scenes share state through `gameState`, `save`, and the event bus.
- Save keys: `decoding-seasons.save.v1` (`SAVE_KEY`) and `decoding-seasons.tuning.v1` (`TUNING_KEY`); hardcore state has its own key in `src/systems/Hardcore.ts`. The project was previously named `decodify`; do not reintroduce `decodify.*` keys or `__DECODIFY__` globals.

## Testing and the test hook

- `window.__DECODING_SEASONS__` is the live `Phaser.Game`. E2E tests use it to inspect/start scenes and move the player (e.g. `game.scene.isActive('Game')`).
- Prefer `expect.poll` for scene transitions.
- Unit tests cover pure/data logic (save migration, level validation, registry, generator, movement/attack rules, trials, etc.). Add unit tests for logic and Playwright tests for scene flow and UI.
- Headless software WebGL is very slow (~330 ms/frame); timing-sensitive gameplay/combat E2E specs launch Chromium with `--disable-webgl --disable-gpu` (Canvas renderer) and a small viewport, as in `tests/e2e/advanced-movement-combat.spec.ts`.

## Conventions and gotchas

- TypeScript is strict; keep types accurate and avoid `any` (test page-eval code may use it).
- Use the `@/` alias for `src/` imports.
- Keep content data-driven: story lines in `src/content/cutscenes.ts`, levels in JSON, tunables in `src/config/`.
- Keep saves backward compatible: extend `SaveManager.migrate()` defensively and default new fields when loading older saves.
- Verify texture keys against `BootScene.ts`, `src/core/textures.ts`, and `src/art/sheets.ts` before referencing them. A wrong key silently renders a blank image instead of throwing. Known keys: `hero-v2` / `hero-v2-hd` (baked hero sheets; `player-*` animations), `foe-*` enemy sheets, `keeper-*` NPCs, `foe-boss` / boss art, `tile-vine*`, `anchor-pull`, `anchor-swing`.
- Enemy melee: `Enemy.takeHit(damage, hit)` handles HP, hit-stun, knockback, flash and death; stomps still one-hit ordinary enemies. Flyers (`Swooper`, `RaceCondition`, `NullPointer`) set `hp = 1`. The boss only takes damage while `mode === 'stunned'` (`canBeHit()` / `takeHit()` delegate to `tryStomp()` + `GameScene.onBossDamaged`).
- Movement/combat tuning lives in `TUNING` / `TUNING_META` (`src/config/physics.ts`). Movement priority: dead > hurt > dash > grapple > climb > wall-slide/air > ground; attacks are an overlay allowed on ground/air/dash and blocked in hurt/dead/climb/grapple.
- Cutscene system:
  - `src/content/cutscenes.ts` defines `SPEAKERS`, `CUTSCENES`, and `chatFor(levelId)`.
  - `playCutscene(from, id, onDone, { replay })` starts `CutsceneScene`. `TitleScene.startNewGame()` passes `replay: true`, so the intro always plays on New Game.
  - `overlayCutscene(from, id)` plays post-level season chats once per save on top of `ResultScene` and blocks input underneath until the chat ends.
  - Seen cutscene ids persist in `save.seenScenes` (`save.hasSeen` / `save.markSeen`).
- Responsive/mobile code uses safe-area insets and `src/systems/device.ts` helpers (`isCompactViewport`, `isTouchFirst`, `safeAreaBounds`, `prefersMobileLayout`). Check layout changes at compact and landscape sizes.
- Follow existing code style (`.prettierrc`) and keep comments focused on intent.

## Change workflow

1. Inspect the relevant code and docs; check `docs/PROGRESS.md` for recent context.
2. Implement the smallest coherent change and preserve existing architecture and naming.
3. Add or update tests for behavior changes.
4. Verify:
   - Always: `npm run typecheck` and `npm test`.
   - UI/scene/flow changes: run the relevant Playwright spec(s) (or `npm run test:e2e`; use `--workers=1` if boot-timeout flakes appear).
   - Level JSON changes: `npm run validate`.
   - Full cross-check: `npm run build`.
5. Update docs:
   - **Update `docs/PROGRESS.md` after significant changes** (new feature, behavior/UX change, bug fix, refactor, tooling/config change, architecture/doc change). Add a new dated entry at the top of the log with what changed, files touched, and verification performed. Never delete or rewrite prior entries.
   - Update `README.md` and/or `docs/` when controls, public behavior, data formats, save keys, or setup/architecture change.
   - Keep this `AGENTS.md` current if structure or workflows change.
6. Do not leave generated artifacts (`dist/`, `test-results/`, etc.) tracked or committed.

## Reference docs

- `README.md` — full feature, controls, tech-stack, and testing reference.
- `docs/EXTENDING.md` — extension points (NPCs, enemies, hero art, pickups, themes, levels, audio).
- `docs/LEVEL_FORMAT.md` — level JSON schema and authoring.
- `docs/CHARACTERS.md`, `docs/ASSETS.md` — art and asset pipeline.
- `docs/TUNING.md` — physics and tuning panel.
- `docs/PROGRESS.md` — current state and chronological update log.
