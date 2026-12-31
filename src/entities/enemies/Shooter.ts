import Phaser from 'phaser';
import { playSfx } from '@/core/audio';
import { DEPTH } from '@/config/game';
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
 * Type 3 enemy: console turret bot that aims a rotating barrel at the player
 * and fires straight projectiles from the barrel tip.
 *
 * With `mobile: true` it slowly patrols while shooting (still turning at
 * ledges and walls).
 */
export class Shooter extends Enemy {
  private dir = -1;
  private nextShotAt = 0;
  private aimAngle = Math.PI;
  private recoil = 0;
  private lastCharging = false;
  private readonly barrel: Phaser.GameObjects.Graphics;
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

    this.barrel = scene.add.graphics().setDepth(DEPTH.enemies + 0.2);
    this.redrawBarrel(false);
    this.once(Phaser.GameObjects.Events.DESTROY, () => {
      this.barrel.destroy();
    });

    scene.groups.enemies.add(this);
  }

  private redrawBarrel(charging: boolean): void {
    const g = this.barrel;
    g.clear();
    // Turret collar / housing.
    g.fillStyle(0x1b2038, 1);
    g.fillRoundedRect(-4, -5, 22, 10, 2);
    // Steel barrel body.
    g.fillStyle(0x3e4a72, 1);
    g.fillRoundedRect(2, -3.5, 16, 7, 1.5);
    // Glowing muzzle tip.
    g.fillStyle(charging ? 0xff2e88 : 0xff6fa8, 1);
    g.fillCircle(17, 0, charging ? 4.2 : 2.8);
    g.fillStyle(0xfff3d6, 1);
    g.fillCircle(17.5, 0, charging ? 2 : 1.2);
  }

  protected tick(time: number, delta: number): void {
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

    const pivotX = this.x;
    const pivotY = this.y + 4;
    if (player) {
      const targetAngle = Phaser.Math.Angle.Between(pivotX, pivotY, player.x, player.y - 8);
      this.aimAngle = Phaser.Math.Angle.RotateTo(this.aimAngle, targetAngle, 0.25);
    }

    this.recoil = Math.max(0, this.recoil - delta * 0.04);
    const inRange = player && Phaser.Math.Distance.Between(this.x, this.y, player.x, player.y) <= this.range;
    const charging = Boolean(inRange && this.nextShotAt - time > 0 && this.nextShotAt - time < 400);

    this.barrel
      .setPosition(
        pivotX - Math.cos(this.aimAngle) * this.recoil,
        pivotY - Math.sin(this.aimAngle) * this.recoil,
      )
      .setRotation(this.aimAngle);
    if (charging !== this.lastCharging) {
      this.lastCharging = charging;
      this.redrawBarrel(charging);
    }

    const shooting = this.anims.currentAnim?.key === 'foe-logger-shoot' && this.anims.isPlaying;
    if (!shooting) {
      this.play(charging ? 'foe-logger-warn' : this.mobile ? 'foe-logger-walk' : 'foe-logger-idle', true);
    }
    if (!player || !inRange || time < this.nextShotAt) return;
    this.play('foe-logger-shoot');
    this.recoil = 5;

    const muzzleLen = 19;
    const muzzleX = pivotX + Math.cos(this.aimAngle) * muzzleLen;
    const muzzleY = pivotY + Math.sin(this.aimAngle) * muzzleLen;
    new Projectile(
      scene,
      muzzleX,
      muzzleY,
      Math.cos(this.aimAngle) * this.projectileSpeed,
      Math.sin(this.aimAngle) * this.projectileSpeed,
    );
    playSfx(this.scene, 'enemy-shoot');
    this.nextShotAt = time + this.fireCooldownMs;
  }

  override kill(): void {
    this.barrel.setVisible(false);
    super.kill();
  }
}
