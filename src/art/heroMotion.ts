import Phaser from 'phaser';
import { TEX } from '@/core/textures';

export interface HeroState {
  onGround: boolean;
  vx: number;
  vy: number;
  airJumped: boolean;
  time: number;
  climbing?: boolean;
  grappling?: boolean;
  wallSliding?: boolean;
}

/** Visual only: picks the animation and adds lean, dust and afterimages. Never touches velocity or scale. */
export class HeroMotion {
  private wasOnGround = true;
  private lockUntil = 0;
  private nextDust = 0;
  constructor(private readonly hero: Phaser.Physics.Arcade.Sprite) {}

  /** Call when the hero takes damage. */
  hurt(time: number): void { this.lock('player-hurt', time, 250); }

  /** Call after a stomp bounce. */
  stomp(time: number): void { this.lock('player-stomp', time, 200); }

  /** Call when a dash starts: cyan streak animation plus two afterimages. */
  dash(time: number): void {
    this.lock('player-dash', time, 170);
    for (let i = 0; i < 2; i++) this.hero.scene.time.delayedCall(30 + i * 55, () => this.ghost());
  }

  /** Call on a wall jump: push-off pose. */
  wallJump(time: number): void { this.lock('player-walljump', time, 190); this.dust(3); }

  /** Lock a one-shot attack pose over the moving animation for `ms`. */
  attack(key: string, time: number, ms: number): void { this.lock(key, time, ms); }

  update({ onGround, vx, vy, airJumped, time, climbing = false, grappling = false, wallSliding = false }: HeroState): void {
    const speed = Math.abs(vx);
    const landed = onGround && !this.wasOnGround;
    this.wasOnGround = onGround;

    if (climbing) {
      this.loop('player-climb');
      this.hero.rotation = Phaser.Math.Linear(this.hero.rotation, 0, 0.3);
      return;
    }
    if (grappling) {
      this.loop('player-grapple');
      this.hero.rotation = Phaser.Math.Linear(this.hero.rotation, 0, 0.3);
      return;
    }

    if (airJumped) { this.lock('player-air', time, 330); for (let i = 0; i < 3; i++) this.hero.scene.time.delayedCall(i * 60, () => this.ghost()); }
    else if (landed) { this.lock('player-land', time, 180); this.dust(6); }
    else if (wallSliding && time >= this.lockUntil) { this.loop('player-wallslide'); }
    else if (time >= this.lockUntil || (!onGround && this.hero.anims.currentAnim?.key === 'player-land')) {
      const key = !onGround ? (vy < 0 ? 'player-jump' : 'player-fall') : speed > 18 ? 'player-run' : 'player-idle';
      this.hero.play(key, true);
    }
    this.hero.anims.timeScale = this.hero.anims.currentAnim?.key === 'player-run' ? Phaser.Math.Clamp(speed / 200, 0.6, 1.5) : 1;
    // Rotation does not move an Arcade body, so leaning is safe.
    const targetRot = wallSliding ? 0.14 : Phaser.Math.Clamp(vx / 3000, -0.09, 0.09);
    this.hero.rotation = Phaser.Math.Linear(this.hero.rotation, targetRot, 0.2);
    if (onGround && speed > 120 && time > this.nextDust) { this.dust(1); this.nextDust = time + 110; }
  }

  private loop(key: string): void {
    if (this.hero.anims.currentAnim?.key !== key || !this.hero.anims.isPlaying) this.hero.play(key, true);
    this.hero.anims.timeScale = 1;
  }

  private lock(key: string, time: number, ms: number): void { this.hero.play(key); this.lockUntil = time + ms; }

  /** Soft, round puff using the baked dust texture instead of a Graphics circle. */
  private dust(n: number): void {
    const { scene, x, body, depth } = this.hero;
    const bottom = (body as Phaser.Physics.Arcade.Body).bottom;
    for (let i = 0; i < n; i++) {
      const p = scene.add
        .image(x + Phaser.Math.Between(-8, 8), bottom - 3, TEX.dust)
        .setDepth(depth - 1)
        .setTint(0xf3ead6)
        .setAlpha(0.65)
        .setScale(Phaser.Math.FloatBetween(0.6, 1.05));
      scene.tweens.add({
        targets: p,
        x: p.x + Phaser.Math.Between(-14, 14),
        y: p.y - 10,
        alpha: 0,
        scale: 0.25,
        duration: 320,
        onComplete: () => p.destroy(),
      });
    }
  }

  private ghost(): void {
    const h = this.hero;
    if (!h.active) return;
    const g = h.scene.add.image(h.x, h.y, h.texture.key, h.frame.name).setFlipX(h.flipX).setAlpha(0.45).setTint(0x25d6f2).setDepth(h.depth - 1);
    h.scene.tweens.add({ targets: g, alpha: 0, duration: 260, onComplete: () => g.destroy() });
  }
}
