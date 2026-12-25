# Audio Plan â€” Music & SFX (Decoding Seasons)

## Implementation decisions (final)

- **Approach: Option A â€” Strudel-only, code-generated music.**
  - Each track is an original composition written as a `.strudel.js` source under `audio-production/strudel/` and playable on `strudel.cc`.
  - Tracks are rendered offline with Strudel's own WebAudio engine (`renderPatternAudio`) inside headless Chromium, then encoded to MP3 with `@breezystack/lamejs`. No Tone.js, no cloud services, no sampled assets.
  - Command: `npm run audio` (`scripts/render-music.mjs`) re-renders every track into `public/audio/`.
  - Instrumentation uses Strudel's built-in synthesizers/noise (`sine`, `triangle`, `square`, `sawtooth`, `pulse`, `supersaw`, `sbd`, `white`/`pink`/`brown`, FM, envelopes, filters, reverb/delay). No external samples/soundfonts are loaded, so the build is fully offline and license-safe.
- **Music map (all MP3, in `public/audio/`):**

| Context | Key (`MUSIC.*`) | File | Source |
|---|---|---|---|
| Main menu / Level Select / Tutorial / High Score / Settings | `menu` â†’ `music-menu` | `menu.mp3` | `menu.strudel.js` |
| 1-1 Spring | `spring` â†’ `music-spring` | `level-spring.mp3` | `spring.strudel.js` |
| 1-2 Summer | `summer` â†’ `music-summer` | `level-summer.mp3` | `summer.strudel.js` |
| 1-3 Rainy | `rainy` â†’ `music-rainy` | `level-rainy.mp3` | `rainy.strudel.js` |
| 1-4 Autumn | `autumn` â†’ `music-autumn` | `level-autumn.mp3` | `autumn.strudel.js` |
| 1-5 Winter | `winter` â†’ `music-winter` | `level-winter.mp3` | `winter.strudel.js` |
| 2-1 The Error (boss) | `boss` â†’ `music-boss` | `boss.mp3` | `boss.strudel.js` |
| Level Clear result screen | `resultClear` â†’ `music-result-clear` | `result-clear.mp3` | `result-clear.strudel.js` |
| Game Over result screen | `resultGameover` â†’ `music-result-gameover` | `result-gameover.mp3` | `result-gameover.strudel.js` |
| Intro + post-level cutscenes | `cutscene` â†’ `music-cutscene` | `cutscene.mp3` | `cutscene.strudel.js` |
| Fallback (missing/unmapped season) | `level` â†’ `music-level` | `level.mp3` (unchanged legacy asset) | â€” |

- **Transitions:** `src/core/audio.ts` fades out the current track and fades in the next one (no hard cuts, no duplicate/overlapping tracks), keeps volume restoration after pause/resume, and respects the music toggle. Same-track requests are a no-op so scene transitions do not restart the music.
- **Level selection:** `musicForLevel(levelDef)` â†’ boss music for boss levels, season track by `levelDef.season`, otherwise `MUSIC.level`.
- **Rendering rules:** main loops are 60â€“120 s and rendered with an extra tail folded into the loop start for a seamless boundary; short tracks (`result-clear`, `result-gameover`, `cutscene`) are short loop-friendly pieces. Loudness normalized toward ~-14 LUFS with clipping checks.
- **Originals:** legacy `level.mp3` stays as fallback; previous `boss.mp3` is replaced only after the new render validates (original remains in git history).
- **SFX:** existing procedural WebAudio SFX stay; new SFX are added to the same `SFX` map (Phase 6 of the audio brief) without external files.

## Previous state (before this work)

