import { ENEMIES } from '@/config/enemies';
import { playSfx } from '@/core/audio';
import { TEX } from '@/core/textures';
import { Enemy } from '@/entities/Enemy';
import type { GameScene } from '@/scenes/GameScene';

const CFG = ENEMIES.null;

type NullState = 'outline' | 'flicker' | 'solid';

/**
 * Null Pointer: a ghostly pointer that cycles outline (harmless) → flicker
 * warning → solid. Entering the solid state launches one dash toward the
 * player that stops at walls and ledges. Only the solid window hurts or can be
 * stomped.
 */
export class NullPointer extends Enemy {
  private mode: NullState = 'outline';
  private stateMs = 0;
  private dashDir = 1;
  private dashStopped = true;

  constructor(scene: GameScene, x: number, y: number) {
    super(scene, x, y, TEX.nullOutline, 0);
    this.body.setSize(CFG.body.width, CFG.body.height);
    this.body.setOffset(CFG.body.offsetX, CFG.body.offsetY);
    this.points = CFG.points;
    this.setAlpha(CFG.outlineAlpha);
    scene.groups.enemies.add(this);
  }

  override canHurt(): boolean {
    return this.alive && this.mode === 'solid';
  }

  override canBeStomped(): boolean {
    return this.alive && this.mode === 'solid';
  }

  protected tick(_time: number, delta: number): void {
    this.stateMs += delta;

    if (this.mode === 'outline') {
      this.setVelocityX(0);
      if (this.stateMs >= CFG.outlineMs) this.enter('flicker');
      return;
    }

    if (this.mode === 'flicker') {
      this.setVelocityX(0);
      const solidFlash = Math.floor(this.stateMs / CFG.flickerStepMs) % 2 === 1;
      this.setTexture(solidFlash ? TEX.nullSolid : TEX.nullOutline);
      this.setAlpha(solidFlash ? CFG.flickerMaxAlpha : CFG.flickerMinAlpha);
      if (this.stateMs >= CFG.flickerMs) this.enter('solid');
      return;
    }

    if (!this.dashStopped) this.updateDash();
    if (this.stateMs >= CFG.solidMs) this.enter('outline');
  }

  private enter(state: NullState): void {
    this.mode = state;
    this.stateMs = 0;

    if (state === 'outline') {
      this.setTexture(TEX.nullOutline);
      this.setAlpha(CFG.outlineAlpha);
      this.setVelocityX(0);
      this.dashStopped = true;
      return;
    }

    if (state === 'flicker') {
      this.setTexture(TEX.nullOutline);
      this.setAlpha(CFG.flickerMinAlpha);
      this.setVelocityX(0);
      this.dashStopped = true;
      return;
    }

    const scene = this.scene as GameScene;
    const player = scene.player;
    this.dashDir = player && player.x < this.x ? -1 : 1;
    this.setTexture(TEX.nullSolid);
    this.setAlpha(1);
    this.setFlipX(this.dashDir > 0);
    this.dashStopped = false;
    this.setVelocityX(this.dashDir * CFG.dashSpeed);
    playSfx(this.scene, 'null-dash');
  }

  private updateDash(): void {
    const blocked = this.dashDir < 0 ? this.body.blocked.left : this.body.blocked.right;
    const scene = this.scene as GameScene;
    const level = scene.level;
    const aheadX = this.x + this.dashDir * (this.body.halfWidth + 4);
    const ledge = level ? !level.isSolidAt(aheadX, this.body.bottom + 4) : false;

    if (blocked || ledge) {
      this.dashStopped = true;
      this.setVelocityX(0);
    } else {
      this.setVelocityX(this.dashDir * CFG.dashSpeed);
    }
  }
}
