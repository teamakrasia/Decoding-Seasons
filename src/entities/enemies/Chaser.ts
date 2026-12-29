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
  protected override stompable = false;
  private dir = -1;
  private nextSnapAt = 0;
  private leapAt = 0;
  private nextLeapAt = 0;
  private lungeWarnAt = 0;
  private lungeUntil = 0;
  private recoverUntil = 0;
  private nextLungeAt = 0;

  constructor(scene: GameScene, x: number, y: number, options: ChaserOptions = {}) {
    super(scene, x, y, options.texture ?? 'foe-bug', 0);
    this.body.setSize(24, 26);
    this.body.setOffset(20, 22);
    this.speed = (options.speed ?? 62) * (options.speedMultiplier ?? 1);
    this.play('foe-bug-walk');
    scene.groups.enemies.add(this);
  }

  protected tick(time: number): void {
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

    const grounded = this.body.blocked.down;

    // Brief opening after a lunge where the player can step in and slash.
    if (time < this.recoverUntil) {
      this.setVelocityX(0);
      this.play('foe-bug-idle', true);
      return;
    }

    // Active flat-ground lunge dash.
    if (time < this.lungeUntil) {
      this.setVelocityX(blocked || ledge ? 0 : this.dir * this.speed * 3.1);
      this.setFlipX(this.dir > 0);
      if (blocked || ledge) {
        this.lungeUntil = 0;
        this.recoverUntil = time + 420;
      }
      return;
    }

    // Telegraph before lunging at a player on roughly the same elevation.
    if (this.lungeWarnAt) {
      this.setVelocityX(0);
      if (time < this.lungeWarnAt) return;
      this.lungeWarnAt = 0;
      this.clearTint();
      this.lungeUntil = time + 340;
      this.recoverUntil = time + 720;
      this.nextLungeAt = time + 2400;
      this.play('foe-bug-attack');
      return;
    }

    // Start either an upward leap (if player is above) or a ground lunge.
    if (grounded && player && !this.leapAt) {
      const dx = Math.abs(player.x - this.x);
      const dy = this.y - player.y;
      if (dy > 38 && dy < 150 && dx > 42 && dx < 170 && time > this.nextLeapAt) {
        this.leapAt = time + 320;
        this.setTint(0xffd23e);
      } else if (Math.abs(dy) <= 38 && dx > 56 && dx < 190 && !blocked && !ledge && time > this.nextLungeAt) {
        this.lungeWarnAt = time + 380;
        this.setTint(0xff8c42);
        this.setVelocityX(0);
        return;
      }
    }
    if (this.leapAt) {
      this.setVelocityX(0);
      if (time < this.leapAt) return;
      this.leapAt = 0;
      this.nextLeapAt = time + 2200;
      this.clearTint();
      this.body.setVelocity(this.dir * 190, -480);
      return;
    }
    if (!grounded) return;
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
