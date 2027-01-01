import { attachShadows } from '@/core/graphics';
import { applyPostFx } from '@/core/postfx';
import Phaser from 'phaser';
import { overlayCutscene } from '@/scenes/CutsceneScene';
import { BOSS_TAUNTS, type CutsceneId } from '@/content/cutscenes';
import { BOSS_TUNING } from '@/config/boss';
import { bossPhaseForSeason } from '@/config/bossBackdrop';
import type { BossWeatherPhase } from '@/config/bossBackdrop';
import { DEPTH, GAME, SCENES } from '@/config/game';
import { HARDCORE } from '@/config/hardcore';
import { TUNING } from '@/config/physics';
import { POWERUP_TUNING } from '@/config/powerups';
import { SEASON_LABEL } from '@/config/seasons';
import { resolveTheme } from '@/config/theme';
import { Ambience } from '@/core/ambience';
import { createBackground } from '@/core/background';
import { BossBackdrop } from '@/core/bossBackdrop';
import { bus } from '@/core/EventBus';
import { TEX } from '@/core/textures';
import { createPlayer } from '@/content/player';
import {
  MUSIC,
  MUSIC_VOLUME,
  musicForLevel,
  musicVolumeForLevel,
  playMusic,
  playSfx,
  unlockAudio,
  type SfxKey,
} from '@/core/audio';
import type { Coin } from '@/entities/Coin';
import type { Enemy } from '@/entities/Enemy';
import { Boss } from '@/entities/enemies/Boss';
import { ENEMY_SPACING } from '@/config/enemies';
import { crowdSides } from '@/utils/crowd';
import { findBossSafeSpot } from '@/utils/bossArena';
import type { Goal } from '@/entities/Goal';
import type { MovingPlatform } from '@/entities/MovingPlatform';
import type { Npc } from '@/entities/Npc';
import type { Player } from '@/entities/Player';
import { BossProjectile } from '@/entities/BossProjectile';
import type { PowerUp } from '@/entities/PowerUp';
import type { Puddle } from '@/entities/Puddle';
import { Projectile } from '@/entities/Projectile';
import { SeasonPickup } from '@/entities/SeasonPickup';
import type { Spring } from '@/entities/Spring';
import { hardcore } from '@/systems/Hardcore';
import { createRunSeed, getLevel, isBossLevel, nextSelectableLevel, resolveRunLevel } from '@/levels/worlds';
import { gameState } from '@/systems/GameState';
import { bindKeyOnce, input } from '@/systems/InputManager';
import { LevelManager } from '@/systems/LevelManager';
import { save } from '@/systems/SaveManager';
import { BossDrops } from '@/systems/BossDrops';
import { SeasonSystem } from '@/systems/SeasonSystem';
import { TuningPanel } from '@/ui/TuningPanel';
import type { LevelDef, PowerUpKind, RunResult } from '@/types';

export interface WorldGroups {
  coins: Phaser.Physics.Arcade.Group;
  enemies: Phaser.Physics.Arcade.Group;
  npcs: Phaser.Physics.Arcade.StaticGroup;
  springs: Phaser.Physics.Arcade.StaticGroup;
  hazards: Phaser.Physics.Arcade.StaticGroup;
  platforms: Phaser.Physics.Arcade.Group;
  powerups: Phaser.Physics.Arcade.Group;
  projectiles: Phaser.Physics.Arcade.Group;
  puddles: Phaser.Physics.Arcade.Group;
}

interface GameSceneData {
  levelId?: string;
  seed?: number;
  /** Skip the level-tip overlay (used when restarting after death/retry). */
  skipHint?: boolean;
}

/**
 * The level scene: builds the world, owns the player, and resolves every
 * interaction (collect, stomp, hurt, bounce, finish).
 *
 * Deliberately flat — you can read it top to bottom. Systems live in
 * `src/systems` so this file stays about *rules*, not plumbing.
 */
export class GameScene extends Phaser.Scene {
  groups!: WorldGroups;
  level!: LevelManager;
  player!: Player;
  levelDef!: LevelDef;
  seasonSystem!: SeasonSystem;
  /** Painted boss arena backdrop (boss levels only; absent if its art failed to load). */
  bossBackdrop?: BossBackdrop;
  runSeed = 0;

  private finished = false;
  private dying = false;
  private tuning?: TuningPanel;
  private boss?: Boss;
  private storyActive = false;
  private afterStory?: () => void;
  private bossPhaseActive = false;
  private bossPhaseDialogueStarted = false;
  private bossPhaseTriggered = false;
  private bossDrops?: BossDrops;
  private shieldCharges = 0;
  private shieldRing?: Phaser.GameObjects.Arc;
  private activePowerUps = new Map<PowerUpKind, number>();
  private nextPowerupEmitAt = 0;
  private ambience?: Ambience;
  private background: Phaser.GameObjects.GameObject[] = [];
  /** Debounce timer for the heavy viewport rebuild triggered on resize. */
  private resizeTimer = 0;

  constructor() {
    super(SCENES.GAME);
  }

