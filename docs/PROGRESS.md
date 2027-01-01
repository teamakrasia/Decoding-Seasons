# Progress & Updates

Living record of significant changes to Decoding Seasons. Add new entries at the top of the [Log](#log) (newest first) and keep past entries intact. See `AGENTS.md` for the update rule.

## Current state

- Playable end to end: five seasonal levels (`1-1`–`1-5`) in World 1 (`Meadow.exe`) and the boss arena (`2-1`) in World 2 (`Core.dll`).
- Story: intro cutscene on New Game, seasonal post-level chats, boss/epilogue scenes, and the celebratory `ending` cutscene after `2-1` (`src/content/cutscenes.ts`). New Game clears seen cutscenes and replays the intro, so story cutscenes can be seen again on a fresh run; during normal play, cutscenes still mark as seen once watched/skipped.
- Persistence: `localStorage` keys `decoding-seasons.save.v1` (progress, bests, settings, seen cutscenes), `decoding-seasons.tuning.v1` (live tuning overrides), plus hardcore state (`src/systems/Hardcore.ts`).
- Tests: Vitest unit suite (`npm test`) and Playwright E2E suite (`npm run test:e2e`).
- Docs: `README.md`, `docs/*`, `AGENTS.md`, and this log.

## Log

### 2027-01-01 - Ending/credits flow, boss cutscene music cues and polish pass
- **Changed**: Reworked the ending sequence and what follows it. `CutsceneScene` now draws real painted World 1 backdrops during the season pass (baked Spring scenery with a wider pan, `keySalt` per season so crossfades never destroy a live texture), slows the crossfade to 3 s per season, hides `ResultScene` with an opaque backing, reuses `MenuBackdrop` for the party so it hands off to the credits without a seam, and transitions automatically after `THE END` (3.8 s) instead of waiting for a key. Dialogue panels are drawn with direct Graphics, plus letterbox bars, portrait slide-in/bob and a pulsing continue cue.
- **Credits**: `CreditsScene` got an intro phase (title fade-in then rolling credits), automatic return to the title after the closing card, and `fadeOutMusic()` (`src/core/audio.ts`). `ResultScene` keeps `afterBoss` playing when clearing 2-1; `GameScene` switches to `afterBoss` the instant The Error is defeated.
- **Music**: added Strudel sources + rendered MP3s `boss-cutscene.mp3` (86 BPM, A minor), `boss-final-cutscene.mp3` (140 BPM, D minor/Phrygian), `boss-defeat-cutscene.mp3` (76 BPM, F major) and `after-boss.mp3` (78 BPM, F major); `ending.wav` (supplied). `musicMap` gained `ending`, `bossCutscene`, `bossFinalCutscene`, `bossDefeatCutscene`, `afterBoss`; `CutsceneScene` maps `boss-intro` → boss-cutscene, `boss-last-hp` → boss-final-cutscene, `definition` → boss-defeat-cutscene, `epilogue` → after-boss, `ending` → ending. All music plays with `loop: true`.
- **Other**: `BootScene` loading screen (`LOADING... XX%` bar with Patch running); wind direction text only in the HUD chip; magnet coin pull no longer fights a bobbing tween; `SettingsScene` heading clearance; `Shooter` turret redesign + tracking barrel; `Spring` bottom-anchored squash; darker autumn ground palette; `MenuBackdrop` cloud positions persist across rebuilds; ending layout stands the party on the grass line.
- **Files**: `src/scenes/{BootScene,CutsceneScene,CreditsScene,GameScene,ResultScene,SettingsScene}.ts`, `src/core/{audio,musicMap,bakedScenery,textures}.ts`, `src/art/sheets.ts`, `src/entities/{Spring.ts,enemies/Shooter.ts}`, `src/ui/{menuBackdrop,menuTheme,endingLayout}.ts`, `src/levels/world2/2-1 The Error.json`, `audio-production/strudel/{boss-cutscene,boss-final-cutscene,boss-defeat-cutscene,after-boss}.strudel.js`, `public/audio/*.mp3`, `scripts/render-music.mjs`, `tests/unit/endingLayout.test.ts`, `README.md`, `public/audio/README.md`, `audio-production/documentation/audio-implementation.md`, `AGENTS.md`, `docs/CREDITS_SCRIPT.md`, `docs/PROGRESS.md`.
- **Verified**: `npm run typecheck` passed; `npm test` passed (21 files, 129 tests, incl. updated `endingLayout` grass-line assertions); `npm run audio -- --verify` passed (14/14 OK, all tracks render/loop cleanly); `boss-final-cutscene` re-rendered to remove the decoded-peak warning.

### 2026-12-30 - Happy ending cutscene after 2-1
- **Changed**: Added the `ending` cutscene queued after `epilogue` over the `2-1` results screen (even if `epilogue` is skipped). Shows the five World 1 skies passing (Spring → Summer → Rainy → Autumn → Winter), system redeploy lines, a celebratory meadow party with Patch and the five season guides (waving/hopping with confetti, respecting reduced motion), closing dialogue, and a held `THE END` card with a continue prompt until Enter/tap. Reuses existing HD code-drawn sprites with corrected `192 px` frame scaling (`ART_WIDTH = 192`) in `src/ui/endingLayout.ts`.
- **Files**: `src/content/cutscenes.ts`, `src/ui/endingLayout.ts`, `src/scenes/CutsceneScene.ts`, `tests/unit/cutscenes.test.ts`, `tests/unit/endingLayout.test.ts`, `tests/e2e/cutscene.spec.ts`, `tests/e2e/all-levels.spec.ts`, `tests/e2e/boss-arena.spec.ts`, `tests/e2e/boss-backdrop.spec.ts`, `tests/e2e/regressions.spec.ts`, `README.md`, `docs/PROGRESS.md`, `docs/superpowers/plans/2026-12-30-game-ending.md`
- **Verified**: Visual scaling corrected from `ART_WIDTH = 80` to `ART_WIDTH = 192` to match `hdSheets` (`64 * HD = 192 px`). Run `npm run typecheck && npm test && npm run test:e2e -- --workers=1` locally after applying (sandbox has no `node_modules` / internet).

### 2026-12-29 - Mobile jump reliability and boss-win result backdrop
- **Changed**: Fixed intermittent mobile jump failure by configuring Phaser for multitouch (`input.activePointers: 4`) and hardening on-screen controls: jump/arrow hit areas now cover the full button corners, left/right slide detection uses the same hit geometry, and touch controls get a small bottom safety lift when safe-area inset is 0. Boss-win result screen (`2-1`) now uses the spring backdrop instead of the corrupted boss backdrop.
- **Files**: `src/main.ts`, `src/ui/TouchControls.ts`, `src/scenes/ResultScene.ts`, `tests/e2e/mobile.spec.ts`, `docs/PROGRESS.md`
- **Verified**: `npx tsc --noEmit` passed; `npm test` passed (19 files, 111 tests). `npx playwright test tests/e2e/mobile.spec.ts --workers=1 --timeout=90000` passed the new two-thumb case (`hold right + tap jump`, 1/1) but the older single-tap rotate/landscape test flaked in this slow environment (boot/poll timeout); a direct Playwright+CDP check against the dev build confirmed single-touch and two-thumb jump both register with 5 active pointers.

### 2026-12-29 - Settings layout fits graphics/fullscreen toggles cleanly
- **Changed**: Reworked the Settings screen layout so the added High graphics and Full screen controls no longer crowd the panel. Desktop/tablet now uses content-based vertical insets (instead of the full decorative nine-slice rim), grouped row spacing (audio / display / divider / data), and footer-safe status/hint placement. Compact/short screens now use a label-above-control grid (3 columns on landscape phones, 2 on narrow portrait, 1 as fallback) so 44px touch controls fit without overlap; keyboard focus supports left/right in the grid.
- **Files**: `src/scenes/SettingsScene.ts`, `src/ui/settingsLayout.ts`, `tests/unit/settingsLayout.test.ts`, `docs/PROGRESS.md`
- **Verified**: `npm run typecheck` passed; `npm test` passed (20 files, 125 tests). Agent Browser screenshots were captured for Settings at 1280x720, 844x390, and 800x600 (session closed after capture).

### 2026-12-29 - Main menu actors laid out around the menu UI
- **Changed**: Main-menu decorations (Patch, platforms, and patrolling bugs) now respect the actual title and button footprint instead of fixed screen fractions. Desktop uses up to three stepped platforms in the right-hand band; compact landscape tucks ledges into the right gutter beside the 2x3 grid; portrait stacks two ledges between the grid and Patch. Bug patrol padding accounts for the HD sprite half-width so bugs stay fully on their platforms, sprites stay anchored on the platform top, and actor scales are closer to their pre-HD sizes. Added `src/ui/titleDecor.ts` for the layout math.
- **Files**: `src/scenes/TitleScene.ts`, `src/ui/titleDecor.ts`, `tests/unit/titleDecor.test.ts`, `docs/PROGRESS.md`
- **Verified**: `npm run typecheck` passed; `npm test` passed (19 files, 111 tests); browser screenshots checked at 1280x720, 800x600, 844x390 and 390x844 (no UI overlaps, clipped/overhanging platforms, or hidden actors); keyboard flow Title → New Game → Cutscene confirmed in browser. `npx playwright test tests/e2e/smoke.spec.ts --workers=1` still timed out waiting for `Title` in this environment because the preview build's Preload takes ~5s before Title becomes active (the same pre-existing boot slowness noted in AGENTS; a direct browser check reported no runtime errors).

### 2026-12-29 - Keep the shield ring on Patch during the boss cinematic
- **Changed**: The shield ring is now synced to Patch during the final-phase hop, landing, dialogue, and resume (`syncShieldRing()`), instead of being left behind on the boss while `updatePowerUps()` is skipped during the cinematic.
- **Files**: `src/scenes/GameScene.ts`, `tests/e2e/cutscene.spec.ts`, `docs/PROGRESS.md`
- **Verified**: `npm run typecheck` passed; `npm test` passed (18 files, 97 tests); `npx playwright test tests/e2e/cutscene.spec.ts --grep "final phase" --workers=1` passed, including frame-sampled checks that the shield ring stays centered on Patch and moves away from the boss during the arc.

### 2026-12-29 - Boss final-phase transition cinematic
- **Changed**: At the 1 HP final phase in 2-1, the boss fight now freezes for a transition beat before the `boss-last-hp` chat: Patch arcs and flips to a clear safe floor spot (`findBossSafeSpot`), the boss plays its rage transformation with camera shake/glitch bursts, and the weather flips to mixed at the peak. The last-HP dialogue opens after the transformation (if unseen), then the fight resumes with boss timers reset, transient input cleared, and a short invulnerability window so Patch cannot land on the boss or take damage. Pause, restart, hint, cheat, and damage interactions are guarded during the sequence.
- **Files**: `src/scenes/GameScene.ts`, `src/entities/enemies/Boss.ts`, `src/entities/Player.ts`, `src/utils/bossArena.ts`, `tests/unit/bossArena.test.ts`, `tests/e2e/cutscene.spec.ts`, `docs/PROGRESS.md`
- **Verified**: `npm run typecheck` passed; `npm test` passed (18 files, 97 tests); `npm run validate` passed (6 levels); `npx playwright test tests/e2e/cutscene.spec.ts --workers=1` passed the new 2-1 final-phase test and the 2-1 hold/taunt test (older gameplay-flow tests in that spec timed out in this environment on slow boot/scene transitions); `npx playwright test tests/e2e/boss-arena.spec.ts --workers=1` passed the chase/jump and moving-platform tests, while the drop test failed on a pre-existing drop-timing issue (power-up count 1 instead of 0 at opening).

### 2026-12-29 - New Game replays cutscenes + F9 level-clear cheat
- **Changed**: New Game now clears saved seen-cutscene IDs (`save.resetSeenScenes()`) before replaying the intro, so story/boss/win cutscenes replay on a fresh run without wiping unlocks, bests, or settings. Added an `F9` debug/QA cheat in `GameScene` to instantly clear the current level (goes to Result, so post-level cutscenes can be checked quickly).
- **Files**: `src/systems/SaveManager.ts`, `src/scenes/TitleScene.ts`, `src/scenes/GameScene.ts`, `tests/unit/saveManager.test.ts`, `README.md`, `docs/PROGRESS.md`
- **Verified**: `npm run typecheck` passed; `npm test` passed (18 files, 96 tests). `npm run build` passed. `npx playwright test tests/e2e/cutscene.spec.ts --workers=1` failed in this run at Title boot timeout (`openTitle/newGame` waiting for `Title` active)  same boot-flake pattern noted in AGENTS; not a type/build regression.

### 2026-12-29 - 2-1 pause fix and boss taunts
- **Changed**: enemy AI and the level update now wait while physics is paused (story scenes and level tips), so the boss no longer throws and water no longer drains. Boss timers restart when a tip closes. `BOSS_TAUNTS` show as toasts on the matching weather flips.
- **Files**: `src/entities/Enemy.ts`, `src/scenes/GameScene.ts`, `tests/e2e/cutscene.spec.ts`
- **Verified**: typecheck, unit tests, e2e. Failing before this change too: the card-art check in `boss-backdrop` and the drop test in `boss-arena`. The platform-ride test in `boss-arena` is intermittent.

### 2026-12-27 - Fix step 3b: baked rich backgrounds on Low graphics

- **Changed**: Restored the rich old background look for Low graphics by baking scenery/sky into static canvas textures instead of re-enabling per-frame live scenery. src/core/bakedScenery.ts bakes full 5-layer scenery (ridges, trees, cabins, seasonal props, landmarks, mist), spring sky (bands, sun, static clouds, ranges), and non-spring procedural sun/hills/clouds into a few Images with the same scroll factors/depths. Menu/title spring scenery uses the same baked path on Low. Weather particles and expensive postfx remain off on Low.
- **Assets**: World 2 level-select error card now uses public/cards/the-error.png (card-error-img) loaded in PreloadScene; BOSS_COVER_CARD points to that texture.
- **Files**: src/core/bakedScenery.ts (new), src/core/graphics.ts, src/core/background.ts, src/core/springSky.ts, src/ui/menuBackdrop.ts, src/scenes/TitleScene.ts, src/scenes/BootScene.ts, src/config/backdrops.ts, 	ests/e2e/quality.spec.ts, docs/FIX_TRACKER.md, docs/PROGRESS.md.
- **Verified**: 
pm run typecheck; 
pm test (18 files, 95 tests); 
pm run build; 
px playwright test tests/e2e/quality.spec.ts --workers=1; 
px playwright test tests/e2e/smoke.spec.ts --workers=1 (2/2); 
px playwright test tests/e2e/mobile.spec.ts --workers=1. Dev server running on http://192.168.0.102:5173/.
- **Status**: Uncommitted on ix/postfx, pending user phone verification.

### 2026-12-27 - Fix step 3: real Low graphics profile for phones

- **Changed**: Low graphics now covers gameplay and menu scenery, not just post-processing and shadows. Touch-first devices default to Low, and older phone saves without an explicit graphics choice migrate to Low; an explicit High choice still persists.
- **Scenery/effects**: Low keeps three static ridge strata on menus and levels, and skips trees, detailed props, windmills, sway updates, glow, birds, sky life, spring foreground tufts, weather particles, title/menu excess clouds and fine sky gradients. Added `src/systems/quality.ts` for the shared check.
- **Tests**: added unit coverage for touch defaults, old-save migration and persistent High, plus `tests/e2e/quality.spec.ts` emulating a touch phone and checking the Low profile has no post pipeline, no weather emitters and a small backdrop object count.
- **Files**: `src/systems/SaveManager.ts`, `src/systems/quality.ts`, `src/core/postfx.ts`, `src/core/graphics.ts`, `src/core/springSky.ts`, `src/core/ambience.ts`, `src/systems/SeasonSystem.ts`, `src/scenes/TitleScene.ts`, `src/ui/menuBackdrop.ts`, `tests/unit/saveManager.test.ts`, `tests/e2e/quality.spec.ts`, `docs/FIX_TRACKER.md`, `docs/PROGRESS.md`.
- **Verified**: `npm run typecheck`; `npm test` (18 files, 95 tests); `npm run build`; `npx playwright test tests/e2e/quality.spec.ts --workers=1` passed; `tests/e2e/smoke.spec.ts` passed 2/2; `tests/e2e/mobile.spec.ts` passed. Uncommitted on `fix/postfx` pending phone verification.
### 2026-12-27 - Fix step 2: cheaper full-screen grading

- **Changed**: `SoftFilm` no longer runs the 17-sample-per-pixel bloom loop. The shader now takes one base texture sample and keeps only the gentle ACES blend; additive glow sprites continue to provide bloom. Removed the `uTexel` uniform and bloom helper.
- **Tracking**: `docs/FIX_TRACKER.md` marks Step 2 done and Step 3 next.
- **Files**: `src/core/postfx.ts`, `docs/FIX_TRACKER.md`, `docs/PROGRESS.md`.
- **Verified**: `npm run typecheck`; `npm test` (18 files, 91 tests); `npx playwright test tests/e2e/postfx.spec.ts --workers=1` passed; `tests/e2e/smoke.spec.ts` passed 2/2 (the earlier completion timeout is gone). Uncommitted on `fix/postfx` pending phone verification.
### 2026-12-27 - Fix step 1: SoftFilm pipeline lifecycle

- **Fixed**: `SoftFilm` no longer leaks a post-pipeline instance on every level create, death restart or scene shutdown. `applyPostFx` now avoids duplicate attachment, and the camera's `DESTROY` event resets its post pipeline because Phaser's `Camera.destroy()` does not do so itself.
- **Tests**: added `tests/e2e/postfx.spec.ts`, which restarts `1-1` three times and asserts renderer/camera `SoftFilm` counts stay at 1. Added `docs/FIX_TRACKER.md` to track the step-by-step optimization/fix pass.
- **Files**: `src/core/postfx.ts`, `tests/e2e/postfx.spec.ts`, `docs/FIX_TRACKER.md`, `docs/PROGRESS.md`.
- **Verified**: `npm run typecheck`; `npm test` (18 files, 91 tests); `npx playwright test tests/e2e/postfx.spec.ts --workers=1` passed. Smoke movement test passed; the smoke completion test timed out in headless software rendering at existing low FPS (recheck after the shader-cost step). Branch `fix/postfx`.

### 2026-12-27 - Animated scenery

- Existing art kept: bird wings now flap, trees, flowers and grass sway, and tree crowns gained small details.
- Removed dot artefacts: flowers now have petals and leaves, and the glowing firefly orbs are gone.

### 2026-12-27 - Stuck enemies, sprite sizes, old art, spring backdrop, graphics setting

- **Fixed**: ground enemies no longer push each other or stack (`src/utils/crowd.ts` replaces the enemy-to-enemy collider); hero and bugs no longer float on the title screen; hero, keepers and enemies are drawn smaller (hitboxes unchanged).
- **Art**: dialogue portraits, the collector, power-ups, level cards and the cream panel are drawn in code (`src/art/`). Sharper `-hd` copies for menu and dialogue sprites. Removed the PNGs they replace.
- **Spring**: sky, sun, clouds, two hazy mountain ranges and foreground grass are drawn in code (`src/core/springSky.ts`); spring PNG backdrop removed.
- **Settings**: "High graphics" (saved as `settings.graphics`; old saves load as High). Low turns off cast shadows, glow, bloom and tone mapping. Baked tile shading stays.
- **Post-processing**: subtle bloom and ACES on the game camera, WebGL only (`src/core/postfx.ts`).
- **Tests**: added `tests/unit/crowd.test.ts` and `tests/e2e/crowding.spec.ts`; `tests/unit/bossBackdrop.test.ts` now checks the drawn boss card instead of the removed PNG.
- **Verified**: typecheck, 91 unit tests, validate, build, 21 of 23 Playwright tests (the 2 boss failures also failed before these changes).
- **Not done**: summer, rainy, autumn, winter and boss backdrops are still PNG; Light2D normal maps and the roughness pipeline; frame rate not measured on real hardware.

### 2026-12-27 - Character art, fairer boss weather, story wiring

- New code-drawn hero, keepers, enemies, boss and shots in `src/art/`.
- Boss arena meters start fresh and drain at the normal rate. Power-ups use a shuffle bag; water and coffee land near the player.
- Added a high moving platform; the boss leaps gaps between decks and only stuns on the ground.
- Wired `boss-intro`, `boss-last-hp`, `definition` and `epilogue`.
- Not done: code-drawn backgrounds, normal/roughness lighting, bloom, ACES and the graphics quality setting.


### 2026-12-27 - Boss arena follow-up: 12 HP, dynamic drops, chase/jump AI, faster weather

- **Changed**
  - Reworked 2-1 The Error into a longer, movement-focused arena fight: boss HP is 12 with an 11-step weather phase cycle (utumn, winter, spring, rainy, summer, autumn, winter, spring, rainy, summer, mixed), so the arena runs two full season loops and ends with a mixed 1 HP finale. Boss AI now chases the player, jumps onto/off reachable static platforms, rides moving platforms, and stops voluntary chase/jumps while stunned (src/entities/enemies/Boss.ts, src/config/boss.ts).
  - Added boss-only weather pressure via BOSS_TUNING.weatherHaste (drainMul/freezeMul 2, summer/winter start closer to danger) applied through SeasonSystem's optional meterHaste parameter and pure helpers in src/utils/seasonMeters.ts; ordinary season levels keep src/config/seasons.ts unchanged.
  - Added src/systems/BossDrops.ts and src/utils/bossArena.ts: the arena starts with no pre-placed bottles/coffee/power-ups. Summer guarantees a reachable water bottle, winter guarantees a reachable coffee (early enough before the faster meters hurt), stale seasonal drops are removed on phase change, and general power-ups (pepper, doublejump, shield, magnet, health) drop randomly at reachable floor/static-platform spots away from the NPC/goal and moving-platform sweeps. Drop spawning is capped and cleans up on defeat/scene shutdown.
  - Edited src/levels/world2/2-1 The Error.json: removed pre-placed pickups, added a vertical lift and a horizontal shuttle (platform.moving), and kept existing coin save keys stable with explicit coin id fields (2-1:coin:8�2-1:coin:19). src/content/index.ts coin registration now honors an explicit id.
  - Improved visuals: Memory Leak puddles now use a chunky ink-outlined spill silhouette with a clear amber ! warning and glossy active pool (src/core/textures.ts), and Race Condition uses a larger higher-contrast flyer with a stronger afterimage (src/core/textures.ts, src/config/enemies.ts, src/entities/enemies/RaceCondition.ts).
  - Fixed timing/physics integration bugs found during verification: BossDrops/Boss initialize timers on the first real update tick (scene time is 0 during create()); PowerUp re-syncs body prev/prevFrame after resize+group-add to avoid a first-frame spawn nudge; GameScene.carryRiders() syncs moving-platform bodies, carries riders across low-FPS platform jumps, and keeps contact flags in sync for boss/player riding.
  - Fixed HUD boss bar initialization race by pulling live boss HP when HUD builds/rebuilds for a boss level (src/scenes/HudScene.ts).
  - Updated tests: 	ests/unit/bossBackdrop.test.ts for 12 HP/two-cycle phases, new 	ests/unit/bossArena.test.ts and 	ests/unit/bossWeatherHaste.test.ts, and E2E updates/additions in 	ests/e2e/all-levels.spec.ts, 	ests/e2e/boss-backdrop.spec.ts, 	ests/e2e/regressions.spec.ts, and 	ests/e2e/boss-arena.spec.ts (drop scheduling/reachability/cleanup, chase/stun/jump, moving-platform ride). Hardened boss E2E helpers for the chasing boss and low-FPS headless timing.
- **Files**: src/config/boss.ts, src/config/enemies.ts, src/content/index.ts, src/core/textures.ts, src/entities/PowerUp.ts, src/entities/enemies/Boss.ts, src/entities/enemies/RaceCondition.ts, src/levels/world2/2-1 The Error.json, src/scenes/GameScene.ts, src/scenes/HudScene.ts, src/systems/SeasonSystem.ts, src/systems/BossDrops.ts, src/utils/bossArena.ts, src/utils/seasonMeters.ts, 	ests/e2e/all-levels.spec.ts, 	ests/e2e/boss-backdrop.spec.ts, 	ests/e2e/regressions.spec.ts, 	ests/e2e/boss-arena.spec.ts, 	ests/unit/bossBackdrop.test.ts, 	ests/unit/bossArena.test.ts, 	ests/unit/bossWeatherHaste.test.ts, README.md, docs/LEVEL_FORMAT.md, docs/TUNING.md, docs/PROGRESS.md
- **Verified**: 
pm run typecheck; 
pm test (16 files, 87 tests); 
pm run validate (6 levels, 0 warnings); 
pm run build; Playwright with --workers=1: 	ests/e2e/boss-backdrop.spec.ts 4/4, 	ests/e2e/regressions.spec.ts 4/4, 	ests/e2e/all-levels.spec.ts 3/3, 	ests/e2e/boss-arena.spec.ts 3/3, 	ests/e2e/smoke.spec.ts 2/2 (16 passed). Visual smoke: started 2-1 locally with Playwright/Chromium and captured a boss-arena screenshot (skipHint, Game active) to confirm the arena boots/renders after the rework. Not pushed; branch eat/major-upgrade.
### 2026-12-27 - Major upgrade Phase 2: three new enemies and seasonal platforms

- **Changed**
  - Added `src/config/enemies.ts` holding every gameplay number for the new enemies (`ENEMIES`) plus generator placement rules (`ENEMY_PLACEMENT`: intro order, clearance, flat runway, race air clearance).
  - Added three `Enemy` subclasses in `src/entities/enemies/`: **Memory Leak** (`enemy.leak`, 40 px/s Walker-style blob dropping a puddle every 1.2 s; puddle warns 0.3 s, hurts 2.5 s, max 3 live per blob, cleared when the blob dies), **Race Condition** (`enemy.race`, gravity-free sine flyer with 48 px amplitude / 2 s period and a harmless 0.25 s afterimage), and **Null Pointer** (`enemy.null`, 2 s harmless outline → 0.4 s flicker → 1.5 s solid with one dash toward the player that stops at walls and ledges; only solid hurts or can be stomped).
  - Added `src/entities/Puddle.ts` and a dedicated `puddles` physics group in `GameScene`; player overlap only damages while `harmful`; shield and life loss go through the existing `damagePlayer` path. Added `canHurt()` / `canBeStomped()` hooks to `Enemy` so `GameScene.handleEnemy` respects harmless enemy states; Race's afterimage is a separate non-body image, not in the enemies group.
  - Added procedural textures/animations for the new enemies and puddles (`leak`, `race`, `null-solid`, `null-outline`, `puddle-warn`, `puddle-active`; `leak-walk`, `race-fly`) and three synthesized WebAudio SFX (`leak-drop`, `race-whoosh`, `null-dash`) in `src/core/audio.ts`; all respect the SFX toggle.
  - Updated the procedural generator: enemy pools now roll out `enemy.leak` from 1-2, `enemy.race` from 1-3, `enemy.null` from 1-4, and all three mix with the existing roster in 1-5; 1-1 keeps only chaser/walker. Each new enemy gets a solo flat-ground intro with clear surroundings and a small flat runway (`introClearanceTiles`, `introFlatTiles`); Race intros require flat, obstacle-free air columns with no swept moving-platform overlap, and dense seeds get a quiet carved intro window that preserves rest areas, gaps and reachability. `GeneratedLevelMeta.enemyIntros` records the intro order/positions.
  - Themed the seasonal obstacles alongside seasonal spikes: `src/core/graphics.ts` now generates `oneway-<theme>` planks, `platform-<theme>` moving platforms and seasonal spikes for spring, summer, rainy, autumn, winter and dusk (`dusk` one-way keeps `tile-stone-oneway`), and `MovingPlatform` picks the skin from the level theme. Classic meadow/undefined levels keep the default textures; collision shapes are unchanged.
  - Updated `src/content/index.ts` registrations, `src/core/animations.ts`, `src/core/textures.ts`, `src/entities/MovingPlatform.ts`, `src/scenes/GameScene.ts`, `src/levels/generator.ts`.
  - Added `tests/unit/enemies.test.ts` (spec numbers) and extended `tests/unit/generatedLevels.test.ts` (pool rollout, intro order/solo flat runway, Race placement over clear ground and away from moving platforms, intro spacing). Existing tests were not removed. Updated `README.md`, `docs/EXTENDING.md`, `docs/LEVEL_FORMAT.md`.
- **Files**: `src/config/enemies.ts`, `src/core/animations.ts`, `src/core/audio.ts`, `src/core/graphics.ts`, `src/core/textures.ts`, `src/entities/Enemy.ts`, `src/entities/Puddle.ts`, `src/entities/enemies/MemoryLeak.ts`, `src/entities/enemies/RaceCondition.ts`, `src/entities/enemies/NullPointer.ts`, `src/entities/MovingPlatform.ts`, `src/scenes/GameScene.ts`, `src/content/index.ts`, `src/levels/generator.ts`, `tests/unit/enemies.test.ts`, `tests/unit/generatedLevels.test.ts`, `README.md`, `docs/EXTENDING.md`, `docs/LEVEL_FORMAT.md`, `docs/PROGRESS.md`
- **Verified**: `npm run typecheck`; `npm test` (14 files, 78 tests); `npm run validate` (6 levels); `npm run build`; Playwright with `--workers=1`: `all-levels.spec.ts` 3/3, `boss-backdrop.spec.ts` 4/4, `regressions.spec.ts` 4/4, `smoke.spec.ts` 2/2 (13 passed). Browser run against the dev server with screenshots confirmed themed one-way planks and moving platforms for 1-1..1-5 and the dusk boss arena, Memory Leak warning/active puddles (cap of 3, cleared on kill), Race Condition's afterimage visible and outside the enemies group, and Null Pointer's outline/solid state switch and dash; unit tests cover solo intro placement and Race air clearance. No page errors. SFX were not auditioned by ear (programmatic/toggle path only); not pushed; branch `feat/major-upgrade`.

### 2026-12-27 - Major upgrade Phase 1: double-length procedural levels

- **Changed**
  - Doubled World 1 generated level widths in `src/config/generation.ts`: 1-1 264 tiles (8-12 enemies, 20 coin clusters, 2 power-ups), 1-2 280 (10-14, 22, 4), 1-3 280 (10-14, 20, 4), 1-4 296 (12-16, 22, 4), 1-5 296 (12-16, 22, 4). World 2 profiles and the handcrafted 2-1 arena are unchanged.
  - Added `SEASON_DRINK_SECONDS` (summer 8 s, winter 14 s) and `pickupMaxGapTiles()` derived from `TUNING.maxRun`, `SEASON_TUNING.speedMul`, and `GAME.TILE_SIZE` (60 tiles summer, 102 tiles winter).
  - Rewrote `src/levels/generator.ts`: each level is four sections (`introduce`, `practise`, `combine`, `final`) separated by 6-tile flat rest areas; no feature type repeats more than twice in a row; every gap and spike strip has a one-way bridge and only reachable platform rows (12-13) are used; enemy pools for 1-1..1-5 are unchanged; rest areas and spawn/goal safe zones stay clear of enemies.
  - Seasonal drinks are spaced across the whole level (start to goal) within the physics-derived max gap; power-ups are spread with at least one strictly before and after the map midpoint; enemies land inside the configured min-max range with rest areas excluded.
  - Added `src/utils/levelReachability.ts` (`isGoalReachable`) modelling worst-case base movement (slippery ground, headwind) over ground, one-way bridges, and moving platforms.
  - Added `tests/unit/generatedLevels.test.ts` (200 seeds × 5 levels) covering configured width/validity, power-up-free goal reachability, seasonal drink spacing/spread, power-up spread, enemy counts and safe-zone exclusion, section/rest-area structure, streak cap, and bridge/platform-reachability invariants. Existing `generator.test.ts` and `pickups.test.ts` remain green without changes.
  - Updated `README.md` generator/testing/structure notes.
- **Files**: `src/config/generation.ts`, `src/levels/generator.ts`, `src/utils/levelReachability.ts`, `tests/unit/generatedLevels.test.ts`, `README.md`, `docs/PROGRESS.md`
- **Verified**: `npm run typecheck`; `npm test` (13 files, 71 tests); `npm run validate` (6 levels); `npm run build`; Playwright with `--workers=1`: `all-levels.spec.ts` 3/3, `cutscene.spec.ts` 3/3; `mobile.spec.ts` passed/failed intermittently at the timing-sensitive touch-jump sample (`afterJump.y = 466` / `onFloor` when the tap is processed late) and one boot timeout on `Title`; browser run against the dev server confirmed 1-1/1-2/1-5 runtime generation, widths 264/280/296, drink spacing (1-2: [39,80,122,162,199,239], 1-5: [71,146,219]), jump/walk controls, no runtime errors, and screenshots reviewed. Full parallel `npm run test:e2e` not re-run (known `Title` boot flake); not pushed; branch `feat/major-upgrade`.

### 2026-12-27 - Scene 5, the drop

- **Changed**: `drop` plays after the 1-5 chat; new `crack` effect (ice splits under Patch) and `fall` effect (Patch falls past red code).
- **Files**: `src/content/cutscenes.ts`, `src/scenes/CutsceneScene.ts`, `tests/unit/cutscenes.test.ts`, `tests/e2e/cutscene.spec.ts`
- **Verified**: typecheck, unit tests, cutscene and smoke e2e specs.

### 2026-12-26 - Scene 4, the echo

- **Changed**: `echo` plays after the 1-4 chat; new `shadow` and `vanish` effects draw a window-shaped silhouette.
- **Files**: `src/content/cutscenes.ts`, `src/scenes/CutsceneScene.ts`, `tests/unit/cutscenes.test.ts`
- **Verified**: typecheck, unit tests, cutscene and smoke e2e specs.

### 2026-12-26 - Scene 3, first contact

- **Changed**: `first-contact` plays after the 1-2 chat; `overlayCutscene` accepts a queue; new `tear` effect; slower typing for `???`.
- **Files**: `src/content/cutscenes.ts`, `src/scenes/CutsceneScene.ts`, `src/scenes/ResultScene.ts`, `tests/unit/cutscenes.test.ts`, `tests/e2e/cutscene.spec.ts`
- **Verified**: typecheck, unit tests, cutscene and smoke e2e specs.

### 2026-12-25 - Per-context music (Strudel) + SFX integration

- **Changed**
  - Added code-generated music pipeline (Option A): 10 Strudel `.strudel.js` sources in `audio-production/strudel/` rendered offline by `scripts/render-music.mjs` (headless Chromium `renderPatternAudio` -> WAV -> lookahead peak limiter/master to ~ -14 LUFS -> MP3 via `@breezystack/lamejs`) into `public/audio/`.
  - New tracks: `menu.mp3`, `level-spring/summer/rainy/autumn/winter.mp3`, `boss.mp3` (replaces original; original recoverable via git), `result-clear.mp3`, `result-gameover.mp3`, `cutscene.mp3`; legacy `level.mp3` kept as fallback.
  - Wired music by context: menu screens use `MUSIC.menu`; gameplay uses `musicForLevel()` (boss -> boss theme, seasonal level -> season theme, unknown -> legacy fallback); Result plays clear/gameover music; overlay cutscene plays cutscene underscore and restores the underlying result music on exit.
  - Added timer-driven cross-fades, same-track no-op, and `currentMusicRequest()` for overlay restore (`src/core/audio.ts`, `src/core/musicMap.ts`).
  - Added Phase 6 procedural SFX (WebAudio, no new files): `land`, `spring`, `shield-block`, `shield-break`, `hurt`, `enemy-shoot`, `wind-gust`, `drink-water`, `drink-coffee`, `powerup`, `boss-phase`, `boss-defeat`, `menu-move`, `pause`, `unpause`, `npc-talk`, `meter-warn`, `goal`, `bump`; hooked into player, enemies/boss, NPC, season system, and scenes.
  - Added `tests/unit/musicMap.test.ts`; updated `public/audio/README.md` and `audio-production/documentation/audio-implementation.md`.
- **Files**: `scripts/render-music.mjs`, `audio-production/strudel/*.strudel.js`, `public/audio/*.mp3`, `public/audio/README.md`, `src/core/audio.ts`, `src/core/musicMap.ts`, `src/scenes/BootScene.ts`, `src/scenes/GameScene.ts`, `src/scenes/ResultScene.ts`, `src/scenes/CutsceneScene.ts`, `src/scenes/PauseScene.ts`, `src/scenes/TitleScene.ts`, `src/scenes/LevelSelectScene.ts`, `src/scenes/SettingsScene.ts`, `src/scenes/TutorialScene.ts`, `src/scenes/HighScoreScene.ts`, `src/entities/Player.ts`, `src/entities/enemies/Shooter.ts`, `src/entities/enemies/Boss.ts`, `src/entities/Npc.ts`, `src/systems/SeasonSystem.ts`, `tests/unit/musicMap.test.ts`, `audio-production/documentation/audio-implementation.md`, `docs/audio-music-sfx-plan.md`, `docs/PROGRESS.md`, `package.json`, `package-lock.json`
- **Verified**: `npm run audio:verify` (10/10 OK; decoded peaks -0.16 to -2.29 dBFS, ~ -14 LUFS, 0.0% silence); `npm run typecheck`; `npm test` (63 passing, incl. 8 music-map tests); `npm run build`; Playwright smoke/cutscene/fullscreen/mobile/boss-backdrop/regressions/all-levels specs (one mobile jump-floor assertion and one all-levels boot timeout seen during batched runs were flaky/unrelated; both passed on isolated rerun/all-levels rerun). Browser verification via agent-browser + `window.__DECODING_SEASONS__` confirmed menu/spring/cutscene/result-clear/result-gameover/boss track selection and no overlapping playing sounds. Audio was not listened to (programmatic verification only).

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
