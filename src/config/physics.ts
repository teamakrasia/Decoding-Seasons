import { TUNING_KEY } from './game';

/**
 * Every number that decides how the game *feels* lives here.
 *
 * These are deliberately mutable: the in-game tuning panel (`~`) edits this
 * object live, and the values are persisted to localStorage. Physics reads
 * them every frame, so changes are instant — no reload.
 *
 * See docs/TUNING.md for what each knob does and how to tune it.
 */
export const TUNING = {
  /** Downward acceleration, px/s². Arcade physics world gravity. */
  gravity: 1900,
  /** Terminal fall speed, px/s. */
  maxFall: 900,

  /** Horizontal acceleration while a direction is held, px/s². */
  runAccel: 2400,
  /** Deceleration when no direction is held on the ground, px/s². */
  runDecel: 3000,
  /** Acceleration while airborne, px/s². Lower = floatier control. */
  airAccel: 1700,
  /** Top running speed, px/s. */
  maxRun: 265,

  /** Instant upward speed applied on jump, px/s. Height ≈ v² / (2·gravity). */
  jumpVelocity: 650,
  /** Multiply upward velocity by this when jump is released early. */
  jumpCut: 0.45,
  /** Grace period after leaving a ledge where a jump still works, ms. */
  coyoteMs: 110,
  /** How early a jump press is remembered before landing, ms. */
  jumpBufferMs: 130,

  /** Upward speed after stomping an enemy, px/s. */
  stompBounce: 430,
  /** Upward speed from a spring, px/s. */
  springVelocity: 1000,

  /** How long the hero sticks to a wall before starting to slide, ms. */
  wallHugMs: 320,
  /** Fastest slide down a wall, px/s. Kept slow so wall-to-wall swaps stay easy. */
  wallSlideSpeed: 65,
  /** How quickly sliding slows to wallSlideSpeed, px/s². */
  wallSlideAccel: 5200,
  /** Wall jump launch, px/s. */
  wallJumpX: 330,
  wallJumpY: 620,
  /** Steering is ignored this long after a wall jump, ms. */
  wallJumpLockMs: 140,
  wallJumpCoyoteMs: 110,
  climbSpeed: 160,
  climbExitHop: 390,
  /** How quickly the hero snaps onto the centre of a vine column, px/s. */
  climbSnapSpeed: 420,
  grappleRange: 270,
  grapplePullSpeed: 620,
  grappleMinLength: 36,
  grappleReleaseBoost: 120,
  swingAccel: 900,
  swingDamping: 0.985,
  swingMaxSpeed: 780,
  swingPullCorrection: 8,
  dashSpeed: 620,
  dashMs: 160,
  dashCooldownMs: 450,
  dashIFramesMs: 120,
  pogoBounce: 520,
  attackDamage: 1,
  attackRange: 52,
  attackUpRange: 60,
  attackDownRange: 60,
  attackHeight: 44,
  attackUpWidth: 42,
  attackDownWidth: 48,
  dashAttackRange: 62,
  attackCooldownMs: 220,
  attackDurationMs: 170,
  comboWindowMs: 420,
  comboBufferMs: 180,

  /** Invulnerability window after taking a hit, ms. */
  invulnMs: 1200,
  /** Horizontal knockback away from the thing that hit you, px/s. */
  knockbackX: 210,
  /** Vertical knockback when hit, px/s. */
  knockbackY: 300,
};

export type TuningKey = keyof typeof TUNING;

export interface TuningMeta {
  label: string;
  step: number;
  min: number;
  max: number;
  /** Optional note shown under the label in the panel. */
  note?: string;
}

