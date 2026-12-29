import Phaser from 'phaser';
import { canDash, dashDirection, heldWallJump, wallSide } from '@/entities/movement/moves';
import type { Traversal } from '@/entities/movement/Traversal';
import type { MeleeCombat } from '@/entities/combat/MeleeCombat';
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

  /** Set by the scene once the level exists. */
  traversal?: Traversal;
  /** Set by GameScene alongside Traversal. */
  combat?: MeleeCombat;
  private coasting = false;
  private coyote = 0;
  private dashUntil = 0;
  private dashReadyAt = 0;
  private airDash = true;
  private wallCoyote = 0;
  private lastWall = 0;
  private wallHugSide: -1 | 0 | 1 = 0;
  private wallHugStart = 0;
  private lockUntil = 0;
  private buffer = 0;
  private jumpCutDone = true;
  private jumpStartedAt = -Infinity;
  private invulnUntil = 0;
  private dashInvulnUntil = 0;
  private hurtUntil = 0;
  private facingLockUntil = 0;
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
    return time < this.invulnUntil || time < this.dashInvulnUntil;
  }

  /** Briefly locked into the hurt pose; combat/movement actions wait it out. */
  isHurt(time: number): boolean {
    return time < this.hurtUntil;
  }

  get dashing(): boolean {
    return this.dashUntil > 0;
  }

  /** Called by the combat controller when a swing starts. */
  playAttackAnim(key: string, time: number): void {
    this.motion.attack(key, time, TUNING.attackDurationMs);
    this.facingLockUntil = time + TUNING.attackDurationMs;
    playSfx(this.scene, 'attack');
  }

  /** Small forward step on grounded side attacks so swings have weight. */
  applyAttackLunge(direction: number): void {
    if (!this.body.blocked.down) return;
    this.body.setVelocityX(direction * TUNING.maxRun * 0.55);
  }

  /** Down-attack pogo hit: bounce upward and refresh air resources. */
  pogo(): void {
    this.endDash();
    this.traversal?.release();
    this.airDash = true;
    this.airJumps = this.maxAirJumps;
    this.coasting = false;
    this.body.setAllowGravity(true);
    this.body.setVelocityY(-TUNING.pogoBounce);
    this.jumpCutDone = true;
    this.fallSpeed = 0;
  }

  override update(time: number, delta: number): void {
    // One snapshot per frame; abilities consume intents from it instead of
    // competing for the global input queue.
    const snap = input.snapshot();
    if (this.dead) return;

    const dt = Math.min(delta, 40) / 1000;
    const onGround = this.body.blocked.down;
    const maxRun = TUNING.maxRun * this.speedMultiplier;
    const dir = (snap.right ? 1 : 0) - (snap.left ? 1 : 0);
    const wallLeft = this.body.blocked.left || (!onGround && this.traversal?.solidBeside(-1) === true);
    const wallRight = this.body.blocked.right || (!onGround && this.traversal?.solidBeside(1) === true);
    const rawWall = wallSide(onGround, wallLeft, wallRight, dir);
    // Any wall contact hugs automatically. Pressing away walks off unless jump
    // is held (that launches a wall jump instead). Contact is ignored during
    // the short post-jump lock so the hero cannot instantly re-grab the wall
    // they just left.
    let wall: -1 | 0 | 1 = time >= this.lockUntil ? rawWall : 0;
    if (wall !== 0 && dir === -wall && !snap.jumpHeld) wall = 0;

    // Refill air jumps on solid ground, even while a jump is buffered.
    if (onGround) this.airJumps = this.maxAirJumps;
    if (onGround || wall !== 0) this.airDash = true;

    // Landing thump: only for real falls, not little hops or walking off a kerb.
    if (onGround) {
      if (!this.wasOnGround && this.fallSpeed > 170) playSfx(this.scene, 'land');
      this.fallSpeed = 0;
    } else {
      this.fallSpeed = Math.max(this.fallSpeed, this.body.velocity.y);
    }
    this.wasOnGround = onGround;

    // Terminal velocity is enforced here so the tuning panel can change it.
    const maxX = Math.max(
      TUNING.grapplePullSpeed,
      TUNING.swingMaxSpeed,
      maxRun * 2.2,
      TUNING.maxRun * 2.2,
      TUNING.dashSpeed,
      TUNING.wallJumpX,
    );
    this.body.setMaxVelocity(maxX, TUNING.maxFall);

    // --- dash (highest priority movement action) -------------------------
    if (snap.dashPressed && canDash(time, this.dashReadyAt, onGround, this.airDash)) {
      // Dashing off a wall always goes away from it.
      this.facing = dashDirection(wall, dir, this.facing);
      this.setFlipX(this.facing < 0);
      if (!onGround) this.airDash = false;
      this.dashUntil = time + TUNING.dashMs;
      this.dashReadyAt = time + TUNING.dashCooldownMs;
      this.dashInvulnUntil = time + TUNING.dashIFramesMs;
      this.jumpCutDone = true;
      this.buffer = 0;
      this.traversal?.release();
      this.body.setAllowGravity(false);
      this.motion.dash(time);
      playSfx(this.scene, 'dash');
    }

    if (this.dashUntil === 0 && this.traversal?.update(time, dt, snap)) {
      // Hanging, swinging or climbing: keep momentum on release and refresh
      // air moves so leaving a vine feels like a jump start.
      this.coasting = true;
      this.airDash = true;
      this.airJumps = this.maxAirJumps;
      this.fallSpeed = 0;
      this.buffer = 0;
      this.coyote = 0;
      if (this.traversal.hook) {
        const dx = this.traversal.hook.x - this.x;
        if (Math.abs(dx) > 6) {
          this.facing = dx < 0 ? -1 : 1;
          this.setFlipX(this.facing < 0);
        }
      }
      this.motion.update({
        onGround,
        vx: this.body.velocity.x,
        vy: this.body.velocity.y,
        airJumped: false,
        time,
        climbing: this.traversal.climbing,
        grappling: this.traversal.grabbing,
      });
      this.updateAlpha(time);
      return;
    }
    if (onGround) this.coasting = false;

    if (this.dashUntil > 0) {
      const hitWall = this.facing > 0 ? this.body.blocked.right : this.body.blocked.left;
      if (time < this.dashUntil && !hitWall) {
        this.body.setVelocity(this.facing * TUNING.dashSpeed, 0);
        this.fallSpeed = 0;
        this.updateAlpha(time);
        this.combat?.handleInput(time, snap);
        return;
      }
      this.endDash();
      this.body.setVelocityX(this.facing * maxRun);
    }

    // --- coyote time + jump buffer -------------------------------------
    this.coyote = onGround ? TUNING.coyoteMs : Math.max(0, this.coyote - delta);
    if (snap.jumpPressed) this.buffer = TUNING.jumpBufferMs;
    else this.buffer = Math.max(0, this.buffer - delta);

    // Wind is a velocity offset on the movement target. Adding it to the
    // velocity instead would be cancelled by ground friction every frame.
    const target = dir * maxRun + this.windForce;

    // Rainy ground is slippery: slow to speed up, slower to stop.
    const groundAccel = this.slippery ? SEASON_TUNING.rainy.groundAccel : TUNING.runAccel;
    const groundDecel = this.slippery ? SEASON_TUNING.rainy.groundDecel : TUNING.runDecel;
    const accel = onGround ? (dir !== 0 ? groundAccel : groundDecel) : TUNING.airAccel;
    const locked = time < this.lockUntil && !onGround;
    const fast = this.coasting && Math.abs(this.body.velocity.x) > maxRun && dir * this.body.velocity.x >= 0;
    if (!locked && !fast) this.body.setVelocityX(approach(this.body.velocity.x, target, accel * dt));

    if (wall !== 0) {
      if (this.wallHugSide !== wall) {
        this.wallHugSide = wall;
        this.wallHugStart = time;
      }
      const hugExpired = time - this.wallHugStart >= TUNING.wallHugMs;
      if (hugExpired) {
        // Auto-release after the hug window so the player can't cling forever.
        // Keep wallHugSide until actual contact is gone to prevent instant re-grab.
        wall = 0;
        this.wallCoyote = onGround ? 0 : Math.max(0, this.wallCoyote - delta);
      } else {
        this.lastWall = wall;
        this.wallCoyote = TUNING.wallJumpCoyoteMs;
        // Hug: freeze on the wall until the timer runs out.
        if (this.body.velocity.y > 0) {
          this.body.setVelocityY(Math.max(0, this.body.velocity.y - TUNING.wallSlideAccel * dt));
        }
        this.fallSpeed = 0;
      }
    } else {
      // Only clear the hug side once we've actually separated from that wall.
      if (rawWall === 0 || rawWall !== this.wallHugSide) this.wallHugSide = 0;
      this.wallCoyote = onGround ? 0 : Math.max(0, this.wallCoyote - delta);
    }

    if (dir !== 0 && !locked && time >= this.facingLockUntil) {
      this.facing = dir;
      this.setFlipX(dir < 0);
    }

    let airJumped = false;

    // --- jump ------------------------------------------------------------
    // Grounded jump wins. A wall jump triggers from a buffered press, or by
    // holding jump and pressing away from a hugged wall (wall-to-wall climb).
    const wallJump = this.wallCoyote > 0 && (this.buffer > 0 || heldWallJump(wall, dir, snap.jumpHeld));
    if (this.buffer > 0 && this.coyote > 0) {
      this.body.setVelocityY(-TUNING.jumpVelocity);
      this.buffer = 0;
      this.coyote = 0;
      this.jumpCutDone = false;
      this.jumpStartedAt = time;
      this.fallSpeed = 0;
      playSfx(this.scene, 'jump');
    } else if (wallJump) {
      this.facing = -this.lastWall;
      this.setFlipX(this.facing < 0);
      this.body.setVelocity(this.facing * TUNING.wallJumpX, -TUNING.wallJumpY);
      this.lockUntil = time + TUNING.wallJumpLockMs;
      this.wallCoyote = 0;
      this.wallHugSide = 0;
      this.buffer = 0;
      this.jumpCutDone = false;
      this.jumpStartedAt = time;
      this.fallSpeed = 0;
      this.motion.wallJump(time);
      playSfx(this.scene, 'wall-jump');
    } else if (this.buffer > 0 && this.tryAirJump()) {
      airJumped = true;
      this.buffer = 0;
      this.jumpCutDone = false;
      this.jumpStartedAt = time;
      this.fallSpeed = 0;
      playSfx(this.scene, 'jump');
    }

    // Release early => shorter hop. Only cut once per jump. A tiny grace window
    // keeps a quick tap (common on touch) from cancelling the jump on the same
    // frame it started.
    if (!snap.jumpHeld && !this.jumpCutDone && this.body.velocity.y < 0 && time - this.jumpStartedAt > 90) {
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
    const wallSliding = !onGround && wall !== 0 && this.body.velocity.y > 20;
    this.motion.update({
      onGround,
      vx: this.body.velocity.x,
      vy: this.body.velocity.y,
      airJumped,
      time,
      wallSliding,
    });

    // --- attack input (allowed on ground / air / during a dash) ---------
    this.combat?.handleInput(time, snap);

    // --- invulnerability blink -------------------------------------------
    this.updateAlpha(time);
  }

  private updateAlpha(time: number): void {
    if (time < this.invulnUntil) {
      this.setAlpha(0.45 + 0.25 * Math.sin(time / 55));
    } else {
      this.setAlpha(1);
    }
  }

  private endDash(): void {
    this.dashUntil = 0;
    this.body.setAllowGravity(true);
  }

  /** A stomp bounce. Refills the jump so chaining feels good. */
  bounce(strength = TUNING.stompBounce): void {
    this.endDash();
    this.airDash = true;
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
    this.endDash();
    this.airDash = true;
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

    this.endDash();
    this.traversal?.release();
    this.combat?.cancel();
    this.lockUntil = 0;
    this.hurtUntil = time + 250;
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
    this.endDash();
    this.traversal?.release();
    this.combat?.cancel();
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