  create(data: GameSceneData): void {
    const levelId = data.levelId ?? gameState.currentLevelId;
    this.runSeed = data.seed ?? gameState.runSeed ?? createRunSeed();
    gameState.runSeed = this.runSeed;
    const def = resolveRunLevel(levelId, this.runSeed) ?? getLevel(levelId);
    if (!def) {
      this.scene.start(SCENES.LEVEL_SELECT);
      return;
    }

    this.levelDef = def;
    this.finished = false;
    this.dying = false;
    this.bossPhaseActive = false;
    this.bossPhaseDialogueStarted = false;
    this.bossPhaseTriggered = false;
    this.shieldCharges = 0;
    this.shieldRing = undefined;
    this.activePowerUps.clear();
    this.bossBackdrop = undefined;
    this.bossDrops = undefined;
    // Do not unconditionally reset per-level state here - callers
    // (LevelSelect, Result.startNext/retry, Title.startNewGame, Pause.restart)
    // already call startRun/startLevel. On death restart (scene.restart) we
    // must keep levelCoins and collected IDs so collected coins stay collected.
    input.clearTransient();

    this.physics.world.gravity.y = TUNING.gravity;

    const theme = resolveTheme(def.theme);

    this.groups = {
      coins: this.physics.add.group({ allowGravity: false }),
      enemies: this.physics.add.group(),
      npcs: this.physics.add.staticGroup(),
      springs: this.physics.add.staticGroup(),
      hazards: this.physics.add.staticGroup(),
      platforms: this.physics.add.group({ allowGravity: false }),
      powerups: this.physics.add.group({ allowGravity: false }),
      projectiles: this.physics.add.group({ allowGravity: true }),
      puddles: this.physics.add.group({ allowGravity: false }),
    };

    this.level = new LevelManager(this, def);
    this.level.build();

    const spawn = this.level.tileToWorld(def.playerStart.x, def.playerStart.y);
    this.player = createPlayer(this, spawn.x, spawn.y);

    // Camera first: the ambient overlays and screen-space effects below need
    // the final zoom in order to fill the viewport correctly.
    this.setupCamera();
    applyPostFx(this);
    attachShadows(this, () => [this.player, ...this.groups.enemies.getChildren()], this.level.solids);
    // Boss arenas use the painted Boss section backdrop ("The Error") when its
    // art loaded; any other level keeps the painted/procedural backdrop.
    if (isBossLevel(def)) {
      this.bossBackdrop = BossBackdrop.create(
        this,
        bossPhaseForSeason(def.season),
        this.level.goal,
      );
    }
    if (this.bossBackdrop) {
      this.background = [];
    } else {
      this.background = createBackground(this, theme, (def.map[0]?.length ?? 0) * GAME.TILE_SIZE);
    }
    this.ambience = new Ambience(this, theme);

    this.boss = this.groups.enemies
      .getChildren()
      .find((child): child is Boss => child instanceof Boss);

    const musicKey = musicForLevel(def);
    const musicVolume = musicVolumeForLevel(musicKey);
    playMusic(this, musicKey, musicVolume);
    this.input.once('pointerdown', () => {
      unlockAudio(this);
      playMusic(this, musicKey, musicVolume);
    });
    this.input.keyboard?.once('keydown', () => {
      unlockAudio(this);
      playMusic(this, musicKey, musicVolume);
    });

    this.seasonSystem = new SeasonSystem(
      this,
      def.season ?? 'spring',
      isBossLevel(def) ? BOSS_TUNING.weatherHaste : undefined,
    );
    if (this.boss) {
      this.bossDrops = new BossDrops(this, this.boss, bossPhaseForSeason(def.season));
    }

    this.setupCollisions();

    this.scale.on(Phaser.Scale.Events.RESIZE, this.handleResize, this);

    // HUD is a parallel scene so it never scrolls or fades with the camera.
    this.scene.launch(SCENES.HUD, { levelId: def.id });
    this.scene.bringToTop(SCENES.HUD);

    const hint = !data.skipHint && !hardcore.active ? def.hint : undefined;
    bus.emit('level:started', {
      levelId: def.id,
      name: def.name,
      hint,
      lives: gameState.lives,
      coins: gameState.coins,
      score: gameState.score,
    });

    const showHint = (): void => {
      if (hint) this.scene.launch(SCENES.HINT, { levelId: def.id, levelName: def.name, hint });
    };
    // The boss intro comes first; the hint follows it so one key press cannot close both.
    this.afterStory = undefined;
    if (!this.boss || data.skipHint || save.hasSeen('boss-intro')) showHint();
    else this.afterStory = showHint;

    if (this.boss) {
      const boss = this.boss;
      this.time.delayedCall(120, () => {
        if (this.scene.isActive() && boss.active) {
          bus.emit('boss:hp', { hp: boss.hp, max: boss.maxHp, name: BOSS_TUNING.name });
        }
      });
    }

    this.bindKeys();

    this.storyActive = false;
    if (this.boss && !data.skipHint) this.story('boss-intro');

    this.events.once('shutdown', () => {
      this.scale.off(Phaser.Scale.Events.RESIZE, this.handleResize, this);
      window.clearTimeout(this.resizeTimer);
      this.resizeTimer = 0;
      this.scene.stop(SCENES.HUD);
      this.scene.stop(SCENES.HINT);
      this.tuning?.destroy();
      this.tuning = undefined;
      this.shieldRing?.destroy();
      this.ambience?.destroy();
      this.ambience = undefined;
      this.bossDrops?.stopAndClear();
      this.bossDrops = undefined;
      this.bossBackdrop?.destroy();
      this.bossBackdrop = undefined;
    });
  }

