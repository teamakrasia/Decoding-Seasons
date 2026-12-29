import Phaser from 'phaser';
import { ENEMIES } from '@/config/enemies';
import { DEPTH } from '@/config/game';
import { playSfx } from '@/core/audio';
import { Enemy } from '@/entities/Enemy';
import type { Player } from '@/entities/Player';
import type { GameScene } from '@/scenes/GameScene';

const CFG = ENEMIES.race;

interface TrailSample {
  t: number;
  x: number;
  y: number;
  flipX: boolean;
  frame: string | number;
}

/**
 * Race Condition: a flyer that patrols horizontally while riding a sine wave.
 * A faint afterimage trails 0.25 s behind, but it is only a drawing — the
 * single Arcade body is the only thing that can hurt or be stomped.
 */
export class RaceCondition extends Enemy {
  private dir = -1;
  override readonly crowds = false;
  private phase = 0;
  private clockMs = 0;
  private nextCueMs = 0;
  private readonly homeX: number;
  private readonly baseY: number;
  private readonly floorProbeY: number;
  private readonly trail: TrailSample[] = [];
  private readonly ghost: Phaser.GameObjects.Image;

  constructor(scene: GameScene, x: number, y: number) {
    super(scene, x, y, 'foe-race', 0);
    this.homeX = x;
    this.baseY = y - CFG.hoverHeight;
    // Spawn y is the ground stand row; one tile below is the solid floor.
    this.floorProbeY = y + 16;
    this.setPosition(x, this.baseY);
    this.body.reset(x, this.baseY);

    this.speed = CFG.speed;
    this.points = CFG.points;
    this.hp = 1;
    this.maxHp = 1;
    this.play('foe-race-fly');
    scene.groups.enemies.add(this);

    // Group defaults run on add, so configure the body after joining.
    this.body.setAllowGravity(false);
    this.body.setSize(CFG.body.width, CFG.body.height);
    this.body.setOffset(CFG.body.offsetX, CFG.body.offsetY);

    this.ghost = scene.add
      .image(x, this.baseY, 'foe-race', 0)
      .setDepth(DEPTH.enemies - 1)
      .setAlpha(CFG.afterimageAlpha)
      .setTint(0xc8f4ff)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setVisible(false);
  }

  protected tick(_time: number, delta: number): void {
    this.clockMs += delta;
    this.phase = (this.phase + (Math.PI * 2 * delta) / CFG.periodMs) % (Math.PI * 2);

    // Patrol a fixed stretch around the spawn point, reversing at the ends,
    // walls, or a ledge (the latter can only happen in handcrafted levels).
    if (this.x <= this.homeX - CFG.patrolRange || this.body.blocked.left) this.dir = 1;
    if (this.x >= this.homeX + CFG.patrolRange || this.body.blocked.right) this.dir = -1;

    const scene = this.scene as GameScene;
    const level = scene.level;
    if (level) {
      const aheadX = this.x + this.dir * (this.body.halfWidth + 4);
      if (!level.isSolidAt(aheadX, this.floorProbeY)) this.dir *= -1;
    }

    this.setVelocityX(this.dir * this.speed);
    this.setFlipX(this.dir > 0);

    // Follow the sine path: analytic vertical velocity plus a small correction
    // so frame-time jitter never lets the flyer drift off its baseline.
    const omega = (Math.PI * 2) / (CFG.periodMs / 1000);
    const targetY = this.baseY + Math.sin(this.phase) * CFG.amplitude;
    const baseVy = CFG.amplitude * omega * Math.cos(this.phase);
    this.setVelocityY(baseVy + (targetY - this.y) * 10);

    // Visual only: tuck into a dive on the steep downward part of the wave.
    this.play(Math.cos(this.phase) > 0.5 ? 'foe-race-dive' : 'foe-race-fly', true);
    this.updateAfterimage();
    this.cueWhoosh(scene.player);
  }

  private updateAfterimage(): void {
    this.trail.push({
      t: this.clockMs,
      x: this.x,
      y: this.y,
      flipX: this.flipX,
      frame: this.frame.name,
    });
    if (this.clockMs < CFG.afterimageMs) {
      this.ghost.setVisible(false);
      return;
    }

    const targetT = this.clockMs - CFG.afterimageMs;
    let sampleX = this.trail[0]?.x ?? this.x;
    let sampleY = this.trail[0]?.y ?? this.y;
    let sampleFlip = this.trail[0]?.flipX ?? this.flipX;
    let sampleFrame = this.trail[0]?.frame ?? this.frame.name;

    for (let i = 0; i < this.trail.length - 1; i++) {
      const a = this.trail[i];
      const b = this.trail[i + 1];
      if (!a || !b) continue;
      if (targetT >= a.t && targetT <= b.t) {
        const u = b.t > a.t ? (targetT - a.t) / (b.t - a.t) : 0;
        sampleX = a.x + (b.x - a.x) * u;
        sampleY = a.y + (b.y - a.y) * u;
        sampleFlip = u < 0.5 ? a.flipX : b.flipX;
        sampleFrame = u < 0.5 ? a.frame : b.frame;
        break;
      }
    }

    // Drop samples we will never need again, keeping one older than target.
    const cutoff = targetT - 120;
    while (this.trail.length > 2 && (this.trail[1]?.t ?? Infinity) < cutoff) this.trail.shift();

    this.ghost.setPosition(sampleX, sampleY);
    this.ghost.setFlipX(sampleFlip);
    this.ghost.setFrame(sampleFrame);
    this.ghost.setVisible(true);
  }

  private cueWhoosh(player: Player | undefined): void {
    if (!player || this.clockMs < this.nextCueMs) return;
    const distance = Phaser.Math.Distance.Between(this.x, this.y, player.x, player.y);
    if (distance > CFG.sfxCueRange) return;
    playSfx(this.scene, 'race-whoosh');
    this.nextCueMs = this.clockMs + CFG.periodMs;
  }

  override kill(): void {
    if (!this.alive) return;
    this.removeGhost();
    super.kill();
  }

  override destroy(fromScene?: boolean): void {
    this.removeGhost();
    super.destroy(fromScene);
  }

  private removeGhost(): void {
    if (this.ghost.scene) this.ghost.destroy();
  }
}
