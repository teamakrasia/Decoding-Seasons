import { Enemy } from '@/entities/Enemy';
import type { GameScene } from '@/scenes/GameScene';

export interface JumperOptions {
  tint?: number;
  /** Horizontal hop speed, px/s. */
  speed?: number;
  /** Upward hop velocity, px/s. */
  jumpVelocity?: number;
  cooldownMs?: number;
  texture?: string;
}

/**
 * Type 2 enemy: stands still, then hops toward the player on a cooldown.
 *
 * The hop is a fixed arc. A distant player can let it sail overhead; a close
 * one can jump over it while it is grounded. Normal contact hurts, and a stomp
 * still defeats it like every other enemy.
 */
export class Jumper extends Enemy {
  private nextJumpAt = 0;
  private airborne = false;
  private readonly jumpVelocity: number;
  private readonly cooldownMs: number;

  constructor(scene: GameScene, x: number, y: number, options: JumperOptions = {}) {
    super(scene, x, y, options.texture ?? 'foe-exception', 0);
    this.body.setSize(24, 26);
    this.body.setOffset(20, 22);
    this.speed = options.speed ?? 150;
    this.jumpVelocity = options.jumpVelocity ?? 500;
    this.cooldownMs = options.cooldownMs ?? 1000;
    this.play('foe-exception-idle');
    scene.groups.enemies.add(this);
  }

  protected tick(time: number): void {
    const scene = this.scene as GameScene;
    if (scene.level && this.y > scene.level.heightPx + 200) {
      this.destroy();
      return;
    }

    // Only steer while grounded; in the air the arc is fixed.
    if (!this.body.blocked.down) {
      this.airborne = true;
      this.play('foe-exception-hop', true);
      return;
    }
    this.setVelocityX(0);
    if (this.airborne) {
      this.airborne = false;
      this.play('foe-exception-land');
    } else if (this.nextJumpAt - time > 0 && this.nextJumpAt - time < 280) {
      this.play('foe-exception-warn', true);
    } else if (!this.anims.isPlaying) this.play('foe-exception-idle');

    const player = scene.player;
    if (!player || time < this.nextJumpAt) return;

    const dir = player.x < this.x ? -1 : 1;
    const dist = Math.abs(player.x - this.x);
    // Scale hop speed slightly to track nearby or mid-range players instead of a blind fixed arc.
    const aimSpeed = Math.max(this.speed * 0.65, Math.min(this.speed * 1.45, dist * 1.35));
    this.setVelocity(dir * aimSpeed, -this.jumpVelocity);
    this.setFlipX(dir > 0);
    this.nextJumpAt = time + this.cooldownMs;
  }
}
