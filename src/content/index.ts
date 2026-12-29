import { Swooper } from '@/entities/enemies/Swooper';
import type { GameScene } from '@/scenes/GameScene';
import { registerEntity } from '@/core/Registry';
import { Coin } from '@/entities/Coin';
import { Boss } from '@/entities/enemies/Boss';
import { Chaser } from '@/entities/enemies/Chaser';
import { Jumper } from '@/entities/enemies/Jumper';
import { MemoryLeak } from '@/entities/enemies/MemoryLeak';
import { NullPointer } from '@/entities/enemies/NullPointer';
import { RaceCondition } from '@/entities/enemies/RaceCondition';
import { Shooter } from '@/entities/enemies/Shooter';
import { Goal } from '@/entities/Goal';
import { MovingPlatform } from '@/entities/MovingPlatform';
import { Npc } from '@/entities/Npc';
import { PowerUp } from '@/entities/PowerUp';
import { SeasonPickup } from '@/entities/SeasonPickup';
import { Walker } from '@/entities/enemies/Walker';
import type { PowerUpKind, Season } from '@/types';

const POWERUP_KINDS: PowerUpKind[] = ['pepper', 'doublejump', 'shield', 'magnet', 'health'];
const SEASON_DRINKS = ['bottle', 'coffee'] as const;

/**
 * ┌──────────────────────────────────────────────────────────────────┐
 * │  ENTITY REGISTRATIONS                                            │
 * └──────────────────────────────────────────────────────────────────┘
 *
 * Every object in a level JSON is created by a factory registered below.
 * `"type": "coin"` in JSON -> the coin factory -> `new Coin(...)`.
 *
 * The built-ins are registered first. Add new object types below the built-in
 * section.
 *
 * The factory receives pixel coordinates (the level loader has already
 * converted the tile position for you).
 */

/* ------------------------------------------------------------ built-ins */

registerEntity('coin', (scene, spec) => {
  const coin = new Coin(scene, spec.x, spec.y);
  // Stable ID from level object index so collected coins stay collected
  // across death restarts. An explicit `id` lets a level keep the same save
  // key when unrelated objects are inserted or removed ahead of the coin.
  const index = typeof spec.index === 'number' ? spec.index : 0;
  const explicitId =
    typeof spec.id === 'string' && spec.id.trim() !== '' ? spec.id.trim() : undefined;
  coin.id = `${scene.levelDef.id}:coin:${explicitId ?? index}`;
  return coin;
});

registerEntity('enemy.swooper', (scene, o) => new Swooper(scene as GameScene, o.x, o.y));
registerEntity('enemy.walker', (scene, spec) => new Walker(scene, spec.x, spec.y));

registerEntity('goal', (scene, spec) => new Goal(scene, spec.x, spec.y, spec.hidden === true));

registerEntity('platform.moving', (scene, spec) => {
  return new MovingPlatform(scene, spec.x, spec.y, {
    dx: Number(spec.dx ?? 0),
    dy: Number(spec.dy ?? 0),
    speed: Number(spec.speed ?? 80),
  });
});

registerEntity('npc.keeper', (scene, spec) => {
  const season = scene.levelDef?.season;
  const seasonTexture = season ? `keeper-${season}` : undefined;
  const texture =
    typeof spec.texture === 'string'
      ? spec.texture
      : seasonTexture && scene.textures.exists(seasonTexture)
        ? seasonTexture
        : undefined;
  return new Npc(scene, spec.x, spec.y, {
    name: String(spec.name ?? 'Keeper'),
    lines: Array.isArray(spec.lines) ? spec.lines.map(String) : [],
    texture,
  });
});

/* ------------------------------------------------------ game-specific types */

registerEntity('pickup.bottle', (scene, spec) => {
  const pickup = new SeasonPickup(scene, spec.x, spec.y, 'bottle');
  const index = typeof spec.index === 'number' ? spec.index : 0;
  pickup.id = `${scene.levelDef.id}:pickup:${index}`;
  return pickup;
});

registerEntity('pickup.coffee', (scene, spec) => {
  const pickup = new SeasonPickup(scene, spec.x, spec.y, 'coffee');
  const index = typeof spec.index === 'number' ? spec.index : 0;
  pickup.id = `${scene.levelDef.id}:pickup:${index}`;
  return pickup;
});

