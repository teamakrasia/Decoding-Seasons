/** Pure movement rules, kept apart from Phaser so they can be unit tested. */

/**
 * -1 wall on the left, 1 on the right, 0 none. Any airborne wall contact
 * hugs the wall; `dir` only chooses a side when wedged between two walls.
 */
export function wallSide(
  onGround: boolean,
  blockedLeft: boolean,
  blockedRight: boolean,
  dir = 0,
): -1 | 0 | 1 {
  if (onGround) return 0;
  if (blockedLeft && blockedRight) return dir < 0 ? -1 : 1;
  if (blockedLeft) return -1;
  if (blockedRight) return 1;
  return 0;
}

/**
 * Holding jump while hugging a wall and pressing away from it launches a
 * wall jump toward the pressed direction (away from the wall).
 */
export function heldWallJump(wall: number, dir: number, jumpHeld: boolean): boolean {
  return wall !== 0 && jumpHeld && dir === -wall;
}

export function canDash(time: number, readyAt: number, onGround: boolean, airReady: boolean): boolean {
  return time >= readyAt && (onGround || airReady);
}

/** Dashing off a wall always goes away from it; otherwise use input, then facing. */
export function dashDirection(wall: number, dir: number, facing: number): number {
  return wall !== 0 ? -wall : dir || facing;
}

/** Whether the hero should latch onto a climbable tile this frame. */
export function shouldClimb(
  up: boolean,
  down: boolean,
  onGround: boolean,
  onClimb: boolean,
  alreadyClimbing: boolean,
): boolean {
  if (!onClimb) return false;
  if (alreadyClimbing) return true;
  return up || (down && !onGround);
}

/**
 * Launch velocity when jumping off a vine. Holding a direction kicks away
 * sideways; with no horizontal input (for example up + jump) it is a clean
 * vertical hop instead of a zero-velocity jump.
 */
export function climbJumpVelocity(
  dir: number,
  wallJumpX: number,
  jumpVelocity: number,
): { vx: number; vy: number } {
  return { vx: dir !== 0 ? dir * wallJumpX : 0, vy: -jumpVelocity };
}

/** Centre x of the tile column under a world x position. */
export function tileCenterX(px: number, tileSize: number): number {
  return (Math.floor(px / tileSize) + 0.5) * tileSize;
}

export interface Anchor {
  x: number;
  y: number;
  swing: boolean;
}

/**
 * Closest anchor above the player, in range, with clear line of sight.
 * `aimX` (-1 / 1) mildly prefers anchors in the held direction when several
 * are reachable; 0 keeps pure nearest-anchor behaviour.
 */
export function nearestAnchor(
  from: { x: number; y: number },
  anchors: readonly Anchor[],
  range: number,
  solidAt: (x: number, y: number) => boolean,
  aimX = 0,
): Anchor | null {
  let best: Anchor | null = null;
  let bestScore = Number.POSITIVE_INFINITY;
  for (const a of anchors) {
    const dist = Math.hypot(a.x - from.x, a.y - from.y);
    if (dist > range || a.y >= from.y - 8) continue;
    if (!lineOfSightClear(from, a, solidAt, 16)) continue;
    const ahead = aimX !== 0 && Math.sign(a.x - from.x) === aimX ? 48 : 0;
    const score = dist - ahead;
    if (score < bestScore) {
      best = a;
      bestScore = score;
    }
  }
  return best;
}

/** Distance from `from` to `to` is below `range` with no solid tile between. */
export function lineOfSightClear(
  from: { x: number; y: number },
  to: { x: number; y: number },
  solidAt: (x: number, y: number) => boolean,
  step = 16,
): boolean {
  const dist = Math.hypot(to.x - from.x, to.y - from.y);
  const steps = Math.max(2, Math.ceil(dist / step));
  for (let i = 1; i < steps; i++) {
    if (solidAt(from.x + ((to.x - from.x) * i) / steps, from.y + ((to.y - from.y) * i) / steps)) {
      return false;
    }
  }
  return true;
}

export interface SwingParams {
  accel: number;
  damping: number;
  maxSpeed: number;
  pullCorrection: number;
}

/** One swing integration step: tangential input, damping, rope constraint, speed clamp. */
export function swingStep(
  pos: { x: number; y: number },
  vel: { x: number; y: number },
  anchor: { x: number; y: number },
  length: number,
  dir: number,
  dt: number,
  params: SwingParams,
): { vx: number; vy: number; dist: number } {
  const dx = anchor.x - pos.x;
  const dy = anchor.y - pos.y;
  const dist = Math.hypot(dx, dy) || 1;
  const nx = dx / dist;
  const ny = dy / dist;

  let vx = vel.x + dir * params.accel * dt;
  let vy = vel.y;
  const damping = Math.pow(params.damping, dt * 60);
  vx *= damping;
  vy *= damping;

  // Cancel only the velocity trying to stretch the rope; tangential momentum survives.
  if (dist >= length) {
    const outward = -(vx * nx + vy * ny);
    if (outward > 0) {
      vx += outward * nx;
      vy += outward * ny;
    }
  }

  const pull = Math.max(0, dist - length) * params.pullCorrection;
  vx += nx * pull;
  vy += ny * pull;

  const speed = Math.hypot(vx, vy);
  if (speed > params.maxSpeed && speed > 0) {
    const k = params.maxSpeed / speed;
    vx *= k;
    vy *= k;
  }
  return { vx, vy, dist };
}

/** One pull-grapple step. Returns arrived when the hero reaches the anchor. */
export function pullStep(
  pos: { x: number; y: number },
  anchor: { x: number; y: number },
  speed: number,
  minLength: number,
): { arrived: boolean; vx: number; vy: number; nx: number; ny: number } {
  const dx = anchor.x - pos.x;
  const dy = anchor.y - pos.y;
  const dist = Math.hypot(dx, dy) || 1;
  const nx = dx / dist;
  const ny = dy / dist;
  if (dist <= minLength) return { arrived: true, vx: 0, vy: 0, nx, ny };
  return { arrived: false, vx: nx * speed, vy: ny * speed, nx, ny };
}
