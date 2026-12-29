# Decoding Seasons

A six-level 2D platformer about a codebase whose weather broke, built with Phaser 3, TypeScript, and Vite.

![Phaser](https://img.shields.io/badge/Phaser-3.90-6a3fb5)
![TypeScript](https://img.shields.io/badge/TypeScript-5.9-3178c6)
![Vite](https://img.shields.io/badge/Vite-8-646cff)
![Node](https://img.shields.io/badge/Node-22.12%2B-339933)
![Tests](https://img.shields.io/badge/tests-Vitest%20%2B%20Playwright-6e9f18)

## Table of contents

- [Overview](#overview)
- [Key features](#key-features)
  - [Levels](#levels)
  - [Seasonal rules](#seasonal-rules)
  - [Power-ups and pickups](#power-ups-and-pickups)
  - [Enemies and boss](#enemies-and-boss)
  - [Progression and modes](#progression-and-modes)
- [Controls](#controls)
- [Tech stack](#tech-stack)
- [Screenshots](#screenshots)
- [Getting started](#getting-started)
- [Usage](#usage)
- [Project structure](#project-structure)
- [API reference](#api-reference)
- [Testing](#testing)
- [Deployment](#deployment)
- [Asset credits](#asset-credits)
- [Contributing](#contributing)
- [License](#license)
- [Author and contact](#author-and-contact)

## Overview

**Decoding Seasons** is a 2D platformer set inside a codebase where a bad patch broke the weather. You run, jump, and stomp through five seasons in `World 1 · Meadow.exe`, then take on the boss fight in `World 2 · Core.dll`.

The game ships as a complete run: six levels, seasonal hazards, a boss, power-ups, procedural level layouts, hardcore mode, and a post-level story panel.

It is for players who want a short, readable platformer with some weird compiler humor.

**Status:** playable end to end. Normal mode has three lives; hardcore unlocks after the boss. The game makes no network requests. Audio is implemented (music tracks + synthesized SFX) and the Settings/Pause toggles control it.

## Key features

- **Six levels across two worlds:** five seasonal stages and one boss arena.
- **Seasonal hazards:** water loss, slippery ground, wind gusts, and freezing, each with its own counterplay.
- **Boss fight:** The Error has 12 hit points, a stun window, chases/jumps across moving platforms, throws projectiles, and cycles weather across two season loops before a mixed finale. The arena has no pre-placed supplies: summer/winter guarantee bottle/coffee drops, other power-ups drop randomly.
- **Power-ups:** hotfix/pepper, double jump, shield, magnet, health, water bottles, and coffee.
- **Enemy variety:** walkers, chasers, jumpers, shooters, Memory Leaks, Race Conditions, Null Pointers, and a boss.
- **Procedural layouts:** non-boss levels are rebuilt from a seed at runtime; the boss arena stays fixed.
- **Movement feel:** acceleration-based movement, variable-height jumps, coyote time, jump buffering, wall slide/jump, vine climbing, pull/swing grapple, and a ground/air dash with brief invulnerability.
- **Action combat:** melee attacks with a three-hit side combo, up slash, air down-slash (pogo bounce off enemies), and a longer dash attack. Enemies have melee health, hit-stun, and knockback; the boss can also be struck during its stun window.
- **Progression:** level unlocks, best coins and score per level, and persistent settings.
- **Hardcore mode:** one life, no hints, and no extra lives after clearing the boss.
- **Menu shell:** a title menu, level select, high score board, tutorial, and settings screen.
- **Presentation:** seasonal HUD meters, boss HP bar, toasts, particles, camera shake, parallax, weather effects, touch controls, and a live tuning panel.
- **Data-driven content:** levels are JSON; entities are registered by string type.
- **Offline by default:** the game boots and completes with no AI service running.

### Levels

| ID | Name | Season | Notes |
| :--- | :--- | :--- | :--- |
| `1-1` | Spring | Spring | Safe baseline. No season meter. Chasers and a spring. |
| `1-2` | Summer | Summer | Water meter, bottles, a moving platform, pepper, and Memory Leaks. |
| `1-3` | Rainy | Rainy | Slippery ground, spike sections, a shield, and Race Conditions. |
| `1-4` | Autumn | Autumn | Wind gusts, shield, magnet, pepper, and Null Pointers. |
| `1-5` | Winter | Winter | Freeze meter, coffee, double jump, and all three new enemies. |
| `2-1` | The Error | Summer → two season cycles → Mixed | Boss arena. 12 HP, faster harmful weather, moving platforms, dynamic drops, hidden exit. |

World names come from `src/levels/worlds.ts`:

- `World 1 · Meadow.exe`
- `World 2 · Core.dll`

### Seasonal rules

Weather particles are visual only. The gameplay effects below come from `src/config/seasons.ts` and `src/systems/SeasonSystem.ts`.

| Season | Effect | Counterplay |
| :--- | :--- | :--- |
| Spring | No meter. Baseline speed (`1.0x`). | None needed. |
| Summer | Water drains at `4.5%` per second. Empty meter costs one life and resets to `50%`. Speed is `0.92x`. | Bottles restore `50%` water. Pepper grants immunity. |
| Rainy | Slippery ground: acceleration `900`, deceleration `250` (base is `2400` / `3000`). Speed is `0.96x`. | Shield absorbs a hit. Brake early. |
| Autumn | Gusts every 4–6 seconds after a `600 ms` warning. Each gust lasts `1.5 s` and applies `190 px/s²`. | Pepper grants immunity. Jump with the gust, not against it. |
| Winter | Freeze fills at `5%` per second. Full meter costs one life and resets to `25%`. Speed is `0.88x`. | Coffee clears the meter and gives `1.35x` speed for `6 s`. Double jump helps. |

A meter failure also subtracts `25` score.

### Power-ups and pickups

| Pickup | Effect | Duration |
| :--- | :--- | :--- |
| Pepper / HOTFIX | Season immunity and `2x` speed. | `8 s` |
| Double jump | One extra air jump. | `15 s` |
| Shield | Absorbs one hit. | Until used |
| Magnet | Pulls coins within `140 px` at `420 px/s`. | `10 s` |
| Health | Restores one life, up to the current maximum. | Instant |
| Bottle | Restores `50%` water in summer. | Instant |
| Coffee | Clears the freeze meter and gives `1.35x` speed in winter. | `6 s` |

Every 25 coins grants one extra life outside hardcore.

### Enemies and boss

- **Walker:** patrols the ground.
- **Chaser:** follows the player but stops at walls and ledges.
- **Jumper:** waits, then hops toward the player on a cooldown.
- **Shooter:** fires aimed projectiles; the `mobile` variant patrols while shooting.
- **Memory Leak** (`enemy.leak`, from `1-2`): slow patrol blob that drops up to three puddles at a time. Each puddle warns for `0.3 s`, hurts for `2.5 s`, then disappears.
- **Race Condition** (`enemy.race`, from `1-3`): sine-wave flyer with a harmless afterimage `0.25 s` behind. Only its solid body can hurt you or be stomped.
- **Null Pointer** (`enemy.null`, from `1-4`): harmless outline for `2 s`, flickers for `0.4 s`, then turns solid for `1.5 s` and dashes once toward you, stopping at walls and ledges. Only the solid form hurts or can be stomped.
- **The Error** (level `2-1`): 12 HP. It chases the player, jumps onto/off platforms, rides moving platforms, throws `null` / `NaN` projectiles, then stuns itself. A stomp only deals damage while it is stunned. The arena opens in summer, then each non-lethal hit cycles weather through two season loops (`autumn → winter → spring → rainy → summer`) before a final mixed phase at 1 HP. Boss-only summer/winter meters hit faster than ordinary levels. No pickups are pre-placed: water bottles drop during summer, coffee during winter, and other power-ups drop randomly at reachable arena spots. Defeating it opens the hidden exit.

### Progression and modes

- **Normal mode:** three lives. Death restarts the current level. Completing a level unlocks the next one.
- **Saving:** unlocked levels and best coins/score per level are stored in `localStorage` under `decoding-seasons.save.v1`.
- **Hardcore:** unlocks after clearing `2-1` (the boss). One life, no hints, and no extra life at 25 coins. Stored separately under `decoding-seasons.hardcore.v1`.
- **Dev shortcut:** press `U` on Level Select to unlock every level in the world list.
- **Menu screens:** Tutorial shows the core controls. High Score lists the best coins and score for every seasonal level. Settings stores music and SFX toggles, resets scores, and deletes saved data.
- **Result screen:** shows coins, score, lives, best score, and a post-level lore panel.
- **Tuning:** press `` ` `` during play to edit physics values live; overrides persist under `decoding-seasons.tuning.v1`.
- **Audio:** music tracks play per context (menu, season, boss, results, cutscenes). SFX — including the new Memory Leak drop, Race Condition whoosh, and Null Pointer dash cues — are synthesized in-browser and respect the SFX toggle.
- **Seasonal obstacle skins:** spikes, one-way planks, and moving platforms use season-specific art for spring, summer, rainy, autumn, and winter; the boss arena keeps its dusk stone look. Collision is identical across skins.

## Controls

| Context | Keys | Action |
| :--- | :--- | :--- |
| Game | `A` / `D` or Left / Right | Move; touching a wall hugs it briefly. Hold jump + press away from the wall to wall jump to the other side |
| Game | `Space`, `Z`, or `K` | Jump; release early for a shorter jump. Tap jump on a wall, or hold jump and press away, to wall jump |
| Game | `Shift` or `L` | Dash (one per airtime, short cooldown, brief i-frames) |
| Game | `W`/`S` or Up/Down | Climb vines (hold up/down on a vine; up at the top hops off) |
| Game | Hold `E` | Grapple: amber rings pull you in, blue rings swing |
| Game | `J` or `X` | Attack; hold `W`/Up for an up slash, or `S`/Down in the air for a pogo down slash. Pressing attack during a dash is a longer dash attack |
| Controller | Stick/d-pad, A, Y, LB, X/RB/RT, B/Start | Move, jump, grapple, attack, dash, pause/back |
| Game | `H` | Show the level hint (normal mode only) |
| Game | `Esc` or `P` | Pause |
| Game | `F11` | Toggle full screen (desktop/PC) |
| Game | `R` | Restart the level |
| Game | `` ` `` | Toggle the live tuning panel |
| Pause | `Esc` or `P` | Resume |
| Pause | `R` | Restart the level |
| Pause | `Q` | Quit to Level Select |
| Title | Up / Down or `W` / `S` | Move through the menu |
| Title | `Enter`, `Space`, or click | Open the highlighted screen |
| Level Select | Left / Right or `A` / `D` | Select a card |
| Level Select | Up / Down or `W` / `S` | Switch world |
| Level Select | `Enter` or `Space` | Play the selected level |
| Level Select | `U` | Unlock all levels |
| Level Select | `X` | Toggle hardcore after it is unlocked |
| Level Select | `Esc` | Back to Title |
| Settings | Up / Down or `W` / `S` | Move between controls |
| Settings | `Enter` or `Space` | Change the highlighted control (including Full Screen) |
| Settings | `Esc` | Back to Title |
| Tutorial | `Enter`, `Space`, or `Esc` | Back to Title |
| High Score | `Enter`, `Space`, or `Esc` | Back to Title |
| Result | `Enter` or `Space` | Next level, or Level Select |
| Result | `R` | Retry the level |
| Result | `Esc` | Level Select |
| Touch | On-screen controls | Move, jump, dash, attack, grapple, and climb (up/down) on coarse-pointer devices |

### Mobile and fullscreen

- Touch controls appear automatically on touch-first/coarse-pointer devices and use the same input snapshot as the keyboard (left/right, jump, dash, attack, grapple, and up/down for climb and aimed attacks). Up/down double as attack aim, so touch attack picks the matching up/down slash.
- Phone gameplay is landscape-only. In portrait, the game pauses and shows a rotate-device overlay until the device is back in landscape.
- On touch-first/mobile devices, the top-right fullscreen button requests browser fullscreen and attempts a landscape orientation lock when the browser supports it.
- On desktop/PC, use `F11` or the Full Screen toggle in Settings (the floating fullscreen button is hidden).
- iOS Safari may not allow true fullscreen/orientation lock in normal browser tabs; the PWA manifest (`display: fullscreen`) supports an add-to-home-screen fallback.
- Layouts use dynamic viewport units and CSS safe-area insets so HUD/buttons avoid notches and home indicators.

## Tech stack

| Layer | Choice | Version / constraint |
| :--- | :--- | :--- |
| Game engine | Phaser 3 with Arcade physics | `3.90.0` |
| Language | TypeScript, strict mode | `5.9.3` |
| Build tool | Vite | `^8.4.1` |
| Unit tests | Vitest | `^5.1.2` |
| End-to-end tests | Playwright | `^1.65.2` |
| Script runner | tsx | `^4.23.15` |
| Formatting | Prettier | `^3.10.2` |
| Runtime | Node.js | `>=22.12.0` |
| Persistence | Browser `localStorage` | No backend |
| Rendering | Canvas / WebGL through Phaser | Window-sized `Phaser.Scale.RESIZE` canvas; 960 × 540 design constants |

The game is a static client. There is no server, database, or account system.

## Screenshots

Gameplay screenshots are not committed yet. The images under `docs/images/` are art-pipeline guides, not gameplay captures.

## Getting started

### Prerequisites

- **Node.js 22.12+** (`node -v`). The `engines` field requires `>=22.12.0`.
- **npm** (included with Node).
- A modern browser: Chrome, Edge, or Firefox.

### Install and run

```bash
cd decoding-seasons
npm install
npm run dev
```

Open the URL printed by Vite (the configured port is `5173`), click the canvas if needed, and press `Enter` on the Title menu. `New Game` opens Level Select; press `Enter` again to start `1-1`.

On Windows PowerShell, if npm scripts are blocked, use `npm.cmd`:

```powershell
npm.cmd install
npm.cmd run dev
```

The base game needs no environment variables.

## Usage

### Play flow

1. On the Title menu, highlight `New Game` and press `Enter` to open Level Select.
2. Choose a level with the arrow keys, then press `Enter`.
3. Reach the goal to complete the level. The next level unlocks.
4. On the Result screen, read the lore panel and press `Enter` to continue.
5. Press `U` on Level Select if you need every level unlocked immediately.
6. Use `High Score`, `Tutorial`, and `Settings` from the Title menu for the score board, control reference, and saved options.

### Add a level

1. Copy `src/levels/world1/_template.json` to a new file, for example `src/levels/world1/1-6 My Level.json`.
2. Give it a unique `id`, set `world`, `name`, `theme`, `season`, `playerStart`, `legend`, `map`, `objects`, and `hint`.
3. Import it and add it to a world in `src/levels/worlds.ts`:

```ts
import level16 from './world1/1-6 My Level.json';

export const WORLDS: World[] = [
  {
    id: 1,
    name: 'World 1  ·  Meadow.exe',
    levels: [
      level11 as unknown as LevelDef,
      level12 as unknown as LevelDef,
      level13 as unknown as LevelDef,
      level14 as unknown as LevelDef,
      level15 as unknown as LevelDef,
      level16 as unknown as LevelDef,
    ],
  },
];
```

4. Run the validator:

```bash
npm run validate
```

Non-boss levels use the procedural generator. World 1 levels are long (~264-296 tiles) layouts split into four sections (`introduce`, `practise`, `combine`, `final`) separated by flat rest areas; seasonal drinks are paced from the live speed/physics config so meters never run out between them. Enemy pools roll out the new enemies from `1-2` to `1-4` and mix them all in `1-5`; each new enemy first appears once on flat ground with nothing nearby (placement rules and enemy numbers live in `src/config/enemies.ts`). Add a profile in `src/config/generation.ts` if you want a custom width, enemy count, or pickups; unknown IDs fall back to the `1-1` profile. `src/utils/levelReachability.ts` provides `isGoalReachable()` for base-movement passability checks.

Level objects are placed in tile coordinates. Real examples from the repo:

```json
{ "type": "npc.keeper", "x": 3, "y": 14, "name": "Old Compiler", "lines": ["Patch v2.0 broke the weather."] }
```

```json
{ "type": "powerup", "kind": "pepper", "x": 46, "y": 14 }
```

```json
{ "type": "goal", "x": 44, "y": 14, "hidden": true }
```

### Add an entity

1. Create the class under `src/entities/` (or `src/entities/enemies/`).
2. Register it in `src/content/index.ts`:

```ts
import { registerEntity } from '@/core/Registry';
import { MyEnemy } from '@/entities/enemies/MyEnemy';

registerEntity('enemy.my-enemy', (scene, spec) => new MyEnemy(scene, spec.x, spec.y));
```

3. Use the new type in level JSON:

```json
{ "type": "enemy.my-enemy", "x": 12, "y": 14 }
```

Unknown object types are warned about and skipped, not treated as a crash.

## Project structure

```text
.
├── docs/                     Guides, format docs, art references
│   └── images/               Character and asset pipeline images
├── public/
│   ├── assets/               Seasonal NPCs, power-up art, boss art, hero sprite
│   └── audio/                Music tracks (level.mp3, boss.mp3)
├── scripts/
│   ├── generate-levels.mjs   Draft level JSON generator (manual use)
│   └── validate-levels.ts    Level validator used by npm run validate
├── src/
│   ├── config/               Game, physics, seasons, boss, power-ups, themes, hardcore
│   ├── content/              Player spec, lore, entity registrations
│   ├── core/                 Textures, entity registry, event bus, animations, ambience
│   ├── data/legend.ts        Map character to tile kind
│   ├── entities/             Player, NPC, pickups, enemies, boss, projectiles
│   ├── levels/               World registry, level JSON, procedural generator
│   ├── scenes/               Boot, Preload, Title, LevelSelect, Game, HUD, Pause, Result, HighScore, Tutorial, Settings
│   ├── systems/              Input, save, run state, level builder, seasons, hardcore
│   ├── ui/                   Menu buttons, cream panels, toggles, touch controls, tuning panel
│   ├── utils/                Math, level validation, reachability checks
│   ├── main.ts               Phaser config and scene list
│   └── types.ts              Shared data types
├── tests/
│   ├── e2e/                  Playwright specs
│   └── unit/                 Vitest specs
├── index.html
├── package.json
├── playwright.config.ts
├── tsconfig.json
├── vite.config.ts
└── vitest.config.ts
```

## API reference

### HTTP API

There is no HTTP API in this repository. The game is a static client with no network requests.

### Internal module reference

| Module | Main exports | Purpose |
| :--- | :--- | :--- |
| `src/levels/worlds.ts` | `WORLDS`, `allLevels`, `getLevel`, `registerLevel`, `resolveRunLevel`, `createRunSeed`, `nextLevel`, `levelNumber` | Level registry, runtime level registration, seeded generation |
| `src/core/Registry.ts` | `registerEntity`, `hasEntity`, `registeredTypes`, `createEntity` | Maps JSON `type` strings to entity factories |
| `src/utils/validateLevel.ts` | `validateLevel`, `assertValidLevel` | Structural level validation |
| `src/utils/levelReachability.ts` | `isGoalReachable` | Base-movement passability check for generated levels |
| `src/systems/SaveManager.ts` | `save`, `SaveManager` | Progress, unlocks, and best scores |
| `src/systems/Hardcore.ts` | `hardcore` | Separate hardcore unlock/active state |
| `src/main.ts` | `game`, `window.__DECODING_SEASONS__` | Phaser instance exposed for Playwright and devtools |

## Testing

| Command | What it does |
| :--- | :--- |
| `npm test` | Run Vitest unit tests once |
| `npm run test:watch` | Run Vitest in watch mode |
| `npx playwright install chromium` | Install the Playwright browser once |
| `npm run test:e2e` | Build, preview on port `4317`, and run Playwright |
| `npm run validate` | Validate every level JSON file |
| `npm run typecheck` | Run `tsc --noEmit` |
| `npm run format` | Run Prettier across the project |

Unit tests cover math helpers, the entity registry, save migration, progression, level validation, and the procedural generator (including 200-seed-per-level checks for width, reachability without power-ups, drink spacing, power-up spread, and enemy-free safe zones). End-to-end tests cover the title menu, level completion and unlocking, every level, the boss and hardcore flow, and seasonal pickups.

The E2E config builds and serves the game itself, so you do not need to keep `npm run dev` running.

## Deployment

```bash
npm run build
npm run preview
```

`npm run build` type-checks and writes static files to `dist/`. `vite.config.ts` sets `base: './'`, so the build works on static hosts and subpaths. The repository does not contain a live URL; deploy `dist/` to Vercel, Netlify, GitHub Pages, or any static host.

## Asset credits

- **Code and level content:** Team Akrasia.
- **Runtime art:** generated procedurally by `src/core/textures.ts`; no external files are required for the base look.
- **Characters, items, cards and panel:** drawn at boot from `src/art/`.
 `docs/images/*.png` are art-pipeline guides.
  **TODO:** record their source and license.
- **Audio:** music uses `public/audio/level.mp3` and `public/audio/boss.mp3`. SFX are synthesized in-browser (no separate SFX asset files). **TODO:** if you replace SFX with recorded assets, document their source/license in `public/audio/README.md`.

## Contributing

There is no `CONTRIBUTING.md` or issue template yet. If you find a bug, open an issue with the steps to reproduce it and the browser you used.

Keep `node_modules/` and `dist/` out of commits.

**TODO:** add contribution guidelines as the project grows.

## License

**No license file is included in this repository.** No `LICENSE` file was found, so no license is granted by default.

**TODO:** add a `LICENSE` file before distributing or accepting contributions.

## Author and contact

Built by **Team Akrasia**.

- Contact: open an issue in the repository.

**TODO:** add a contact email, repository link, or preferred contact channel once the project has a new home.
