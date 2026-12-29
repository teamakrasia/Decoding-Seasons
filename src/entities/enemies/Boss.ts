import Phaser from 'phaser';
import { BOSS_TUNING } from '@/config/boss';
import { TUNING } from '@/config/physics';
import { bus } from '@/core/EventBus';
import { BossProjectile } from '@/entities/BossProjectile';
import { Enemy } from '@/entities/Enemy';
import type { MovingPlatform } from '@/entities/MovingPlatform';
import type { Player } from '@/entities/Player';
import type { GameScene } from '@/scenes/GameScene';
import { playSfx } from '@/core/audio';

type BossMode = 'attack' | 'stunned';

export interface BossOptions {
  tint?: number;
  texture?: string;
}

interface JumpStep {
  x: number;
  left: number;
  right: number;
  top: number;
  /** Solid moving platforms must be approached from the side; one-ways don't. */
  solid: boolean;
}

interface Support {
  left: number;
  right: number;
  top: number;
}

/**
 * "The Error": chases the player across the arena floor and platform tiers,
 * throws null/NaN in an arc, then stuns itself for a short window. Only a
 * stomp during the stun deals damage. Each lost HP flips the arena season
 * (GameScene listens to `hp` after the stomp and schedules the phase drops).
 */
export class Boss extends Enemy {
  override readonly crowds = false;
  declare body: Phaser.Physics.Arcade.Body;

  readonly maxHp: number = BOSS_TUNING.hp;
  hp: number = BOSS_TUNING.hp;
  mode: BossMode = 'attack';

  private modeUntil = 0;
  private nextShotAt = 0;
  private dir = -1;
  private shotSide = 0;
  private nextJumpAt = 0;
  private timersStarted = false;
  private floorTopCache?: number;
  private clipUntil = 0;
  private leapTo?: number;
  private leapSpeed = 0;
  private airborne = false;

  constructor(scene: GameScene, x: number, y: number, options: BossOptions = {}) {
    const key = options.texture ?? 'foe-boss';
    super(scene, x, y, key, 0);
    this.points = 500;
    this.body.setSize(56, 56);
    this.body.setOffset(36, 36);
    this.body.setCollideWorldBounds(true);
    if (typeof options.tint === 'number') this.setTint(options.tint);
    scene.groups.enemies.add(this);
  }

  get vulnerable(): boolean {
    return this.mode === 'stunned' && this.alive;
  }

  /** Restart the attack window, e.g. after a story scene paused the fight. */
  resetTimers(): void {
    this.timersStarted = false;
  }

  /** Freeze the boss in place for a scripted phase-transition cinematic. */
  holdForCinematic(): void {
    this.setVelocity(0, 0);
    this.mode = 'attack';
    this.timersStarted = false;
    this.clipUntil = 0;
  }

  /** Play the final-phase rage loop while GameScene animates the transformation. */
  playFinalPhaseTransform(): void {
    this.holdForCinematic();
    this.play('foe-boss-rage', true);
  }

  private clip(name: string, lockMs = 0): void {
    this.play(`foe-boss-${name}`, lockMs === 0);
    if (lockMs > 0) this.clipUntil = this.scene.time.now + lockMs;
  }

  private animate(time: number): void {
    const grounded = this.body.blocked.down || this.body.touching.down;
    const landed = grounded && this.airborne;
    this.airborne = !grounded;
    if (time < this.clipUntil) return;
    if (this.mode === 'stunned') this.clip('stunned');
    else if (landed) this.clip('land', 260);
    else if (!grounded) this.clip(this.body.velocity.y < 0 ? 'rise' : 'fall');
    else if (this.nextShotAt - time < 250) this.clip('warn');
    else if (this.hp === 1) this.clip('rage');
    else this.clip(Math.abs(this.body.velocity.x) > 4 ? 'walk' : 'idle');
  }

  protected override tick(time: number, _delta: number): void {
    this.animate(time);
    if (!this.timersStarted) {
      // `scene.time.now` is 0 while the scene is still being created, so start
      // the opening attack window on the first real update tick.
      this.timersStarted = true;
      this.modeUntil = time + BOSS_TUNING.attackMs;
      this.nextShotAt = time + 650;
      this.nextJumpAt = time + 450;
    }

    if (this.mode === 'attack') {
      // Only stun on the ground, so the stomp window is always reachable.
      if (time >= this.modeUntil && (this.body.blocked.down || this.body.touching.down)) {
        this.mode = 'stunned';
        this.modeUntil = time + BOSS_TUNING.vulnerableMs;
        this.setVelocityX(0);
        return;
      }

      this.chase(time);

      if (time >= this.nextShotAt) {
        this.nextShotAt = time + BOSS_TUNING.shotIntervalMs;
        this.fire();
      }
    } else {
      this.setVelocityX(0);
      if (time >= this.modeUntil) {
        this.mode = 'attack';
        this.modeUntil = time + BOSS_TUNING.attackMs;
        this.nextShotAt = time + 350;
        this.nextJumpAt = time + 260;
      }
    }
  }

