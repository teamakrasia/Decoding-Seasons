import Phaser from 'phaser';
import { HeroMotion } from '@/art/heroMotion';
import { DEPTH } from '@/config/game';
import { TUNING } from '@/config/physics';
import { SEASON_TUNING } from '@/config/seasons';
import { input } from '@/systems/InputManager';
import { approach } from '@/utils/math';
import type { PlayerSpec } from '@/content/player';
import { playSfx } from '@/core/audio';

export const PLAYER_ANIM = {
  idle: 'player-idle',
  run: 'player-run',
  jump: 'player-jump',
  fall: 'player-fall',
  hurt: 'player-hurt',
} as const;

/**
 * The reference character controller.
 *
 * The feel comes from four things working together:
 *   1. acceleration toward a target speed (not instant velocity)
 *   2. a variable-height jump (release early to cut the jump)
 *   3. coyote time (jump shortly after leaving a ledge)
 *   4. a jump buffer (press slightly before landing)
 *
 * All numbers live in src/config/physics.ts and are live-editable with `~`.
 *
 * Want your own hero? Subclass this in src/content/player.ts and override
 * `update()` — see docs/EXTENDING.md.
 */
export class Player extends Phaser.Physics.Arcade.Sprite {
  declare body: Phaser.Physics.Arcade.Body;

  readonly spec: PlayerSpec;
  dead = false;

  /** Set by SeasonSystem / powerups before the controller updates. */
  speedMultiplier = 1;
  slippery = false;
  windForce = 0;
  /** Extra mid-air jumps available (double-jump powerup). */
  airJumps = 0;
  maxAirJumps = 0;

  private coyote = 0;
  private buffer = 0;
  private jumpCutDone = true;
  private jumpStartedAt = -Infinity;
  private invulnUntil = 0;
  private facing = 1;
  private wasOnGround = false;
  /** Fastest downward speed since leaving the ground, for the landing thump. */
  private fallSpeed = 0;
  private nextBumpAt = 0;
  private readonly motion: HeroMotion;

  constructor(scene: Phaser.Scene, x: number, y: number, spec: PlayerSpec) {
    super(scene, x, y, spec.texture, spec.anims.idle[0] ?? 0);
    this.spec = spec;

    scene.add.existing(this);
    scene.physics.add.existing(this);

    this.setDepth(DEPTH.player);
    this.body.setSize(spec.body.width, spec.body.height);
    this.body.setOffset(spec.body.offsetX, spec.body.offsetY);
    this.body.setCollideWorldBounds(false);
    this.play(PLAYER_ANIM.idle);
    this.motion = new HeroMotion(this);
  }

  /** Facing direction: 1 = right, -1 = left. */
  get direction(): number {
    return this.facing;
  }

  isInvulnerable(time: number): boolean {
    return time < this.invulnUntil;
  }

  /** Grant a brief grace window after a scripted transition. */
  grantInvulnerability(ms: number): void {
    this.invulnUntil = Math.max(this.invulnUntil, this.scene.time.now + Math.max(0, ms));
  }

