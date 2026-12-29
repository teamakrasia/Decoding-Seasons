import Phaser from 'phaser';
import { playSfx } from '@/core/audio';
import { Enemy } from '@/entities/Enemy';
import { Projectile } from '@/entities/Projectile';
import type { GameScene } from '@/scenes/GameScene';

export interface ShooterOptions {
  tint?: number;
  /** Patrol while firing (winter variant). Defaults to standing still. */
  mobile?: boolean;
  speed?: number;
  fireCooldownMs?: number;
  /** Won't fire at a player farther away than this, px. */
  range?: number;
  projectileSpeed?: number;
  texture?: string;
}

/**
 * Type 3 enemy: stands still and fires aimed shots at the player.
 *
 * With `mobile: true` it slowly patrols while shooting (still turning at
 * ledges and walls). The projectile itself is handled by GameScene.
 */
export class Shooter extends Enemy {
  protected override stompable = false;
  private dir = -1;
  private nextShotAt = 0;
  private readonly mobile: boolean;
  private readonly fireCooldownMs: number;
  private readonly range: number;
  private readonly projectileSpeed: number;

  constructor(scene: GameScene, x: number, y: number, options: ShooterOptions = {}) {
    super(scene, x, y, options.texture ?? 'foe-logger', 0);
    this.body.setSize(24, 26);
    this.body.setOffset(20, 22);
    this.speed = options.speed ?? 55;
    this.mobile = options.mobile ?? false;
    this.fireCooldownMs = options.fireCooldownMs ?? 1500;
    this.range = options.range ?? 460;
    this.projectileSpeed = options.projectileSpeed ?? 260;
    this.play(this.mobile ? 'foe-logger-walk' : 'foe-logger-idle');

    scene.groups.enemies.add(this);
  }

  protected tick(time: number): void {
    const scene = this.scene as GameScene;
    const player = scene.player;

    if (this.mobile) {
      if (this.body.blocked.left) this.dir = 1;
      if (this.body.blocked.right) this.dir = -1;
      if (this.crowd === this.dir) this.dir = -this.dir;

      const level = scene.level;
      if (level) {
        const aheadX = this.x + this.dir * (this.body.halfWidth + 4);
        if (!level.isSolidAt(aheadX, this.body.bottom + 4)) this.dir *= -1;
      }

      this.setVelocityX(this.crowdedToward(this.dir) ? 0 : this.dir * this.speed);
      this.setFlipX(this.dir > 0);
    } else {
      this.setVelocityX(0);
      if (player) this.setFlipX(player.x > this.x);
    }

    const inRange = player && Phaser.Math.Distance.Between(this.x, this.y, player.x, player.y) <= this.range;
    const shooting = this.anims.currentAnim?.key === 'foe-logger-shoot' && this.anims.isPlaying;
    if (!shooting) {
      const charging = inRange && this.nextShotAt - time > 0 && this.nextShotAt - time < 400;
      this.play(charging ? 'foe-logger-warn' : this.mobile ? 'foe-logger-walk' : 'foe-logger-idle', true);
    }
    if (!player || !inRange || time < this.nextShotAt) return;
    this.play('foe-logger-shoot');

    const angle = Phaser.Math.Angle.Between(this.x, this.y - 4, player.x, player.y - 8);
    const muzzleX = this.x + Math.cos(angle) * 18;
    const muzzleY = this.y - 4 + Math.sin(angle) * 18;
    new Projectile(
      scene,
      muzzleX,
      muzzleY,
      Math.cos(angle) * this.projectileSpeed,
      Math.sin(angle) * this.projectileSpeed,
    );
    playSfx(this.scene, 'enemy-shoot');
    this.nextShotAt = time + this.fireCooldownMs;
  }
}