  /** Returns true when the stomp actually took one HP. */
  tryStomp(): boolean {
    if (!this.alive || this.mode !== 'stunned') return false;

    this.hp = Math.max(0, this.hp - 1);
    bus.emit('boss:hp', { hp: this.hp, max: this.maxHp, name: BOSS_TUNING.name });
    this.scene.cameras.main.shake(160, 0.01);
    this.scene.cameras.main.flash(90, 255, 255, 255);

    if (this.hp <= 0) {
      this.defeat();
    } else {
      this.mode = 'attack';
      this.modeUntil = this.scene.time.now + BOSS_TUNING.attackMs;
      this.nextShotAt = this.scene.time.now + 420;
      this.nextJumpAt = this.scene.time.now + 420;
      this.clip('hurt', 330);
    }
    return true;
  }

  /* ------------------------------------------------------------- chase AI */

  private chase(time: number): void {
    const scene = this.scene as GameScene;
    const player = scene.player;
    if (!player || player.dead) {
      this.setVelocityX(0);
      return;
    }

    const body = this.body;
    const grounded = body.blocked.down || body.touching.down;
    const speed = BOSS_TUNING.chaseSpeed;
    const playerAbove = body.top >= player.body.bottom + BOSS_TUNING.climbTriggerPx;
    const playerBelow = player.body.top >= body.bottom + BOSS_TUNING.climbTriggerPx;

    if (!grounded) {
      // A leap across a gap keeps its launch speed; otherwise keep steering.
      if (this.leapTo !== undefined) this.moveToward(this.leapTo, this.leapSpeed);
      else this.moveToward(player.x, speed);
      return;
    }
    if (time >= this.nextJumpAt - BOSS_TUNING.jumpCooldownMs + 100) this.leapTo = undefined;

    // If the player is below an elevated platform the boss is standing on,
    // walk off the nearest edge instead of hovering overhead forever.
    if (playerBelow) {
      const support = this.findSupport();
      if (support && support.top < this.floorTop() - 8) {
        this.moveToward(this.dropOffX(support, player.x), speed);
        return;
      }
    }

    if (playerAbove) {
      const step = this.pickStep(player);
      if (step) {
        const rise = body.bottom - step.top;
        const reachable = rise > 0 && rise <= this.maxStepRise();
        const inside =
          body.right > step.left + 2 && body.left < step.right - 2;

        if (!reachable) {
          this.moveToward(player.x, speed);
        } else if (step.solid && inside) {
          // Solid moving platforms cannot be jumped through from below; walk
          // clear of the footprint first, then hop onto the deck from the side.
          const center = (step.left + step.right) / 2;
          const edgeDir = body.center.x < center ? -1 : 1;
          const edgeX =
            edgeDir < 0
              ? step.left - body.halfWidth - BOSS_TUNING.platformClearancePx
              : step.right + body.halfWidth + BOSS_TUNING.platformClearancePx;
          this.moveToward(edgeX, speed);
          return;
        } else {
          const landing = this.landingX(step, player.x);
          // At the edge of a raised deck with the target across a gap: leap,
          // instead of walking off and falling to the floor.
          const support = this.findSupport();
          const atEdge =
            support !== undefined &&
            support.top < this.floorTop() - 8 &&
            (landing < this.x ? body.center.x - support.left < 24 : support.right - body.center.x < 24);
          if (atEdge && !step.solid && Math.abs(landing - this.x) <= BOSS_TUNING.maxLeapPx) {
            this.setVelocityX(0);
            if (time >= this.nextJumpAt) this.leap(landing, body.bottom - step.top, time);
            return;
          }
          this.moveToward(landing, speed);
          if (time >= this.nextJumpAt) {
            const canLaunch = step.solid
              ? Math.abs(body.right - step.left) <= 24 ||
                Math.abs(body.left - step.right) <= 24
              : Math.abs(this.x - landing) <= 20;
            if (canLaunch) {
              this.jumpToward(landing, time);
              return;
            }
          }
        }
      } else {
        this.moveToward(player.x, speed);
        if (time >= this.nextJumpAt && Math.abs(this.x - player.x) <= 140) {
          this.jumpToward(player.x, time);
          return;
        }
      }
    } else {
      this.moveToward(player.x, speed);
    }

    // A wall or platform side in the path gets a hop; the step logic above
    // handles deliberate platform climbs, this keeps ground pursuit moving.
    if (
      time >= this.nextJumpAt &&
      ((this.dir < 0 && body.blocked.left) || (this.dir > 0 && body.blocked.right))
    ) {
      this.jumpToward(player.x, time);
    }
  }

