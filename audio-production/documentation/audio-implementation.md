# Audio implementation — Decoding Seasons

Per-context game soundtrack (music) and procedural SFX for Decoding Seasons, built from code-generated music (Strudel sources rendered offline → MP3) and integrated into the Phaser 3 game.

> **Honest limitation:** the author cannot listen to audio. All validation is programmatic (loudness ≈ -14 LUFS, decoded MP3 peak below ceiling, silence, seam continuity, duration). A human listening pass is recommended before shipping.

## Overview

| Phase | Scope | Status |
| --- | --- | --- |
| 1–5 | Strudel sources + offline renderer/mastering | Done |
| 6 | SFX additions (procedural WebAudio) | Done |
| 7 | Game integration (MUSIC keys, musicForLevel, preload, scene wiring, fades) | Done |
| 8 | Testing (unit + E2E + browser) | Done |
| 9 | Docs | Done |

## Music tracks (public/audio/)

| File | `MUSIC.*` key | Context | BPM | Bars | Length | Key | Volume |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `menu.mp3` | `menu` | Title, Level Select, Tutorial, Settings, High Score | 108 | 32 | ~71 s | C major | 0.32 |
| `level-spring.mp3` | `spring` | 1-1 Spring | 116 | 32 | ~66 s | G major | 0.30 |
| `level-summer.mp3` | `summer` | 1-2 Summer | 124 | 32 | ~62 s | D major | 0.30 |
| `level-rainy.mp3` | `rainy` | 1-3 Rainy | 100 | 32 | ~77 s | A minor | 0.30 |
| `level-autumn.mp3` | `autumn` | 1-4 Autumn (swing) | 112 | 32 | ~69 s | F major | 0.30 |
| `level-winter.mp3` | `winter` | 1-5 Winter | 108 | 32 | ~71 s | E minor | 0.30 |
| `boss.mp3` | `boss` | 2-1 boss arena | 138 | 40 | ~70 s | D minor / Phrygian | 0.34 |
| `level.mp3` | `level` | Legacy fallback | — | — | — | — | 0.30 |
| `result-clear.mp3` | `resultClear` | Level complete | 120 | 8 | ~16 s | C major | 0.30 |
| `result-gameover.mp3` | `resultGameover` | Game over | 84 | 8 | ~23 s | A minor | 0.30 |
| `cutscene.mp3` | `cutscene` | Story / overlay chats | 80 | 12 | ~36 s | F major | 0.28 |
| `boss-cutscene.mp3` | `bossCutscene` | Boss intro (`boss-intro`) | 86 | 24 | ~67 s | A minor | 0.30 |
| `boss-final-cutscene.mp3` | `bossFinalCutscene` | 1 HP final-form transition (`boss-last-hp`) | 140 | 24 | ~41 s | D minor / Phrygian | 0.34 |
| `boss-defeat-cutscene.mp3` | `bossDefeatCutscene` | Naming Hush (`definition`) | 76 | 24 | ~76 s | F major | 0.28 |
| `after-boss.mp3` | `afterBoss` | Epilogue with the Garbage Collector | 78 | 24 | ~74 s | F major | 0.30 |
| `ending.wav` | `ending` | Ending cutscene + credits (supplied WAV) | — | — | — | — | 0.34 |

All rendered tracks are MP3 (~128 kbps, 44.1 kHz stereo), seamless loops, mastered to ≈ -14 LUFS, decoded peak ≤ 0.0 dBFS after MP3 ringing. Verified with `npm run audio:verify` (14/14 OK). `ending.wav` is a supplied file, not rendered here. Every track is played through `playMusic()` with `loop: true`, so music loops indefinitely while a scene is left open.

## Sources

- `audio-production/strudel/{menu,spring,summer,rainy,autumn,winter,boss,boss-cutscene,boss-final-cutscene,boss-defeat-cutscene,after-boss,result-clear,result-gameover,cutscene}.strudel.js`
- Renderer: `scripts/render-music.mjs` (offline headless Chromium `renderPatternAudio` → WAV → master + lookahead limiter → MP3 via `@breezystack/lamejs`)
- `npm run audio` renders all tracks; `npm run audio:verify --verify` verifies outputs

## Code changes

### New files

