# Assets and art

boot with the Canvas 2D API in `src/core/textures.ts`. That means:

- `npm install` cannot fail on a missing image;
- there are no licenses to audit;
- the whole game is one `git clone` with no downloads;
- recolouring the game is a code edit, not a Photoshop session.

It also means the art is deliberately simple. It is a placeholder with
personality, not a final art pass.

> **Drawing your own character?** Start with
> [CHARACTERS.md](CHARACTERS.md). It covers the hero sheet, NPC images, the
> `public/assets/` folder, export settings, and collision-box fixes step by
> step. This page is the asset reference; that page is the walkthrough.

---

## What is generated

All keys live in `TEX` in `src/core/textures.ts`.

| Key           | Size   | Used for                                  |
| ------------- | ------ | ----------------------------------------- |
| `tile-grass`  | 32×32  | Solid tiles with nothing solid above them |
| `tile-dirt`   | 32×32  | Solid tiles with more solid tiles above   |
| `tile-oneway` | 32×32  | One-way platforms                         |
| `spike`       | 32×32  | Hazard tiles                              |
| `spring`      | 32×32  | Bounce pads                               |
| `platform`    | 96×24  | Moving platforms (3 tiles wide)           |
| `coin`        | 24×24  | Collectible                               |
| `goal`        | 32×96  | Level exit, bottom-anchored               |
| `npc`         | 32×32  | Friendly NPC                              |
| `walker`      | 64×32  | Enemy strip: 2 frames of 32×32            |
| `hero`        | 256×32 | Player strip: 8 frames of 32×32           |
| `particle`    | 8×8    | Burst particles                           |

### The hero frame contract

The player sheet is a horizontal strip. **Keep this order if you keep the
default animation setup:**

```
frame:  0      1    2    3    4      5     6     7
       idle   run  run  run  run   jump  fall  hurt
```

Each frame is 32×32, so the strip is 256×32. `src/content/player.ts` names the
frames, and `src/core/animations.ts` builds the animations from that spec. If
your art uses a different order, edit `PLAYER_SPEC.anims`; do not edit the
scenes.

The enemy strip (`walker`) is the same idea with 2 frames.

### Editing the generated art

Every texture has a small `draw*` function in `src/core/textures.ts`
(`drawHero`, `drawCoin`, `drawSpike`, …). They use a shared palette and a few
helpers (`rect`, `circle`, `roundRect`). To restyle the whole game, change the
palette constants at the top of the file; to restyle one thing, edit its draw
function.

The textures are canvas-backed, so you can also draw anything Canvas supports:
gradients, paths, text, `globalAlpha`, shadows. Keep it cheap — this runs once,
at boot.

---

## Swapping in your own images

The generated art is a default, not a prison. To use a PNG:

1. Put the file in `public/assets/`, for example
   `public/assets/hero.png`. The folder is already in the repo, with a short
   README. Files in `public/` are served at `/assets/hero.png`.
2. Load it in `src/scenes/BootScene.ts` → `PreloadScene.preload()`:

   ```ts
   this.load.spritesheet('my-hero', 'assets/hero.png', {
     frameWidth: 32,
     frameHeight: 32,
   });

   this.load.image('my-tile', 'assets/tile.png');
   ```

   Use `this.load.image` for single images, `this.load.spritesheet` for strips.

3. Point the code at the new key:
   - player: `PLAYER_SPEC.texture = 'my-hero'`
   - NPC: `NpcOptions.texture`, or `"texture": "npc-smith"` in level JSON
   - an entity: pass `'my-tile'` where it currently passes `TEX.tileGrass`
   - a tile: replace the `TEX.tileGrass` / `TEX.tileDirt` references in
     `src/systems/LevelManager.ts`

   The per-character walkthrough is in [CHARACTERS.md](CHARACTERS.md).

`BootScene` creates the generated textures **before** `PreloadScene` runs. That
means you cannot silently replace a built-in key by loading an image with the
same name — the key already exists. Use a new key (`my-hero`) and point the
code at it, which is the supported path. If you really want to replace a key in
place, remove or rename its `makeCanvas(...)` call in `createGameTextures` so
nothing claims the key first.

