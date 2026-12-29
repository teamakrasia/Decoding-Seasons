import Phaser from 'phaser';
import { DEPTH } from '@/config/game';
import { POWERUP_COLOR, POWERUP_ICON } from '@/config/powerups';
import { powerupKey } from '@/art/items';
import type { PowerUpKind } from '@/types';
import type { GameScene } from '@/scenes/GameScene';

/** One bobbing, glowing bonus. Behaviour lives in GameScene. */
export class PowerUp extends Phaser.Physics.Arcade.Image {
  declare body: Phaser.Physics.Arcade.Body;

  readonly kind: PowerUpKind;
  collected = false;

  constructor(scene: GameScene, x: number, y: number, kind: PowerUpKind) {
    super(scene, x, y, powerupKey(kind));
    this.kind = kind;
    scene.add.existing(this);
    scene.physics.add.existing(this);
    this.setDepth(DEPTH.items);
    this.body.setAllowGravity(false);
    this.body.setImmovable(true);
    // 12px display-radius circle centred on the 32×32 sprite. Arcade circle
    // sizes and offsets are in texture source pixels and scaled by the sprite,
    // so derive them from the actual scale (e.g. 64px art -> radius 24, offset 8).
    const scale = this.scaleX || 1;
    const radius = 12 / scale;
    const offset = this.width / 2 - radius;
    this.body.setCircle(radius, offset, offset);
    scene.groups.powerups.add(this);
    // Re-syncing after scaling and resizing changes the body's top-left. Phaser
    // still holds the pre-resize prevFrame, which would make its first
    // postUpdate nudge the sprite down/right by the size difference.
    this.body.updateFromGameObject();
    this.body.prev.copy(this.body.position);
    this.body.prevFrame.copy(this.body.position);

    const ring = scene.add
      .circle(x, y, 19, POWERUP_COLOR[kind] ?? 0xffffff, 0.12)
      .setDepth(DEPTH.items - 1);
    this.once('destroy', () => ring.destroy());

    scene.tweens.add({
      targets: [this, ring],
      y: y - 5,
      duration: 850,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });
    scene.tweens.add({
      targets: this,
      angle: 6,
      duration: 1100,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });

    this.setData('label', POWERUP_ICON[kind]);
  }

  collect(): boolean {
    if (this.collected) return false;
    this.collected = true;
    this.body.enable = false;
    this.scene.tweens.killTweensOf(this);
    this.scene.tweens.add({
      targets: this,
      scale: 1.8,
      alpha: 0,
      duration: 200,
      onComplete: () => this.destroy(),
    });
    return true;
  }
}