  private pickStep(player: Player): JumpStep | undefined {
    const scene = this.scene as GameScene;
    const body = this.body;
    const maxRise = this.maxStepRise();
    const steps: JumpStep[] = [];

    for (const child of scene.level.oneways.getChildren()) {
      const staticBody = (child as Phaser.GameObjects.Rectangle).body as
        | Phaser.Physics.Arcade.StaticBody
        | null;
      if (!staticBody?.enable) continue;
      addStep(
        steps,
        staticBody.left,
        staticBody.right,
        staticBody.top,
        false,
        body.bottom,
        maxRise,
      );
    }

    for (const child of scene.groups.platforms.getChildren()) {
      const platform = child as MovingPlatform;
      const platformBody = platform.body;
      if (!platformBody?.enable) continue;
      addStep(
        steps,
        platformBody.left,
        platformBody.right,
        platformBody.top,
        true,
        body.bottom,
        maxRise,
      );
    }

    let best: JumpStep | undefined;
    let bestScore = Number.POSITIVE_INFINITY;
    for (const step of steps) {
      const dx =
        player.x < step.left
          ? step.left - player.x
          : player.x > step.right
            ? player.x - step.right
            : 0;
      const heightGap = Math.abs(player.body.bottom - step.top);
      const travel = Math.abs(body.center.x - step.x) * 0.12;
      const score = dx * 2 + heightGap + travel;
      if (score < bestScore) {
        best = step;
        bestScore = score;
      }
    }
    return best;
  }

  private findSupport(): Support | undefined {
    const scene = this.scene as GameScene;
    const body = this.body;

    for (const child of scene.level.oneways.getChildren()) {
      const staticBody = (child as Phaser.GameObjects.Rectangle).body as
        | Phaser.Physics.Arcade.StaticBody
        | null;
      if (!staticBody?.enable) continue;
      const support = matchSupport(staticBody.left, staticBody.right, staticBody.top, body);
      if (support) return support;
    }

    for (const child of scene.groups.platforms.getChildren()) {
      const platform = child as MovingPlatform;
      const platformBody = platform.body;
      if (!platformBody?.enable) continue;
      const support = matchSupport(
        platformBody.left,
        platformBody.right,
        platformBody.top,
        body,
      );
      if (support) return support;
    }
    return undefined;
  }

  private dropOffX(support: Support, playerX: number): number {
    const body = this.body;
    const nearLeft = support.left - body.halfWidth - 12;
    const nearRight = support.right + body.halfWidth + 12;
    if (playerX < support.left) return nearLeft;
    if (playerX > support.right) return nearRight;
    return Math.abs(body.center.x - support.left) <=
      Math.abs(body.center.x - support.right)
      ? nearLeft
      : nearRight;
  }

  private landingX(step: JumpStep, playerX: number): number {
    const margin = Math.min(this.body.halfWidth + 2, (step.right - step.left) / 2 - 1);
    return Phaser.Math.Clamp(playerX, step.left + margin, step.right - margin);
  }

  private moveToward(targetX: number, speed: number): void {
    const dx = targetX - this.x;
    if (Math.abs(dx) < 4) {
      this.setVelocityX(0);
      return;
    }
    this.dir = dx < 0 ? -1 : 1;
    this.setVelocityX(this.dir * speed);
  }

  private jumpToward(targetX: number, time: number): void {
    const dx = targetX - this.x;
    if (Math.abs(dx) >= 4) this.setVelocityX(Math.sign(dx) * BOSS_TUNING.chaseSpeed);
    this.setVelocityY(-BOSS_TUNING.jumpVelocity);
    this.nextJumpAt = time + BOSS_TUNING.jumpCooldownMs;
  }

