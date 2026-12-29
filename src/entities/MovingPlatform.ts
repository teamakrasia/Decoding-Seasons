import Phaser from 'phaser';
import { DEPTH, GAME } from '@/config/game';
import { platformTextureFor } from '@/core/textures';
import type { GameScene } from '@/scenes/GameScene';

export interface MovingPlatformOptions {
  /** Horizontal travel in tiles. */
  dx?: number;
  /** Vertical travel in tiles. */
  dy?: number;
  /** Average travel speed, px/s. */
  speed?: number;
}

/**
 * A platform that moves back and forth between two points.
 *
 * The body is kinematic: gravity off, immovable on, moved by real velocity
 * (not a tween). Real velocity lets Arcade resolve rider contact correctly on
 * phones/low FPS. `GameScene.carryRiders()` applies a small horizontal nudge
 * so the rider doesn't feel glued to the platform.
 */
export class MovingPlatform extends Phaser.Physics.Arcade.Image {
  declare body: Phaser.Physics.Arcade.Body;

  private startX = 0;
  private startY = 0;
  private endX = 0;
  private endY = 0;
  private travelX = 0;
  private travelY = 0;
  private speed = 0;
  private forward = true;

  constructor(scene: GameScene, x: number, y: number, options: MovingPlatformOptions = {}) {
    super(scene, x, y, platformTextureFor(scene.levelDef?.theme));
    scene.add.existing(this);
    scene.physics.add.existing(this);
    this.setDepth(DEPTH.platforms);

    // Join the physics group *before* configuring the body. A Physics Group
    // applies its own defaults (immovable: false) when a body is added, so
    // configuring first would silently undo setImmovable and make the platform
    // pass-through.
    scene.groups.platforms.add(this);

    this.body.setAllowGravity(false);
    this.body.setImmovable(true);
    this.body.setSize(96, 18);
    this.body.setOffset(0, 2);
    // Top face only, so a rising or sideways platform never swallows the player.
    this.body.checkCollision.down = false;
    this.body.checkCollision.left = false;
    this.body.checkCollision.right = false;

    const dx = (options.dx ?? 0) * GAME.TILE_SIZE;
    const dy = (options.dy ?? 0) * GAME.TILE_SIZE;
    const distance = Math.hypot(dx, dy);
    if (distance < 1) return;

    this.startX = x;
    this.startY = y;
    this.endX = x + dx;
    this.endY = y + dy;
    this.travelX = dx;
    this.travelY = dy;
    this.speed = Math.max(10, options.speed ?? 80);
    this.applyVelocity();
    scene.events.on(Phaser.Scenes.Events.PRE_UPDATE, this.onPreUpdate);
    this.once(Phaser.GameObjects.Events.DESTROY, () => {
      scene.events.off(Phaser.Scenes.Events.PRE_UPDATE, this.onPreUpdate);
    });
  }

  private readonly onPreUpdate = (_time: number, _delta: number): void => {
    if (!this.active || this.speed <= 0 || !this.body?.enable) return;

    const toEndX = this.endX - this.startX;
    const toEndY = this.endY - this.startY;
    const distSq = toEndX * toEndX + toEndY * toEndY;
    if (distSq <= 0) return;

    const proj = (this.x - this.startX) * toEndX + (this.y - this.startY) * toEndY;
    const t = proj / distSq;

    if (this.forward && t >= 1) {
      this.setPosition(this.endX, this.endY);
      this.body.updateFromGameObject();
      this.forward = false;
      this.applyVelocity();
    } else if (!this.forward && t <= 0) {
      this.setPosition(this.startX, this.startY);
      this.body.updateFromGameObject();
      this.forward = true;
      this.applyVelocity();
    }
  };

  private applyVelocity(): void {
    const distance = Math.hypot(this.travelX, this.travelY);
    if (distance < 1 || !this.body) return;
    const dir = this.forward ? 1 : -1;
    this.body.setVelocity((this.travelX / distance) * this.speed * dir, (this.travelY / distance) * this.speed * dir);
  }
}
