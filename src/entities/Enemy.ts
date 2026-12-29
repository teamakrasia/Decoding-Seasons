import Phaser from 'phaser';
import { DEPTH } from '@/config/game';
import type { CrowdSide } from '@/utils/crowd';

/**
 * Base class for anything the player can stomp.
 *
 * Subclasses implement `tick(time, delta)` and get physics, death handling and
 * a squashed "defeated" animation for free.
 *
 * Adding a new enemy is three small steps — see docs/EXTENDING.md.
 */
export abstract class Enemy extends Phaser.Physics.Arcade.Sprite {
  declare body: Phaser.Physics.Arcade.Body;

  alive = true;
  points = 100;
  /** Which side a neighbouring ground enemy is on. Set each frame by GameScene. */
  crowd: CrowdSide = 0;
  /** Flyers ignore ground crowding. */
  readonly crowds: boolean = true;
  /** How fast the enemy patrols, px/s. */
  speed = 60;

  constructor(scene: Phaser.Scene, x: number, y: number, texture: string, frame = 0) {
    super(scene, x, y, texture, frame);
    scene.add.existing(this);
    scene.physics.add.existing(this);
    this.setDepth(DEPTH.enemies);
    this.body.setCollideWorldBounds(false);
  }

  override preUpdate(time: number, delta: number): void {
    super.preUpdate(time, delta);
    // Story scenes and level tips pause physics; the AI waits with it.
    if (this.alive && !this.scene.physics.world.isPaused) this.tick(time, delta);
  }

  protected abstract tick(time: number, delta: number): void;

  /** Whether a neighbour is in the way of moving in `dir`. */
  protected crowdedToward(dir: number): boolean {
    return this.crowd === dir || this.crowd === 2;
  }

  /** Whether side contact hurts the player right now (instant enemies always do). */
  canHurt(): boolean {
    return true;
  }

  /** Whether a stomp from above defeats this enemy right now. */
  canBeStomped(): boolean {
    return true;
  }

  /** Stomped: flatten, fade, then remove. */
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