### Order matters

`PreloadScene` runs **after** `BootScene`, which is where the generated
textures are created. If you load an image with the same key in `PreloadScene`,
the generated one already exists and Phaser will… actually, the loader will add
the image under that key too. To avoid duplicate-key confusion, use a new key
(`my-hero`) and point the spec at it. That is the supported path.

---

## Sizes and pixel-art rules

- **Tiles:** 32×32. The camera and collision grid assume this by default.
- **Hero:** 32×32 per frame, 8 frames wide.
- **Enemies:** 32×32 per frame; the walker uses 2 frames.
- **Platform:** 96×24. A 3-tile platform reads well at this camera scale.
- **Goal:** 32×96, anchored at its bottom.
- **Coins:** 24×24.
- **NPCs / springs / spikes:** 32×32.

Guidelines:

- Work at 1× and design for a 960×540 canvas. The game scales with
  `Phaser.Scale.FIT`.
- Use transparent backgrounds (PNG or WebP). No JPEG for sprites.
- Keep a consistent light direction and a 1 px dark outline; it makes sprites
  readable against busy backgrounds.
- `pixelArt: true` and `roundPixels: true` are already set, so images scale with
  nearest-neighbour filtering. Do not rely on blur.
- If you use high-resolution art, set the sprite scale explicitly in code rather
  than exporting giant frames.

---

## Gameplay backdrops (world 1)

World 1's five levels use layered painted season backdrops instead of the
procedural hills, clouds and sun drawn in `src/core/background.ts`:

| Season | Clean panorama                          | Cloud strip (one seamless period)              | Sun (screen-pinned)                      | Figma frame             |
| ------ | --------------------------------------- | ---------------------------------------------- | ---------------------------------------- | ----------------------- |
| Spring | `public/backgrounds/world1/spring.png`  | `public/backgrounds/world1/spring-clouds.png`  | —                                        | `39:683` (sky `39:684`) |
| Summer | `public/backgrounds/world1/summer.png`  | `public/backgrounds/world1/summer-clouds.png`  | `public/backgrounds/world1/sun-summer.png` | `39:689` (sky `39:690`) |
| Rainy  | `public/backgrounds/world1/rainy.png`   | `public/backgrounds/world1/rainy-clouds.png`   | —                                        | `39:695` (sky `39:696`) |
| Autumn | `public/backgrounds/world1/autumn.png`  | `public/backgrounds/world1/autumn-clouds.png`  | `public/backgrounds/world1/sun-autumn.png` | `39:701` (sky `39:702`) |
| Winter | `public/backgrounds/world1/winter.png`  | `public/backgrounds/world1/winter-clouds.png`  | —                                        | `39:707` (sky `39:708`) |

season). The frames were exported as SVG and rasterised at 4096×574 (about
0.62× of the frame, roughly one artwork pixel per design pixel at the normal
camera zoom).

How the layers are derived:

- **Clean panorama** (`<season>.png`, 4096×574): the frame without its clouds
  or sun. The cloud and sun pixels are replaced by the clean sky gradient from
  the same SVG, leaving the original landscape and weather details untouched.
- **Cloud strip** (`<season>-clouds.png`, 1024×574, RGBA): the "Sky and
  clouds" cloud vectors rendered transparently, then cut between two
  all-transparent columns so the strip begins and ends in clear sky and tiles
  with no visible seam. Crop ranges in the 4096px render are Spring 1649–2673,
  Summer 1263–2287, Rainy 1590–2614, Autumn 2924–3948 and Winter 1188–2212;
  every strip is 1024px wide. Summer's clouds were authored very faint
  (43% opacity); its strip's alpha is normalised to the same peak (239) as the
  other seasons so clouds visibly pass in front of the sun instead of letting
  the bright sun wash them out. In-game it is a screen-fixed `TileSprite`
  aligned with the panorama's scale, drifting left-to-right and wrapping
  forever like the main menu clouds. The sun image renders below the cloud
  layer (the sun is the farthest object), so clouds pass in front of it.