  override update(time: number, delta: number): void {
    if (!this.level || !this.player) return;

    // Live-tunable gravity.
    this.physics.world.gravity.y = TUNING.gravity;

    if (this.bossPhaseActive) {
      // The dialogue overlay re-enables input when it closes; wait for that
      // before handing control back to the fight.
      if (this.bossPhaseDialogueStarted && this.input.enabled) this.finishBossPhase();
      return;
    }

    if (this.storyActive) {
      // overlayCutscene re-enables input when its last scene closes.
      if (this.input.enabled) {
        this.storyActive = false;
        this.physics.resume();
        this.tweens.resumeAll();
        this.boss?.resetTimers();
        this.afterStory?.();
        this.afterStory = undefined;
      }
      return;
    }
    // A level tip is open: nothing moves, shoots or drains.
    if (this.finished || this.dying || this.physics.world.isPaused) return;

    this.seasonSystem.update(time, delta);

    // Feed weather and powerups into the controller before it runs.
    this.player.speedMultiplier = this.seasonSystem.speedMul;
    this.player.slippery = this.seasonSystem.slippery;
    this.player.windForce = this.seasonSystem.windForce;
    const doubleJump = this.hasPowerUp('doublejump', time);
    this.player.maxAirJumps = doubleJump ? POWERUP_TUNING.doublejump.airJumps : 0;
    if (!doubleJump) this.player.airJumps = 0;

    this.player.update(time, delta);
    this.spaceEnemies();
    this.carryRiders(delta);
    this.updatePowerUps(time);
    this.bossDrops?.update(time);

    if (this.seasonSystem.consumeFailure()) this.handleSeasonFailure();

    if (this.player.y > this.level.heightPx + 120) this.killPlayer();
  }

  /** Tell each ground enemy where its neighbours are; it steers on its next tick. */
  private spaceEnemies(): void {
    const ground = (this.groups.enemies.getChildren() as Enemy[]).filter((e) => e.alive && e.crowds);
    const sides = crowdSides(
      ground.map((e) => e.body.center),
      ENEMY_SPACING.x,
      ENEMY_SPACING.y,
    );
    ground.forEach((enemy, i) => (enemy.crowd = sides[i] ?? 0));
  }

  /* ------------------------------------------------------------- setup */

  private setupCamera(): void {
    const cam = this.cameras.main;
    cam.setZoom(this.viewZoom());
    cam.setBounds(0, 0, this.level.widthPx, Math.max(this.level.heightPx, GAME.HEIGHT));
    cam.startFollow(this.player, true, 0.16, 0.16);
    cam.setDeadzone(150, 90);
    cam.centerOn(this.player.x, this.player.y);
    cam.fadeIn(220, 0, 0, 0);
  }

  /**
   * Keep the vertical slice of the world at the original 960x540 design size.
   * The old FIT scale mode letterboxed; RESIZE alone showed 60 tiles across at
   * 1080p and made every level look zoomed out. Zooming the camera restores the
   * intended tile size while still filling the whole viewport.
   */
  private viewZoom(): number {
    return Phaser.Math.Clamp(this.scale.height / GAME.HEIGHT, 0.75, 4);
  }

  private handleResize = (): void => {
    if (!this.scene.isActive() || !this.level || !this.player) return;
    const cam = this.cameras.main;
    cam.setZoom(this.viewZoom());
    cam.setBounds(0, 0, this.level.widthPx, Math.max(this.level.heightPx, GAME.HEIGHT));

    // Debounce the heavy screen-space rebuild: mobile address-bar show/hide
    // fires resize constantly, and destroying/recreating art every frame
    // stutters low-end devices. Only rebuild once the viewport settles.
    window.clearTimeout(this.resizeTimer);
    this.resizeTimer = window.setTimeout(() => {
      this.resizeTimer = 0;
      if (!this.scene.isActive()) return;

      // Screen-space art is sized from the viewport, so rebuild it for the new
      // aspect ratio instead of stretching stale rectangles.
      if (this.bossBackdrop) {
        this.bossBackdrop.relayout();
      } else {
        for (const object of this.background) object.destroy();
        this.background = createBackground(
          this,
          resolveTheme(this.levelDef.theme),
          this.level.widthPx,
        );
      }
      this.ambience?.destroy();
      this.ambience = new Ambience(this, resolveTheme(this.levelDef.theme));
      this.seasonSystem?.relayout();
    }, 120);
  };

