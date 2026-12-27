import Phaser from 'phaser';

export interface HeroState { onGround: boolean; vx: number; vy: number; airJumped: boolean; time: number }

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

  update({ onGround, vx, vy, airJumped, time }: HeroState): void {
    const speed = Math.abs(vx);
    const landed = onGround && !this.wasOnGround;
    this.wasOnGround = onGround;
    if (airJumped) { this.lock('player-air', time, 330); for (let i = 0; i < 3; i++) this.hero.scene.time.delayedCall(i * 60, () => this.ghost()); }
    else if (landed) { this.lock('player-land', time, 180); this.dust(6); }
    else if (time >= this.lockUntil || (!onGround && this.hero.anims.currentAnim?.key === 'player-land')) {
      const key = !onGround ? (vy < 0 ? 'player-jump' : 'player-fall') : speed > 18 ? 'player-run' : 'player-idle';
      this.hero.play(key, true);
    }
    this.hero.anims.timeScale = this.hero.anims.currentAnim?.key === 'player-run' ? Phaser.Math.Clamp(speed / 200, 0.6, 1.5) : 1;
    // Rotation does not move an Arcade body, so leaning is safe.
    this.hero.rotation = Phaser.Math.Linear(this.hero.rotation, Phaser.Math.Clamp(vx / 3000, -0.09, 0.09), 0.2);
    if (onGround && speed > 120 && time > this.nextDust) { this.dust(1); this.nextDust = time + 110; }
  }

  private lock(key: string, time: number, ms: number): void { this.hero.play(key); this.lockUntil = time + ms; }

  private dust(n: number): void {
    const { scene, x, body, depth } = this.hero;
    for (let i = 0; i < n; i++) {
      const p = scene.add.circle(x + Phaser.Math.Between(-8, 8), (body as Phaser.Physics.Arcade.Body).bottom - 2, Phaser.Math.Between(2, 4), 0xffffff, 0.7).setDepth(depth - 1);
      scene.tweens.add({ targets: p, x: p.x + Phaser.Math.Between(-14, 14), y: p.y - 10, alpha: 0, scale: 0.3, duration: 320, onComplete: () => p.destroy() });
    }
  }

  private ghost(): void {
    const h = this.hero;
    if (!h.active) return;
    const g = h.scene.add.image(h.x, h.y, h.texture.key, h.frame.name).setFlipX(h.flipX).setAlpha(0.45).setTint(0x25d6f2).setDepth(h.depth - 1);
    h.scene.tweens.add({ targets: g, alpha: 0, duration: 260, onComplete: () => g.destroy() });
  }
}
