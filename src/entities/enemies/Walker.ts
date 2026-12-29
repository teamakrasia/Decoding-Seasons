import { Enemy } from '@/entities/Enemy';
import type { GameScene } from '@/scenes/GameScene';

/**
 * The simplest enemy: walks, turns at walls, turns at ledges.
 *
 * It queries the level's solid grid instead of raycasting, which is cheap and
 * easy to reason about. Copy this class to make your own patrol enemy.
 */
export class Walker extends Enemy {
  private dir = -1;

  constructor(scene: GameScene, x: number, y: number) {
    super(scene, x, y, 'foe-bug', 0);
    this.body.setSize(24, 26);
    this.body.setOffset(20, 22);
    this.speed = 62;
    this.play('foe-bug-walk');
    scene.groups.enemies.add(this);
  }

  protected tick(_time: number, _delta: number): void {
    if (this.body.blocked.left) this.dir = 1;
    if (this.body.blocked.right) this.dir = -1;
    // Turn away from a neighbour instead of pushing into it.
    if (this.crowd === this.dir) this.dir = -this.dir;

    // Look one body-width ahead, at foot level. No floor there? Turn around.
    const level = (this.scene as GameScene).level;
    if (level) {
      const aheadX = this.x + this.dir * (this.body.halfWidth + 4);
      const footY = this.body.bottom + 4;
      if (!level.isSolidAt(aheadX, footY)) this.dir *= -1;
    }

    // Boxed in (neighbour ahead after turning at a ledge or wall): wait.
    this.setVelocityX(this.crowdedToward(this.dir) ? 0 : this.dir * this.speed);
    this.setFlipX(this.dir > 0);
  }
}
