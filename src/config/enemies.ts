/**
 * Tunables for the three late-game enemies. Every gameplay number lives here
 * so balancing never requires touching the entity classes.
 */
export const ENEMIES = {
  /**
   * Memory Leak: slow patrol blob that leaves temporary, warning-first puddles.
   * The puddle is harmless while warning, harmful while active, then fades.
   */
  leak: {
    type: 'enemy.leak',
    points: 100,
    speed: 40,
    body: { width: 24, height: 24, offsetX: 20, offsetY: 24 },
    /** Time between puddle drops, ms. */
    puddleIntervalMs: 1200,
    /** Telegraph time before a dropped puddle becomes harmful, ms. */
    puddleWarnMs: 300,
    /** How long an active puddle stays harmful before disappearing, ms. */
    puddleActiveMs: 2500,
    /** At most this many live puddles per blob. */
    maxPuddles: 3,
    puddle: {
      body: { width: 28, height: 8, offsetX: 2, offsetY: 23 },
      /** How far above the blob's feet the puddle centre sits, px. */
      groundLift: 14,
      /** How far behind the blob's centre the puddle is dropped, px. */
      dropOffsetX: 20,
      /** Fade-out used when the blob dies, ms. */
      fadeMs: 120,
    },
  },

  /**
   * Race Condition: airborne sine-wave patroller. The afterimage is purely a
   * visual echo — only the physical body can hurt or be stomped.
   */
  race: {
    type: 'enemy.race',
    points: 100,
    speed: 40,
    /** Horizontal drift half-range around its spawn point, px. */
    patrolRange: 24,
    /** Vertical sine half-range, px. */
    amplitude: 48,
    /** One full sine cycle, ms. */
    periodMs: 2000,
    /** How far behind the enemy the echo trails, ms. */
    afterimageMs: 250,
    afterimageAlpha: 0.4,
    /** Height of the sine centre above the spawn point (ground stand row), px. */
    hoverHeight: 84,
    body: { width: 24, height: 20, offsetX: 20, offsetY: 22 },
    /** Only whoosh when the player is this close, px. */
    sfxCueRange: 360,
  },

  /**
   * Null Pointer: harmless outline (2 s), flicker warning (0.4 s), then a
   * solid window (1.5 s) that starts with one dash toward the player.
   */
  null: {
    type: 'enemy.null',
    points: 100,
    body: { width: 22, height: 24, offsetX: 21, offsetY: 24 },
    outlineMs: 2000,
    flickerMs: 400,
    solidMs: 1500,
    /** Alpha flicker cadence during the warning, ms. */
    flickerStepMs: 80,
    /** Dash speed while solid, px/s. */
    dashSpeed: 260,
    outlineAlpha: 0.5,
    flickerMinAlpha: 0.2,
    flickerMaxAlpha: 0.9,
  },
} as const;

/**
 * Generator placement rules for the new enemies. Kept beside their tunables so
 * tests and the level generator agree on what "solo introduction" and "clear
 * of required jumps" mean.
 */
/** Ground enemies closer than this (body centres, px) steer away from each other. */
export const ENEMY_SPACING = { x: 34, y: 20 } as const;

export const ENEMY_PLACEMENT = {
  /** New enemies introduced in this order; each gets a solo flat-ground spot. */
  introOrder: ['enemy.leak', 'enemy.race', 'enemy.null'] as const,
  /** Minimum tile columns between an intro spot and any other enemy/object. */
  introClearanceTiles: 6,
  /**
   * Flat, hazard-free runway checked on each side of an intro spot, tiles.
   * Other enemies, hazards and objects keep `introClearanceTiles` distance;
   * this guarantees the ground itself is clear on both sides.
   */
  introFlatTiles: 3,
  /** Flat, obstacle-free pad checked on each side of a regular enemy spot, tiles. */
  introPadTiles: 2,
  /**
   * Clear flat, hazard- and obstacle-free columns on every side of a Race
   * Condition spawn. Its drift plus body width stays inside these three
   * columns, so it never hovers across a required gap or spike jump.
   */
  raceClearRadiusTiles: 1,
} as const;

export type NewEnemyType = (typeof ENEMY_PLACEMENT.introOrder)[number];