registerEntity('powerup', (scene, spec) => {
  const kind = String(spec.kind ?? 'health') as PowerUpKind;
  return new PowerUp(
    scene,
    spec.x,
    spec.y,
    POWERUP_KINDS.includes(kind) ? kind : 'health',
  );
});

/** JSON values arrive as `unknown`; keep only real numbers. */
function numberOption(value: unknown): number | undefined {
  if (typeof value === 'number') return Number.isFinite(value) ? value : undefined;
  if (typeof value === 'string' && value.trim() !== '') {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : undefined;
  }
  return undefined;
}

function textureOption(spec: Record<string, unknown>): string | undefined {
  return typeof spec.texture === 'string' ? spec.texture : undefined;
}

/* Type 1: chases the player, refuses walls and ledges. */
registerEntity('enemy.chaser', (scene, spec) => {
  const data = spec as Record<string, unknown>;
  return new Chaser(scene, spec.x, spec.y, {
    tint: numberOption(data.tint),
    speed: numberOption(data.speed),
    speedMultiplier: numberOption(data.speedMultiplier),
    texture: textureOption(data),
  });
});

/* Type 2: stationary hopper that jumps toward the player (yellow). */
registerEntity('enemy.jumper', (scene, spec) => {
  const data = spec as Record<string, unknown>;
  return new Jumper(scene, spec.x, spec.y, {
    tint: numberOption(data.tint),
    speed: numberOption(data.speed),
    jumpVelocity: numberOption(data.jumpVelocity),
    cooldownMs: numberOption(data.cooldownMs),
    texture: textureOption(data),
  });
});

/* Type 3: fires aimed projectiles; `mobile: true` shoots while patrolling (bluish). */
registerEntity('enemy.shooter', (scene, spec) => {
  const data = spec as Record<string, unknown>;
  return new Shooter(scene, spec.x, spec.y, {
    tint: numberOption(data.tint),
    mobile: data.mobile === true,
    speed: numberOption(data.speed),
    fireCooldownMs: numberOption(data.fireCooldownMs),
    range: numberOption(data.range),
    projectileSpeed: numberOption(data.projectileSpeed),
    texture: textureOption(data),
  });
});

/* Memory Leak: slow goo blob that leaves temporary damaging puddles. */
registerEntity('enemy.leak', (scene, spec) => new MemoryLeak(scene, spec.x, spec.y));

/* Race Condition: sine-wave flyer with a harmless trailing afterimage. */
registerEntity('enemy.race', (scene, spec) => new RaceCondition(scene, spec.x, spec.y));

/* Null Pointer: outline / flicker / solid-dash cycle; only solid hurts. */
registerEntity('enemy.null', (scene, spec) => new NullPointer(scene, spec.x, spec.y));

/* The Error: seasonal boss with three phases. */
registerEntity('enemy.boss', (scene, spec) => {
  const data = spec as Record<string, unknown>;
  return new Boss(scene, spec.x, spec.y, {
    tint: numberOption(data.tint),
    texture: textureOption(data),
  });
});

// Keep the seasonal typing explicit so a typo in a level file is caught by the
// validator instead of silently becoming spring.
export const SEASONS: Season[] = ['spring', 'summer', 'rainy', 'autumn', 'winter'];
export const DRINKS = SEASON_DRINKS;

// Add more registrations here. See docs/EXTENDING.md for a walkthrough.
//
// Pattern:
//   import { MyThing } from '@/entities/MyThing';
//   registerEntity('my.thing', (scene, spec) => new MyThing(scene, spec.x, spec.y));

/**
 * Example additional NPC type:
 *
 *   import { Npc } from '@/entities/Npc';
 *
 *   registerEntity('npc.smith', (scene, spec) =>
 *     new Npc(scene, spec.x, spec.y, {
 *       name: 'Smith',
 *       lines: ['I fix things.', 'Mostly things I broke.'],
 *     }),
 *   );
 *
 * Then in any level JSON:
 *
 *   { "type": "npc.smith", "x": 12, "y": 13 }
 */

/**
 * Example enemy: copy `Walker` (src/entities/enemies/Walker.ts) to a new
 * file, change how it moves, then register it here.
 *
 *   import { MySlime } from '@/entities/enemies/MySlime';
 *   registerEntity('enemy.slime', (scene, spec) => new MySlime(scene, spec.x, spec.y));
 */

// Nothing else needed: importing this file runs the registrations.
