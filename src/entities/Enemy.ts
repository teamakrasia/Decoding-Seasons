import Phaser from 'phaser';
import { DEPTH } from '@/config/game';
import type { CrowdSide } from '@/utils/crowd';

export interface HitInfo {
  /** Attacker x position, used to decide knockback direction. */
  fromX: number;
  /** Attacker facing (-1 / 1), used as a fallback knockback direction. */
  dir: number;
}

export type HitOutcome = 'none' | 'hit' | 'killed';

/**
 * Base class for anything the player can stomp or hit with melee attacks.
 *
 * Subclasses implement `tick(time, delta)` and get physics, health, hit-stun,
 * knockback, death handling and a squashed "defeated" animation for free.
 *
 * Adding a new enemy is three small steps — see docs/EXTENDING.md.
 */
export abstract class Enemy extends Phaser.Physics.Arcade.Sprite {
  declare body: Phaser.Physics.Arcade.Body;

  alive = true;
  points = 100;
  /** Melee health. Stomps still defeat ordinary enemies in one hit. */
  hp = 2;
  maxHp = 2;
  /** Knockback applied on a melee hit, px/s. */
  knockbackX = 140;
  knockbackY = 0;
  /** How long the enemy's AI is paused after a melee hit, ms. */
  hitStunMs = 180;
  /** Brief immunity after a non-lethal hit so one swing cannot tick twice. */
  hitInvulnMs = 120;
  /** Which side a neighbouring ground enemy is on. Set each frame by GameScene. */
  crowd: CrowdSide = 0;
  /** Flyers ignore ground crowding. */
  readonly crowds: boolean = true;
  /** False for armored/spiked foes that must be slashed, pogoed, or dodged. */
  protected stompable = true;
  /** How fast the enemy patrols, px/s. */
  speed = 60;

  private hitStunUntil = 0;
  private hitInvulnUntil = 0;

  constructor(scene: Phaser.Scene, x: number, y: number, texture: string, frame = 0) {
    super(scene, x, y, texture, frame);
    scene.add.existing(this);
    scene.physics.add.existing(this);
    this.setDepth(DEPTH.enemies);
    this.body.setCollideWorldBounds(false);
  }

  override preUpdate(time: number, delta: number): void {
    super.preUpdate(time, delta);
    if (this.alive && !this.isHitStunned(time)) this.tick(time, delta);
  }

  protected abstract tick(time: number, delta: number): void;

  /** Whether a neighbour is in the way of moving in `dir`. */
  protected crowdedToward(dir: number): boolean {
    return this.crowd === dir || this.crowd === 2;
  }

  isHitStunned(time = this.scene.time.now): boolean {
    return time < this.hitStunUntil;
  }

  /** Whether side contact hurts the player right now (hit-stunned enemies are safe). */
  canHurt(): boolean {
    return this.alive && !this.isHitStunned();
  }

  /** Whether a stomp from above defeats this enemy right now. */
  canBeStomped(): boolean {
    return this.stompable;
  }

  /** Whether melee / dash / pogo hitboxes can damage this enemy right now. */
  canBeHit(): boolean {
    return this.alive;
  }

  /**
   * Apply melee damage. Returns whether the hit landed and whether it killed.
   * Non-lethal hits stun + knock the enemy back and flash it white.
   */
  takeHit(damage: number, hit: HitInfo): HitOutcome {
    if (!this.alive || !this.canBeHit()) return 'none';
    const now = this.scene.time.now;
    if (now < this.hitInvulnUntil) return 'none';

    this.hp = Math.max(0, this.hp - Math.max(1, damage));
    if (this.hp <= 0) {
      this.kill();
      return 'killed';
    }

    this.hitInvulnUntil = now + this.hitInvulnMs;
    this.hitStunUntil = now + this.hitStunMs;
    const dir = hit.fromX === this.x ? hit.dir || 1 : this.x > hit.fromX ? 1 : -1;
    this.body.setVelocity(dir * this.knockbackX, -this.knockbackY);
    this.flashHit();
    return 'hit';
  }

  protected flashHit(): void {
    const restore = this.tintTopLeft;
    this.setTintFill(0xffffff);
    this.scene.time.delayedCall(70, () => {
      if (this.active && this.alive) this.setTint(restore);
    });
  }

  /** Stomped or reduced to 0 HP: flatten, fade, then remove. */
  kill(): void {
    if (!this.alive) return;
    this.alive = false;
    this.body.checkCollision.none = true;
    this.body.setVelocity(0, 0);
    this.body.setAllowGravity(false);
    this.setAlpha(1);
    this.once(Phaser.Animations.Events.ANIMATION_COMPLETE, () => this.destroy());
    this.play(`${this.texture.key}-death`);
  }
}
