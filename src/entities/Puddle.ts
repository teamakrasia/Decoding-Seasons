import Phaser from 'phaser';
import { ENEMIES } from '@/config/enemies';
import { DEPTH } from '@/config/game';
import { TEX } from '@/core/textures';
import type { GameScene } from '@/scenes/GameScene';

/**
 * A Memory Leak puddle. It warns (harmless, pulsing amber ring), turns into a
 * harmful toxic puddle, then fades away. `GameScene` resolves player overlap
 * through `harmful`; `dismiss()` is used when the owning blob is stomped.
 */
export class Puddle extends Phaser.Physics.Arcade.Image {
  declare body: Phaser.Physics.Arcade.Body;

  harmful = false;

  private fading = false;
  private pulse?: Phaser.Tweens.Tween;
  private readonly timers: Phaser.Time.TimerEvent[] = [];

  constructor(scene: GameScene, x: number, y: number) {
    super(scene, x, y, TEX.puddleWarn);
    scene.add.existing(this);
    scene.physics.add.existing(this);
    scene.groups.puddles.add(this);

    this.setDepth(DEPTH.hazards);
    const body = ENEMIES.leak.puddle.body;
    this.body.setAllowGravity(false);
    this.body.setImmovable(true);
    this.body.setSize(body.width, body.height);
    this.body.setOffset(body.offsetX, body.offsetY);
    this.body.moves = false;

    this.setAlpha(1);
    this.pulse = scene.tweens.add({
      targets: this,
      alpha: 0.55,
      scaleX: 0.88,
      scaleY: 0.88,
      duration: 80,
      yoyo: true,
      repeat: -1,
    });
    this.timers.push(scene.time.delayedCall(ENEMIES.leak.puddleWarnMs, () => this.activate()));
  }

  /** Still able to count against the blob's live-puddle cap. */
  isLive(): boolean {
    return this.active && !this.fading;
  }

  private activate(): void {
    if (!this.active || this.fading) return;
    this.pulse?.stop();
    this.pulse = undefined;
    this.setTexture(TEX.puddleActive);
    this.setAlpha(1);
    this.setScale(1);
    this.harmful = true;
    this.timers.push(this.scene.time.delayedCall(ENEMIES.leak.puddleActiveMs, () => this.expire()));
  }

  private expire(): void {
    if (!this.active || this.fading) return;
    this.harmful = false;
    this.fading = true;
    this.body.enable = false;
    this.fadeOut(ENEMIES.leak.puddle.fadeMs);
  }

  /** Remove immediately (with a short fade) when the blob dies or the scene ends. */
  dismiss(): void {
    if (!this.active) return;
    this.harmful = false;
    this.fading = true;
    for (const timer of this.timers) timer.remove(false);
    this.timers.length = 0;
    this.pulse?.stop();
    this.pulse = undefined;
    this.body.enable = false;
    this.fadeOut(ENEMIES.leak.puddle.fadeMs);
  }

  private fadeOut(duration: number): void {
    this.scene.tweens.add({
      targets: this,
      alpha: 0,
      duration,
      onComplete: () => this.destroy(),
    });
  }

  override destroy(fromScene?: boolean): void {
    for (const timer of this.timers) timer.remove(false);
    this.timers.length = 0;
    this.pulse?.stop();
    this.pulse = undefined;
    super.destroy(fromScene);
  }
}