/** Order here is the order shown in the tuning panel. */
export const TUNING_META: Record<TuningKey, TuningMeta> = {
  gravity: { label: 'gravity', step: 50, min: 400, max: 4000 },
  maxFall: { label: 'max fall speed', step: 50, min: 200, max: 2000 },
  runAccel: { label: 'run accel', step: 100, min: 200, max: 6000 },
  runDecel: { label: 'run decel', step: 100, min: 200, max: 6000 },
  airAccel: { label: 'air accel', step: 100, min: 200, max: 6000 },
  maxRun: { label: 'max run speed', step: 10, min: 60, max: 600 },
  jumpVelocity: {
    label: 'jump velocity',
    step: 10,
    min: 200,
    max: 1100,
    note: 'higher = taller jump',
  },
  jumpCut: { label: 'jump cut', step: 0.05, min: 0.1, max: 1 },
  coyoteMs: { label: 'coyote time (ms)', step: 10, min: 0, max: 300 },
  jumpBufferMs: { label: 'jump buffer (ms)', step: 10, min: 0, max: 300 },
  stompBounce: { label: 'stomp bounce', step: 10, min: 0, max: 900 },
  springVelocity: { label: 'spring power', step: 20, min: 0, max: 1800 },
  wallHugMs: { label: 'wall hug time (ms)', step: 20, min: 0, max: 1000 },
  wallSlideSpeed: { label: 'wall slide speed', step: 10, min: 0, max: 600 },
  wallSlideAccel: { label: 'wall slide accel', step: 100, min: 200, max: 8000 },
  wallJumpX: { label: 'wall jump x', step: 10, min: 100, max: 600 },
  wallJumpY: { label: 'wall jump y', step: 10, min: 200, max: 1000 },
  wallJumpLockMs: { label: 'wall jump lock (ms)', step: 10, min: 0, max: 400 },
  wallJumpCoyoteMs: { label: 'wall jump coyote (ms)', step: 10, min: 0, max: 300 },
  climbSpeed: { label: 'climb speed', step: 10, min: 50, max: 400 },
  climbExitHop: { label: 'climb exit hop', step: 10, min: 100, max: 900 },
  climbSnapSpeed: { label: 'climb snap speed', step: 20, min: 60, max: 1200 },
  grappleRange: { label: 'grapple range', step: 10, min: 80, max: 500 },
  grapplePullSpeed: { label: 'grapple pull speed', step: 20, min: 200, max: 1100 },
  grappleMinLength: { label: 'grapple min length', step: 4, min: 8, max: 120 },
  grappleReleaseBoost: { label: 'grapple release boost', step: 10, min: 0, max: 500 },
  swingAccel: { label: 'swing push', step: 50, min: 0, max: 2500 },
  swingDamping: { label: 'swing damping', step: 0.005, min: 0.9, max: 1 },
  swingMaxSpeed: { label: 'swing max speed', step: 20, min: 200, max: 1600 },
  swingPullCorrection: { label: 'swing pull correction', step: 1, min: 1, max: 30 },
  dashSpeed: { label: 'dash speed', step: 20, min: 200, max: 1200 },
  dashMs: { label: 'dash time (ms)', step: 10, min: 50, max: 400 },
  dashCooldownMs: { label: 'dash cooldown (ms)', step: 50, min: 0, max: 2000 },
  dashIFramesMs: { label: 'dash i-frames (ms)', step: 10, min: 0, max: 400 },
  pogoBounce: { label: 'pogo bounce', step: 10, min: 100, max: 1000 },
  attackDamage: { label: 'attack damage', step: 1, min: 1, max: 10 },
  attackRange: { label: 'attack range', step: 2, min: 16, max: 120 },
  attackUpRange: { label: 'up attack range', step: 2, min: 16, max: 140 },
  attackDownRange: { label: 'down attack range', step: 2, min: 16, max: 140 },
  attackHeight: { label: 'attack height', step: 2, min: 12, max: 80 },
  attackUpWidth: { label: 'up attack width', step: 2, min: 12, max: 80 },
  attackDownWidth: { label: 'down attack width', step: 2, min: 12, max: 80 },
  dashAttackRange: { label: 'dash attack range', step: 2, min: 20, max: 140 },
  attackCooldownMs: { label: 'attack cooldown (ms)', step: 10, min: 40, max: 1000 },
  attackDurationMs: { label: 'attack duration (ms)', step: 10, min: 40, max: 600 },
  comboWindowMs: { label: 'combo window (ms)', step: 10, min: 80, max: 1200 },
  comboBufferMs: { label: 'combo buffer (ms)', step: 10, min: 0, max: 400 },
  invulnMs: { label: 'invuln time (ms)', step: 100, min: 0, max: 4000 },
  knockbackX: { label: 'knockback x', step: 10, min: 0, max: 800 },
  knockbackY: { label: 'knockback y', step: 10, min: 0, max: 800 },
};

export const TUNING_KEYS = Object.keys(TUNING_META) as TuningKey[];

const DEFAULTS: Record<TuningKey, number> = { ...TUNING };

/** Load saved tuning overrides from localStorage. Safe to call in Node. */
export function loadTuningOverrides(): void {
  try {
    if (typeof localStorage === 'undefined') return;
    const raw = localStorage.getItem(TUNING_KEY);
    if (!raw) return;
    const stored = JSON.parse(raw) as Partial<Record<TuningKey, number>>;
    for (const key of TUNING_KEYS) {
      const value = stored[key];
      if (typeof value === 'number' && Number.isFinite(value)) {
        TUNING[key] = value;
      }
    }
  } catch {
    // Corrupt tuning data should never stop the game from booting.
  }
}

export function saveTuningOverrides(): void {
  try {
    if (typeof localStorage === 'undefined') return;
    const out: Record<string, number> = {};
    for (const key of TUNING_KEYS) {
      if (TUNING[key] !== DEFAULTS[key]) out[key] = TUNING[key];
    }
    localStorage.setItem(TUNING_KEY, JSON.stringify(out));
  } catch {
    // Ignore quota/private-mode errors.
  }
}

export function resetTuning(): void {
  for (const key of TUNING_KEYS) TUNING[key] = DEFAULTS[key];
  try {
    if (typeof localStorage !== 'undefined') localStorage.removeItem(TUNING_KEY);
  } catch {
    // ignore
  }
}
