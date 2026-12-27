import Phaser from 'phaser';
import { BOSS_TUNING, type BossDropKind } from '@/config/boss';
import type { BossWeatherPhase } from '@/config/bossBackdrop';
import { DEPTH, GAME } from '@/config/game';
import { POWERUP_COLOR } from '@/config/powerups';
import { SeasonPickup } from '@/entities/SeasonPickup';
import { PowerUp } from '@/entities/PowerUp';
import type { Boss } from '@/entities/enemies/Boss';
import type { GameScene } from '@/scenes/GameScene';
import { findBossDropSpots, type BossDropSpot } from '@/utils/bossArena';

interface DropRecord {
  item: PowerUp | SeasonPickup;
  kind: BossDropKind;
  seasonal: boolean;
}

const DROPS = BOSS_TUNING.drops;
const TILE = GAME.TILE_SIZE;
/** Retry delay when every candidate spot is temporarily blocked, ms. */
const BLOCKED_RETRY_MS = 150;

function dropColor(kind: BossDropKind): number {
  if (kind === 'bottle') return 0x5aa9f2;
  if (kind === 'coffee') return 0xd98c32;
  return POWERUP_COLOR[kind];
}

/**
 * Boss-fight pickup scheduler. Summer and winter guarantee their restorative
 * drop (bottle / coffee); every other power-up is a random, untied arrival.
 * All drops use the same list of reachable arena spots, filtered away from the
 * player and boss at spawn time.
 */
export class BossDrops {
  private readonly spots: BossDropSpot[];
  private active: DropRecord[] = [];
  private seasonal?: DropRecord;
  private weather: BossWeatherPhase;
  private nextSeasonAt = Infinity;
  private nextGeneralAt = Infinity;
  private started = false;
  private stopped = false;

  constructor(
    private scene: GameScene,
    private boss: Boss,
    phase: BossWeatherPhase,
  ) {
    this.spots = findBossDropSpots(scene.levelDef);
    this.weather = phase;
  }

  update(time: number): void {
    if (this.stopped) return;
    if (!this.boss.alive) {
      this.stopAndClear();
      return;
    }
    if (!this.started) {
      // Scene clocks still read 0 during `create()`. Schedule from the first
      // real update tick so the opening delay is actually honoured.
      this.started = true;
      this.scheduleSeason(time);
      this.nextGeneralAt = time + DROPS.generalStartDelayMs;
    }
    this.prune();

    const seasonKind =
      this.weather === 'summer' || this.weather === 'winter'
        ? DROPS.seasonDrops[this.weather]
        : undefined;

    if (seasonKind) {
      if (time >= this.nextSeasonAt) {
        if (!this.seasonal) {
          const record = this.spawn(seasonKind, true);
          if (record) {
            this.seasonal = record;
            this.nextSeasonAt = time + DROPS.seasonRefreshMs;
          } else {
            this.nextSeasonAt = time + BLOCKED_RETRY_MS;
          }
        } else {
          // One guaranteed seasonal drop is already on the field; refresh the
          // timer so the next drop follows promptly if this one is collected.
          this.nextSeasonAt = time + DROPS.seasonRefreshMs;
        }
      }
    }

    if (time >= this.nextGeneralAt) {
      const [min, max] = DROPS.generalIntervalMs;
      this.nextGeneralAt = time + Phaser.Math.Between(min, max);
      if (this.livingCount() < DROPS.maxActive) {
        const pool = DROPS.generalPool;
        const kind = pool[Phaser.Math.Between(0, pool.length - 1)] ?? 'health';
        if (!this.spawn(kind, false)) {
          this.nextGeneralAt = Math.min(this.nextGeneralAt, time + BLOCKED_RETRY_MS);
        }
      }
    }
  }

  /** Called whenever a boss hit changes the weather phase. */
  onWeatherPhase(phase: BossWeatherPhase, time: number): void {
    this.weather = phase;
    this.removeSeasonal();
    this.scheduleSeason(time);
  }

  /** Stop scheduling and clean up every drop still on the field. */
  stopAndClear(): void {
    this.stopped = true;
    this.nextSeasonAt = Infinity;
    this.nextGeneralAt = Infinity;
    for (const record of this.active) this.destroyItem(record.item);
    this.active = [];
    this.seasonal = undefined;
  }

