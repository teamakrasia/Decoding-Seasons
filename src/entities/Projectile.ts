import Phaser from 'phaser';
import { DEPTH } from '@/config/game';
import type { GameScene } from '@/scenes/GameScene';

/**
 * A straight, gravity-free shot fired by the Shooter enemy.
 *
 * It hurts the player on contact and is removed when it hits solid ground or
 * leaves the world. Projectiles are never stompable — dodge them.
 */
export class Projectile extends Phaser.Physics.Arcade.Image {
  declare body: Phaser.Physics.Arcade.Body;

  constructor(scene: GameScene, x: number, y: number, vx: number, vy: number) {
    super(scene, x, y, 'shot-orb', 0);
    scene.add.existing(this);
    scene.physics.add.existing(this);

    // Join the group before configuring the body: groups apply their own
    // defaults to new members.
    scene.groups.projectiles.add(this);

    this.setDepth(DEPTH.hazards + 1);
    this.setFlipX(vx > 0);
    this.body.setAllowGravity(false);
    this.body.setCircle(4, 12, 12);
    this.setVelocity(vx, vy);
    const frames = scene.anims.get('shot-orb-fly').frames;
    let i = 0;
    const spin = scene.time.addEvent({ delay: 55, loop: true, callback: () => this.active && this.setFrame(frames[++i % frames.length].frame.name) });
    this.once('destroy', () => {
      spin.remove(false);
      if (scene.scene.isActive()) scene.add.sprite(this.x, this.y, 'shot-orb').setDepth(DEPTH.hazards + 1).play('shot-orb-hit').once('animationcomplete', (_a: unknown, _f: unknown, s: Phaser.GameObjects.Sprite) => s.destroy());
    });

    scene.time.delayedCall(2600, () => {
      if (this.active) this.destroy();
    });
  }
}