- **Tracks loaded** (`src/scenes/BootScene.ts`): only `public/audio/level.mp3` (`MUSIC.level`) and `public/audio/boss.mp3` (`MUSIC.boss`).
- **Where they played** (`src/core/audio.ts` `MUSIC` map + scene calls):
  - `MUSIC.level` â†’ Title menu (`TitleScene`), Level Select (`LevelSelectScene`), Settings (when music toggled on), Pause resume (non-boss), and **every non-boss level** (`GameScene` picks boss music only when a `Boss` exists).
  - `MUSIC.boss` â†’ boss level `2-1 The Error` (`GameScene`, and Pause resume on boss).
- **SFX** are synthesized (WebAudio oscillators), not audio files, defined in `src/core/audio.ts` (`SFX` map / `playSfx`).

**Result before:** menu + levels 1-1..1-5 all shared `level.mp3`; only the boss was distinct.

## Music suggestions (context + direction)

| Context | Suggested track (file/key) | Mood / direction | BPM | Loop notes |
|---|---|---|---|---|
| Title / Main menu / menus | `audio/menu.mp3` â†’ `music-menu` | Warm, welcoming, "adventure begins"; bright chiptune/mallets + soft pad; matches the sunny meadow menu | 100â€“115 | Seamless loop; gentle intro (no hard hit) |
| 1-1 Spring (`spring`, safe baseline) | `audio/level-spring.mp3` â†’ `music-spring` | Hopeful, bouncy, easygoing; plucks/flute/mallet, light percussion | 110â€“120 | Bright loop, low tension |
| 1-2 Summer (`summer`, water drain) | `audio/level-summer.mp3` â†’ `music-summer` | Sunny but a bit urgent; marimba/steel-drum/synth lead, steady drive | 120â€“128 | Slightly more energy = time pressure feel |
| 1-3 Rainy (`rainy`, slippery) | `audio/level-rainy.mp3` â†’ `music-rainy` | Chill, cautious, "watch your step"; lo-fi pads, muted drums, soft droplets texture | 95â€“105 | Smooth loop; avoid busy highs |
| 1-4 Autumn (`autumn`, wind gusts) | `audio/level-autumn.mp3` â†’ `music-autumn` | Breezy/playful with swells; woodwind/accordion-like synth, light swing | 108â€“118 | Leave room for wind SFX to read |
| 1-5 Winter (`winter`, freeze) | `audio/level-winter.mp3` â†’ `music-winter` | Crisp, twinkly, tense-calm; bells/glockenspiel, cool pads, minimal bass | 105â€“115 | Clear loop; airy spacing |
| 2-1 The Error (boss, glitch/corrupted) | `audio/boss.mp3` â†’ `music-boss` | Glitchy, aggressive chiptune/synth; corrupted/digital feel | 130â€“145 | High-energy loop with a more intense finale phase |
| Result (clear / game over) | `audio/result-clear.mp3`, `audio/result-gameover.mp3` | Short bright fanfare / gentle downbeat stinger | â€” | Short loop-friendly pieces |
| Cutscene (intro + chats) | `audio/cutscene.mp3` | Soft, curious story underscore; mallets + warm pad | â€” | Short loop-friendly piece |

**Practical:** `.mp3`, seamless loops, normalized loudness (around -14 LUFS), keep files small. Menu/levels ~0.28â€“0.35 volume (matches current), boss ~0.34.

## Wiring plan

1. `src/core/audio.ts` â€” extend `MUSIC`:
   - `menu`, `spring`, `summer`, `rainy`, `autumn`, `winter`, `boss`, `resultClear`, `resultGameover`, `cutscene` (keep `level` as fallback).
   - Add `musicForLevel(levelDef)` â†’ boss if `isBossLevel`, else by `levelDef.season`, else `level`.
   - Add fade-out/fade-in transitions and race-free switching.