  /** Read-only snapshot used by tests and debug tooling. */
  get activeDrops(): Array<{ kind: BossDropKind; seasonal: boolean; x: number; y: number }> {
    return this.active
      .filter((record) => this.isLive(record.item))
      .map((record) => ({
        kind: record.kind,
        seasonal: record.seasonal,
        x: record.item.x,
        y: record.item.y,
      }));
  }

  private scheduleSeason(time: number): void {
    if (this.weather === 'summer' || this.weather === 'winter') {
      this.nextSeasonAt = time + DROPS.seasonDelayMs;
    } else {
      this.nextSeasonAt = Infinity;
    }
  }

  private removeSeasonal(): void {
    if (!this.seasonal) return;
    const record = this.seasonal;
    this.active = this.active.filter((entry) => entry !== record);
    this.destroyItem(record.item);
    this.seasonal = undefined;
  }

  private spawn(kind: BossDropKind, seasonal: boolean): DropRecord | undefined {
    this.prune();
    const spot = this.pickSpot();
    if (!spot) return undefined;

    if (seasonal) {
      // A guaranteed season drop may evict the oldest general drop so it can
      // never be crowded out by random arrivals.
      while (this.livingCount() >= DROPS.maxActive) {
        const oldest = this.active.find(
          (record) => !record.seasonal && this.isLive(record.item),
        );
        if (!oldest) break;
        this.active = this.active.filter((entry) => entry !== oldest);
        this.destroyItem(oldest.item);
      }
    }

    const item =
      kind === 'bottle' || kind === 'coffee'
        ? new SeasonPickup(this.scene, spot.x, spot.y, kind)
        : new PowerUp(this.scene, spot.x, spot.y, kind);

    // Brief arrival pop plus a soft ground ring, so an item appearing across
    // the arena is easy to notice.
    item.setAlpha(0.25);
    this.scene.tweens.add({
      targets: item,
      alpha: 1,
      duration: 170,
      ease: 'Quad.easeOut',
    });
    const ring = this.scene.add
      .circle(spot.x, spot.y, 13, dropColor(kind), 0.32)
      .setDepth(DEPTH.items - 1)
      .setScale(0.7);
    this.scene.tweens.add({
      targets: ring,
      scale: 2.2,
      alpha: 0,
      duration: 420,
      ease: 'Quad.easeOut',
      onComplete: () => ring.destroy(),
    });

    const record: DropRecord = { item, kind, seasonal };
    this.active.push(record);
    return record;
  }

  private pickSpot(): BossDropSpot | undefined {
    if (this.spots.length === 0) return undefined;
    const player = this.scene.player;
    const boss = this.boss;
    const minPlayer = DROPS.minPlayerDistanceTiles * TILE;
    const minBoss = DROPS.minBossDistanceTiles * TILE;
    const minSpacing = DROPS.minDropSpacingTiles * TILE;

    const eligible = this.spots.filter((spot) => {
      if (
        player.active &&
        Phaser.Math.Distance.Between(spot.x, spot.y, player.x, player.y) < minPlayer
      ) {
        return false;
      }
      if (
        boss.active &&
        Phaser.Math.Distance.Between(spot.x, spot.y, boss.x, boss.y) < minBoss
      ) {
        return false;
      }
      return !this.active.some(
        (record) =>
          this.isLive(record.item) &&
          Phaser.Math.Distance.Between(spot.x, spot.y, record.item.x, record.item.y) <
            minSpacing,
      );
    });

    if (eligible.length === 0) return undefined;
    return eligible[Phaser.Math.Between(0, eligible.length - 1)];
  }

  private prune(): void {
    this.active = this.active.filter((record) => this.isLive(record.item));
    if (this.seasonal && !this.isLive(this.seasonal.item)) this.seasonal = undefined;
  }

  private livingCount(): number {
    return this.active.filter((record) => this.isLive(record.item)).length;
  }

  private isLive(item: PowerUp | SeasonPickup): boolean {
    return Boolean(item.scene) && item.active && !item.collected && Boolean(item.body?.enable);
  }

  private destroyItem(item: PowerUp | SeasonPickup): void {
    if (!item.scene) return;
    item.collected = true;
    if (item.body) item.body.enable = false;
    this.scene.tweens.killTweensOf(item);
    item.destroy();
  }
}
