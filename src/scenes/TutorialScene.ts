import Phaser from 'phaser';
import { SCENES } from '@/config/game';
import { MUSIC, playMusic, unlockAudio } from '@/core/audio';
import { bindKeyOnce } from '@/systems/InputManager';
import { isCompactViewport, isTouchFirst } from '@/systems/device';
import { addCreamPanel, addHintBar, creamPanelSlice } from '@/ui/CreamPanel';
import { addCompactChip, addCompactHeader, addCompactPanel } from '@/ui/compactLayout';
import { MenuBackdrop } from '@/ui/menuBackdrop';
import { MenuButton } from '@/ui/MenuButton';

const leftAlign = (edge: number, offset: number): number => edge + offset;
const rightAlign = (edge: number, offset: number): number => edge - offset;
import {
  addKeyCap,
  addTitleBar,
  groundHeight,
  MENU,
  MENU_FONT,
  uiScale,
} from '@/ui/menuTheme';

type DemoId = 'wall' | 'rock' | 'dash' | 'grapple' | 'slash' | 'pogo';

interface MoveDemo {
  id: DemoId;
  tab: string;
  title: string;
  summary: string;
  desktopKeys: Array<{ label: string; text?: boolean }>;
  touchKeys: Array<{ label: string; text?: boolean }>;
}

const DEMOS: MoveDemo[] = [
  {
    id: 'wall',
    tab: 'Wall',
    title: 'WALL SLIDE & JUMP',
    summary: 'Hold toward a wall in mid-air to slide slowly, then jump to kick off between walls.',
    desktopKeys: [{ label: 'A/D' }, { label: '+', text: true }, { label: 'SPACE' }],
    touchKeys: [{ label: 'LEFT/RIGHT' }, { label: '+', text: true }, { label: 'JUMP' }],
  },
  {
    id: 'rock',
    tab: 'Climb',
    title: 'FLOATING ROCK CLIMB',
    summary: 'Jump onto a rock face with vines, hold Up or Down to climb around it, then leap forward.',
    desktopKeys: [{ label: 'W / S' }, { label: 'or', text: true }, { label: 'UP / DOWN' }],
    touchKeys: [{ label: 'UP / DOWN' }],
  },
  {
    id: 'dash',
    tab: 'Dash',
    title: 'AIR DASH',
    summary: 'Burst across wide gaps or through attacks with brief invulnerability.',
    desktopKeys: [{ label: 'SHIFT' }, { label: 'or', text: true }, { label: 'L' }],
    touchKeys: [{ label: 'DASH' }],
  },
  {
    id: 'grapple',
    tab: 'Hook',
    title: 'GRAPPLE & SWING',
    summary: 'Hold near an overhead ring to pull or swing across deep chasms; release to keep speed.',
    desktopKeys: [{ label: 'HOLD E' }],
    touchKeys: [{ label: 'GRAPPLE' }],
  },
  {
    id: 'slash',
    tab: 'Slash',
    title: 'DIRECTIONAL SLASH',
    summary: 'Armored bugs shrug off stomps — slash left, right, or up to break through their guard.',
    desktopKeys: [{ label: 'J' }, { label: 'or', text: true }, { label: 'X' }],
    touchKeys: [{ label: 'ATTACK' }],
  },
  {
    id: 'pogo',
    tab: 'Pogo',
    title: 'POGO BOUNCE',
    summary: 'Hold Down and slash in mid-air above enemies or spikes to bounce upward and reset your dash.',
    desktopKeys: [{ label: 'S / DOWN' }, { label: '+', text: true }, { label: 'J / X' }],
    touchKeys: [{ label: 'DOWN' }, { label: '+', text: true }, { label: 'ATTACK' }],
  },
];

/**
 * Interactive visual tutorial: demonstrates each movement and combat ability
 * on a live looping mini-stage alongside the matching keyboard or touch input.
 */