2. `src/scenes/BootScene.ts` â€” preload all music keys/files (keep `level.mp3` fallback and `boss.mp3`).
3. `src/scenes/TitleScene.ts` / `LevelSelectScene.ts` / `SettingsScene.ts` (desktop + compact) / `TutorialScene.ts` / `HighScoreScene.ts` â€” use `MUSIC.menu` (menus share one track; no restart between menu scenes).
4. `src/scenes/GameScene.ts` â€” pick `musicForLevel(this.levelDef)`.
5. `src/scenes/PauseScene.ts` â€” resume using `musicForLevel(getLevel(this.levelId))`.
6. `src/scenes/ResultScene.ts` â€” `resultClear` when complete, `resultGameover` otherwise (started once per scene entry, not in `build()`).
7. `src/scenes/CutsceneScene.ts` â€” `cutscene` track; restore/transition on finish; overlay cutscenes temporarily take over then return to the underlying scene's music.
8. `scripts/render-music.mjs` + `audio-production/strudel/*.strudel.js` â€” offline render + encode + validate pipeline; `audio-production/documentation/audio-implementation.md` documents it.

## Actions & SFX

### Existing (wired now)

| Action | SFX key | Where triggered |
|---|---|---|
| UI button press/confirm | `click` | `MenuButton` (pointer down/up), `ToggleSwitch` |
| Player jump / double-jump / spring bounce | `jump` | `Player.tryAirJump/jump`, `Player.springBounce()` |
| Coin / season pickup / powerup collect | `pickup` | `GameScene.handleCoin`, `handlePowerUp` |
| Stomp enemy (non-boss) | `stomp` | `GameScene.handleEnemy` |
| Player hurt / hazard / projectile hit / shield absorb / season-fail hit | `hit` | `GameScene.damagePlayer`, projectile hit, season failure, death |
| Boss attack (throw) | `boss-attack` | `Boss.startAttack` |
| Boss damaged (stomped) | `boss-hit` | `GameScene.handleEnemy` (boss stomp) |
| Level clear | `level-clear` | `GameScene.completeLevel` |
| Game over / run fail | `defeat` | `GameScene.gameOver` |

### Recommended additions (Phase 6 of the audio brief)

| Priority | Action | Suggested SFX key | Notes |
|---|---|---|---|
| High | Land on ground (from fall) | `land` | Soft thud; distinguish from hit (currently silent) |
| High | Spring bounce | `spring` | Bouncy "boing" distinct from normal jump |
| High | Shield block (hit absorbed) | `shield-block` | Metallic/shimmer |
| High | Shield break (last charge) | `shield-break` | Crack/shatter |
| High | Player damage/hurt (life lost) | `hurt` | Separate from generic `hit` |
| High | Shooter fires projectile | `enemy-shoot` | Shooter currently fires silently |
| Med | Wind gust warning/start | `wind-gust` | Autumn/Boss gust has visual+toast but no audio cue |
| Med | Water bottle drink | `drink-water` | Currently same `pickup` |
| Med | Coffee drink (warm-up/burst) | `drink-coffee` | Distinct "warm" cue for Winter |
| Med | Powerup collect (distinct) | `powerup` | Separate from coin for readability |
| Med | Boss phase change / weather flip | `boss-phase` | Big moment; currently only toast + score |
| Med | Boss defeated | `boss-defeat` | Distinct from normal enemy stomp |
| Med | Menu navigate/focus change | `menu-move` | Subtle tick on arrow-key selection |
| Med | Pause open / close | `pause` / `unpause` | Small UI blip |
| Med | NPC talk/interact | `npc-talk` | When dialog opens (`Npc.talk`) |
| Low | Low-water / freeze-near-full warning | `meter-warn` | Short tick/beep; rate-limited to avoid spam |
| Low | Exit/goal reached (before clear jingle) | `goal` | Door/flag touch moment |
| Low | Wall/blocked bump | `bump` | Optional |

**Note:** SFX are procedural (`src/core/audio.ts`), so new ones are added as tone definitions (plus optional noise/filter helpers) in the same style with no asset files.

## Suggested next implementation step
- Render the Strudel tracks, wire the per-context music map + preload + transitions, then add the new procedural SFX hooks and verify with unit/E2E tests and documentation.

