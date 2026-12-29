import Phaser from 'phaser';
import { DEPTH } from '@/config/game';
import { TUNING } from '@/config/physics';
import { playSfx } from '@/core/audio';
import type { PlayerInput } from '@/systems/InputManager';
import {
  climbJumpVelocity,
  lineOfSightClear,
  nearestAnchor,
  pullStep,
  shouldClimb,
  swingStep,
  tileCenterX,
  type Anchor,
} from '@/entities/movement/moves';
import type { LevelManager } from '@/systems/LevelManager';
import type { Player } from '@/entities/Player';

export type GrappleMode = 'none' | 'pull' | 'swing';

/**
 * Vine climbing and the grapple hook.
 *
 * Returns true from `update()` while it owns the player's velocity. All rules
 * that do not need Phaser live in `moves.ts` and are unit tested there.
 */
export class Traversal {
  climbing = false;
  hook: Anchor | null = null;
  private length = 0;
  private flashUntil = 0;
  private readonly rope: Phaser.GameObjects.Graphics;

  constructor(
    private readonly player: Player,
    private readonly level: LevelManager,
  ) {
    this.rope = player.scene.add.graphics().setDepth(DEPTH.player - 1);
  }

  get grappleMode(): GrappleMode {
    if (!this.hook) return 'none';
    return this.hook.swing ? 'swing' : 'pull';
  }

  get grabbing(): boolean {
    return this.hook !== null;
  }

  /**
   * True when a solid tile sits immediately beside the body on `side`.
   * Arcade's blocked flags can drop once horizontal velocity reaches zero, so
   * wall-hug, slide and wall-jump probe the level directly to stay attached.
   */
  solidBeside(side: -1 | 1): boolean {
    const b = this.player.body;
    const x = side < 0 ? b.left - 3 : b.right + 3;
    return (
      this.level.isSolidAt(x, b.top + 5) ||
      this.level.isSolidAt(x, b.center.y) ||
      this.level.isSolidAt(x, b.bottom - 5)
    );
  }

  /** Drop any hook/vine ownership and hand gravity back to the player. */
  release(): void {
    this.hook = null;
    this.climbing = false;
    this.rope.clear();
    this.player.body.setAllowGravity(true);
  }