  private leap(targetX: number, rise: number, time: number): void {
    const v = BOSS_TUNING.jumpVelocity;
    const airtime = (v + Math.sqrt(Math.max(0, v * v - 2 * TUNING.gravity * rise))) / TUNING.gravity;
    this.leapTo = targetX;
    this.leapSpeed = Math.abs(targetX - this.x) / airtime;
    this.dir = targetX < this.x ? -1 : 1;
    this.setVelocity(this.dir * this.leapSpeed, -v);
    this.nextJumpAt = time + BOSS_TUNING.jumpCooldownMs;
  }

  private maxStepRise(): number {
    const jumpHeight =
      (BOSS_TUNING.jumpVelocity * BOSS_TUNING.jumpVelocity) / (2 * TUNING.gravity);
    return jumpHeight * BOSS_TUNING.jumpReachFactor;
  }

  private floorTop(): number {
    if (this.floorTopCache !== undefined) return this.floorTopCache;
    const scene = this.scene as GameScene;
    let top = 0;
    for (const child of scene.level.solids.getChildren()) {
      const staticBody = (child as Phaser.GameObjects.Rectangle).body as
        | Phaser.Physics.Arcade.StaticBody
        | null;
      if (staticBody?.enable) top = Math.max(top, staticBody.top);
    }
    this.floorTopCache = top;
    return top;
  }

  /* ------------------------------------------------------------ attacks */

  private fire(): void {
    const scene = this.scene as GameScene;
    const target = scene.player;
    if (!target || target.dead) return;
    playSfx(this.scene, 'boss-attack');

    this.shotSide += 1;
    const speed =
      BOSS_TUNING.projectileSpeed * (this.hp === 1 ? BOSS_TUNING.finalPhaseSpeedMul : 1);
    const shots = this.hp === 1 ? BOSS_TUNING.finalPhaseShots : BOSS_TUNING.shotsPerVolley;

    // Lead the player a little so standing still or running in a straight line
    // no longer dodges every volley.
    const dist = Phaser.Math.Distance.Between(this.x, this.y, target.x, target.y);
    const lead = Phaser.Math.Clamp(dist / speed, 0, 0.55);
    const aimX = target.x + target.body.velocity.x * lead * 0.55;
    const aimY = target.y + target.body.velocity.y * lead * 0.3;

    const baseAngle = Math.atan2(aimY - this.y, aimX - this.x);
    const spread = Phaser.Math.DegToRad(BOSS_TUNING.spreadDegrees);
    const reach = Math.max(120, Phaser.Math.Distance.Between(this.x, this.y, aimX, aimY));

    for (let i = 0; i < shots; i++) {
      const angle = baseAngle + (i - (shots - 1) / 2) * spread;
      const label: 'null' | 'NaN' = (this.shotSide + i) % 3 === 0 ? 'NaN' : 'null';

      new BossProjectile(
        scene,
        this.x + (i % 2 === 0 ? 22 : -22),
        this.y - 12,
        this.x + Math.cos(angle) * reach,
        this.y + Math.sin(angle) * reach,
        speed,
        BOSS_TUNING.projectileLift,
        label,
      );
    }

    this.clip('throw', 280);
  }

  private defeat(): void {
    if (!this.alive) return;
    this.alive = false;
    this.body.enable = false;

    const scene = this.scene as GameScene;
    playSfx(this.scene, 'boss-defeat');
    scene.glitchBurst(this.x, this.y);
    this.scene.cameras.main.shake(320, 0.018);

    // Keep the arena in the all-seasons weather long enough to read before the
    // exit opens; echo a couple of glitch bursts as the boss breaks apart.
    for (const delay of [420, 860, 1300, 1740]) {
      this.scene.time.delayedCall(delay, () => {
        scene.glitchBurst(
          this.x + Phaser.Math.Between(-36, 36),
          this.y + Phaser.Math.Between(-24, 24),
        );
      });
    }

    this.play('foe-boss-death');
    this.scene.time.delayedCall(BOSS_TUNING.defeatMs, () => {
      scene.onBossDefeated();
      this.destroy();
    });
  }
}

function addStep(
  steps: JumpStep[],
  left: number,
  right: number,
  top: number,
  solid: boolean,
  currentBottom: number,
  maxRise: number,
): void {
  const rise = currentBottom - top;
  if (rise < 20 || rise > maxRise) return;
  steps.push({ x: (left + right) / 2, left, right, top, solid });
}

function matchSupport(
  left: number,
  right: number,
  top: number,
  body: Phaser.Physics.Arcade.Body,
): Support | undefined {
  if (Math.abs(body.bottom - top) > 6) return undefined;
  if (body.right <= left + 4 || body.left >= right - 4) return undefined;
  return { left, right, top };
}
