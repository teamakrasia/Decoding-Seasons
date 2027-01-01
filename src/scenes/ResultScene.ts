import Phaser from 'phaser';
import { SCENES } from '@/config/game';
import { scenesAfter } from '@/content/cutscenes';
import { currentMusicRequest, MUSIC, MUSIC_VOLUME, playMusic, unlockAudio } from '@/core/audio';
import { bus } from '@/core/EventBus';
import { getLevel, nextSelectableLevel } from '@/levels/worlds';
import { resolveTheme } from '@/config/theme';
import { overlayCutscene } from '@/scenes/CutsceneScene';
import { bindKeyOnce } from '@/systems/InputManager';
import { gameState } from '@/systems/GameState';
import { preparePlayPresentation } from '@/systems/MobileShell';
import { save } from '@/systems/SaveManager';
import { isCompactViewport, safeAreaBounds } from '@/systems/device';
import {
  addCompactCreamPanel,
  addCreamPanel,
  addHintBar,
  compactPanelRim,
  creamPanelSlice,
} from '@/ui/CreamPanel';
import { createBackground } from '@/core/background';
import { MenuBackdrop } from '@/ui/menuBackdrop';
import { MenuButton } from '@/ui/MenuButton';
import { addDivider, addHeading, groundHeight, MENU, MENU_FONT, uiScale } from '@/ui/menuTheme';
import type { LevelDef, RunResult } from '@/types';

/**
 * End-of-level and game-over screen, matching the Figma Level Complete card:
 * sky backdrop, cream/gold panel, score summary, best strip, and a keycap
 * footer. A season's post-level chat plays on top, the first time only.
 */
export class ResultScene extends Phaser.Scene {
  private result!: RunResult;
  private complete = false;
  private nextLevel?: LevelDef;
  private backdrop?: MenuBackdrop;
  private paintedBackdrop: Phaser.GameObjects.GameObject[] = [];

  constructor() {
    super(SCENES.RESULT);
  }