  update(time: number, dt: number, input: PlayerInput): boolean {
    const p = this.player;
    const body = p.body;
    const dir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    const target = nearestAnchor(
      p,
      this.level.anchors,
      TUNING.grappleRange,
      (x, y) => this.level.isSolidAt(x, y),
      dir,
    );
    this.rope.clear();

    // --- grapple hook ----------------------------------------------------
    if (!input.grappleHeld && this.hook) {
      // Letting go keeps the current momentum; the rope just disappears.
      this.release();
      playSfx(p.scene, 'grapple-release');
    } else if (!this.hook && input.grapplePressed && target) {
      this.hook = target;
      this.climbing = false;
      this.length = Math.max(48, Phaser.Math.Distance.Between(p.x, p.y, target.x, target.y));
      this.flashUntil = time + 150;
      playSfx(p.scene, 'grapple-attach');
    }

    if (this.hook) {
      if (this.hook.swing) {
        body.setAllowGravity(true);
        const step = swingStep(p, body.velocity, this.hook, this.length, dir, dt, {
          accel: TUNING.swingAccel,
          damping: TUNING.swingDamping,
          maxSpeed: TUNING.swingMaxSpeed,
          pullCorrection: TUNING.swingPullCorrection,
        });
        body.setVelocity(step.vx, step.vy);
        this.drawRope(time, 'swing');
        return true;
      }

      body.setAllowGravity(false);
      const step = pullStep(p, this.hook, TUNING.grapplePullSpeed, TUNING.grappleMinLength);
      this.drawRope(time, 'pull');
      if (step.arrived) {
        // Arrival kicks along the last travel direction so anchors are a hop.
        const boost = TUNING.grappleReleaseBoost;
        const priorX = body.velocity.x;
        const priorY = body.velocity.y;
        this.release();
        body.setVelocity(priorX * 0.4 + step.nx * boost, priorY * 0.4 + step.ny * boost);
        playSfx(p.scene, 'grapple-release');
        return false;
      }
      // Never tunnel into or grind along a solid tile while being pulled.
      const blockedAhead = !lineOfSightClear(p, this.hook, (x, y) => this.level.isSolidAt(x, y), 10);
      if (blockedAhead || body.blocked.left || body.blocked.right || body.blocked.up) {
        this.release();
        body.setVelocity(body.velocity.x * 0.2, body.velocity.y * 0.2);
        playSfx(p.scene, 'grapple-release');
        return false;
      }
      body.setVelocity(step.vx, step.vy);
      return true;
    }

    // --- vines -----------------------------------------------------------
    const onClimb = this.level.isClimbOverlapping(body.left + 3, body.right - 3, body.center.y);
    if (!onClimb) {
      if (this.climbing) {
        this.climbing = false;
        // Stepping off the top of a vine gives a small hop onto the ledge.
        if (input.up) {
          body.setVelocityY(-TUNING.climbExitHop);
          playSfx(p.scene, 'jump');
        }
      }
      body.setAllowGravity(true);
      if (target) this.drawTarget(time, target);
      return false;
    }

    if (shouldClimb(input.up, input.down, body.blocked.down, onClimb, this.climbing)) {
      this.climbing = true;
    }
    if (!this.climbing) {
      body.setAllowGravity(true);
      if (target) this.drawTarget(time, target);
      return false;
    }

    // Holding down at the foot of the vine simply steps back onto the floor.
    if (input.down && body.blocked.down) {
      this.climbing = false;
      body.setAllowGravity(true);
      return false;
    }

    // Sideways input only transfers to another climbable column; otherwise it
    // deliberately lets go so the hero can step/fall away from the vine.
    if (dir !== 0) {
      const nextCenter = tileCenterX(p.x, this.level.tileSize) + dir * this.level.tileSize;
      const adjacentClimb = this.level.isClimbAt(nextCenter, body.center.y);
      if (!adjacentClimb) {
        this.climbing = false;
        body.setAllowGravity(true);
        return false;
      }
    }

    // Jumping off the vine: holding a direction kicks away sideways, no
    // horizontal input gives a clean vertical hop.
    if (input.jumpPressed) {
      input.jumpPressed = false;
      const jump = climbJumpVelocity(dir, TUNING.wallJumpX, TUNING.jumpVelocity);
      this.climbing = false;
      body.setAllowGravity(true);
      body.setVelocity(jump.vx, jump.vy);
      playSfx(p.scene, 'jump');
      return false;
    }

    const vertical = (input.down ? 1 : 0) - (input.up ? 1 : 0);
    let vx = dir * TUNING.climbSpeed;
    if (dir === 0) {
      // Gently snap to the vine column centre so the sprite never embeds in a
      // wall tile beside the vine.
      const dx = tileCenterX(p.x, this.level.tileSize) - p.x;
      const snap = TUNING.climbSnapSpeed;
      vx = Math.abs(dx) < 1 ? 0 : Math.sign(dx) * Math.min(snap, Math.abs(dx) * 12);
    }
    body.setAllowGravity(false);
    body.setVelocity(vx, vertical * TUNING.climbSpeed);
    return true;
  }

  private drawRope(time: number, mode: GrappleMode): void {
    const p = this.player;
    const hook = this.hook;
    if (!hook) return;
    const rope = this.rope;
    const color = mode === 'swing' ? 0x25d6f2 : 0xffb52e;
    const handY = p.y - 10;
    rope.lineStyle(4, 0x2a1d12, 0.95).lineBetween(p.x, handY, hook.x, hook.y);
    rope.lineStyle(1.6, color, 0.95).lineBetween(p.x, handY, hook.x, hook.y);
    rope.lineStyle(2, color, 0.9).strokeCircle(hook.x, hook.y, 11);
    rope.fillStyle(color, 0.9).fillCircle(hook.x, hook.y, 3.5);
    if (time < this.flashUntil) {
      const k = (this.flashUntil - time) / 150;
      rope.lineStyle(2, 0xffffff, 0.7 * k).strokeCircle(hook.x, hook.y, 12 + (1 - k) * 18);
    }
  }

  private drawTarget(time: number, target: Anchor): void {
    const rope = this.rope;
    const color = target.swing ? 0x25d6f2 : 0xffb52e;
    const pulse = 14 + Math.sin(time / 130) * 1.5;
    rope.lineStyle(2, color, 0.85).strokeCircle(target.x, target.y, pulse);
    rope.lineStyle(1, 0xffffff, 0.65).strokeCircle(target.x, target.y, pulse + 4);
    rope.fillStyle(0xffffff, 0.85).fillCircle(target.x, target.y, 2);
  }
}
