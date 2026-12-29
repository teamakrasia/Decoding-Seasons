import { describe, expect, it } from 'vitest';
import {
  canDash,
  climbJumpVelocity,
  dashDirection,
  heldWallJump,
  nearestAnchor,
  pullStep,
  shouldClimb,
  swingStep,
  wallSide,
} from '@/entities/movement/moves';
import { padKeys } from '@/systems/gamepad';
import { InputManager } from '@/systems/InputManager';

describe('movement rules', () => {
  it('hugs any airborne wall contact and only breaks ties with direction', () => {
    expect(wallSide(false, true, false, -1)).toBe(-1);
    expect(wallSide(false, true, false, 1)).toBe(-1);
    expect(wallSide(false, false, true, 0)).toBe(1);
    expect(wallSide(false, true, true, -1)).toBe(-1);
    expect(wallSide(false, true, true, 1)).toBe(1);
    expect(wallSide(true, true, false, -1)).toBe(0);
  });

  it('wall jumps when holding jump and pressing away from the hugged wall', () => {
    expect(heldWallJump(-1, 1, true)).toBe(true);
    expect(heldWallJump(1, -1, true)).toBe(true);
    expect(heldWallJump(-1, -1, true)).toBe(false);
    expect(heldWallJump(-1, 1, false)).toBe(false);
    expect(heldWallJump(0, 1, true)).toBe(false);
  });

  it('gates dash by cooldown and one air dash', () => {
    expect(canDash(100, 200, true, true)).toBe(false);
    expect(canDash(300, 200, false, false)).toBe(false);
    expect(canDash(300, 200, false, true)).toBe(true);
  });

  it('maps a controller to keys', () => {
    const buttons = Array.from({ length: 16 }, (_, i) => ({ pressed: i === 0 || i === 2 }));
    expect([...padKeys({ buttons, axes: [-1, 0] })]).toEqual(['Space', 'ShiftLeft', 'ArrowLeft']);
  });

  it('queues one dash per touch press', () => {
    const input = new InputManager();
    input.setTouch('dash', 1, true);
    expect(input.consumeDash()).toBe(true);
    expect(input.consumeDash()).toBe(false);
  });
});

describe('grapple targeting', () => {
  const anchor = { x: 0, y: -100, swing: true };
  it('respects range and line of sight', () => {
    const from = { x: 0, y: 0 };
    expect(nearestAnchor(from, [anchor], 200, () => false)).toBe(anchor);
    expect(nearestAnchor(from, [anchor], 50, () => false)).toBeNull();
    expect(nearestAnchor(from, [anchor], 200, (_x, y) => y < -40 && y > -60)).toBeNull();
  });

  it('prefers an anchor in the held direction when both are reachable', () => {
    const from = { x: 0, y: 0 };
    const left = { x: -70, y: -100, swing: false };
    const right = { x: 80, y: -100, swing: true };
    expect(nearestAnchor(from, [left, right], 200, () => false)).toBe(left);
    expect(nearestAnchor(from, [left, right], 200, () => false, 1)).toBe(right);
    expect(nearestAnchor(from, [left, right], 200, () => false, -1)).toBe(left);
  });
});

describe('advanced movement rules', () => {
  it('dashes off walls away from them and otherwise along input/facing', () => {
    expect(dashDirection(-1, -1, 1)).toBe(1);
    expect(dashDirection(1, 1, -1)).toBe(-1);
    expect(dashDirection(0, 0, -1)).toBe(-1);
    expect(dashDirection(0, 1, -1)).toBe(1);
  });

  it('stays attached to a vine while stationary and attaches on up/down', () => {
    expect(shouldClimb(true, false, false, true, false)).toBe(true);
    expect(shouldClimb(false, true, true, true, false)).toBe(false);
    expect(shouldClimb(false, true, false, true, false)).toBe(true);
    expect(shouldClimb(false, false, false, true, true)).toBe(true);
    expect(shouldClimb(true, false, false, false, false)).toBe(false);
  });

  it('gives a clean vertical hop with no horizontal input on a vine', () => {
    expect(climbJumpVelocity(0, 330, 650)).toEqual({ vx: 0, vy: -650 });
    expect(climbJumpVelocity(-1, 330, 650)).toEqual({ vx: -330, vy: -650 });
  });

  it('clamps swing speed and preserves tangential momentum', () => {
    const params = { accel: 900, damping: 0.985, maxSpeed: 780, pullCorrection: 8 };
    // Hanging straight below anchor moving sideways: no outward stretch, momentum stays.
    const sideways = swingStep({ x: 0, y: 100 }, { x: 400, y: 0 }, { x: 0, y: 0 }, 100, 0, 1 / 60, params);
    expect(Math.hypot(sideways.vx, sideways.vy)).toBeGreaterThan(380);
    // Inward/outward: rope constraint cancels only the outward component.
    const outward = swingStep({ x: 100, y: 0 }, { x: 500, y: 0 }, { x: 0, y: 0 }, 100, 0, 1 / 60, params);
    expect(outward.vx).toBeLessThan(10);
    // Speed clamp applies.
    const fast = swingStep({ x: 0, y: 100 }, { x: 4000, y: 0 }, { x: 0, y: 0 }, 100, 0, 1 / 60, params);
    expect(Math.hypot(fast.vx, fast.vy)).toBeLessThanOrEqual(780.01);
  });

  it('reports pull arrival at minimum length', () => {
    const far = pullStep({ x: 0, y: 100 }, { x: 0, y: 0 }, 620, 36);
    expect(far.arrived).toBe(false);
    expect(far.vy).toBeCloseTo(-620, 5);
    expect(pullStep({ x: 0, y: 20 }, { x: 0, y: 0 }, 620, 36).arrived).toBe(true);
  });

  it('snapshots attack and grapple intents once', () => {
    const input = new InputManager();
    input.setTouch('attack', 1, true);
    input.setTouch('grapple', 2, true);
    const first = input.snapshot();
    expect(first.attackPressed).toBe(true);
    expect(first.grapplePressed).toBe(true);
    const second = input.snapshot();
    expect(second.attackPressed).toBe(false);
    expect(second.grapplePressed).toBe(false);
    expect(second.attackHeld).toBe(true);
  });
});