- **Sun** (`sun-summer.png`, 173×173; `sun-autumn.png`, 104×103, RGBA): the sun
  haze/halo/disc vectors cropped to their alpha bounds. In-game it is pinned
  to the screen near the upper-right (kept fully on-screen on narrow displays),
  scaled and placed vertically from its centre in the original panorama, so it
  stays put while the landscape and clouds move.

Relevant Figma nodes:

- Spring sky layers: `39:713` High cloud threads, `39:714` Stepped clouds,
  `39:715` Cloud undersides.
- Summer sun frame `38:683`: `39:737` Sun haze, `39:738` Sun halo, `39:739`
  Pixel sun. Cloud layers: `39:740` High cloud threads, `39:741` Stepped
  clouds, `39:742` Cloud undersides.
- Rainy cloud layers: `39:761` Low storm banks, `39:762` Stepped clouds,
  `39:763` Cloud undersides.
- Autumn sun vectors: `39:782` Sun haze, `39:783` Sun halo, `39:784` Pixel
  sun. Cloud layers: `39:785` High cloud threads, `39:786` Stepped clouds,
  `39:787` Cloud undersides.
- Winter cloud layers: `39:807` High cloud threads, `39:808` Stepped clouds,
  `39:809` Cloud undersides.

The panorama scrolls at 0.25× the camera speed. All layers are loaded once in
`PreloadScene` (`src/scenes/BootScene.ts`) and filtered `LINEAR` because this
is smooth painted art rather than pixel art; nearest filtering makes it shimmer
at fractional zoom. Per frame the backdrop only updates the cloud strip's
`tilePositionX`. Themes without a `backdrop` entry in
`src/config/backdrops.ts` (or with a missing base texture) keep the procedural
backdrop. The result screen reuses the finished World 1 level's painted
backdrop layers (clean panorama, pinned sun below drifting clouds); World 2 and
other non-painted themes keep the themed `MenuBackdrop`.

---

## Where to get license-safe art

placeholders, these are reliable starting points:

| Source                                                  | License             | Good for                          |
| ------------------------------------------------------- | ------------------- | --------------------------------- |
| [Kenney](https://kenney.nl/assets)                      | CC0 (public domain) | Tiles, characters, UI, everything |
| [OpenGameArt](https://opengameart.org)                  | Varies per asset    | Characters, backgrounds           |
| [itch.io free assets](https://itch.io/game-assets/free) | Varies per asset    | Cohesive packs                    |
| [Google Fonts](https://fonts.google.com)                | OFL                 | UI fonts (if you want one)        |

**Always check the license on the individual asset page.** “Free” is not a
CC-BY requires credit, and you must include that credit in your README or an
in-game credits screen.

bundle. If you add a webfont, put the `.woff2` in `public/fonts/`, load it with
`@font-face` in `index.html`, and use the family name in `GAME.FONT`.

### A safe upgrade path

1. Pick a **CC0** Kenney pack that matches your theme.
2. Download the 1× PNGs.
3. Replace one thing at a time: tiles first, then hero, then enemies.
4. Keep the generated art in place for anything you have not replaced yet.
5. Write down the source and license in this file (or a `CREDITS.md`) even if
   attribution is not required. Future-you will thank present-you.

---


is deliberate: browser autoplay policies and audio licensing are common
time-sinks, and the base game's job is to teach structure, not mixing.

It is an opt-in, not a missing file. The seams are:

1. `public/audio/` for files;
2. `PreloadScene.preload()` for `this.load.audio(...)`;
3. a guarded `this.sound.play('key')` at the event site (`Player` jump,
   `Coin.collect`, `GameScene.completeLevel`);
4. music started on the first user gesture, not in `create()`;
5. a mute toggle persisted like the tuning overrides.

Keep it optional. The game must boot, play, and complete with every audio file
deleted. If you add a track or a pack, record its license and credit here or in
a `CREDITS.md` — “free” is not a license.

---

## Attribution and redistribution


- the **code** is yours to adapt; add your own license if you publish it;
- the **generated art** is produced by the code, so it carries no separate
  asset license;
- any third-party art or audio you add keeps its own license — comply with it;
- if you use a CC-BY asset, put the credit somewhere a player can see it, not
  only in the repository.