  private setupCollisions(): void {
    this.physics.add.collider(this.player, this.level.solids);
    this.physics.add.collider(this.player, this.level.oneways);
    this.physics.add.collider(this.player, this.groups.platforms);

    this.physics.add.collider(this.groups.enemies, this.level.solids);
    this.physics.add.collider(this.groups.enemies, this.level.oneways);
    this.physics.add.collider(this.groups.enemies, this.groups.platforms);

    this.physics.add.overlap(this.player, this.groups.coins, (_p, object) => {
      this.handleCoin(object as Coin);
    });

    this.physics.add.overlap(this.player, this.groups.enemies, (_p, object) => {
      this.handleEnemy(object as Enemy);
    });

    this.physics.add.overlap(this.player, this.groups.hazards, () => {
      this.damagePlayer(this.player.x, true);
    });

    this.physics.add.overlap(this.player, this.groups.springs, (_p, object) => {
      this.handleSpring(object as Spring);
    });

    this.physics.add.overlap(this.player, this.groups.projectiles, (_p, object) => {
      this.handleProjectile(object as Projectile | BossProjectile);
    });

    this.physics.add.overlap(this.player, this.groups.puddles, (_p, object) => {
      this.handlePuddle(object as Puddle);
    });

    this.physics.add.collider(this.groups.projectiles, this.level.solids, (object) => {
      const projectile = object as Projectile | BossProjectile;
      if (projectile instanceof BossProjectile) projectile.poof();
      else projectile.destroy();
    });
    this.physics.add.collider(this.groups.projectiles, this.level.oneways, (object) => {
      const projectile = object as Projectile | BossProjectile;
      if (projectile instanceof BossProjectile) projectile.poof();
      else projectile.destroy();
    });

    this.physics.add.overlap(this.player, this.groups.npcs, (_p, object) => {
      (object as Npc).talk(this.time.now);
    });

    this.physics.add.overlap(this.player, this.groups.powerups, (_p, object) => {
      this.handlePowerUp(object as PowerUp);
    });

    if (this.level.goal) {
      this.physics.add.overlap(this.player, this.level.goal, () => {
        this.completeLevel();
      });
    }
  }

  private bindKeys(): void {
    bindKeyOnce(this.input.keyboard, 'ESC', () => this.pauseGame());
    bindKeyOnce(this.input.keyboard, 'P', () => this.pauseGame());
    bindKeyOnce(this.input.keyboard, 'R', () => {
      if (this.finished || this.dying || this.bossPhaseActive) return;
      if (this.scene.isActive(SCENES.PAUSE) || this.scene.isActive(SCENES.HINT)) return;
      this.scene.restart({ levelId: this.levelDef.id, seed: this.runSeed, skipHint: true });
    });
    bindKeyOnce(this.input.keyboard, 'H', () => {
      if (hardcore.active || !this.levelDef.hint || this.finished || this.bossPhaseActive) return;
      if (this.scene.isActive(SCENES.HINT) || this.scene.isActive(SCENES.PAUSE)) return;
      this.scene.launch(SCENES.HINT, {
        levelId: this.levelDef.id,
        levelName: this.levelDef.name,
        hint: this.levelDef.hint,
      });
    });
    bindKeyOnce(this.input.keyboard, 'BACKTICK', () => {
      if (!this.tuning) this.tuning = new TuningPanel(this);
      this.tuning.toggle();
    });
    bindKeyOnce(this.input.keyboard, 'F9', () => this.cheatFinishLevel());
  }

  /* ------------------------------------------------------- interaction */

  private handleCoin(coin: Coin): void {
    if (!coin.collect()) return;

    // Mark this coin as collected so it does not reappear after death.
    if (coin.id) gameState.markCollected(coin.id);

    let sfx: SfxKey = 'pickup';
    if (coin instanceof SeasonPickup) {
      if (coin.drink === 'bottle') {
        this.seasonSystem.drinkBottle();
        gameState.addScore(15);
        this.toast('Water restored +50%');
        sfx = 'drink-water';
      } else {
        this.seasonSystem.drinkCoffee(this.time.now);
        gameState.addScore(15);
        this.toast('Coffee! Speed burst.');
        sfx = 'drink-coffee';
      }
    }

    gameState.addCoin();
    playSfx(this, sfx);
    this.burst(coin.x, coin.y, 0xffd166, 6);
  }

  private handleEnemy(enemy: Enemy): void {
    if (!enemy.alive || this.bossPhaseActive) return;

    const canHurt = enemy.canHurt();
    const canStomp = enemy.canBeStomped();
    if (!canHurt && !canStomp) return;

    const player = this.player;
    const stomping =
      canStomp && player.body.velocity.y > 40 && player.body.bottom <= enemy.body.top + 18;

    if (enemy instanceof Boss) {
      const boss = enemy;
      if (stomping && boss.tryStomp()) {
        player.bounce();
        gameState.addScore(150);
        this.burst(enemy.x, enemy.y, 0x9a6cff, 10);
        // Non-lethal hits map 5 HP -> 1 HP onto the five phases. The killing
        // blow leaves the final mixed weather running through the defeat tween
        // and plays `boss-defeat` from Boss.defeat().
        if (boss.hp > 0) {
          playSfx(this, 'boss-hit');
          const phase = BOSS_TUNING.phases[boss.maxHp - boss.hp - 1];
          if (boss.hp === 1 && !this.bossPhaseTriggered) {
            this.bossPhaseTriggered = true;
            if (phase) this.beginBossFinalPhase(boss, phase);
          } else if (phase) {
            this.flipBossWeather(phase);
          }
        }
        return;
      }
      if (stomping) {
        // Stomping an attacking boss is a hit, not damage.
        this.damagePlayer(enemy.x, false);
        return;
      }
      this.damagePlayer(enemy.x, false);
      return;
    }

    if (stomping) {
      enemy.kill();
      player.bounce();
      gameState.addScore(enemy.points);
      this.burst(enemy.x, enemy.y, 0x9a6cff, 8);
      this.cameras.main.shake(70, 0.0035);
      playSfx(this, 'stomp');
      return;
    }

    if (!canHurt) return;
    this.damagePlayer(enemy.x, false);
  }

