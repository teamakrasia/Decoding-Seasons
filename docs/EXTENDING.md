# Extending the game

Everything here is a seam you are meant to touch. Pick the smallest one that
does the job.

| I want…                   | Touch this                                              | Effort |
| ------------------------- | ------------------------------------------------------- | ------ |
| A new NPC in one level    | the level JSON only                                     | data   |
| A new NPC type everywhere | `src/content/index.ts`                                  | 1 line |
| A new enemy               | new class + 1 registration line                         | small  |
| My own hero art           | `PLAYER_SPEC` + `PreloadScene` ([guide](CHARACTERS.md)) | data   |
| My own NPC art            | `public/assets/` + `"texture"` in JSON                  | data   |
| Different hero movement   | subclass `Player` + `createPlayer`                      | small  |
| A new pickup              | subclass `Coin` + 1 registration line                   | small  |
| A new theme               | `src/config/theme.ts`                                   | data   |
| A new level               | JSON + `worlds.ts`                                      | data   |
| Sound, SFX, and music     | `public/audio/` + `PreloadScene`                        | small  |

If a task feels like it needs a loader change, it probably does not. The
registry exists so `LevelManager` never learns about your content.

---

## 1. NPCs

### A one-off NPC, no code

`npc.keeper` already accepts a name and lines from JSON:

```json
{
  "type": "npc.keeper",
  "x": 5,
  "y": 13,
  "name": "Ada",
  "lines": ["Hello!", "Try jumping on the walker.", "It is rude but effective."]
}
```

Bump into the NPC to advance the lines. The bubble stays for a moment and
won't re-trigger faster than about once a second.

The same object accepts an optional custom image. Draw a 32×32 PNG, save it as
`public/assets/npc-ada.png`, preload it, then add the key:

```ts
// PreloadScene.preload()
this.load.image('npc-ada', 'assets/npc-ada.png');
```

```json
{
  "type": "npc.keeper",
  "x": 5,
  "y": 13,
  "name": "Ada",
  "texture": "npc-ada",
  "lines": ["Now I look like me."]
}
```

