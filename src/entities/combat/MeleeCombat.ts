import { TUNING } from '@/config/physics';
import { playSfx } from '@/core/audio';
import { Boss } from '@/entities/enemies/Boss';
import type { Enemy } from '@/entities/Enemy';
import type { Player } from '@/entities/Player';
import type { PlayerInput } from '@/systems/InputManager';
import type { GameScene } from '@/scenes/GameScene';
import {
  attackAnimKey,
  attackBox,
  chooseAttack,
  nextComboStep,
  rectsOverlap,
  type AttackKind,
} from '@/entities/combat/attack';

interface ActiveAttack {
  kind: AttackKind;
  facing: number;
  until: number;
  /** Enemies already hit by this swing, so one swing never multi-hits. */
  hit: Set<Enemy>;
}

/**
 * Melee / action-combat controller for the player.
 *
 * Input -> attack state lives here; hitboxes are resolved each frame against
 * the enemy group. Pure geometry and combo rules live in `attack.ts`.
 */
export class MeleeCombat {
  private active?: ActiveAttack;
  private readyAt = 0;
  private bufferUntil = -1;
  private bufferedUp = false;
  private bufferedDown = false;
  private comboStep = 0;
  private comboExpiresAt = 0;

  constructor(
    private readonly scene: GameScene,
    private readonly player: Player,
  ) {}

  get attacking(): boolean {
    return this.active !== undefined;
  }

  get activeKind(): AttackKind | undefined {
    return this.active?.kind;
  }

  /** Called from Player.update() with the frame's input snapshot. */
  handleInput(time: number, snap: PlayerInput): void {
    if (this.player.dead) {
      this.cancel();
      this.bufferUntil = -1;
      return;
    }
    if (snap.attackPressed) {
      this.bufferUntil = time + TUNING.comboBufferMs;
      this.bufferedUp = snap.up;
      this.bufferedDown = snap.down;
    }
    if (time > this.bufferUntil || time < this.readyAt) return;
    this.tryStart(time);
  }

  /** Resolve active hitboxes. Called from GameScene.update() after player.update(). */
  update(time: number): void {
    const attack = this.active;
    if (!attack) return;

    const player = this.player;
    if (
      player.dead ||
      player.isHurt(time) ||
      player.traversal?.climbing ||
      player.traversal?.grabbing
    ) {
      this.cancel();
      return;
    }
    if (time > attack.until) {
      this.active = undefined;
      return;
    }

    const box = attackBox(player.body, attack.facing, attack.kind);
    const enemies = this.scene.groups.enemies.getChildren() as Enemy[];
    for (const enemy of enemies) {
      if (!enemy.alive || attack.hit.has(enemy) || !enemy.canBeHit()) continue;
      const body = enemy.body;
      if (!body?.enable) continue;
      if (!rectsOverlap(box, body)) continue;

      const outcome = enemy.takeHit(TUNING.attackDamage, {
        fromX: player.x,
        dir: attack.facing,
      });
      if (outcome === 'none') continue;
      attack.hit.add(enemy);

      if (enemy instanceof Boss) {
        this.scene.onBossDamaged(enemy);
        playSfx(this.scene, 'attack-hit');
        if (attack.kind === 'down') this.pogo();
        continue;
      }

      this.scene.onMeleeHit(enemy, outcome);
      playSfx(this.scene, 'attack-hit');
      if (attack.kind === 'down') this.pogo();
    }
  }

  /** Cancel any active swing / buffered press (hurt, death, scene transitions). */
  cancel(): void {
    this.active = undefined;
    this.bufferUntil = -1;
  }

  /** Reset all combat state, e.g. on a fresh level. */
  reset(): void {
    this.cancel();
    this.readyAt = 0;
    this.comboStep = 0;
    this.comboExpiresAt = 0;
  }

  private tryStart(time: number): void {
    const player = this.player;
    if (player.isHurt(time)) {
      this.bufferUntil = -1;
      return;
    }
    const traversal = player.traversal;
    if (traversal?.grabbing || traversal?.climbing) return;

    const comboActive = time <= this.comboExpiresAt;
    const kind = chooseAttack({
      up: this.bufferedUp,
      down: this.bufferedDown,
      onGround: player.body.blocked.down,
      dashing: player.dashing,
      comboStep: this.comboStep,
      comboActive,
    });
    const facing = player.direction;

    if (kind === 'side1' || kind === 'side2' || kind === 'side3') {
      this.comboStep = nextComboStep(this.comboStep, comboActive);
      this.comboExpiresAt = time + TUNING.comboWindowMs;
    } else {
      this.comboStep = 0;
      this.comboExpiresAt = 0;
    }

    this.readyAt = time + TUNING.attackCooldownMs;
    this.bufferUntil = -1;
    this.active = {
      kind,
      facing,
      until: time + TUNING.attackDurationMs,
      hit: new Set(),
    };

    player.playAttackAnim(attackAnimKey(kind), time);
    if (kind === 'side1' || kind === 'side2' || kind === 'side3') {
      player.applyAttackLunge(facing);
    }
  }

  private pogo(): void {
    this.player.pogo();
    playSfx(this.scene, 'pogo');
  }
}