  private handlePuddle(puddle: Puddle): void {
    if (!puddle.active || !puddle.harmful) return;
    this.damagePlayer(puddle.x, false);
  }

  private handleSpring(spring: Spring): void {
    const player = this.player;
    // Only launch when not already travelling upward: avoids re-triggering.
    if (player.body.velocity.y < -50 || !spring.canTrigger()) return;
    spring.trigger();
    player.springBounce();
    this.burst(spring.x, spring.y - 8, 0xff8ba5, 6);
  }

  private handlePowerUp(powerup: PowerUp): void {
    if (!powerup.collect()) return;
    const kind = powerup.kind;
    const now = this.time.now;

    if (kind === 'shield') {
      this.shieldCharges = POWERUP_TUNING.shield.charges;
      this.showShield();
    } else if (kind === 'health') {
      gameState.gainLife(POWERUP_TUNING.health.lives);
    } else if (kind === 'pepper') {
      this.activePowerUps.set(kind, now + POWERUP_TUNING.pepper.durationMs);
      this.seasonSystem.setImmune(now + POWERUP_TUNING.pepper.durationMs);
    } else if (kind === 'doublejump') {
      this.activePowerUps.set(kind, now + POWERUP_TUNING.doublejump.durationMs);
      this.player.maxAirJumps = POWERUP_TUNING.doublejump.airJumps;
      this.player.airJumps = POWERUP_TUNING.doublejump.airJumps;
    } else if (kind === 'magnet') {
      this.activePowerUps.set(kind, now + POWERUP_TUNING.magnet.durationMs);
    }

    gameState.addScore(40);
    playSfx(this, 'powerup');
    this.burst(powerup.x, powerup.y, 0x7ef2d0, 10);
    this.cameras.main.flash(80, 255, 255, 255);
    this.toast(`${kind.toUpperCase()} acquired`);
    this.emitPowerUps(now);
  }

  private handleProjectile(projectile: Projectile | BossProjectile): void {
    if (!projectile.active) return;
    const isBoss = projectile instanceof BossProjectile;
    if (isBoss) projectile.poof();
    else projectile.destroy();

    // Route every projectile through damagePlayer() so shields and invulnerability
    // frames behave identically for enemies, hazards, puddles, and projectiles.
    this.damagePlayer(projectile.x, false);
  }

  private damagePlayer(fromX: number, lethalWithoutShield: boolean): void {
    if (this.bossPhaseActive || this.dying || this.finished) return;
    const now = this.time.now;
    if (this.player.isInvulnerable(now)) return;

    if (this.shieldCharges > 0) {
      this.consumeShield();
      this.player.hurt(fromX, now);
      return;
    }

    if (lethalWithoutShield) {
      this.killPlayer();
      return;
    }

    if (!this.player.hurt(fromX, now)) return;
    playSfx(this, 'hurt');
    this.burst(this.player.x, this.player.y, 0xff6b6b, 5);
    if (!gameState.loseLife()) this.gameOver();
  }

  private handleSeasonFailure(): void {
    this.cameras.main.shake(180, 0.008);
    this.cameras.main.flash(120, 255, 160, 90);
    playSfx(this, 'hurt');
    const alive = gameState.loseLife();
    if (alive) {
      this.toast(`${SEASON_LABEL[this.seasonSystem.season]} meter emptied — one life lost.`);
      gameState.addScore(-25);
    } else {
      this.gameOver();
    }
  }

  /** Apply the weather phase triggered by a boss hit (a season, or all five). */
  private flipBossWeather(phase: BossWeatherPhase): void {
    if (phase === 'mixed') {
      this.seasonSystem.setMixed();
      this.bossBackdrop?.setPhase('mixed');
      this.toast('THE ERROR broke all five seasons loose!');
    } else {
      this.seasonSystem.set(phase);
      this.bossBackdrop?.setPhase(phase);
      // Summer has no taunt, so it keeps the plain announcement.
      this.toast(
        phase === 'summer'
          ? `THE ERROR corrupted the weather: ${SEASON_LABEL[phase]}`
          : `THE ERROR: “${BOSS_TAUNTS[phase]}”`,
      );
    }
    this.bossDrops?.onWeatherPhase(phase, this.time.now);
    playSfx(this, 'boss-phase');
    gameState.addScore(100);
  }

  /* ------------------------------------------------------------- state */

  private killPlayer(): void {
    if (this.dying || this.finished) return;
    this.dying = true;

    this.player.kill();
    playSfx(this, 'hurt');
    const alive = gameState.loseLife();
    this.cameras.main.shake(140, 0.009);

    this.time.delayedCall(780, () => {
      if (alive) this.scene.restart({ levelId: this.levelDef.id, seed: this.runSeed, skipHint: true });
      else this.gameOver();
    });
  }

  private gameOver(): void {
    if (this.finished) return;
    playSfx(this, 'defeat');
    this.time.delayedCall(120, () => this.finishRun('gameover'));
  }