  create(data: RunResult): void {
    this.result = data;
    this.complete = data.outcome === 'complete';
    this.nextLevel = this.complete ? nextSelectableLevel(data.levelId) : undefined;

    this.input.keyboard?.removeAllListeners();

    // Started once per scene entry (never in build(), which also runs on resize).
    // Keep after-boss playing seamlessly through the gate into the epilogue cutscene.
    const keepAfterBoss =
      this.complete &&
      data.levelId === '2-1' &&
      currentMusicRequest()?.key === MUSIC.afterBoss;
    if (!keepAfterBoss) {
      playMusic(this, this.complete ? MUSIC.resultClear : MUSIC.resultGameover, MUSIC_VOLUME.result);
    }
    this.input.once('pointerdown', () => unlockAudio(this));
    this.input.keyboard?.once('keydown', () => unlockAudio(this));

    this.build();
    const story = this.complete ? scenesAfter(data.levelId) : [];

    this.scale.on(Phaser.Scale.Events.RESIZE, this.handleResize, this);

    bindKeyOnce(this.input.keyboard, 'ENTER', () => {
      if (this.complete && this.nextLevel) this.startNext(this.nextLevel.id);
      else if (this.complete) this.toSelect();
      else this.retry();
    });
    bindKeyOnce(this.input.keyboard, 'ESC', () => this.toSelect());
    bindKeyOnce(this.input.keyboard, 'R', () => this.retry());
    overlayCutscene(this, ...story);

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.scale.off(Phaser.Scale.Events.RESIZE, this.handleResize, this);
      this.destroyBackdrop();
    });
  }

  private destroyBackdrop(): void {
    this.backdrop?.destroy();
    this.backdrop = undefined;
    for (const object of this.paintedBackdrop) object.destroy();
    this.paintedBackdrop = [];
  }

  private handleResize = (): void => {
    if (!this.scene.isActive()) return;
    this.build();
  };

  private build(): void {
    const w = this.scale.width;
    const h = this.scale.height;
    if (w < 10 || h < 10) return;

    this.destroyBackdrop();
    this.children.removeAll(true);
    // Show the finished level's actual backdrop: the painted seasonal
    // panorama (with sun under drifting clouds) for world 1 levels, or the
    // themed drawn menu backdrop for levels without painted art.
    // Boss clear ends in a spring celebration, so keep the result screen bright
    // instead of showing the corrupted boss backdrop.
    const resultLevel = getLevel(this.result.levelId);
    const isBossWin = this.complete && this.result.levelId === '2-1';
    const theme = resolveTheme(isBossWin ? 'spring' : resultLevel?.theme);
    if (theme.drawn || (theme.backdrop && this.textures.exists(theme.backdrop.texture))) {
      this.paintedBackdrop = createBackground(this, theme, w);
    } else {
      this.backdrop = new MenuBackdrop(this, w, h, theme);
    }

    if (isCompactViewport(w, h)) {
      this.buildCompact(w, h);
      return;
    }

    const u = uiScale(w, h);
    const groundY = h - groundHeight(h);
    const cx = w / 2;
    const headingY = Phaser.Math.Clamp(h * 0.085, 44 * u, 80 * u);

    const heading = addHeading(this, cx, headingY, this.complete ? 'LEVEL COMPLETE' : 'GAME OVER', u);
    if (!this.complete) heading.setColor('#ffe0d6').setStroke('#5a2319', Math.max(4, Math.round(7 * u)));

    const level = getLevel(this.result.levelId);
    this.add
      .text(cx, headingY + 42 * u, level?.name ?? this.result.levelId, {
        fontFamily: MENU_FONT,
        fontSize: `${Math.max(9, Math.round(15 * u))}px`,
        color: MENU.inkSoft,
      })
      .setOrigin(0.5)
      .setDepth(20);

    const subtitleY = headingY + 42 * u;
    const panelTop = subtitleY + 40 * u;
    // Footer hints now live *inside* the panel, so the card can use the space
    // that used to be reserved below it.
    const panelBottom = groundY - 26 * u;
    const panelW = Math.min(760 * u, w - 70 * u);
    const panelH = Math.min(460 * u, panelBottom - panelTop);
    const panelY = panelTop + panelH / 2;
    addCreamPanel(this, cx, panelY, panelW, panelH, 10);

    const rim = creamPanelSlice(panelW, panelH);
    const contentInset = Math.max(48 * u, rim + 16 * u);
    const left = cx - panelW / 2 + contentInset;
    const right = cx + panelW / 2 - contentInset;

    // Footer/buttons anchor to the bottom of the cream area; the stat rows use
    // whatever vertical space is left so nothing sits on the gold rim.
    const keycapHalf = Math.max(24, Math.round(28 * u)) / 2;
    const footerY = panelTop + panelH - rim - 16 * u;
    const buttonH = 50 * u;
    const buttonY = footerY - keycapHalf - 14 * u - buttonH / 2;
    const contentTop = panelTop + rim + 14 * u;
    const contentBottom = buttonY - buttonH / 2 - 20 * u;
    const contentSpan = Math.max(0, contentBottom - contentTop);

    const scoreY = contentTop + contentSpan * 0.07;
    this.label('Score', left, scoreY, u, 18);
    this.add
      .text(right, scoreY, String(this.result.score), {
        fontFamily: MENU_FONT,
        fontSize: `${Math.max(12, Math.round(32 * u))}px`,
        color: '#a3651b',
      })
      .setOrigin(1, 0.5)
      .setDepth(14);

    addDivider(this, cx, contentTop + contentSpan * 0.2, panelW * 0.82, u, 13);

    const coinsY = contentTop + contentSpan * 0.37;
    this.label('Coins collected', left, coinsY, u, 17);
    this.value(String(this.result.coins), right, coinsY, u, 20);

    const livesY = contentTop + contentSpan * 0.56;
    this.label('Lives remaining', left, livesY, u, 17);
    this.value(String(this.result.lives), right, livesY, u, 20);

    const best = save.bestFor(this.result.levelId);
    if (this.complete && best) {
      const stripY = contentTop + contentSpan * 0.84;
      const stripW = panelW - contentInset * 2 + 24 * u;
      this.add
        .rectangle(cx, stripY, stripW, 44 * u, 0xf8e6ba, 1)
        .setStrokeStyle(Math.max(1, Math.round(1.5 * u)), 0xe0be80, 0.9)
        .setDepth(13);
      this.add
        .text(cx - stripW / 2 + 18 * u, stripY, 'BEST ON THIS LEVEL', {
          fontFamily: MENU_FONT,
          fontSize: `${Math.max(7, Math.round(10 * u))}px`,
          color: MENU.inkSoft,
        })
        .setOrigin(0, 0.5)
        .setDepth(14);
      this.add
        .text(cx + stripW / 2 - 18 * u, stripY, `${best.coins} coins   ${best.score} pts`, {
          fontFamily: MENU_FONT,
          fontSize: `${Math.max(8, Math.round(12 * u))}px`,
          color: MENU.ink,
        })
        .setOrigin(1, 0.5)
        .setDepth(14);
    }

    const inner = panelW - Math.max(84 * u, rim * 2 + 24 * u);
    this.buildButtons(cx, buttonY, inner, u);
    this.buildFooter(cx, footerY, panelW - rim * 2 - 24 * u, u);
  }

  /**
   * Phone-landscape layout: compact heading, one horizontal stat strip, the
   * best-score reel, and 44px action buttons. Keyboard keycap hints are only
   * drawn when the device is not touch-first (addHintBar handles that).
   */
  private buildCompact(w: number, h: number): void {
    const insets = safeAreaBounds(w, h).insets;
    const left = insets.left + 12;
    const right = Math.max(left + 200, w - insets.right - 12);
    const cx = (left + right) / 2;
    const top = insets.top + 4;

    const headingY = top + 14;
    const heading = addHeading(
      this,
      cx,
      headingY,
      this.complete ? 'LEVEL COMPLETE' : 'GAME OVER',
      0.57,
    );
    if (!this.complete) heading.setColor('#ffe0d6').setStroke('#5a2319', 4);

    const level = getLevel(this.result.levelId);
    this.add
      .text(cx, headingY + 22, level?.name ?? this.result.levelId, {
        fontFamily: MENU_FONT,
        fontSize: '11px',
        color: MENU.inkSoft,
      })
      .setOrigin(0.5)
      .setDepth(20)
      .setShadow(0, 1, 'rgba(255, 250, 232, 0.55)', 0);

    const panelTop = headingY + 38;
    const bottom = h - insets.bottom - 8;
    const panelW = Math.min(640, right - left);
    const panelH = Math.max(170, bottom - panelTop);
    const panelY = panelTop + panelH / 2;
    const rim = compactPanelRim(panelH);
    addCompactCreamPanel(this, cx, panelY, panelW, panelH, rim, 10);

    const innerTop = panelTop + rim;
    const innerBottom = panelTop + panelH - rim;
    const innerLeft = cx - panelW / 2 + rim;
    const innerRight = cx + panelW / 2 - rim;
    const innerW = innerRight - innerLeft;
    const innerH = innerBottom - innerTop;

    const best = this.complete ? save.bestFor(this.result.levelId) : undefined;
    const hasBest = Boolean(best);
    const statsH = 48;
    const dividerH = 2;
    const bestH = 30;
    const buttonH = 44;
    const groupH =
      statsH + 12 + dividerH + 14 + (hasBest ? bestH + 14 : 0) + buttonH;
    const padTop = Math.max(8, Math.round((innerH - groupH) / 2));

    const statsTop = innerTop + padTop;
    const cxCols = [0.18, 0.5, 0.82];
    const statColumns: Array<{ label: string; value: string }> = [
      { label: 'Score', value: String(this.result.score) },
      { label: 'Coins', value: String(this.result.coins) },
      { label: 'Lives', value: String(this.result.lives) },
    ];
    statColumns.forEach((column, index) => {
      const x = innerLeft + innerW * cxCols[index];
      this.add
        .text(x, statsTop + 7, column.label, {
          fontFamily: MENU_FONT,
          fontSize: '11px',
          color: MENU.inkSoft,
        })
        .setOrigin(0.5)
        .setDepth(14);
      this.add
        .text(x, statsTop + 30, column.value, {
          fontFamily: MENU_FONT,
          fontSize: '20px',
          color: index === 0 ? '#a3651b' : MENU.ink,
        })
        .setOrigin(0.5)
        .setDepth(14);
    });

    const dividerY = statsTop + statsH + 12;
    const divider = this.add.graphics().setDepth(13);
    divider.lineStyle(2, 0xd2a45c, 0.7);
    divider.lineBetween(innerLeft + 8, dividerY, innerRight - 8, dividerY);

    let cursor = dividerY + dividerH + 14;
    if (best) {
      const stripW = innerW - 8;
      const stripY = cursor + bestH / 2;
      this.add
        .rectangle(cx, stripY, stripW, bestH, 0xf8e6ba, 1)
        .setStrokeStyle(1, 0xe0be80, 0.9)
        .setDepth(13);
      this.add
        .text(innerLeft + 16, stripY, 'BEST ON THIS LEVEL', {
          fontFamily: MENU_FONT,
          fontSize: '9px',
          color: MENU.inkSoft,
        })
        .setOrigin(0, 0.5)
        .setDepth(14);
      this.add
        .text(innerRight - 14, stripY, `${best.coins} coins   ${best.score} pts`, {
          fontFamily: MENU_FONT,
          fontSize: '11px',
          color: MENU.ink,
        })
        .setOrigin(1, 0.5)
        .setDepth(14);
      cursor += bestH + 14;
    }

    const gap = 8;
    const buttonY = cursor + buttonH / 2;
    const addCompactButton = (
      x: number,
      width: number,
      label: string,
      variant: 'normal' | 'primary',
      onClick: () => void,
    ): void => {
      const button = new MenuButton(this, x, buttonY, label, {
        width,
        height: buttonH,
        fontSize: 12,
        variant,
        onClick,
      });
      button.setDepth(16);
    };

    if (this.complete && this.nextLevel) {
      const width = Math.min(176, (innerW - gap * 2) / 3);
      const start = cx - (width * 3 + gap * 2) / 2 + width / 2;
      addCompactButton(start, width, 'Level select', 'normal', () => this.toSelect());
      addCompactButton(start + width + gap, width, 'Retry', 'normal', () => this.retry());
      addCompactButton(start + (width + gap) * 2, width, 'Next', 'primary', () => {
        if (this.nextLevel) this.startNext(this.nextLevel.id);
      });
      return;
    }

    const width = Math.min(190, (innerW - gap) / 2);
    const start = cx - (width * 2 + gap) / 2 + width / 2;
    addCompactButton(start, width, 'Level select', 'normal', () => this.toSelect());
    if (this.complete) {
      addCompactButton(start + width + gap, width, 'Retry', 'primary', () => this.retry());
    } else {
      addCompactButton(start + width + gap, width, 'Try again', 'primary', () => this.retry());
    }
  }

  private buildButtons(cx: number, y: number, inner: number, u: number): void {
    const gap = 16 * u;
    const height = 50 * u;

    if (this.complete && this.nextLevel) {
      const width = Math.min(210 * u, (inner - gap * 2) / 3);
      const start = cx - (width * 3 + gap * 2) / 2 + width / 2;

      this.addButton(start, y, width, height, u, 'Level select', 'normal', () =>
        this.toSelect(),
      );
      this.addButton(start + width + gap, y, width, height, u, 'Retry', 'normal', () => this.retry());
      this.addButton(start + (width + gap) * 2, y, width, height, u, 'Next', 'primary', () => {
        if (this.nextLevel) this.startNext(this.nextLevel.id);
      });
      return;
    }

    if (this.complete) {
      const width = Math.min(220 * u, (inner - gap) / 2);
      const start = cx - (width * 2 + gap) / 2 + width / 2;
      this.addButton(start, y, width, height, u, 'Level select', 'normal', () =>
        this.toSelect(),
      );
      this.addButton(start + width + gap, y, width, height, u, 'Retry', 'primary', () => this.retry());
      return;
    }

    const width = Math.min(220 * u, (inner - gap) / 2);
    const start = cx - (width * 2 + gap) / 2 + width / 2;
    this.addButton(start, y, width, height, u, 'Level select', 'normal', () =>
      this.toSelect(),
    );
    this.addButton(start + width + gap, y, width, height, u, 'Try again', 'primary', () =>
      this.retry(),
    );
  }

  private addButton(
    x: number,
    y: number,
    width: number,
    height: number,
    u: number,
    label: string,
    variant: 'normal' | 'primary',
    onClick: () => void,
  ): void {
    const button = new MenuButton(this, x, y, label, {
      width,
      height,
      fontSize: Math.round(14 * u),
      variant,
      onClick,
    });
    button.setDepth(16);
  }

  private buildFooter(cx: number, y: number, maxWidth: number, u: number): void {
    const segments: Array<{ key: string; text: string }> = [];
    if (this.complete && this.nextLevel) {
      segments.push({ key: 'ENTER', text: 'Next' });
      segments.push({ key: 'ESC', text: 'Level select' });
      segments.push({ key: 'R', text: 'Retry' });
    } else if (this.complete) {
      // Final level: ENTER and ESC both open level select, so only list it once.
      segments.push({ key: 'ESC', text: 'Level select' });
      segments.push({ key: 'R', text: 'Retry' });
    } else {
      segments.push({ key: 'ENTER', text: 'Try again' });
      segments.push({ key: 'ESC', text: 'Level select' });
    }

    addHintBar(this, cx, y, segments, u, {
      depth: 18,
      color: MENU.inkSoft,
      maxWidth,
    });
  }

  private label(text: string, x: number, y: number, u: number, size: number): void {
    this.add
      .text(x, y, text, {
        fontFamily: MENU_FONT,
        fontSize: `${Math.max(8, Math.round(size * u))}px`,
        color: MENU.ink,
      })
      .setOrigin(0, 0.5)
      .setDepth(14);
  }

  private value(text: string, x: number, y: number, u: number, size: number): void {
    this.add
      .text(x, y, text, {
        fontFamily: MENU_FONT,
        fontSize: `${Math.max(8, Math.round(size * u))}px`,
        color: MENU.ink,
      })
      .setOrigin(1, 0.5)
      .setDepth(14);
  }

  /* ------------------------------------------------------------ routing */

  private startNext(levelId: string): void {
    if (!preparePlayPresentation()) return;
    gameState.startLevel(levelId);
    this.scene.start(SCENES.GAME, { levelId });
  }

  private retry(): void {
    if (!preparePlayPresentation()) return;
    gameState.startRun(this.result.levelId);
    this.scene.start(SCENES.GAME, { levelId: this.result.levelId });
  }

  private toSelect(): void {
    bus.emit('toast', { text: '' });
    gameState.reset();
    this.scene.start(SCENES.LEVEL_SELECT);
  }
}