export class TutorialScene extends Phaser.Scene {
  private backdrop?: MenuBackdrop;
  private selectedIndex = 0;
  private stageGfx?: Phaser.GameObjects.Graphics;
  private stageHero?: Phaser.GameObjects.Sprite;
  private stageBounds = { x: 0, y: 0, w: 320, h: 150 };
  private demoStartTime = 0;
  private demoObjects: Phaser.GameObjects.GameObject[] = [];

  constructor() {
    super(SCENES.TUTORIAL);
  }

  create(): void {
    unlockAudio(this);
    playMusic(this, MUSIC.menu, 0.32);
    this.demoStartTime = this.time.now;
    this.build();
    this.scale.on(Phaser.Scale.Events.RESIZE, this.build, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.scale.off(Phaser.Scale.Events.RESIZE, this.build, this);
      this.backdrop?.destroy();
    });
  }

  override update(time: number): void {
    if (!this.stageGfx || !this.stageHero) return;
    const demo = DEMOS[this.selectedIndex];
    const t = ((time - this.demoStartTime) / 1000) % 3.2;
    this.renderDemo(demo.id, t);
  }

  private selectDemo(index: number): void {
    const next = (index + DEMOS.length) % DEMOS.length;
    if (next === this.selectedIndex) return;
    this.selectedIndex = next;
    this.demoStartTime = this.time.now;
    this.build();
  }

  private build = (): void => {
    const w = this.scale.width;
    const h = this.scale.height;
    if (w < 10 || h < 10) return;

    this.backdrop?.destroy();
    this.stageGfx = undefined;
    this.stageHero = undefined;
    this.demoObjects = [];
    this.children.removeAll(true);
    this.input.keyboard?.removeAllListeners();
    this.backdrop = new MenuBackdrop(this, w, h);

    if (isCompactViewport(w, h)) {
      this.buildCompact();
      return;
    }

    const u = uiScale(w, h);
    const groundY = h - groundHeight(h);
    const headingY = Phaser.Math.Clamp(h * 0.1, 48 * u, 92 * u);
    const cx = w / 2;

    const titleBar = addTitleBar(this, w, u, headingY, 'TUTORIAL');
    const menu = new MenuButton(this, titleBar.backX, titleBar.backY, '<  Menu', {
      width: titleBar.backW,
      height: titleBar.backH,
      fontSize: Math.round(16 * u),
      onClick: () => this.scene.start(SCENES.TITLE),
    });
    menu.setDepth(30);

    const panelTop = titleBar.panelTop;
    const panelBottom = groundY - 40 * u;
    const panelW = Math.min(780 * u, w - 60 * u);
    const panelH = Math.min(480 * u, panelBottom - panelTop);
    const panelY = panelTop + panelH / 2;
    addCreamPanel(this, cx, panelY, panelW, panelH, 10);

    const rim = creamPanelSlice(panelW, panelH);
    const innerLeft = cx - panelW / 2 + rim + 12 * u;
    const innerRight = cx + panelW / 2 - rim - 12 * u;
    const innerTop = panelTop + rim + 8 * u;
    const innerBottom = panelTop + panelH - rim - 8 * u;
    const innerW = innerRight - innerLeft;

    // Move selector tabs along the top of the panel
    const tabY = innerTop + 18 * u;
    const tabGap = 8 * u;
    const tabW = (innerW - tabGap * (DEMOS.length - 1)) / DEMOS.length;
    DEMOS.forEach((d, idx) => {
      const tx = innerLeft + idx * (tabW + tabGap) + tabW / 2;
      const active = idx === this.selectedIndex;
      const bg = this.add
        .rectangle(tx, tabY, tabW, 30 * u, active ? 0x2f6b5a : 0xe6d9be, 1)
        .setStrokeStyle(2, active ? 0x1a3e34 : 0xbca77f)
        .setDepth(14)
        .setInteractive({ useHandCursor: true });
      const label = this.add
        .text(tx, tabY, d.tab.toUpperCase(), {
          fontFamily: MENU_FONT,
          fontSize: `${Math.max(8, Math.round(11 * u))}px`,
          color: active ? '#fff8e7' : MENU.ink,
        })
        .setOrigin(0.5)
        .setDepth(15);
      bg.on('pointerdown', () => this.selectDemo(idx));
      this.demoObjects.push(bg, label);
    });

    const demo = DEMOS[this.selectedIndex];

    // Live animated mini-stage (kept tight so text, keycaps, and hint bar never collide)
    const stageTop = tabY + 26 * u;
    const stageH = Phaser.Math.Clamp(innerBottom - stageTop - 162 * u, 110 * u, 185 * u);
    const stageW = innerW;
    this.stageBounds = { x: innerLeft, y: stageTop, w: stageW, h: stageH };
    this.createStage(innerLeft, stageTop, stageW, stageH, u);

    // Move title + description + keycaps with generous vertical separation
    const titleY = stageTop + stageH + 22 * u;
    this.add
      .text(cx, titleY, demo.title, {
        fontFamily: MENU_FONT,
        fontSize: `${Math.max(11, Math.round(15 * u))}px`,
        color: MENU.ink,
      })
      .setOrigin(0.5)
      .setDepth(14);

    this.add
      .text(cx, titleY + 28 * u, demo.summary, {
        fontFamily: MENU_FONT,
        fontSize: `${Math.max(8, Math.round(10 * u))}px`,
        color: MENU.inkSoft,
        wordWrap: { width: innerW - 24 * u },
        align: 'center',
        lineSpacing: 4,
      })
      .setOrigin(0.5)
      .setDepth(14);

    const keys = isTouchFirst() ? demo.touchKeys : demo.desktopKeys;
    this.drawKeyRow(keys, cx, titleY + 72 * u, u);

    // Direct button into the playable Training Ground level
    const trainBtn = new MenuButton(this, rightAlign(innerRight, 98 * u), innerBottom - 16 * u, 'Try It ->', {
      width: 170 * u,
      height: 36 * u,
      fontSize: Math.round(11 * u),
      onClick: () => this.scene.start(SCENES.GAME, { levelId: 'training' }),
    });
    trainBtn.setDepth(20);

    addHintBar(
      this,
      leftAlign(innerLeft, 180 * u),
      innerBottom - 16 * u,
      [
        { key: 'LEFT/RIGHT', text: 'Next' },
        { key: 'ESC', text: 'Back' },
      ],
      u * 0.85,
      { depth: 14, color: MENU.inkSoft, maxWidth: innerW - 200 * u },
    );

    bindKeyOnce(this.input.keyboard, 'LEFT', () => this.selectDemo(this.selectedIndex - 1));
    bindKeyOnce(this.input.keyboard, 'RIGHT', () => this.selectDemo(this.selectedIndex + 1));
    bindKeyOnce(this.input.keyboard, 'A', () => this.selectDemo(this.selectedIndex - 1));
    bindKeyOnce(this.input.keyboard, 'D', () => this.selectDemo(this.selectedIndex + 1));
    bindKeyOnce(this.input.keyboard, 'ESC', () => this.scene.start(SCENES.TITLE));
    bindKeyOnce(this.input.keyboard, 'ENTER', () => this.scene.start(SCENES.TITLE));
  };

  private buildCompact(): void {
    const header = addCompactHeader(this, 'TUTORIAL', () => this.scene.start(SCENES.TITLE));
    const panel = addCompactPanel(this, header, { maxWidth: 680, minHeight: 280 });
    const innerW = panel.innerRight - panel.innerLeft - 16;
    const innerLeft = panel.innerLeft + 8;
    const cx = (panel.innerLeft + panel.innerRight) / 2;

    const tabY = panel.innerTop + 14;
    const tabGap = 4;
    const tabW = (innerW - tabGap * (DEMOS.length - 1)) / DEMOS.length;
    DEMOS.forEach((d, idx) => {
      const tx = innerLeft + idx * (tabW + tabGap) + tabW / 2;
      const active = idx === this.selectedIndex;
      const bg = this.add
        .rectangle(tx, tabY, tabW, 24, active ? 0x2f6b5a : 0xe6d9be, 1)
        .setStrokeStyle(1.5, active ? 0x1a3e34 : 0xbca77f)
        .setDepth(14)
        .setInteractive({ useHandCursor: true });
      this.add
        .text(tx, tabY, d.tab.toUpperCase(), {
          fontFamily: MENU_FONT,
          fontSize: '9px',
          color: active ? '#fff8e7' : MENU.ink,
        })
        .setOrigin(0.5)
        .setDepth(15);
      bg.on('pointerdown', () => this.selectDemo(idx));
    });

    const demo = DEMOS[this.selectedIndex];
    const stageTop = tabY + 18;
    const stageH = Math.max(100, panel.innerBottom - stageTop - 88);
    this.stageBounds = { x: innerLeft, y: stageTop, w: innerW, h: stageH };
    this.createStage(innerLeft, stageTop, innerW, stageH, 0.72);

    const infoY = stageTop + stageH + 14;
    this.add
      .text(cx, infoY, demo.title, {
        fontFamily: MENU_FONT,
        fontSize: '12px',
        color: MENU.ink,
      })
      .setOrigin(0.5)
      .setDepth(14);
    this.add
      .text(cx, infoY + 18, demo.summary, {
        fontFamily: MENU_FONT,
        fontSize: '9px',
        color: MENU.inkSoft,
        wordWrap: { width: innerW },
        align: 'center',
      })
      .setOrigin(0.5)
      .setDepth(14);

    const keys = isTouchFirst() ? demo.touchKeys : demo.desktopKeys;
    this.drawKeyRow(keys, cx, infoY + 46, 0.72);

    addCompactChip(this, panel.innerRight - 42, panel.innerBottom - 12, 'TAP TABS', { fontSize: 8 });
    bindKeyOnce(this.input.keyboard, 'ESC', () => this.scene.start(SCENES.TITLE));
  }

  private createStage(x: number, y: number, w: number, h: number, u: number): void {
    // Dark framed sky-slate box so bright slash arcs, vines, and hero pop clearly
    this.add
      .rectangle(x + w / 2, y + h / 2, w, h, 0x1a2634, 1)
      .setStrokeStyle(2, 0xbca77f)
      .setDepth(13);

    this.stageGfx = this.add.graphics().setDepth(14);

    const texKey = this.textures.exists('hero-v2') ? 'hero-v2' : this.textures.exists('hero') ? 'hero' : '';
    if (texKey) {
      this.stageHero = this.add
        .sprite(x + w * 0.3, y + h * 0.65, texKey, 0)
        .setScale(Math.max(0.85, 1.05 * u))
        .setDepth(16);
    } else {
      // Fallback sprite placeholder if texture is unavailable
      this.stageHero = this.add
        .sprite(x + w * 0.3, y + h * 0.65, '__WHITE')
        .setDisplaySize(22 * u, 28 * u)
        .setTint(0x7ef2d0)
        .setDepth(16);
    }
  }

  private playHeroAnim(key: string, flipX: boolean): void {
    const hero = this.stageHero;
    if (!hero) return;
    hero.setFlipX(flipX);
    if (this.anims.exists(key) && hero.anims.currentAnim?.key !== key) {
      hero.play(key, true);
    }
  }

  private renderDemo(id: DemoId, t: number): void {
    const g = this.stageGfx;
    const hero = this.stageHero;
    if (!g || !hero) return;
    g.clear();

    const { x, y, w, h } = this.stageBounds;
    const floorY = y + h - 22;

    if (id === 'wall') {
      const leftWallX = x + w * 0.28;
      const rightWallX = x + w * 0.72;
      g.fillStyle(0x4b5c6e).fillRect(leftWallX - 24, y + 18, 24, h - 18);
      g.fillStyle(0x4b5c6e).fillRect(rightWallX, y + 18, 24, h - 18);
      g.lineStyle(2, 0x7c92a8).strokeRect(leftWallX - 24, y + 18, 24, h - 18);
      g.strokeRect(rightWallX, y + 18, 24, h - 18);

      let hx = leftWallX + 14;
      let hy = floorY - 18;
      if (t < 1.0) {
        // Slide down the left wall
        hx = leftWallX + 14;
        hy = Phaser.Math.Linear(y + 42, y + h * 0.62, t / 1.0);
        this.playHeroAnim('player-wallslide', true);
      } else if (t < 1.8) {
        // Wall-jump across to the right wall
        const p = (t - 1.0) / 0.8;
        hx = Phaser.Math.Linear(leftWallX + 14, rightWallX - 14, p);
        hy = Phaser.Math.Linear(y + h * 0.62, y + 48, p) - Math.sin(p * Math.PI) * 34;
        this.playHeroAnim('player-walljump', false);
      } else if (t < 2.5) {
        // Slide on the right wall
        const p = (t - 1.8) / 0.7;
        hx = rightWallX - 14;
        hy = Phaser.Math.Linear(y + 48, y + h * 0.64, p);
        this.playHeroAnim('player-wallslide', false);
      } else {
        // Kick back left
        const p = (t - 2.5) / 0.7;
        hx = Phaser.Math.Linear(rightWallX - 14, leftWallX + 14, p);
        hy = Phaser.Math.Linear(y + h * 0.64, y + 42, p) - Math.sin(p * Math.PI) * 30;
        this.playHeroAnim('player-walljump', true);
      }
      hero.setPosition(hx, hy);
      return;
    }

    if (id === 'rock') {
      // Starting ledge + floating rock island with green vines + exit ledge over an open pit
      g.fillStyle(0x4b5c6e).fillRect(x, floorY, w * 0.22, 22);
      g.fillRect(x + w * 0.78, floorY, w * 0.22, 22);
      const rx = x + w * 0.4;
      const rw = w * 0.2;
      const ry = y + 32;
      const rh = h - 78;
      g.fillStyle(0x5d6e7f).fillRoundedRect(rx, ry, rw, rh, 6);
      // Vine faces on left and right edges of the floating rock
      g.fillStyle(0x4ca662).fillRect(rx - 8, ry + 4, 8, rh - 8);
      g.fillStyle(0x4ca662).fillRect(rx + rw, ry + 4, 8, rh - 8);

      let hx = x + w * 0.14;
      let hy = floorY - 18;
      if (t < 0.7) {
        // Jump from left ledge onto the floating rock's vine face
        const p = t / 0.7;
        hx = Phaser.Math.Linear(x + w * 0.14, rx - 14, p);
        hy = Phaser.Math.Linear(floorY - 18, ry + rh * 0.72, p) - Math.sin(p * Math.PI) * 28;
        this.playHeroAnim('player-jump', false);
      } else if (t < 1.9) {
        // Climb up the vine face (showing vertical control)
        const p = (t - 0.7) / 1.2;
        hx = rx - 12;
        hy = Phaser.Math.Linear(ry + rh * 0.72, ry - 12, p);
        this.playHeroAnim('player-climb', false);
      } else if (t < 2.5) {
        // Hop across top of the floating rock
        const p = (t - 1.9) / 0.6;
        hx = Phaser.Math.Linear(rx - 12, rx + rw + 12, p);
        hy = ry - 16 - Math.sin(p * Math.PI) * 14;
        this.playHeroAnim('player-run', false);
      } else {
        // Leap forward to the exit ledge
        const p = (t - 2.5) / 0.7;
        hx = Phaser.Math.Linear(rx + rw + 12, x + w * 0.86, p);
        hy = Phaser.Math.Linear(ry - 16, floorY - 18, p) - Math.sin(p * Math.PI) * 26;
        this.playHeroAnim('player-jump', false);
      }
      hero.setPosition(hx, hy);
      return;
    }

    if (id === 'dash') {
      g.fillStyle(0x4b5c6e).fillRect(x, floorY, w * 0.25, 22);
      g.fillRect(x + w * 0.75, floorY, w * 0.25, 22);
      let hx = x + w * 0.18;
      let hy = floorY - 18;
      if (t < 0.7) {
        const p = t / 0.7;
        hx = Phaser.Math.Linear(x + w * 0.18, x + w * 0.3, p);
        hy = floorY - 18 - Math.sin(p * Math.PI * 0.5) * 38;
        this.playHeroAnim('player-jump', false);
      } else if (t < 1.7) {
        // Horizontal cyan air dash with ghost trail
        const p = (t - 0.7) / 1.0;
        hx = Phaser.Math.Linear(x + w * 0.3, x + w * 0.76, p);
        hy = floorY - 56;
        g.fillStyle(0x25d6f2, 0.35).fillRoundedRect(hx - 48, hy - 14, 40, 28, 6);
        g.fillStyle(0x25d6f2, 0.18).fillRoundedRect(hx - 82, hy - 12, 34, 24, 6);
        this.playHeroAnim('player-dash', false);
      } else {
        const p = (t - 1.7) / 1.5;
        hx = Phaser.Math.Linear(x + w * 0.76, x + w * 0.88, Math.min(1, p * 2));
        hy = Phaser.Math.Linear(floorY - 56, floorY - 18, Math.min(1, p * 2.2));
        this.playHeroAnim('player-run', false);
      }
      hero.setPosition(hx, hy);
      return;
    }

    if (id === 'grapple') {
      g.fillStyle(0x4b5c6e).fillRect(x, floorY, w * 0.2, 22);
      g.fillRect(x + w * 0.8, floorY, w * 0.2, 22);
      const ax = x + w * 0.5;
      const ay = y + 30;
      g.lineStyle(3, 0x25d6f2).strokeCircle(ax, ay, 10);
      g.fillStyle(0x25d6f2).fillCircle(ax, ay, 4);

      const swingStart = Math.PI * 0.78;
      const swingEnd = Math.PI * 0.22;
      const radius = Math.max(54, h * 0.56);
      let hx = x + w * 0.16;
      let hy = floorY - 18;
      if (t < 0.6) {
        const p = t / 0.6;
        hx = Phaser.Math.Linear(x + w * 0.16, ax + Math.cos(swingStart) * radius, p);
        hy = Phaser.Math.Linear(floorY - 18, ay + Math.sin(swingStart) * radius, p);
        this.playHeroAnim('player-jump', false);
      } else if (t < 2.2) {
        const p = (t - 0.6) / 1.6;
        const ang = Phaser.Math.Linear(swingStart, swingEnd, p);
        hx = ax + Math.cos(ang) * radius;
        hy = ay + Math.sin(ang) * radius;
        g.lineStyle(3, 0x25d6f2, 0.95).lineBetween(hx, hy - 8, ax, ay);
        this.playHeroAnim('player-grapple', false);
      } else {
        const p = (t - 2.2) / 1.0;
        const rx = ax + Math.cos(swingEnd) * radius;
        const ry = ay + Math.sin(swingEnd) * radius;
        hx = Phaser.Math.Linear(rx, x + w * 0.88, p);
        hy = Phaser.Math.Linear(ry, floorY - 18, p) - Math.sin(p * Math.PI) * 20;
        this.playHeroAnim('player-fall', false);
      }
      hero.setPosition(hx, hy);
      return;
    }

    if (id === 'slash') {
      g.fillStyle(0x4b5c6e).fillRect(x, floorY, w, 22);
      const ex = x + w * 0.62;
      const ey = floorY - 16;
      // Armored bug enemy (orange flash when knocked back)
      const hitNow = t >= 1.1 && t <= 1.45;
      const knocked = t >= 1.1 && t < 2.4 ? Math.min(24, (t - 1.1) * 90) : 0;
      g.fillStyle(hitNow ? 0xffffff : 0xff6b6b).fillRoundedRect(ex - 14 + knocked, ey - 12, 28, 26, 6);
      g.fillStyle(0xffd23e).fillTriangle(ex - 10 + knocked, ey - 12, ex + knocked, ey - 20, ex + 10 + knocked, ey - 12);

      let hx = x + w * 0.34;
      const hy = floorY - 18;
      if (t < 0.9) {
        hx = Phaser.Math.Linear(x + w * 0.28, x + w * 0.46, t / 0.9);
        this.playHeroAnim('player-run', false);
      } else if (t < 1.35) {
        hx = x + w * 0.48;
        const k = 1 - (t - 0.9) / 0.45;
        g.fillStyle(0xffffff, 0.28 * k).fillRoundedRect(hx + 10, hy - 22, 48, 44, 8);
        g.lineStyle(4 * k + 1, 0xffffff, 0.95 * k).beginPath();
        g.arc(hx + 34, hy, 22, -Math.PI * 0.42, Math.PI * 0.42, false);
        g.strokePath();
        this.playHeroAnim('player-attack1', false);
      } else {
        hx = x + w * 0.46;
        this.playHeroAnim('player-idle', false);
      }
      hero.setPosition(hx, hy);
      return;
    }

    // Pogo bounce over spikes
    g.fillStyle(0x4b5c6e).fillRect(x, floorY, w, 22);
    const sx = x + w * 0.5;
    for (let i = -2; i <= 2; i++) {
      const bx = sx + i * 16;
      g.fillStyle(0xc8d2de).fillTriangle(bx - 7, floorY, bx, floorY - 18, bx + 7, floorY);
    }
    const bounceCycle = t % 1.6;
    const p = bounceCycle / 1.6;
    const hx = sx;
    const hy = floorY - 36 - Math.sin(p * Math.PI) * Math.max(48, h * 0.42);
    if (bounceCycle < 0.25 || bounceCycle > 1.38) {
      g.fillStyle(0xffe066, 0.35).fillRoundedRect(hx - 22, hy + 10, 44, 34, 8);
      g.lineStyle(4, 0xffe066, 0.95).beginPath();
      g.arc(hx, hy + 24, 22, 0, Math.PI, false);
      g.strokePath();
      this.playHeroAnim('player-attackDown', false);
    } else {
      this.playHeroAnim(p < 0.5 ? 'player-jump' : 'player-fall', false);
    }
    hero.setPosition(hx, hy);
  }

  private drawKeyRow(
    keys: Array<{ label: string; text?: boolean }>,
    centerX: number,
    y: number,
    u: number,
  ): void {
    const gap = 8 * u;
    const widths = keys.map((k) => (k.text ? 22 * u : Math.max(38 * u, (k.label.length * 10 + 18) * u)));
    const total = widths.reduce((sum, w) => sum + w, 0) + gap * Math.max(0, keys.length - 1);
    let cursor = centerX - total / 2;
    keys.forEach((k, i) => {
      const kw = widths[i];
      if (k.text) {
        this.add
          .text(cursor + kw / 2, y, k.label, {
            fontFamily: MENU_FONT,
            fontSize: `${Math.max(8, Math.round(11 * u))}px`,
            color: MENU.inkSoft,
          })
          .setOrigin(0.5)
          .setDepth(14);
      } else {
        addKeyCap(this, cursor + kw / 2, y, k.label, u, 14);
      }
      cursor += kw + gap;
    });
  }
}
