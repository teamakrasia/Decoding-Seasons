# Project: Decoding Seasons — Complete Music & Sound Design

Act as a professional video-game composer, sound designer, audio programmer and music producer.

Your task is to create an original, cohesive soundtrack and sound-effects package for my existing 2D platformer game, **Decoding Seasons**.

## Available tools and skills

You have access to:

1. **@strudel** — Use this skill for algorithmic music composition, melody creation, rhythmic patterns, chord progressions, musical experimentation and playable previews.
2. **Tone.js** — Available as a JavaScript project dependency. Use it when useful for procedural sound synthesis, instruments, effects and audio playback.

The existing game also uses native WebAudio through `src/core/audio.ts`.

### Strict limitations

- Do not use `music-skill`.
- Do not use `claude-music-skill`.
- Do not use paid AI music-generation APIs.
- Do not depend on cloud-based music-generation services.
- Do not require GPU-based music-generation models.
- Do not invent unavailable tools or rendering commands.
- All compositions must be created through code.
- Use free and locally available tools.

Strudel is the primary music-composition environment. Tone.js is optional for game integration and procedural synthesis.

---

# PHASE 1 — Inspect the existing game

Before making changes, inspect the project thoroughly.

Read these files:

- `src/core/audio.ts`
- `src/scenes/BootScene.ts`
- `src/scenes/GameScene.ts`
- `src/scenes/TitleScene.ts`
- `src/scenes/LevelSelectScene.ts`
- `src/scenes/PauseScene.ts`
- `src/scenes/SettingsScene.ts`

Also inspect:

- Player mechanics.
- Enemy and boss mechanics.
- Seasonal systems.
- Weather effects.
- Existing game audio assets.
- Existing package dependencies.

Read `audio-music-sfx-plan.md` if it exists.

### Current audio architecture

The current project has:

- `MUSIC.level` — Used for the main menu, level selection and all non-boss levels.
- `MUSIC.boss` — Used for the boss level 2-1, The Error.
- Procedural SFX — Synthesized through WebAudio oscillators in `src/core/audio.ts`.

The existing SFX should remain functional.

Understand the architecture before modifying it.

Do not rewrite unrelated systems.

---

# PHASE 2 — Establish the musical identity

Create a recognizable musical identity for Decoding Seasons.

The overall sound should be:

- Whimsical.
- Adventurous.
- Colorful.
- Playful without being childish.
- Atmospheric without becoming excessively ambient.
- Melodic and memorable.
- Suitable for a 2D platformer.

Musical influences may include:

- Chiptune-inspired melodies.
- Video-game adventure music.
- Soft mallets.
- Plucked instruments.
- Flutes and woodwinds.
- Warm bass.
- Light percussion.
- Synthesizers.
- Atmospheric pads.

Do not copy existing video-game soundtracks.

Every composition must be original.

Each seasonal soundtrack should have its own identity while retaining a consistent overall musical style.

---

# PHASE 3 — Compose seven original soundtracks

Use the Strudel skill to compose, experiment with and audition musical patterns.

Create seven separate compositions.

## 1. Main Menu — `music-menu`

Mood:

- Welcoming.
- Warm.
- Cheerful.
- Adventurous.
- A journey is about to begin.

Musical direction:

- Bright chiptune melodies.
- Soft mallets.
- Warm pads.
- Gentle bass.
- Light percussion.

BPM: 100–115.

Requirements:

- Memorable central melody.
- Gentle introduction.
- Seamless looping.
- No aggressive transitions.
- Suitable for extended menu listening.

## 2. Spring — `music-spring`

Mood:

- Hopeful.
- Bouncy.
- Cheerful.
- Relaxed adventure.

Instruments:

- Plucks.
- Flutes.
- Mallets.
- Light percussion.
- Warm bass.

BPM: 110–120.

The melody should communicate freshness, growth and a new beginning.

Keep the arrangement light and playful.

## 3. Summer — `music-summer`

Mood:

- Sunny.
- Energetic.
- Slightly urgent.
- Exciting.

Instruments:

- Marimba.
- Steel-drum-inspired sounds.
- Bright synth leads.
- Rhythmic bass.
- Steady percussion.

BPM: 120–128.

The track should feel energetic and active without becoming stressful.

## 4. Rainy Season — `music-rainy`

Mood:

- Calm.
- Atmospheric.
- Slightly mysterious.
- Cautious.

Instruments:

- Lo-fi pads.
- Muted percussion.
- Soft piano or electric piano.
- Gentle bass.
- Subtle water-like textures.

BPM: 95–105.

Make this soundtrack noticeably different from Spring and Summer.

Avoid excessive high-frequency sounds that compete with rain SFX.

## 5. Autumn — `music-autumn`

Mood:

- Breezy.
- Playful.
- Slightly mischievous.
- Adventurous.