  private completeLevel(): void {
    if (this.finished || this.dying) return;
    this.finished = true;

    this.player.body.setVelocity(0, 0);
    this.player.body.enable = false;

    save.recordBest(this.levelDef.id, {
      coins: gameState.levelCoins,
      score: gameState.score,
    });

    const next = nextSelectableLevel(this.levelDef.id);
    if (next) save.unlock(next.id);
    if (this.levelDef.id === HARDCORE.unlockLevel) hardcore.unlock();

    bus.emit('level:complete', {
      levelId: this.levelDef.id,
      coins: gameState.levelCoins,
      score: gameState.score,
      lives: gameState.lives,
    });

    playSfx(this, 'goal');
    playSfx(this, 'level-clear');
    this.burst(this.player.x, this.player.y - 24, 0x7ef2d0, 18);
    this.cameras.main.flash(180, 255, 255, 255);

    this.time.delayedCall(550, () => this.finishRun('complete'));
  }

  private finishRun(outcome: RunResult['outcome']): void {
    if (this.finished && outcome === 'gameover') return;
    this.finished = true;

    const result: RunResult = {
      outcome,
      levelId: this.levelDef.id,
      coins: gameState.coins,
      score: gameState.score,
      lives: outcome === 'gameover' ? 0 : gameState.lives,
    };

    this.scene.stop(SCENES.HUD);
    this.scene.start(SCENES.RESULT, result);
  }

  pauseForOverlay(): void {
    if (this.finished || this.dying) return;
    this.physics.world.pause();
    this.time.paused = true;
    this.tweens.pauseAll();
  }

  resumeFromOverlay(): void {
    if (this.finished || this.dying || this.scene.isPaused()) return;
    this.physics.world.resume();
    this.time.paused = false;
    this.tweens.resumeAll();
    this.boss?.resetTimers();
    input.clearTransient();
  }

  private cheatFinishLevel(): void {
    if (this.finished || this.dying || this.storyActive || this.bossPhaseActive) return;
    if (this.scene.isActive(SCENES.PAUSE) || this.scene.isActive(SCENES.HINT)) return;
    if (this.scene.isActive(SCENES.CUTSCENE)) return;
    this.toast('CHEAT: level cleared');
    this.completeLevel();
  }

  private pauseGame(): void {
    if (this.finished || this.dying || this.bossPhaseActive) return;
    if (this.scene.isActive(SCENES.PAUSE) || this.scene.isActive(SCENES.HINT)) return;
    playSfx(this, 'pause');
    this.scene.pause();
    this.scene.launch(SCENES.PAUSE, { levelId: this.levelDef.id });
  }

  /* --------------------------------------------------------- powerups */

  private hasPowerUp(kind: PowerUpKind, now: number): boolean {
    const until = this.activePowerUps.get(kind);
    return until !== undefined && until > now;
  }

  private updatePowerUps(time: number): void {
    for (const [kind, until] of [...this.activePowerUps]) {
      if (until <= time) this.activePowerUps.delete(kind);
    }

    if (this.hasPowerUp('pepper', time)) {
      this.player.setTint(0xff7a6e);
    } else if (!this.player.isInvulnerable(time)) {
      this.player.clearTint();
    }

    const magnetOn = this.hasPowerUp('magnet', time);
    const magnetRadius = POWERUP_TUNING.magnet.radius;
    for (const child of this.groups.coins.getChildren()) {
      const coin = child as Coin;
      if (!coin.active || !coin.body?.enable) continue;
      if (magnetOn) {
        const distance = Phaser.Math.Distance.Between(this.player.x, this.player.y, coin.x, coin.y);
        if (distance <= magnetRadius) {
          // Stop the vertical bobbing tween so it never fights the magnetic pull.
          this.tweens.killTweensOf(coin);
          this.physics.moveToObject(coin, this.player, POWERUP_TUNING.magnet.pullSpeed);
          continue;
        }
      }
      // Smoothly bleed off leftover velocity so coins never fly away in a straight line.
      if (coin.body.velocity.x !== 0 || coin.body.velocity.y !== 0) {
        coin.body.velocity.x *= 0.84;
        coin.body.velocity.y *= 0.84;
        if (Math.hypot(coin.body.velocity.x, coin.body.velocity.y) < 6) {
          coin.body.setVelocity(0, 0);
        }
      }
    }

    this.syncShieldRing();

    if (this.shieldCharges === 0 && this.shieldRing) {
      this.shieldRing.destroy();
      this.shieldRing = undefined;
    }

    if (time >= this.nextPowerupEmitAt) {
      this.nextPowerupEmitAt = time + 200;
      this.emitPowerUps(time);
    }
  }

  private emitPowerUps(now: number): void {
    const active = [...this.activePowerUps].map(([kind, until]) => ({
      kind,
      remainingMs: Math.max(0, until - now),
    }));
    bus.emit('powerup:changed', { active });
  }

  private showShield(): void {
    this.shieldRing?.destroy();
    this.shieldRing = this.add
      .circle(this.player.x, this.player.y, 23, 0x5aa9f2, 0.14)
      .setStrokeStyle(2, 0x9fd8ff, 0.9)
      .setDepth(DEPTH.player + 1);
  }

  /** Keep the shield visual centred on the player, including scripted hops. */
  private syncShieldRing(): void {
    if (this.shieldRing) this.shieldRing.setPosition(this.player.x, this.player.y);
  }

