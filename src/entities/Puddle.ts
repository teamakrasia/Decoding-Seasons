import Phaser from 'phaser';
import { ENEMIES } from '@/config/enemies';
import { DEPTH } from '@/config/game';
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
  private frameTimer?: Phaser.Time.TimerEvent;
  private readonly timers: Phaser.Time.TimerEvent[] = [];

  constructor(scene: GameScene, x: number, y: number) {
    super(scene, x, y, 'hazard-puddle', 0);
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
    // The puddle is an Image, so frames are stepped by a timer.
    this.animate('warn');
    this.timers.push(scene.time.delayedCall(ENEMIES.leak.puddleWarnMs, () => this.activate()));
  }

  /** Still able to count against the blob's live-puddle cap. */
  isLive(): boolean {
    return this.active && !this.fading;
  }

  private activate(): void {
    if (!this.active || this.fading) return;
    this.animate('active');
    this.setAlpha(1);
    this.setScale(1);
    this.harmful = true;
    this.timers.push(this.scene.time.delayedCall(ENEMIES.leak.puddleActiveMs, () => this.expire()));
  }

  private animate(state: 'warn' | 'active' | 'fade'): void {
    const frames = this.scene.anims.get(`hazard-puddle-${state}`).frames;
    let i = 0;
    this.frameTimer?.remove(false);
    this.setFrame(frames[0].frame.name);
    this.frameTimer = this.scene.time.addEvent({
      delay: 75,
      loop: true,
      callback: () => this.setFrame(frames[++i % frames.length].frame.name),
    });
    this.timers.push(this.frameTimer);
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
    super.destroy(fromScene);
  }
}
