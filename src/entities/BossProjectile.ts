import Phaser from 'phaser';
import { DEPTH } from '@/config/game';
import type { GameScene } from '@/scenes/GameScene';

/**
 * A thrown "null" / "NaN". Flies in an arc and disappears when its timer runs
 * out or it leaves the world. Touching it hurts.
 */
export class BossProjectile extends Phaser.Physics.Arcade.Image {
  declare body: Phaser.Physics.Arcade.Body;

  constructor(
    scene: GameScene,
    x: number,
    y: number,
    targetX: number,
    targetY: number,
    speed: number,
    lift: number,
    label: 'null' | 'NaN',
  ) {
    const key = label === 'null' ? 'shot-null' : 'shot-nan';
    super(scene, x, y, key, 0);
    scene.add.existing(this);
    scene.physics.add.existing(this);
    this.setDepth(DEPTH.enemies + 1);
    this.body.setAllowGravity(true);
    this.body.setSize(28, 18);
    this.body.setOffset(10, 15);
    scene.groups.projectiles.add(this);

    const dx = targetX - x;
    const dy = targetY - y;
    const len = Math.max(1, Math.hypot(dx, dy));
    this.body.setVelocity((dx / len) * speed, (dy / len) * speed - lift);

    const frames = scene.anims.get(`${key}-fly`).frames;
    let i = 0;
    const flicker = scene.time.addEvent({ delay: 70, loop: true, callback: () => this.active && this.setFrame(frames[++i % frames.length].frame.name) });
    this.once('destroy', () => flicker.remove(false));

    scene.time.delayedCall(5200, () => {
      if (this.active) this.poof();
    });
  }

  poof(): void {
    if (!this.active) return;
    this.body.enable = false;
    this.scene.tweens.add({
      targets: this,
      scale: 1.6,
      alpha: 0,
      duration: 140,
      onComplete: () => this.destroy(),
    });
  }
}