- `src/core/musicMap.ts` — `MUSIC` keys, `MUSIC_ASSETS`, `MUSIC_VOLUME`, `SEASON_MUSIC`, `musicForLevel(levelDef)`, `musicVolumeForLevel(key)`. Phaser-free, unit-tested.
- `tests/unit/musicMap.test.ts` — 8 tests covering boss/seasonal/fallback/null selection.
- `audio-production/documentation/audio-implementation.md` (this file)
- `public/audio/README.md` — track table and usage notes

### Modified files

- `src/core/audio.ts` — extended `SfxKey` with Phase 6 keys (`land`, `spring`, `shield-block`, `shield-break`, `hurt`, `enemy-shoot`, `wind-gust`, `drink-water`, `drink-coffee`, `powerup`, `boss-phase`, `boss-defeat`, `menu-move`, `pause`, `unpause`, `npc-talk`, `meter-warn`, `goal`, `bump`); `playMusic` accepts explicit `volume: number`; added `currentMusicRequest()` for overlay restore; timer-driven cross-fades; no-op for same-track requests.
- `src/scenes/BootScene.ts` — preloads every `MUSIC_ASSETS` entry (all new MP3s + legacy `level.mp3`).
- `src/scenes/TitleScene.ts`, `LevelSelectScene.ts`, `SettingsScene.ts` — `MUSIC.menu` instead of `MUSIC.level`.
- `src/scenes/TutorialScene.ts`, `HighScoreScene.ts` — added `MUSIC.menu`.
- `src/scenes/GameScene.ts` — `musicForLevel(def)` / `musicVolumeForLevel`; new SFX hooks: `drink-water`/`drink-coffee`, `powerup`, `boss-hit`, `boss-phase`, `shield-block`/`shield-break`, `hurt`, `goal`, `pause`, `enemy-shoot` via Shooter.
- `src/scenes/ResultScene.ts` — starts `resultClear`/`resultGameover` in `create()` (not `build()`, which runs on resize).
- `src/scenes/CutsceneScene.ts` — plays `MUSIC.cutscene`; `overlayCutscene` snapshots/restores the underlying track.
- `src/scenes/PauseScene.ts` — music toggle uses `applyMusicSetting` (resumes correct level track); `pause`/`unpause` SFX; `menu-move` on focus moves.
- `src/entities/Player.ts` — `land` on real landings (fall speed > 170), `spring` on spring bounce, `bump` on wall pushes (rate-limited 650 ms), fall speed reset on jumps.
- `src/entities/enemies/Shooter.ts` — `enemy-shoot` after firing.
- `src/entities/enemies/Boss.ts` — `boss-defeat` on defeat.
- `src/entities/Npc.ts` — `npc-talk` after each talk line.
- `src/systems/SeasonSystem.ts` — `wind-gust` on autumn gust warning; `meter-warn` rate-limited when summer water ≤ 0.25 or winter freeze ≥ 0.75.

## Transitions

- **Menu → level:** new track fades in; same-track no-op prevents restart on revisit.
- **Level → pause/resume:** `pause` SFX on open, `unpause` SFX on resume; music toggle keeps correct level/boss track at mix volume.
- **Level → result:** result music starts in `create()`; overlay cutscene (`overlayCutscene`) temporarily swaps to `cutscene`, restores result music on exit via `currentMusicRequest()`.
- **Boss:** `boss.mp3` replaces original (original recoverable via git); `boss-phase` on non-lethal hit, `boss-defeat` on defeat.
- **Normal cutscenes:** play `MUSIC.cutscene`, hand off to destination scene which fades in its track.

## Verification

```
npm run audio          # render all 10 tracks
npm run audio:verify   # verify peak/duration/LUFS/seam (10/10 OK)
npm run typecheck      # tsc --noEmit (clean)
npm test               # vitest (55 + 8 musicMap tests pass)
npm run build          # vite build (clean, chunk-size warning only)
npx playwright test    # E2E (smoke, cutscene, mobile, fullscreen, all-levels, boss-backdrop, regressions)
```

Browser verification via agent-browser against `http://localhost:4317`: Title → Level Select → 1-1 → pause → resume → goal → Result all load with expected music context; no crashes or audio-related errors observed.

## Files rendered (public/audio/)

menu.mp3, level-spring.mp3, level-summer.mp3, level-rainy.mp3, level-autumn.mp3, level-winter.mp3, boss.mp3, level.mp3 (untouched fallback), result-clear.mp3, result-gameover.mp3, cutscene.mp3
