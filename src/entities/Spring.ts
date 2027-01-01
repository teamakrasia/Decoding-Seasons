import Phaser from 'phaser';
import { DEPTH } from '@/config/game';
import { TEX } from '@/core/textures';
import type { GameScene } from '@/scenes/GameScene';

/** A bounce pad. Touching it while not already rising launches the player. */
export class Spring extends Phaser.Physics.Arcade.Image {
  declare body: Phaser.Physics.Arcade.StaticBody;

  private coolingDown = false;

  constructor(scene: GameScene, x: number, y: number) {
    // Anchor at the bottom edge so compression/expansion only moves the top cap.
    super(scene, x, y + 16, TEX.spring);
    this.setOrigin(0.5, 1);
    scene.add.existing(this);
    scene.physics.add.existing(this, true);
    this.setDepth(DEPTH.hazards);

    this.body.setSize(28, 20);
    this.body.setOffset(2, 8);
    this.body.updateFromGameObject();
    scene.groups.springs.add(this);
  }

  /** True the first time it is touched during a bounce. */
  canTrigger(): boolean {
    return !this.coolingDown;
  }

  trigger(): void {
    this.coolingDown = true;
    this.scene.tweens.killTweensOf(this);
    // Squeeze down from the top (base stays planted on the floor), then spring up past rest.
    this.scene.tweens.add({
      targets: this,
      scaleY: 0.52,
      duration: 60,
      ease: 'Quad.easeIn',
      onComplete: () => {
        this.scene.tweens.add({
          targets: this,
          scaleY: 1.2,
          duration: 85,
          ease: 'Quad.easeOut',
          onComplete: () => {
            this.scene.tweens.add({
              targets: this,
              scaleY: 1,
              duration: 95,
              ease: 'Sine.easeInOut',
              onComplete: () => {
                this.coolingDown = false;
              },
            });
          },
        });
      },
    });
  }
}