  private consumeShield(): void {
    this.shieldCharges = Math.max(0, this.shieldCharges - 1);
    if (this.shieldCharges > 0) {
      playSfx(this, 'shield-block');
      this.cameras.main.flash(70, 150, 210, 255);
      return;
    }
    const ring = this.shieldRing;
    this.shieldRing = undefined;
    if (ring) {
      this.tweens.add({
        targets: ring,
        scale: 2,
        alpha: 0,
        duration: 220,
        onComplete: () => ring.destroy(),
      });
    }
    playSfx(this, 'shield-break');
    this.cameras.main.flash(90, 120, 200, 255);
    this.toast('Shield broke — that hit was absorbed.');
  }

  /* -------------------------------------------------------------- boss */

  /**
   * Final-phase transition: freeze the fight, flip Patch to a safe floor
   * spot, play the boss transformation, then run the last-HP dialogue (if
   * unseen) before handing the fight back with a short grace window.
   */
  private beginBossFinalPhase(boss: Boss, phase: BossWeatherPhase): void {
    if (this.bossPhaseActive || this.finished || this.dying) return;

    const ARC_MS = 520;
    const PEAK_MS = 620;
    const TRANSFORM_MS = 980;

    this.bossPhaseActive = true;
    this.bossPhaseDialogueStarted = false;
    input.clearTransient();

    // Freeze everything before moving the player so no overlap can deal damage
    // or interrupt the scripted sequence.
    this.physics.pause();
    this.syncShieldRing();
    boss.playFinalPhaseTransform();

    // Clear any thrown nulls/NaNs still in flight so they cannot hit on resume.
    for (const child of [...this.groups.projectiles.getChildren()]) {
      const projectile = child as BossProjectile;
      if (projectile instanceof BossProjectile) projectile.poof();
    }

    const tile = this.level.tileSize;
    const safe = findBossSafeSpot(this.levelDef, boss.x) ?? {
      x: Phaser.Math.Clamp(this.player.x, tile * 3, this.level.widthPx - tile * 3),
      floorY: this.level.heightPx - tile,
    };
    const player = this.player;
    const startX = player.x;
    const startY = player.y;
    // Player sprite center sits above the body bottom; compute that offset from
    // the body spec (not the live body, which can lag the sprite mid-overlap)
    // so the landing puts the feet exactly on the floor.
    const footOffset =
      player.scaleY * (player.body.offset.y - player.displayOriginY) + player.body.height;
    const landY = safe.floorY - footOffset;

    player.body.stop();
    player.body.enable = false;
    player.setFlipX(safe.x < startX);
    player.play('player-jump', true);

    const hop = { t: 0 };
    this.tweens.add({
      targets: hop,
      t: 1,
      duration: ARC_MS,
      ease: 'Sine.easeInOut',
      onUpdate: () => {
        if (!this.bossPhaseActive) return;
        const t = hop.t;
        player.setPosition(
          Phaser.Math.Linear(startX, safe.x, t),
          Phaser.Math.Linear(startY, landY, t) - Math.sin(t * Math.PI) * 110,
        );
        player.setAngle(t * 360);
        this.syncShieldRing();
      },
      onComplete: () => {
        if (!this.bossPhaseActive) return;
        player.setAngle(0);
        player.body.reset(safe.x, landY);
        player.body.enable = true;
        player.body.updateFromGameObject();
        player.body.setVelocity(0, 0);
        player.play('player-idle', true);
        this.syncShieldRing();
      },
    });

    // Transformation: rage loop + pulse, glitch bursts and a flash at the peak,
    // with the weather flip landing only once the arc has finished.
    this.cameras.main.shake(TRANSFORM_MS, 0.01);
    this.tweens.add({
      targets: boss,
      scaleX: 1.16,
      scaleY: 1.16,
      duration: 140,
      yoyo: true,
      repeat: 2,
      ease: 'Sine.easeInOut',
      onComplete: () => {
        if (boss.active) boss.setScale(1);
      },
    });
    this.time.delayedCall(180, () => {
      if (this.bossPhaseActive && boss.active) this.glitchBurst(boss.x, boss.y - 20);
    });
    this.time.delayedCall(PEAK_MS, () => {
      if (!this.bossPhaseActive || this.finished) return;
      this.flipBossWeather(phase);
      if (boss.active) this.glitchBurst(boss.x, boss.y - 20);
      this.cameras.main.flash(120, 255, 240, 200);
    });
    this.time.delayedCall(TRANSFORM_MS, () => {
      if (!this.bossPhaseActive || this.finished) return;
      if (save.hasSeen('boss-last-hp')) {
        this.finishBossPhase();
        return;
      }
      this.bossPhaseDialogueStarted = true;
      overlayCutscene(this, 'boss-last-hp');
    });
  }

  /** Hand control back after the final-phase cinematic and dialogue. */
  private finishBossPhase(): void {
    if (!this.bossPhaseActive) return;
    this.bossPhaseActive = false;
    this.bossPhaseDialogueStarted = false;

    this.physics.resume();
    this.tweens.resumeAll();
    this.time.paused = false;

    if (this.boss) {
      this.boss.setScale(1);
      this.boss.resetTimers();
    }

    this.player.setAngle(0);
    this.player.body.enable = true;
    this.player.body.setVelocity(0, 0);
    this.player.grantInvulnerability(1200);
    this.syncShieldRing();
    input.clearTransient();
  }