Full drawing and export instructions: [CHARACTERS.md](CHARACTERS.md#load-an-npc-path-b-step-by-step).

### A new NPC type

Maybe you want a different sprite, a different facing, or a shopkeeper that
does something else. Two options:

**Reuse the `Npc` class** with its own type string:

```ts
// src/content/index.ts
import { Npc } from '@/entities/Npc';

registerEntity(
  'npc.smith',
  (scene, spec) =>
    new Npc(scene, spec.x, spec.y, {
      name: String(spec.name ?? 'Smith'),
      lines: Array.isArray(spec.lines) ? spec.lines.map(String) : ['…'],
      texture: 'npc', // swap for your own texture key
    }),
);
```

Then use `"type": "npc.smith"` in any level.

**Write your own class** if the NPC needs behaviour. Extend
`Phaser.Physics.Arcade.Sprite`, add a static body, and push it into
`scene.groups.npcs` (see `src/entities/Npc.ts`). The overlap in `GameScene`
only expects a `talk(time)` method — everything else is yours.

---

## 2. Enemies

Adding an enemy is a class plus one line. All enemies share
`src/entities/Enemy.ts`, which gives you:

- an Arcade dynamic body and `scene.groups` setup is done by the caller, not
  the base class (the factory passes a position, you choose a texture/body),
- `alive`, `points`, `speed`, and melee health: `hp` / `maxHp` (default 2),
- `takeHit(damage, { fromX, dir })` returning `'none' | 'hit' | 'killed'`.
  Non-lethal hits automatically subtract HP, pause the enemy's `tick` for
  `hitStunMs`, apply `knockbackX/Y` away from `fromX`, flash it white, and grant
  brief `hitInvulnMs` immunity against double ticks from one swing,
- `canHurt()` (false while hit-stunned, so a struck enemy is safe to touch),
  `canBeStomped()`, `canBeHit()`, and `isHitStunned()`,
- `kill()` with the squash-and-fade animation,
- a `tick(time, delta)` hook called from `preUpdate` while alive and not stunned.

Melee cannot defeat a default 2 HP enemy in one swing (`attackDamage` is 1 by
default): land a second hit, use a dash attack, or use the down-slash pogo.
Stomps still defeat ordinary enemies in one hit. Light flyers override `hp = 1`
(and `maxHp = 1`); the boss overrides `canBeHit()`/`takeHit()` so only its
stunned window takes damage.

### Example: a hopping enemy

```ts
// src/entities/enemies/Bouncer.ts
import { Enemy } from '@/entities/Enemy';
import { TEX } from '@/core/textures';
import type { GameScene } from '@/scenes/GameScene';

export class Bouncer extends Enemy {
  private dir = -1;

  constructor(scene: GameScene, x: number, y: number) {
    super(scene, x, y, TEX.walker, 0);
    this.body.setSize(24, 26);
    this.body.setOffset(4, 6);
    this.points = 150;
    this.setTint(0xffa45c);
    scene.groups.enemies.add(this);
  }

  protected tick(): void {
    if (this.body.blocked.left) this.dir = 1;
    if (this.body.blocked.right) this.dir = -1;

    this.setVelocityX(this.dir * 45);
    if (this.body.blocked.down) this.setVelocityY(-330);
    this.setFlipX(this.dir > 0);
  }
}
```

Register it once:

```ts
// src/content/index.ts
import { Bouncer } from '@/entities/enemies/Bouncer';

registerEntity('enemy.bouncer', (scene, spec) => new Bouncer(scene, spec.x, spec.y));
```

Use it in a level:

```json
{ "type": "enemy.bouncer", "x": 18, "y": 13 }
```

That is the whole change: new file, one line, one JSON object. Stomping, points,
and death already work because `GameScene.handleEnemy` talks to the `Enemy`
base class.

### Conditional contact, tunables, and the new enemies

Override `canHurt()`, `canBeStomped()`, and/or `canBeHit()` on your `Enemy`
subclass when the enemy is only dangerous or vulnerable part of the time
(call `super` or preserve the hit-stun check when overriding `canHurt()`).
`GameScene.handleEnemy` checks contact/stomp rules, and `MeleeCombat` checks
`canBeHit()` before calling `takeHit()`. The late-game enemies are worked
examples, and `src/entities/enemies/Swooper.ts` (`enemy.swooper`) is a
one-HP flyer that warns, dives at the player's position, then returns home:

- `src/entities/enemies/MemoryLeak.ts` (`enemy.leak`) patrols and spawns
  `Puddle` objects (in the dedicated `scene.groups.puddles` group) that only
  harm after their warning finishes.
- `src/entities/enemies/RaceCondition.ts` (`enemy.race`) is a gravity-free
  flyer whose afterimage is a separate image object, not a physics body.
- `src/entities/enemies/NullPointer.ts` (`enemy.null`) cycles outline →
  flicker → solid and only hurts or can be stomped while solid.

Keep enemy numbers in `src/config/enemies.ts` (`ENEMIES`); generator rules for
solo introductions and Race Condition clearance are in `ENEMY_PLACEMENT` there.
If an enemy needs its own sound, add a key and recipe to `SFX` in
`src/core/audio.ts` and call `playSfx(scene, 'your-key')`; it automatically
respects the SFX toggle.

### The one thing to remember: groups

`Enemy` handles patrol logic, death, and points, but it does **not** add itself
to a group. `GameScene` sets up every collision against `scene.groups.enemies`
and the level's solids, so a new enemy must join that group in its constructor:

```ts
scene.groups.enemies.add(this);
```

The built-in `Walker` does exactly this (`src/entities/enemies/Walker.ts`).
Forget the line and the enemy will render and move, but the player will pass
through it and it will fall through the floor.

### Enemy checklist

- [ ] class in `src/entities/enemies/`
- [ ] body size/offset set in the constructor
- [ ] `scene.groups.enemies.add(this)` in the constructor
- [ ] registered in `src/content/index.ts`
- [ ] tunables in `src/config/` (see `enemies.ts`)
- [ ] used in a level JSON (or added to a generator enemy pool)
- [ ] `npm run typecheck && npm test`

---

## 3. The hero

### Change the art only

The built-in hero is drawn procedurally in `src/art/sheets.ts` (the `hero`
sheet, baked as texture `hero-v2` with `hero-v2-hd` for menus/cutscenes). It
uses 64×64 cells and 18 animations — 91 frames in total:

```
idle, run, jump, fall, land, air, stomp, hurt, death,
wallslide, climb, walljump, dash, grapple,
attack1, attack2, attack3, attackUp, attackDown
```

`registerCharacterArt` in `src/art/register.ts` bakes those frames into a
canvas spritesheet during `BootScene.create()` and creates the `player-*`
animation keys (`player-idle`, `player-run`, `player-climb`, `player-dash`,
`player-attack1`…). `PLAYER_SPEC` in `src/content/player.ts` supplies the
collision body inside that frame and the starting texture key.

1. Edit the `hero` sheet's `anims` / `draw` functions in `src/art/sheets.ts` to
   change the baked art; this keeps the HD copy in sync for menus and story
   scenes. Add new animations to the `anims` map and play them from
   `HeroMotion` (`src/art/heroMotion.ts`).
2. To use external PNG art instead, preload your spritesheet in
   `PreloadScene.preload()` and register matching `player-*` animations before
   `registerAnimations()` runs (it skips keys that already exist), or swap the
   `hero` sheet's key/texture. Then point `PLAYER_SPEC.texture` at your key.
3. `PLAYER_SPEC.anims` is only a fallback for boots without the baked sheet;
   gameplay motion is chosen by `HeroMotion`, not by those frame arrays.

If your cells are a different size, update the sheet's `size`, `footY`, and
`scale` in `src/art/sheets.ts`, then adjust `PLAYER_SPEC.body`
(`width`/`height`/`offsetX`/`offsetY`) so the collision box still wraps the
drawn character.

### Change how the hero moves

`createPlayer` is the factory the game calls. Return a subclass:

```ts
// src/content/player.ts
import { Player } from '@/entities/Player';

class MyHero extends Player {
  override update(time: number, delta: number): void {
    super.update(time, delta);
    // …your rules, reading/writing this.body…
  }
}

export function createPlayer(scene: GameScene, x: number, y: number): Player {
  return new MyHero(scene, x, y, PLAYER_SPEC);
}
```

The controller in `src/entities/Player.ts` reads one `PlayerInput` snapshot per
frame and owns acceleration, variable jump, coyote time, jump buffer, wall
slide/jump, dash, hurt knockback and death. Climb/grapple rules live in
`src/entities/movement/` (`Traversal.ts`, `moves.ts`) and melee state in
`src/entities/combat/` (`MeleeCombat.ts`, `attack.ts`); `Player` delegates to
them. Override hooks or tune via `TUNING`; copy it and change one thing at a
time.

### Change the size of the hero

`body.width/height` and `offsetX/offsetY` in `PLAYER_SPEC` are the collision
box inside the sheet frame (see `size`/`scale` in `src/art/sheets.ts`). Keep
the body slightly narrower than the art; it makes ledges forgiving.

---

## 4. A new pickup

The `coin` type is a good template. A gem is a `Coin` with a different look:

```ts
// src/entities/Gem.ts
import { Coin } from '@/entities/Coin';
import type { GameScene } from '@/scenes/GameScene';

export class Gem extends Coin {
  constructor(scene: GameScene, x: number, y: number) {
    super(scene, x, y);
    this.setTint(0x7ef2d0); // recolour the coin texture
  }
}
```

```ts
registerEntity('gem', (scene, spec) => new Gem(scene, spec.x, spec.y));
```

`Coin` adds itself to `scene.groups.coins`, and `GameScene` already overlaps
that group with the player. The score is added by the existing coin handler, so
new pickups work with zero scene changes.

To award extra score for special pickups, add a `bonusScore` field to `Coin`
and two lines to the handler.

If you want a pickup with _different_ behaviour (health, keys, power-ups), use
a **new group**:

1. add it to `WorldGroups` and create it in `GameScene.create`,
2. add an overlap in `setupCollisions`,
3. add a handler method,
4. have the entity add itself to the group in its constructor.

That is four small edits in one file plus the entity. Search for
`groups.coins` to see the pattern.

---

## 5. New object types in general

```ts
registerEntity('my.type', (scene, spec) => {
  const gameObject = new MyThing(scene, spec.x, spec.y);
  // spec contains every extra field from the level JSON
  gameObject.configure(spec.someOption);
  return gameObject;
});
```

Rules the loader relies on:

- the factory receives **pixel** coordinates, already centred on the tile;
- it returns a game object (or `null` to skip);
- anything with `checkpoint`, `goal`, etc. should be discoverable by the scene
  if the rules need it. The goal is special-cased by `LevelManager` via
  `spec.type === 'goal'`.

Registering the same type twice logs a dev-only warning and the last wins.
Unknown types log a warning listing the valid ones and are skipped.

---

## 6. Themes

Add an entry to `THEMES` in `src/config/theme.ts` and a `ThemeName` in
`src/types.ts`. Then any level can use `"theme": "my-theme"`.

```ts
export const THEMES = {
  // …
  sunset: {
    sky: 0xff9a76,
    hillFar: 0xd96a7a,
    hillNear: 0x8f3f63,
    cloud: 0xffe1c7,
    accent: 0xffb457,
  },
};
```

The background is layered parallax scenery driven by the theme. Seasonal
obstacles are themed too: `createObstacleSkins` in `src/core/graphics.ts`
generates `oneway-<theme>`, `platform-<theme>`, and `spike-<theme>` textures for
the themes in `PLATFORM_SKIN_THEMES` (`spring`, `summer`, `rainy`, `autumn`,
`winter`, `dusk`; dusk one-way uses `tile-stone-oneway`). Levels with an
unlisted/undefined theme fall back to the classic textures. Collision sizes do
not change between skins, so adding a skin is purely visual.

---

## 7. Levels, saves, and the event bus

- Levels: [LEVEL_FORMAT.md](LEVEL_FORMAT.md).
- Progress: `src/systems/SaveManager.ts`. One versioned JSON blob. If you add
  fields, bump `version` and extend `migrate()` so old saves do not vanish.
- Cross-scene messages: `src/core/EventBus.ts`. `GameEvents` in `src/types.ts`
  is the payload contract. The HUD subscribes instead of reaching into the game
  scene, which is why you can delete the HUD without breaking gameplay.
- Run state: `src/systems/GameState.ts`. It survives scene restarts, which is
  how lives and score carry between deaths and levels.

---

## 8. Audio

Music plays from `public/audio/` via `src/core/audio.ts` (loaded in
`PreloadScene`); synthesized SFX use the same module's WebAudio `SFX` recipes and
`playSfx(scene, key)`. `playSfx` is a no-op when `save.settings.sfx` is off, so
new sounds automatically respect the Settings/Pause toggle. Add a key to
`SfxKey` and a recipe to `SFX` for a new effect, then call `playSfx` at the
event site (examples: `leak-drop`, `race-whoosh`, `null-dash`, `dash`,
`wall-jump`, `grapple-attach`, `grapple-release`, `attack`, `attack-hit`). The game must
remain playable with every audio file deleted. If you ship a track, record its
license.
