# Draw a character and load it

> The built-in hero, keepers and enemies are drawn in code in `src/art/`
> (`sheets.ts`, `items.ts`, `ui.ts`); tiles and effects live in
> `src/core/textures.ts`. The PNG paths below are only for adding your own art.

There are **two ways** to make a character look like yours. Pick one; you do
not need both.

| Path                  | You edit                                                         | Use it when                             |
| --------------------- | ---------------------------------------------------------------- | --------------------------------------- |
| **A — Draw in code**  | `src/art/sheets.ts` (characters, 18 hero animations) or `src/core/textures.ts` (tiles/effects) | You want to stay in code, no images |
| **B — Draw an image** | `public/assets/` + `PreloadScene`, then point the texture/anim keys at it | You want real sprites from an editor |

The game ships with Path A already done for you: every sprite is drawn with
Canvas at boot. Path B is how you replace that placeholder art with your own.
The rest of this page is mostly Path B, because that is where “where do I put
my drawing?” usually goes wrong.

<img src="images/character-pipeline.png" alt="Draw an 8-frame strip, export a 256×32 PNG, save it in public/assets, preload it under a texture key, and point PLAYER_SPEC.texture at that key." width="900">

---

## Where files go

```
public/
  assets/        ← character art goes here (this folder exists now)
    hero.png
    npc-smith.png
  audio/         ← optional sound
```

`public/` is special in Vite: files inside it are served from the site **root**.

- File on disk: `public/assets/hero.png`
- URL used in code: `assets/hero.png`
- **Not** `public/assets/hero.png`, and **not** `/public/assets/hero.png`.

If you get this path wrong, the browser console shows a 404 for the image and
the sprite appears as a missing-texture box. That is the first thing to check.

---

## Draw the art

Any pixel-art editor works. You do **not** need paid software.

