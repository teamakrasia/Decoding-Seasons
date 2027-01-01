# Game audio (public/audio)

Decoding Seasons soundtrack and SFX.

## Music tracks

| File | Preload key (MUSIC.*) | Context | BPM | Bars | Length |
| --- | --- | --- | --- | --- | --- |
| `menu.mp3` | `menu` | Title, Level Select, Tutorial, Settings, High Score | 108 | 32 | ~71 s |
| `level-spring.mp3` | `spring` | World 1 Spring level | 116 | 32 | ~66 s |
| `level-summer.mp3` | `summer` | World 1 Summer level | 124 | 32 | ~62 s |
| `level-rainy.mp3` | `rainy` | World 1 Rainy level | 100 | 32 | ~77 s |
| `level-autumn.mp3` | `autumn` | World 1 Autumn level | 112 | 32 | ~69 s |
| `level-winter.mp3` | `winter` | World 1 Winter level | 108 | 32 | ~71 s |
| `boss.mp3` | `boss` | Boss arena `2-1` | 138 | 40 | ~70 s |
| `level.mp3` | `level` | Legacy fallback (unknown/missing season) | — | — | — |
| `result-clear.mp3` | `resultClear` | Level complete | 120 | 8 | ~16 s |
| `result-gameover.mp3` | `resultGameover` | Game over | 84 | 8 | ~23 s |
| `cutscene.mp3` | `cutscene` | Story / post-level overlay chats | 80 | 12 | ~36 s |
| `boss-cutscene.mp3` | `bossCutscene` | Talking to The Error (`boss-intro`) | 86 | 24 | ~67 s |
| `boss-final-cutscene.mp3` | `bossFinalCutscene` | 1 HP final-form transition (`boss-last-hp`) | 140 | 24 | ~41 s |
| `boss-defeat-cutscene.mp3` | `bossDefeatCutscene` | Naming Hush (`definition`) | 76 | 24 | ~76 s |
| `after-boss.mp3` | `afterBoss` | Post-fight epilogue with the Garbage Collector | 78 | 24 | ~74 s |
| `ending.wav` | `ending` | Ending cutscene + credits (supplied WAV, looped by `playMusic`) | — | — | ~1 min |

## How music is used

Music selection lives in `src/core/musicMap.ts`:

- `musicForLevel(levelDef)` — boss levels get `MUSIC.boss`, seasonal levels get their season's track, unknown seasons fall back to `MUSIC.level`.
- `musicVolumeForLevel(key)` — menu ~0.32, level ~0.30, boss ~0.34, result ~0.30, cutscene ~0.28.
- Scene wiring fades between tracks on scene switches, pause/resume, result screens, and overlay cutscenes. Same-track requests are a no-op so level changes never restart the music.

All music files are MP3 (~128 kbps, 44.1 kHz stereo), rendered offline from Strudel sources under `audio-production/strudel/` and mastered to ≈ -14 LUFS with a peak limiter. Seamless loops are baked into each file (loop point = rendered length minus 2 tail bars). Every track is played through `playMusic()` with `loop: true`, so music keeps going indefinitely if the player leaves the game idle (title, level, boss, cutscenes, ending and credits alike).

## SFX

SFX are procedural WebAudio tones generated at runtime in `src/core/audio.ts` (no external files). Phase 6 additions: `land`, `spring`, `shield-block`, `shield-break`, `hurt`, `enemy-shoot`, `wind-gust`, `drink-water`, `drink-coffee`, `powerup`, `boss-phase`, `boss-defeat`, `menu-move`, `pause`, `unpause`, `npc-talk`, `meter-warn`, `goal`, `bump`. Existing SFX are preserved.

## Rendering

Sources are under `audio-production/strudel/*.strudel.js`. Rendered + verified with:

```
npm run audio        # render all tracks into public/audio/
npm run audio:verify # verify every public/audio/*.mp3 (peak, duration, LUFS, seam)
```

## Honest limitation

The author of this audio work cannot listen to audio. All validation is programmatic (loudness, peak, silence, seam continuity, decoded MP3 integrity). The mixes may still benefit from a human listening pass.