Instruments:

- Woodwind-like synthesizers.
- Accordion-inspired sounds.
- Light strings.
- Soft percussion.
- Gentle rhythmic swells.

BPM: 108–118.

The soundtrack should complement the wind-gust mechanics without competing with wind SFX.

## 6. Winter — `music-winter`

Mood:

- Crisp.
- Cool.
- Peaceful.
- Slightly tense.

Instruments:

- Bells.
- Glockenspiel.
- Soft piano.
- Airy synthesizer pads.
- Minimal bass.
- Subtle percussion.

BPM: 105–115.

Communicate the frozen environment without making the music excessively sad or dark.

Leave sufficient space for ice-related SFX.

## 7. Boss — The Error — `music-boss`

Mood:

- Glitchy.
- Aggressive.
- Corrupted.
- High-energy.
- Digital chaos.

Instruments:

- Distorted chiptune leads.
- Aggressive synthesizers.
- Electronic percussion.
- Pulsating bass.
- Glitch effects.
- Digital noise textures.

BPM: 130–145.

The boss represents a corrupted digital entity.

Make this soundtrack noticeably more intense than the seasonal soundtracks.

Avoid turning it into an unpleasant wall of noise.

Optional: Create an additional intensity variation for the boss's mixed-season phase.

---

# PHASE 4 — Composition and arrangement

For each soundtrack:

1. Establish a clear key signature.
2. Create an original chord progression.
3. Compose a recognizable central melody.
4. Give each instrument a defined musical role.
5. Create rhythmic variation.
6. Avoid excessive layering.
7. Include subtle melodic variations between repeated sections.
8. Create an introduction and main section.
9. Ensure the ending connects naturally to the beginning.
10. Make the music suitable for background gameplay.

Target approximately 60–120 seconds per soundtrack.

Avoid generating extremely short repetitive patterns and simply extending them to meet the duration requirement.

Use musical development to make longer compositions interesting.

### Strudel implementation

Create the following directory:

`audio-production/strudel/`

Store each composition as an individual source file:

- `menu.strudel.js`
- `spring.strudel.js`
- `summer.strudel.js`
- `rainy.strudel.js`
- `autumn.strudel.js`
- `winter.strudel.js`
- `boss.strudel.js`

Use the installed Strudel skill's documented syntax and available functionality.

Do not invent APIs or assume that a browser-based Strudel feature is available as a local command-line renderer.

Each composition must be independently playable in Strudel.

---

# PHASE 5 — Preview and export

Before creating final assets, generate playable previews.

For every soundtrack:

- Verify that the composition executes.
- Check its melody and rhythm.
- Check instrument balance.
- Check for unwanted silence.
- Check for clipping.
- Check whether the loop boundary is seamless.
- Check whether the music suits its intended game environment.

Use Strudel's available playback and recording/export functionality.

If direct WAV or MP3 export is unavailable, use a verified free local recording or rendering method.

Do not claim that a file has been exported if it has not actually been created.

### Final audio filenames

Place approved game-ready assets in:

`public/audio/`

Use these filenames:

- `menu.mp3`
- `level-spring.mp3`
- `level-summer.mp3`
- `level-rainy.mp3`
- `level-autumn.mp3`
- `level-winter.mp3`
- `boss.mp3`

Prefer OGG where appropriate if the existing Phaser audio configuration supports it.

Preserve original audio assets until the replacements are verified.

### Audio quality

- Target approximately -14 LUFS integrated loudness for music.
- Avoid clipping.
- Preserve musical dynamics.
- Keep game-ready audio files reasonably small.
- Ensure all audio files can be decoded successfully.

---

# PHASE 6 — Improve the sound-effects system

The existing SFX system uses procedural WebAudio oscillators.

Preserve this system and improve it.

Tone.js may be used if it offers a meaningful advantage, but do not migrate the entire audio architecture unnecessarily.

## Existing SFX — preserve these

- `click`
- `jump`
- `pickup`
- `stomp`
- `hit`
- `boss-attack`
- `boss-hit`
- `level-clear`
- `defeat`

## New high-priority SFX

### 1. `land`

A soft landing impact when the player touches the ground after falling.

### 2. `spring`

A distinctive spring bounce sound, different from the normal jump sound.

### 3. `shield-block`

A metallic shimmering sound when the shield absorbs an attack.

### 4. `shield-break`

A brief cracking and shattering sound when the final shield charge is consumed.

### 5. `hurt`

A distinctive player damage sound.

### 6. `enemy-shoot`

A projectile launch sound for shooter enemies.

## New medium-priority SFX

### 7. `wind-gust`

Autumn wind warning and gust.

### 8. `drink-water`

A short drinking and water splash sound.

### 9. `drink-coffee`

A distinctive drinking and warming-up sound.

### 10. `powerup`

A unique power-up collection sound.

