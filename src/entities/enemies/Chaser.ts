import { Enemy } from '@/entities/Enemy';
import type { GameScene } from '@/scenes/GameScene';

export interface ChaserOptions {
  tint?: number;
  /** Base walk speed, px/s. */
  speed?: number;
  /** Multiplies `speed` (autumn uses 1.75). */
  speedMultiplier?: number;
  texture?: string;
}

/**
 * Type 1 enemy: always walks toward the player, but refuses walls and ledges.
 *
 * It asks the level grid what is under the next step, so it stops at the edge
 * of a platform instead of walking off — safe and predictable to fight.
 */
export class Chaser extends Enemy {
  private dir = -1;
  private nextSnapAt = 0;

  constructor(scene: GameScene, x: number, y: number, options: ChaserOptions = {}) {
    super(scene, x, y, options.texture ?? 'foe-bug', 0);
    this.body.setSize(24, 26);
    this.body.setOffset(20, 22);
    this.speed = (options.speed ?? 62) * (options.speedMultiplier ?? 1);
    this.play('foe-bug-walk');
    scene.groups.enemies.add(this);
  }

  protected tick(): void {
    const scene = this.scene as GameScene;
    const player = scene.player;
    if (player) this.dir = player.x < this.x ? -1 : 1;

    const level = scene.level;
    const aheadX = this.x + this.dir * (this.body.halfWidth + 4);
    const footY = this.body.bottom + 4;
    // A neighbour ahead counts as a wall, so chasers queue instead of stacking.
    const blocked =
      (this.dir < 0 ? this.body.blocked.left : this.body.blocked.right) || this.crowdedToward(this.dir);
    const ledge = level ? !level.isSolidAt(aheadX, footY) : false;

    this.setVelocityX(blocked || ledge ? 0 : this.dir * this.speed);
    this.setFlipX(this.dir > 0);

    // Visual only: snap the mandibles when the player is close.
    const near = player && Math.abs(player.x - this.x) < 48 && Math.abs(player.y - this.y) < 40;
    if (this.anims.currentAnim?.key === 'foe-bug-attack' && this.anims.isPlaying) return;
    if (near && scene.time.now >= this.nextSnapAt) {
      this.nextSnapAt = scene.time.now + 600;
      this.play('foe-bug-attack');
    } else this.play(blocked || ledge ? 'foe-bug-idle' : 'foe-bug-walk', true);
  }
}
