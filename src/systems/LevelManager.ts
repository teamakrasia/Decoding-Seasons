import { spikeKey } from '@/core/graphics';
import Phaser from 'phaser';
import { DEPTH, GAME } from '@/config/game';
import { createEntity } from '@/core/Registry';
import { TEX, groundTexturesFor, onewayTextureFor } from '@/core/textures';
import { levelHeight, levelWidth, kindForChar } from '@/data/legend';
import type { Anchor } from '@/entities/movement/moves';
import { Spring } from '@/entities/Spring';
import { Spikes } from '@/entities/Spikes';
import { tileCenter } from '@/utils/math';
import type { GameScene } from '@/scenes/GameScene';
import type { Coin } from '@/entities/Coin';
import type { Goal } from '@/entities/Goal';
import type { LevelDef, TileKind } from '@/types';
import { gameState } from '@/systems/GameState';

/**
 * Turns a level definition into a playable world.
 *
 * Responsibilities:
 *  - draw tiles
 *  - build *merged* static bodies for solid and one-way runs
 *  - place objects through the entity registry
 *  - answer `isSolidAt()` for enemies and other systems
 *
 * It knows nothing about the player, HUD, or scoring.
 */
export class LevelManager {
  readonly tileSize: number;
  readonly widthTiles: number;
  readonly heightTiles: number;
  readonly widthPx: number;
  readonly heightPx: number;

  readonly solids: Phaser.Physics.Arcade.StaticGroup;
  readonly oneways: Phaser.Physics.Arcade.StaticGroup;

  goal?: Goal;
  readonly anchors: Anchor[] = [];
  private climbGrid = new Set<string>();

  private solidGrid = new Set<string>();
  private spawned: Phaser.GameObjects.GameObject[] = [];

  constructor(
    private scene: GameScene,
    private def: LevelDef,
  ) {
    this.tileSize = def.tileSize ?? GAME.TILE_SIZE;
    this.widthTiles = levelWidth(def);
    this.heightTiles = levelHeight(def);
    this.widthPx = this.widthTiles * this.tileSize;
    this.heightPx = this.heightTiles * this.tileSize;

    this.solids = scene.physics.add.staticGroup();
    this.oneways = scene.physics.add.staticGroup();
  }

  build(): void {
    this.buildTiles();
    this.buildBodies();
    this.spawnObjects();

    this.scene.physics.world.setBounds(0, 0, this.widthPx, this.heightPx);
  }

  /** Tile coordinates -> centre of that tile, in pixels. */
  tileToWorld(tx: number, ty: number): { x: number; y: number } {
    return { x: tileCenter(tx, this.tileSize), y: tileCenter(ty, this.tileSize) };
  }

  /** Is the tile under this world position solid? Used for ledge detection. */
  isSolidAt(px: number, py: number): boolean {
    const col = Math.floor(px / this.tileSize);
    const row = Math.floor(py / this.tileSize);
    return this.solidGrid.has(`${col},${row}`);
  }

  isClimbAt(px: number, py: number): boolean {
    return this.climbGrid.has(`${Math.floor(px / this.tileSize)},${Math.floor(py / this.tileSize)}`);
  }

  /** Whether a horizontal body span overlaps a climbable tile in the given row. */
  isClimbOverlapping(left: number, right: number, py: number): boolean {
    if (right <= left) return false;
    const row = Math.floor(py / this.tileSize);
    const first = Math.floor(left / this.tileSize);
    const last = Math.floor((right - 0.01) / this.tileSize);
    for (let col = first; col <= last; col++) {
      if (this.climbGrid.has(`${col},${row}`)) return true;
    }
    return false;
  }

  private kindAt(x: number, y: number): TileKind | null {
    const row = this.def.map[y];
    if (!row) return null;
    const char = row[x] ?? '.';
    return kindForChar(this.def, char);
  }