  override update(time: number, delta: number): void {
    if (this.dead) return;

    const dt = Math.min(delta, 40) / 1000;
    const onGround = this.body.blocked.down;
    const maxRun = TUNING.maxRun * this.speedMultiplier;

    // Refill air jumps on solid ground, even while a jump is buffered.
    if (onGround) this.airJumps = this.maxAirJumps;

    // Landing thump: only for real falls, not little hops or walking off a kerb.
    if (onGround) {
      if (!this.wasOnGround && this.fallSpeed > 170) playSfx(this.scene, 'land');
      this.fallSpeed = 0;
    } else {
      this.fallSpeed = Math.max(this.fallSpeed, this.body.velocity.y);
    }
    this.wasOnGround = onGround;

    // Terminal velocity is enforced here so the tuning panel can change it.
    this.body.setMaxVelocity(Math.max(maxRun * 2.2, TUNING.maxRun * 2.2), TUNING.maxFall);

    // --- coyote time + jump buffer -------------------------------------
    this.coyote = onGround ? TUNING.coyoteMs : Math.max(0, this.coyote - delta);
    if (input.consumeJump()) this.buffer = TUNING.jumpBufferMs;
    else this.buffer = Math.max(0, this.buffer - delta);

    // --- horizontal movement -------------------------------------------
    const dir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    // Wind is a velocity offset on the movement target. Adding it to the
    // velocity instead would be cancelled by ground friction every frame.
    const target = dir * maxRun + this.windForce;

    // Rainy ground is slippery: slow to speed up, slower to stop.
    const groundAccel = this.slippery ? SEASON_TUNING.rainy.groundAccel : TUNING.runAccel;
    const groundDecel = this.slippery ? SEASON_TUNING.rainy.groundDecel : TUNING.runDecel;
    const accel = onGround ? (dir !== 0 ? groundAccel : groundDecel) : TUNING.airAccel;
    this.body.setVelocityX(approach(this.body.velocity.x, target, accel * dt));

    if (dir !== 0) {
      this.facing = dir;
      this.setFlipX(dir < 0);
    }

    let airJumped = false;

    // --- jump ------------------------------------------------------------
    // A grounded jump wins. If there is no coyote time left, the subclass gets
    // a chance to spend the press on an air jump instead.
    if (this.buffer > 0) {
      if (this.coyote > 0) {
        this.body.setVelocityY(-TUNING.jumpVelocity);
        this.buffer = 0;
        this.coyote = 0;
        this.jumpCutDone = false;
        this.jumpStartedAt = time;
        this.fallSpeed = 0;
        playSfx(this.scene, 'jump');
      } else if (this.tryAirJump()) {
        airJumped = true;
        this.buffer = 0;
        this.jumpCutDone = false;
        this.jumpStartedAt = time;
        this.fallSpeed = 0;
        playSfx(this.scene, 'jump');
      }
    }

    // Release early => shorter hop. Only cut once per jump. A tiny grace window
    // keeps a quick tap (common on touch) from cancelling the jump on the same
    // frame it started.
    if (!input.jumpHeld && !this.jumpCutDone && this.body.velocity.y < 0 && time - this.jumpStartedAt > 90) {
      this.body.setVelocityY(this.body.velocity.y * TUNING.jumpCut);
      this.jumpCutDone = true;
    }

    // Soft bump when running into a wall. Rate-limited so holding a direction
    // against a wall ticks occasionally instead of buzzing every frame.
    const pushingWall =
      onGround &&
      ((dir > 0 && this.body.blocked.right) || (dir < 0 && this.body.blocked.left));
    if (pushingWall && time >= this.nextBumpAt) {
      playSfx(this.scene, 'bump');
      this.nextBumpAt = time + 650;
    }

    // --- animation -------------------------------------------------------
    this.motion.update({ onGround, vx: this.body.velocity.x, vy: this.body.velocity.y, airJumped, time });

    // --- invulnerability blink -------------------------------------------
    this.setAlpha(this.isInvulnerable(time) ? 0.45 + 0.25 * Math.sin(time / 55) : 1);
  }

  /** A stomp bounce. Refills the jump so chaining feels good. */
  bounce(strength = TUNING.stompBounce): void {
    this.body.setVelocityY(-strength);
    this.jumpCutDone = true;
    this.fallSpeed = 0;
    this.motion.stomp(this.scene.time.now);
  }

  /**
   * Extension hook for extra air jumps.
   *
   * The default does nothing. Override it in a `Player` subclass, apply your
   * own upward velocity, and return `true` when you have handled the press.
   * See docs/EXTENDING.md.
   */
  protected tryAirJump(): boolean {
    if (this.airJumps <= 0) return false;
    this.airJumps -= 1;
    this.body.setVelocityY(-TUNING.jumpVelocity * 0.92);
    return true;
  }

  springBounce(): void {
    this.body.setVelocityY(-TUNING.springVelocity);
    this.jumpCutDone = false;
    this.fallSpeed = 0;
    playSfx(this.scene, 'spring');
  }

  /**
   * Take a hit. Returns false when still invulnerable (nothing happened).
   */
  hurt(fromX: number, time: number): boolean {
    if (this.dead || this.isInvulnerable(time)) return false;

    this.invulnUntil = time + TUNING.invulnMs;
    const away = this.x < fromX ? -1 : 1;
    this.body.setVelocity(away * TUNING.knockbackX, -TUNING.knockbackY);
    this.motion.hurt(time);

    this.setTint(0xff8a8a);
    this.scene.time.delayedCall(150, () => this.clearTint());
    return true;
  }

  /** Death animation. The scene decides when to restart. */
  kill(): void {
    if (this.dead) return;
    this.dead = true;
    this.body.checkCollision.none = true;
    this.body.setVelocity(0, -260);
    this.body.setAllowGravity(true);
    this.play('player-death', true);
    this.setTint(0xff6b6b);
    this.scene.tweens.add({
      targets: this,
      alpha: 0,
      y: this.y - 48,
      duration: 550,
      delay: 120,
    });
  }
}
