import { ENEMIES } from '@/config/enemies';
import { playSfx } from '@/core/audio';
import { Enemy } from '@/entities/Enemy';
import { Puddle } from '@/entities/Puddle';
import type { GameScene } from '@/scenes/GameScene';

const CFG = ENEMIES.leak;

/**
 * Memory Leak: a slow goo blob that patrols like a Walker and periodically
 * leaves a temporary puddle behind. Puddles warn briefly, hurt while active,
 * and disappear; the blob never has more than `maxPuddles` live at once.
 */
export class MemoryLeak extends Enemy {
  private dir = -1;
  private dropTimerMs = 0;
  private puddles: Puddle[] = [];

  constructor(scene: GameScene, x: number, y: number) {
    super(scene, x, y, 'foe-leak', 0);
    this.body.setSize(CFG.body.width, CFG.body.height);
    this.body.setOffset(CFG.body.offsetX, CFG.body.offsetY);
    this.speed = CFG.speed;
    this.points = CFG.points;
    this.play('foe-leak-walk');
    scene.groups.enemies.add(this);
  }

  protected tick(_time: number, delta: number): void {
    if (this.body.blocked.left) this.dir = 1;
    if (this.body.blocked.right) this.dir = -1;
    // Turn away from a neighbour instead of pushing into it.
    if (this.crowd === this.dir) this.dir = -this.dir;

    const scene = this.scene as GameScene;
    const level = scene.level;
    if (level) {
      const aheadX = this.x + this.dir * (this.body.halfWidth + 4);
      const footY = this.body.bottom + 4;
      if (!level.isSolidAt(aheadX, footY)) this.dir *= -1;
    }

    // Boxed in (neighbour ahead after turning at a ledge or wall): wait.
    this.setVelocityX(this.crowdedToward(this.dir) ? 0 : this.dir * this.speed);
    this.setFlipX(this.dir > 0);

    this.dropTimerMs += delta;
    if (this.dropTimerMs < CFG.puddleIntervalMs) {
      this.play(this.dropTimerMs > CFG.puddleIntervalMs - 300 ? 'foe-leak-warn' : 'foe-leak-walk', true);
      return;
    }
    this.dropTimerMs = 0;

    this.puddles = this.puddles.filter((puddle) => puddle.isLive());
    if (this.puddles.length >= CFG.maxPuddles) return;

    const dropX = this.x - this.dir * CFG.puddle.dropOffsetX;
    const puddle = new Puddle(scene, dropX, this.body.bottom - CFG.puddle.groundLift);
    this.puddles.push(puddle);
    playSfx(this.scene, 'leak-drop');
  }

  override kill(): void {
    if (!this.alive) return;
    this.clearPuddles(false);
    super.kill();
  }

  override destroy(fromScene?: boolean): void {
    this.clearPuddles(fromScene === true);
    super.destroy(fromScene);
  }

  private clearPuddles(hard: boolean): void {
    for (const puddle of this.puddles) {
      if (hard) puddle.destroy();
      else puddle.dismiss();
    }
    this.puddles = [];
  }
}
