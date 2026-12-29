import Phaser from 'phaser';
import { Enemy } from '@/entities/Enemy';
import type { GameScene } from '@/scenes/GameScene';

/** Flyer: hovers, flashes red as a warning, dives at where you were, climbs back. */
export class Swooper extends Enemy {
  override readonly crowds = false;
  private mode: 'hover' | 'warn' | 'dive' | 'return' = 'hover';
  private until = 0;
  private readonly home: Phaser.Math.Vector2;
  private readonly aim = new Phaser.Math.Vector2();

  constructor(scene: GameScene, x: number, y: number) {
    super(scene, x, y, 'foe-bug', 0);
    scene.groups.enemies.add(this);
    this.body.setAllowGravity(false);
    this.body.setSize(24, 26).setOffset(20, 22);
    this.home = new Phaser.Math.Vector2(x, y);
    this.points = 200;
    this.hp = 1;
    this.maxHp = 1;
    this.setTint(0xb98cff);
    this.play('foe-bug-walk');
  }

  protected tick(time: number): void {
    // The physics group turns gravity back on when a body joins it.
    this.body.setAllowGravity(false);
    const player = (this.scene as GameScene).player;
    if (!player) return;
    if (this.mode === 'hover') {
      this.body.setVelocity((this.home.x - this.x) * 2 + Math.cos(time / 500) * 50, (this.home.y - this.y) * 2);
      if (time > this.until && Math.abs(player.x - this.x) < 220 && player.y > this.y) {
        this.mode = 'warn';
        this.until = time + 450;
        this.setTint(0xff5a5a);
      }
    } else if (this.mode === 'warn') {
      this.body.setVelocity(0, -20);
      if (time > this.until) {
        this.mode = 'dive';
        this.until = time + 900;
        this.aim.set(player.x, player.y);
        this.scene.physics.moveTo(this, player.x, player.y, 360);
      }
    } else if (this.mode === 'dive') {
      if (time > this.until || Phaser.Math.Distance.Between(this.x, this.y, this.aim.x, this.aim.y) < 14) {
        this.mode = 'return';
        this.setTint(0xb98cff);
      }
    } else {
      this.scene.physics.moveTo(this, this.home.x, this.home.y, 150);
      if (Phaser.Math.Distance.Between(this.x, this.y, this.home.x, this.home.y) < 10) {
        this.mode = 'hover';
        this.until = time + 1200;
      }
    }
    this.setFlipX(player.x > this.x);
  }
}