  private buildTiles(): void {
    const ground = groundTexturesFor(this.def.theme);

    for (let y = 0; y < this.heightTiles; y++) {
      for (let x = 0; x < this.widthTiles; x++) {
        const kind = this.kindAt(x, y);
        if (!kind) continue;

        const px = tileCenter(x, this.tileSize);
        const py = tileCenter(y, this.tileSize);

        switch (kind) {
          case 'climb': {
            this.climbGrid.add(`${x},${y}`);
            const isTop = this.kindAt(x, y - 1) !== 'climb';
            this.scene.add
              .image(px, py, isTop ? TEX.vineTop : TEX.vine)
              .setDepth(DEPTH.oneway);
            break;
          }
          case 'anchor':
          case 'swing': {
            const swing = kind === 'swing';
            this.anchors.push({ x: px, y: py, swing });
            this.scene.add
              .image(px, py, swing ? TEX.anchorSwing : TEX.anchorPull)
              .setDepth(DEPTH.items);
            break;
          }
          case 'solid': {
            this.solidGrid.add(`${x},${y}`);
            const exposedTop = this.kindAt(x, y - 1) !== 'solid';
            this.scene.add
              .image(px, py, exposedTop ? ground.grass : ground.dirt)
              .setDepth(DEPTH.tiles);
            break;
          }
          case 'oneway':
            this.scene.add
              .image(px, py, onewayTextureFor(this.def.theme))
              .setDepth(DEPTH.oneway);
            break;
          case 'spike':
            this.spawned.push(new Spikes(this.scene, px, py, spikeKey(this.def.theme)));
            break;
          case 'spring':
            this.spawned.push(new Spring(this.scene, px, py));
            break;
        }
      }
    }
  }

  /**
   * One body per contiguous run of tiles, not one per tile. Fewer bodies means
   * fewer collision checks and no "catching" on seams between tiles.
   */
  private buildBodies(): void {
    for (let y = 0; y < this.heightTiles; y++) {
      this.buildRunsInRow(y, 'solid', false);
      this.buildRunsInRow(y, 'oneway', true);
    }
  }

  private buildRunsInRow(y: number, kind: TileKind, oneWay: boolean): void {
    let runStart = -1;

    const close = (endExclusive: number) => {
      if (runStart < 0) return;
      const count = endExclusive - runStart;
      const width = count * this.tileSize;
      const cx = runStart * this.tileSize + width / 2;

      if (oneWay) {
        // Match the visible plank (drawOneway draws it at y=6..14 in a 32px tile).
        // A full-tile body would make the player hover above the visible plank.
        const plankTop = 6;
        const plankH = 8;
        const cy = y * this.tileSize + plankTop + plankH / 2;
        const rect = this.scene.add.rectangle(cx, cy, width, plankH, 0x000000, 0);
        this.scene.physics.add.existing(rect, true);
        const body = rect.body as Phaser.Physics.Arcade.StaticBody;
        // Only the top face collides: jump up through it, stand on top.
        body.checkCollision.down = false;
        body.checkCollision.left = false;
        body.checkCollision.right = false;
        this.oneways.add(rect);
      } else {
        const cy = y * this.tileSize + this.tileSize / 2;
        const rect = this.scene.add.rectangle(cx, cy, width, this.tileSize, 0x000000, 0);
        this.scene.physics.add.existing(rect, true);
        this.solids.add(rect);
      }
      runStart = -1;
    };

    for (let x = 0; x <= this.widthTiles; x++) {
      const matches = x < this.widthTiles && this.kindAt(x, y) === kind;
      if (matches && runStart < 0) runStart = x;
      if (!matches) close(x);
    }
  }

  private spawnObjects(): void {
    const objects = this.def.objects;
    if (objects) {
      for (let index = 0; index < objects.length; index++) {
        const spec = objects[index];
        const world = {
          ...spec,
          index,
          x: tileCenter(spec.x, this.tileSize),
          y: tileCenter(spec.y, this.tileSize),
        };

        const object = createEntity(this.scene, world);
        if (!object) continue;
        this.spawned.push(object);

        if (spec.type === 'goal') this.goal = object as Goal;
      }
    }

    // Silently remove already-collected coins so they do not reappear after
    // a death restart in the same level.
    this.removeCollectedCoins();
  }

  /** Remove coins whose stable ID is already in GameState.collectedCollectibleIds. */
  private removeCollectedCoins(): void {
    const coins = this.scene.groups.coins;
    for (const child of [...coins.getChildren()]) {
      const coin = child as Coin;
      if (coin.id && gameState.isCollected(coin.id)) {
        coin.removeSilently();
      }
    }
  }
}