| Tool                                         | Cost   | Notes                                      |
| -------------------------------------------- | ------ | ------------------------------------------ |
| [Piskel](https://www.piskelapp.com)          | Free   | Browser-based, exports sprite strips       |
| [LibreSprite](https://libresprite.github.io) | Free   | Aseprite-compatible, desktop               |
| [Krita](https://krita.org)                   | Free   | Full paint app; use a pixel brush          |
| [Aseprite](https://www.aseprite.org)         | Paid   | The pixel-art standard                     |
| Figma / Photoshop                            | Varies | Fine, but turn off anti-aliasing on export |

Settings that save time:

- **Transparent background.** Delete the background layer; do not paint white.
- **Built-in hero cells are 64×64** (baked at `scale: 0.33`); tiles and NPC
  frames are 32×32. Your own sheet can use any cell size if you update `size`,
  `scale` and `footY` in `src/art/sheets.ts`.
- **Export at 1×.** Do not scale up. `pixelArt: true` handles display scaling.
- **PNG or WebP.** Never JPEG for sprites — it fuzzes edges.
- **Keep the character centred**, feet near the bottom of the frame, with a
  little empty space around the outline.

### The built-in hero is a baked multi-animation sheet

The hero is drawn in `src/art/sheets.ts` (the `hero` entry, texture key
`hero-v2`; `hero-v2-hd` is the sharper copy used by menus and cutscenes).
Each cell is **64×64** with the feet at `footY: 46` and `scale: 0.33`. The
sheet has **91 frames across 18 animations**:

```
idle, run, jump, fall, land, air, stomp, hurt, death,
wallslide, climb, walljump, dash, grapple,
attack1, attack2, attack3, attackUp, attackDown
```

`registerCharacterArt` in `src/art/register.ts` bakes the sheet into a canvas
texture at boot and creates the `player-*` animations (`player-idle`,
`player-run`, `player-climb`, `player-grapple`, `player-dash`,
`player-wallslide`, `player-attack1`…`player-attackDown`). `HeroMotion` in
`src/art/heroMotion.ts` picks the animation for each movement/combat state;
`MeleeCombat` picks attack poses through `attackAnimKey()`.

The old 8-frame `images/hero-sheet-guide.png` drawing is **not** the built-in
hero format anymore — it only shows the minimal fallback order accepted by
`PLAYER_SPEC.anims` if no baked sheet exists.

### An NPC needs one frame

An NPC is a single **32×32** PNG, for example `public/assets/npc-smith.png`.
The drawing can be any shape; the pink box is the collision body the game uses.

<img src="images/npc-guide.png" alt="An example NPC enlarged: a 32×32 transparent image with a 26×28 collision body offset by 3×4 pixels." width="660">

---

## Load the hero (Path B, step by step)

The gameplay hero needs all 18 `player-*` animations. The simplest external-art
route is to preload your own frames and register matching animation keys
**before** `registerAnimations()` runs in `BootScene` (that function skips keys
which already exist), or change the `hero` sheet entry in `src/art/sheets.ts`.

### 1. Put the files in place

```
public/assets/hero.png
```

### 2. Preload a spritesheet

In `src/scenes/BootScene.ts` → `PreloadScene.preload()`:

```ts
this.load.spritesheet('my-hero', 'assets/hero.png', {
  frameWidth: 64,
  frameHeight: 64,
});
```

- `my-hero` is the **texture key**. It is the name the rest of the code uses.
- `assets/hero.png` is the URL, relative to `public/`.
- Cells can be any size; if you use 64×64 with the character at the same
  baseline as the built-in sheet, the existing `PLAYER_SPEC.body` works.

### 3. Register the hero animations and point the spec at it

Create `player-idle`, `player-run`, `player-climb`, `player-grapple`,
`player-dash`, `player-wallslide`, `player-walljump`, `player-air`,
`player-land`, `player-stomp`, `player-hurt`, `player-death`,
`player-attack1`, `player-attack2`, `player-attack3`, `player-attackUp`,
`player-attackDown`, `player-jump`, `player-fall` on your texture, then set:

```ts
// src/content/player.ts
export const PLAYER_SPEC: PlayerSpec = {
  texture: 'my-hero',
  body: { width: 16, height: 25, offsetX: 24, offsetY: 21 },
  // ...
};
```

Also change the `hero-v2-hd` uses in `TitleScene`/`CutsceneScene` if you want
the menu and story sprites to match. Editing the `hero` sheet in
`src/art/sheets.ts` instead keeps `hero-v2` and `hero-v2-hd` in sync
automatically.

### 4. Fix the collision box if the art is bigger

`PLAYER_SPEC.body` is independent of the drawing:

```ts
body: { width: 16, height: 25, offsetX: 24, offsetY: 21 },
```

- `width` / `height` are the collision box in pixels.
- `offsetX` / `offsetY` move that box inside the 64×64 sheet cell.
- Keep the box **narrower** than the drawing and anchored at the feet.

If your hero sinks into the floor, `height` is too tall or `offsetY` is too
small. If the hero floats, the opposite. Turn on physics debug in `src/main.ts`
(`arcade: { debug: true }`) to see the box while you tune.

---

## Load an NPC (Path B, step by step)

The built-in `npc.keeper` factory now accepts an optional `texture`.

### 1. Put the file in place

```
public/assets/npc-smith.png
```

### 2. Preload it

```ts
// PreloadScene.preload()
this.load.image('npc-smith', 'assets/npc-smith.png');
```

Use `load.image`, not `load.spritesheet` — an NPC is one frame.

### 3. Use it in level JSON

```json
{
  "type": "npc.keeper",
  "x": 12,
  "y": 14,
  "name": "Smith",
  "texture": "npc-smith",
  "lines": ["I make the tools.", "You break the tools."]
}
```

`npm run validate` checks the position; the texture is loaded at boot. If the
NPC is a missing-texture box, the key in JSON and the key in `this.load.image`
do not match.

### 4. Register a reusable NPC type (optional)

If you want the texture baked into a character, register a type in
`src/content/index.ts`:

```ts
import { Npc } from '@/entities/Npc';

registerEntity(
  'npc.smith',
  (scene, spec) =>
    new Npc(scene, spec.x, spec.y, {
      name: 'Smith',
      lines: ['I fix things.', 'Mostly things I broke.'],
      texture: 'npc-smith',
    }),
);
```

Then the level only needs `{ "type": "npc.smith", "x": 12, "y": 14 }`.

---

## Enemies and other characters

- **Recolour only?** Subclass `Walker` and call `this.setTint(0xff7a9c)`.
  No image and no animation work.
- **New enemy art?** Copy `Walker` to a new class, pass your texture key to
  `super(...)`, and create your own animation. The `walker-walk` animation is
  hard-wired to the built-in walker strip, so a new enemy needs its own
  animation key.
- **Tiles and objects?** Same rule: load the image in `PreloadScene`, then point
  the entity/tile at the new key. See [ASSETS.md](ASSETS.md).

The example below adds a **64×32** two-frame enemy strip saved as
`public/assets/slime.png`:

```ts
// PreloadScene.preload()
this.load.spritesheet('slime', 'assets/slime.png', {
  frameWidth: 32,
  frameHeight: 32,
});
```

```ts
// src/entities/enemies/Slime.ts
import { Enemy } from '@/entities/Enemy';
import type { GameScene } from '@/scenes/GameScene';

export class Slime extends Enemy {
  private dir = -1;

  constructor(scene: GameScene, x: number, y: number) {
    super(scene, x, y, 'slime', 0);
    this.body.setSize(24, 24).setOffset(4, 6);
    this.points = 150;
    if (!scene.anims.exists('slime-hop')) {
      scene.anims.create({
        key: 'slime-hop',
        frames: [
          { key: 'slime', frame: 0 },
          { key: 'slime', frame: 1 },
        ],
        frameRate: 4,
        repeat: -1,
      });
    }
    this.play('slime-hop');
    scene.groups.enemies.add(this);
  }

  protected tick(): void {
    if (this.body.blocked.left) this.dir = 1;
    if (this.body.blocked.right) this.dir = -1;
    this.setVelocityX(this.dir * 50);
    this.setFlipX(this.dir > 0);
  }
}
```

Register it in `src/content/index.ts` with
`registerEntity('enemy.slime', (scene, spec) => new Slime(scene, spec.x, spec.y));`
and place `{ "type": "enemy.slime", "x": 20, "y": 14 }` in a level.

---

## Path A — draw in code instead

If you do not want image files at all, edit the procedural art:

- `src/art/sheets.ts` — the `hero` entry (hero poses and all 18 animations),
  keepers, enemies, projectiles, boss sheets. The `figure()` helper draws the
  shared hooded base; `pose()` adds lean/squash/stretch and `oval`/`path` draw
  limbs and slash trails.
- `src/core/textures.ts` — tiles, vines (`drawVine`), grapple anchors
  (`drawAnchor`), spikes, springs, particles and plain fallback sprites.
- `src/art/heroMotion.ts` — which `player-*` animation plays for each state,
  plus dust puffs, dash/wall-jump afterimages and attack pose locks.

They use plain Canvas 2D: `fillRect`, paths, gradients, arcs. Change colours,
add a hat, or replace the whole silhouette. Reload and it is in the game. This
is the fastest path for quick iteration because there is nothing to export or
preload.

---

## Test it in this order

1. `npm run typecheck` — catches a bad key or a typo in TypeScript.
2. `npm run dev` — open the browser console; a 404 means the file path is wrong.
3. Start a level. Check idle, run, jump, fall, and hurt.
4. Bump an NPC. Check the name label and the bubble.
5. `npm run build` — proves the asset path also works in a production build.

> Files in `public/assets/` are copied into `dist/` by the build. They are not
> bundled or hashed, so the path `assets/hero.png` stays the same in dev and in
> production.

---

## Troubleshooting

| Symptom                             | Likely cause                                           | Fix                                                              |
| ----------------------------------- | ------------------------------------------------------ | ---------------------------------------------------------------- |
| Hero is a green/black “missing” box | texture key not loaded, or wrong path                  | check the console 404; use `assets/hero.png`                     |
| Hero loads but never animates       | animation frames point at a missing texture            | confirm `PLAYER_SPEC.texture` matches the `load.spritesheet` key and `player-*` anims exist |
| Only the first frame shows          | loaded with `load.image` instead of `load.spritesheet` | use `load.spritesheet` with `frameWidth`/`frameHeight`           |
| Frames look shuffled                | sheet frame order differs from the animations          | reorder the sheet or edit the animation frame ranges             |
| Hero sinks or floats                | collision box does not match the art                   | adjust `body.width/height/offsetX/offsetY`; enable debug         |
| NPC is a missing box                | `"texture"` in JSON ≠ preload key                      | make the two strings identical                                   |
| Works in dev, missing after build   | file was outside `public/`                             | move it into `public/assets/`                                    |
| Image is blurry                     | art was upscaled in the editor                         | export at 1×; let the game scale it                              |

If you only remember one thing: **file in `public/assets/`, URL `assets/…`,
then point the texture key at it.**