### 11. `boss-phase`

A dramatic boss phase transition and weather corruption sound.

### 12. `boss-defeat`

A distinctive boss defeat sting.

### 13. `menu-move`

A subtle menu navigation sound.

### 14. `pause`

A short pause activation sound.

### 15. `unpause`

A short resume sound.

### 16. `npc-talk`

An NPC interaction sound.

## Low-priority SFX

- `meter-warn`
- `goal`
- `bump`

### SFX implementation requirements

- Use appropriate oscillator types.
- Use pitch envelopes.
- Use noise where appropriate.
- Use filters and effects where useful.
- Avoid using the same sound for unrelated actions.
- Keep short effects short.
- Avoid unnecessarily loud sounds.
- Prevent warning sounds from spamming.
- Avoid excessive audio overlap.

Make the sounds immediately recognizable during gameplay.

---

# PHASE 7 — Integrate music into the game

Extend the existing `MUSIC` map in `src/core/audio.ts`.

Add:

- `menu`
- `spring`
- `summer`
- `rainy`
- `autumn`
- `winter`
- `boss`

Retain `level` as a fallback.

### Level-based music selection

Create a helper similar to:

`musicForLevel(levelDef)`

It must:

1. Return boss music for boss levels.
2. Return the appropriate music for normal seasonal levels.
3. Return the original fallback music if a season is missing.

### Scene integration

Update the relevant scenes:

**BootScene**

- Preload all new music assets.

**TitleScene**

- Play menu music.

**LevelSelectScene**

- Play menu music.

**SettingsScene**

- Respect the existing music toggle.

**GameScene**

- Select music according to the current level's season.
- Use boss music for boss levels.

**PauseScene**

- Resume the correct soundtrack.

### Music transitions

Implement smooth fade-in and fade-out when switching tracks.

Ensure:

- No abrupt cuts.
- No duplicate playback.
- No overlapping tracks.
- Correct volume restoration after pause and resume.
- Music settings are respected.

Avoid restarting music unnecessarily during scene transitions.

---

# PHASE 8 — Testing

Do not consider the implementation complete simply because code or audio files have been generated.

### Music validation

Verify:

- All seven compositions execute.
- All final audio files exist.
- All files can be decoded.
- No unintended silence.
- No clipping.
- Loop boundaries are checked.
- Music volume is balanced.
- Each soundtrack has a distinct identity.

### SFX validation

Verify:

- All SFX keys are registered.
- Important gameplay actions trigger the correct effects.
- No duplicate triggers.
- No excessive overlap.
- Existing SFX remain functional.

### Gameplay validation

Test:

- Main menu music.
- Level selection music.
- Spring music.
- Summer music.
- Rainy music.
- Autumn music.
- Winter music.
- Boss music.
- Pause and resume.
- Music toggle.
- SFX toggle.
- Scene transitions.

Run the existing build and tests.

Fix any errors introduced by the audio changes.

---

# PHASE 9 — Documentation

Create:

`audio-production/documentation/audio-implementation.md`

Document:

- Soundtrack names.
- Musical identities.
- BPM and key signatures.
- Instruments and sound design.
- Strudel source locations.
- Final audio file locations.
- SFX names and triggering events.
- Music volume settings.
- Modified source files.
- Testing results.
- Remaining limitations.

---

# IMPORTANT WORKING RULES

1. Work within the existing Decoding Seasons project.
2. Do not create a replacement game.
3. Do not redesign gameplay.
4. Do not change player mechanics.
5. Do not modify unrelated systems.
6. Preserve existing code conventions.
7. Preserve original audio assets until replacements are validated.
8. Use only original compositions.
9. Use the installed Strudel skill instead of inventing a new music-composition workflow.
10. Use Tone.js only where it offers a genuine advantage.
11. Do not claim that an audio file sounds good without listening to it.
12. If actual listening or automated audio analysis is unavailable, explicitly report that limitation.

# EXECUTION STRATEGY

Work in the following order:

**Stage 1:** Inspect the existing game and audio architecture.

**Stage 2:** Establish the overall musical identity.

**Stage 3:** Compose a short main-menu preview and a Spring preview.

**Stage 4:** Validate the musical direction before composing the remaining five tracks.

**Stage 5:** Compose the remaining seasonal and boss soundtracks.

**Stage 6:** Export and validate the final audio assets.

**Stage 7:** Improve the procedural SFX system.

**Stage 8:** Integrate the music and SFX into the game.

**Stage 9:** Test the entire audio implementation.

**Stage 10:** Document all changes and report incomplete tasks.

Do not rush into generating all seven final soundtracks before validating the initial compositions.

Prioritize musical quality, originality, consistency, technical reliability and seamless gameplay integration over speed.

Start with Stage 1. Inspect the project and report your findings and proposed implementation plan before modifying files.