  /** Called by Boss after its death animation. Enables the hidden exit. */
  onBossDefeated(): void {
    if (this.finished) return;
    this.bossDrops?.stopAndClear();
    const goal = this.level.goal as Goal | undefined;
    if (this.bossBackdrop) {
      // The victory art reveals a carved exit portal in the chamber. Keep the
      // exit collider where it was, hide the generic flag so two exits never
      // show at once, and let the corrupted weather clear.
      goal?.activateSilently();
      this.bossBackdrop.setPhase('victory');
      this.seasonSystem?.clearWeather();
    } else {
      goal?.activate();
    }
    // Clear any thrown nulls still in the air so the victory run is clean.
    for (const child of [...this.groups.projectiles.getChildren()]) {
      (child as BossProjectile).poof();
    }
    // Switch off the boss battle track immediately upon defeat, not after exiting the door.
    const postBossTrack = this.cache.audio.exists(MUSIC.afterBoss)
      ? MUSIC.afterBoss
      : MUSIC.resultClear;
    playMusic(this, postBossTrack, MUSIC_VOLUME.afterBoss);
    this.toast('THE ERROR crashed. The exit is open.');
    gameState.addScore(500);
    this.glitchBurst(this.player.x, this.player.y - 30);
    this.story('definition');
  }

  /** Play an unseen story scene over a frozen fight. */
  private story(id: CutsceneId): void {
    if (save.hasSeen(id)) return;
    this.storyActive = true;
    this.physics.pause();
    this.tweens.pauseAll();
    overlayCutscene(this, id);
  }

  glitchBurst(x: number, y: number): void {
    this.burst(x, y, 0xff5a4e, 14);
    this.burst(x, y, 0x7ef2d0, 14);
    this.burst(x, y, 0xffd166, 10);
  }

  flashWind(_dir: number): void {
    // Wind direction is shown solely by the HUD chip beneath the season label
    // so the indicator never doubles up above Patch's head.
  }

  private toast(text: string): void {
    bus.emit('toast', { text });
  }

  /* -------------------------------------------------------- platform ride */

  /**
   * Nudge riders on moving platforms.
   *
   * Platforms move by real Arcade velocity (not tweens), so collision/separation
   * is handled by physics. We only add a small horizontal carry so platforms
   * don't feel like wind (0.3x), and we bias downward velocity on descending
   * platforms to keep contact stable on phones/low FPS.
   */
  private carryRiders(delta: number): void {
    const dt = Math.min(delta, 100) / 1000;

    for (const child of this.groups.platforms.getChildren()) {
      const platform = child as MovingPlatform;
      const platformBody = platform.body;
      if (!platformBody?.enable) continue;

      const vx = platformBody.velocity.x;
      const vy = platformBody.velocity.y;
      if (vx === 0 && vy === 0) continue;

      this.carryRider(this.player, platformBody, vx, vy, dt);
      if (this.boss?.active && this.boss.alive) {
        this.carryRider(this.boss, platformBody, vx, vy, dt);
      }
    }
  }

  private carryRider(
    actor: { body: Phaser.Physics.Arcade.Body; x: number; y: number },
    platformBody: Phaser.Physics.Arcade.Body,
    platformVx: number,
    platformVy: number,
    dt: number,
  ): void {
    const body = actor.body;
    if (!body?.enable) return;
    // A jump must always be free to leave the platform.
    if (body.velocity.y < -20) return;
    if (body.right <= platformBody.left + 2 || body.left >= platformBody.right - 2) return;

    const bottom = body.bottom;
    const onTop = Math.abs(bottom - platformBody.top) <= 12 && body.velocity.y >= -20;
    const contact = body.blocked.down || body.touching.down;
    if (!onTop || !contact) return;

    // Never call body.updateFromGameObject() on a dynamic rider mid-frame: it resets
    // Arcade's internal prev/delta tracking and causes jitter + swallowed jumps on phones.
    const isPlayer = actor === this.player;
    const moving = isPlayer && Math.abs(this.player.body.velocity.x) > 15;
    // Strong carry when standing still so you ride smoothly; light carry while running
    // so moving across or against a platform never feels like fighting wind.
    const carryFactor = moving ? 0.15 : 0.85;
    const dx = platformVx * dt * carryFactor;
    if (dx !== 0) {
      actor.x += dx;
      body.position.x += dx;
    }

    // Keep contact on descending platforms without snapping position.
    if (platformVy > 0 && body.velocity.y < platformVy) {
      body.setVelocityY(platformVy);
    } else if (body.velocity.y > 0) {
      body.setVelocityY(0);
    }
  }

  /* ------------------------------------------------------------ effects */

  private burst(x: number, y: number, tint: number, quantity: number): void {
    const emitter = this.add.particles(x, y, TEX.particle, {
      speed: { min: 60, max: 190 },
      angle: { min: 200, max: 340 },
      lifespan: 420,
      gravityY: 520,
      scale: { start: 0.9, end: 0 },
      alpha: { start: 1, end: 0 },
      tint,
      emitting: false,
    });
    emitter.setDepth(DEPTH.effects);
    emitter.explode(quantity);
    this.time.delayedCall(700, () => emitter.destroy());
  }
}
