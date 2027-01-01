import Phaser from 'phaser';
import { SCENES } from '@/config/game';
import { bindKeyOnce } from '@/systems/InputManager';
import { save } from '@/systems/SaveManager';
import { fullscreen } from '@/systems/FullscreenController';
import { isCompactViewport, isTouchFirst } from '@/systems/device';
import { showMobileNotice } from '@/systems/MobileShell';
import { addCreamPanel, addHintBar, creamPanelSlice } from '@/ui/CreamPanel';
import { addCompactHeader, addCompactPanel } from '@/ui/compactLayout';
import { ConfirmDialog } from '@/ui/ConfirmDialog';
import { MenuBackdrop } from '@/ui/menuBackdrop';
import { MenuButton } from '@/ui/MenuButton';
import { ToggleSwitch } from '@/ui/ToggleSwitch';
import { applyMusicSetting, playSfx, unlockAudio } from '@/core/audio';
import {
  addDivider,
  addTitleBar,
  groundHeight,
  MENU,
  MENU_FONT,
  uiScale,
} from '@/ui/menuTheme';
import {
  layoutCompactSettingsGrid,
  layoutDesktopSettings,
  type SettingsGridCell,
} from '@/ui/settingsLayout';

interface Focusable {
  focus(on: boolean): void;
  activate(): void;
}

/**
 * Figma Settings screen: music + SFX pill switches, graphics and fullscreen
 * toggles, reset scores and delete saved data, each guarded by the cream
 * confirmation dialog.
 */
export class SettingsScene extends Phaser.Scene {
  private backdrop?: MenuBackdrop;
  private statusText?: Phaser.GameObjects.Text;
  private focusables: Focusable[] = [];
  private focusIndex = 0;
  private focusColumns = 1;
  private dialogOpen = false;
  private compact = false;
  private unsubscribeFullscreen?: () => void;

  constructor() {
    super(SCENES.SETTINGS);
  }

  create(): void {
    this.build();
    this.scale.on(Phaser.Scale.Events.RESIZE, this.build, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.scale.off(Phaser.Scale.Events.RESIZE, this.build, this);
      this.unsubscribeFullscreen?.();
      this.unsubscribeFullscreen = undefined;
      this.backdrop?.destroy();
    });
  }

  private build = (): void => {
    const w = this.scale.width;
    const h = this.scale.height;
    if (w < 10 || h < 10) return;

    this.unsubscribeFullscreen?.();
    this.unsubscribeFullscreen = undefined;
    this.backdrop?.destroy();
    this.children.removeAll(true);
    this.input.keyboard?.removeAllListeners();
    this.backdrop = new MenuBackdrop(this, w, h);
    this.focusables = [];
    this.focusIndex = 0;
    this.focusColumns = 1;
    this.statusText = undefined;

    // Short windows use the compact grid. Short touch devices also switch to
    // it so 44px controls never overflow the desktop single-column layout.
    if (isCompactViewport(w, h) || (isTouchFirst() && h < 560)) {
      this.compact = true;
      this.buildCompact(w, h);
      return;
    }

    this.compact = false;
    const u = uiScale(w, h);
    const groundY = h - groundHeight(h);
    const headingY = Phaser.Math.Clamp(h * 0.1, Math.max(42, 48 * u), 92 * u);
    const cx = w / 2;

    const titleBar = addTitleBar(this, w, u, headingY, 'SETTINGS');

    const menu = new MenuButton(this, titleBar.backX, titleBar.backY, '<  Menu', {
      width: titleBar.backW,
      height: titleBar.backH,
      fontSize: Math.round(16 * u),
      onClick: () => this.scene.start(SCENES.TITLE),
    });
    menu.setDepth(30);

    const creditsBtn = new MenuButton(
      this,
      w - (titleBar.backX - titleBar.backW / 2) - titleBar.backW / 2,
      titleBar.backY,
      'Credits',
      {
        width: titleBar.backW,
        height: titleBar.backH,
        fontSize: Math.round(15 * u),
        onClick: () => this.scene.start(SCENES.CREDITS, { returnTo: SCENES.SETTINGS }),
      },
    );
    creditsBtn.setDepth(30);

    const panelTop = titleBar.panelTop;
    const panelBottom = groundY - 24 * u;
    const panelW = Math.min(724 * u, w - 70 * u);
    const panelH = Math.max(120, panelBottom - panelTop);
    const rim = creamPanelSlice(panelW, panelH);
    const layout = layoutDesktopSettings({
      panelTop,
      panelBottom: panelTop + panelH,
      panelW,
      rim,
      u,
      touch: isTouchFirst(),
    });

    addCreamPanel(this, cx, panelTop + layout.panelH / 2, panelW, layout.panelH, 10);

    const centers = layout.stack.centers;
    const musicY = centers[0]!;
    const sfxY = centers[1]!;
    const graphicsY = centers[2]!;
    const fullscreenY = centers[3]!;
    const highScoreY = centers[4]!;
    const savedDataY = centers[5]!;
    const dividerY = layout.stack.dividerY ?? (fullscreenY + highScoreY) / 2;

    const leftX = cx - panelW * 0.41;
    const controlX = cx + panelW * 0.33;
    const buttonX = cx + panelW * 0.29;

    const music = new ToggleSwitch(this, controlX, musicY, {
      width: 132 * u,
      height: layout.toggleH,
      on: save.settings.music,
      onChange: (on) => {
        save.setMusic(on);
        unlockAudio(this);
        applyMusicSetting(this);
        this.showStatus(on ? 'Music enabled.' : 'Music muted.');
      },
    });
    music.setDepth(14);
    this.row('Music', leftX, musicY, u);
    this.focusables.push({
      focus: (on) => music.setFocused(on),
      activate: () => music.toggle(),
    });

    const sfx = new ToggleSwitch(this, controlX, sfxY, {
      width: 132 * u,
      height: layout.toggleH,
      on: save.settings.sfx,
      onChange: (on) => {
        save.setSfx(on);
        this.showStatus(on ? 'Sound effects enabled.' : 'Sound effects muted.');
      },
    });
    sfx.setDepth(14);
    this.row('SFX', leftX, sfxY, u);
    this.focusables.push({
      focus: (on) => sfx.setFocused(on),
      activate: () => sfx.toggle(),
    });

    const quality = new ToggleSwitch(this, controlX, graphicsY, {
      width: 132 * u,
      height: layout.toggleH,
      on: save.settings.graphics === 'high',
      onChange: (on) => {
        save.setGraphics(on ? 'high' : 'low');
        this.showStatus(on ? 'Graphics: High.' : 'Graphics: Low.');
      },
    });
    quality.setDepth(14);
    this.row('High graphics', leftX, graphicsY, u);
    this.focusables.push({
      focus: (on) => quality.setFocused(on),
      activate: () => quality.toggle(),
    });

    const fullscreenToggle = new ToggleSwitch(this, controlX, fullscreenY, {
      width: 132 * u,
      height: layout.toggleH,
      on: fullscreen.active,
      onChange: (on) => {
        const action = on ? fullscreen.enter() : fullscreen.exit();
        void action.then(() => fullscreenToggle.setOn(fullscreen.active, false));
      },
    });
    fullscreenToggle.setDepth(14);
    this.row('Full screen', leftX, fullscreenY, u);
    this.focusables.push({
      focus: (on) => fullscreenToggle.setFocused(on),
      activate: () => fullscreenToggle.toggle(),
    });
    this.unsubscribeFullscreen = fullscreen.subscribe((active) => {
      fullscreenToggle.setOn(active, false);
    });

    addDivider(this, cx, dividerY, panelW * 0.82, u, 13);

    this.row('High scores', leftX, highScoreY, u);
    const reset = new MenuButton(this, buttonX, highScoreY, 'Reset score', {
      width: 206 * u,
      height: layout.buttonH,
      fontSize: Math.round(13 * u),
      onClick: () => this.openResetDialog(),
    });
    reset.setDepth(14);
    this.focusables.push({
      focus: (on) => reset.setFocused(on),
      activate: () => reset.trigger(),
    });

    this.row('Saved data', leftX, savedDataY, u);
    const deleteButton = new MenuButton(this, buttonX, savedDataY, 'Delete data', {
      width: 206 * u,
      height: layout.buttonH,
      fontSize: Math.round(13 * u),
      variant: 'danger',
      onClick: () => this.openDeleteDialog(),
    });
    deleteButton.setDepth(14);
    this.focusables.push({
      focus: (on) => deleteButton.setFocused(on),
      activate: () => deleteButton.trigger(),
    });

    this.statusText = this.add
      .text(cx, layout.statusY, '', {
        fontFamily: MENU_FONT,
        fontSize: `${layout.statusFontSize}px`,
        color: MENU.inkSoft,
      })
      .setOrigin(0.5)
      .setDepth(14);

    addHintBar(
      this,
      cx,
      layout.hintY,
      [
        { key: 'UP / DOWN', text: 'Select' },
        { key: 'ENTER', text: 'Change' },
        { key: 'ESC', text: 'Back' },
      ],
      u,
      {
        depth: 14,
        color: MENU.inkSoft,
        maxWidth: layout.hintMaxWidth,
      },
    );

    this.setFocus(0);
    this.bindKeys();
  };

  /**
   * Compact layout: a grid of label-above-control tiles (three columns on
   * landscape phones, two on narrow portrait windows) keeps every control at
   * touch size. Status messages use the DOM notice so they never squeeze the
   * tiles.
   */
  private buildCompact(w: number, h: number): void {
    void w;
    void h;
    const header = addCompactHeader(this, 'SETTINGS', () => this.scene.start(SCENES.TITLE));
    const panel = addCompactPanel(this, header, { maxWidth: 720, minHeight: 232 });

    const grid = layoutCompactSettingsGrid({
      innerLeft: panel.innerLeft,
      innerRight: panel.innerRight,
      innerTop: panel.innerTop,
      innerBottom: panel.innerBottom,
    });
    this.focusColumns = grid.columns;

    const cell = (index: number): SettingsGridCell => grid.cells[index]!;
    const label = (text: string, index: number): void => {
      const target = cell(index);
      const textObj = this.add
        .text(target.centerX, target.labelY, text, {
          fontFamily: MENU_FONT,
          fontSize: `${grid.labelFontSize}px`,
          color: MENU.ink,
        })
        .setOrigin(0.5)
        .setDepth(14);
      if (textObj.displayWidth > grid.labelMaxWidth) {
        textObj.setScale(grid.labelMaxWidth / textObj.displayWidth);
      }
    };
    const buttonFont = Math.max(
      10,
      Math.min(12, Math.round(grid.controlHeight * 0.27)),
    );

    const musicCell = cell(0);
    const music = new ToggleSwitch(this, musicCell.centerX, musicCell.controlY, {
      width: grid.toggleWidth,
      height: grid.controlHeight,
      on: save.settings.music,
      onChange: (on) => {
        save.setMusic(on);
        unlockAudio(this);
        applyMusicSetting(this);
        this.showStatus(on ? 'Music enabled.' : 'Music muted.');
      },
    });
    music.setDepth(14);
    label('Music', 0);
    this.focusables.push({
      focus: (on) => music.setFocused(on),
      activate: () => music.toggle(),
    });

    const sfxCell = cell(1);
    const sfx = new ToggleSwitch(this, sfxCell.centerX, sfxCell.controlY, {
      width: grid.toggleWidth,
      height: grid.controlHeight,
      on: save.settings.sfx,
      onChange: (on) => {
        save.setSfx(on);
        this.showStatus(on ? 'Sound effects enabled.' : 'Sound effects muted.');
      },
    });
    sfx.setDepth(14);
    label('SFX', 1);
    this.focusables.push({
      focus: (on) => sfx.setFocused(on),
      activate: () => sfx.toggle(),
    });

    const graphicsCell = cell(2);
    const quality = new ToggleSwitch(this, graphicsCell.centerX, graphicsCell.controlY, {
      width: grid.toggleWidth,
      height: grid.controlHeight,
      on: save.settings.graphics === 'high',
      onChange: (on) => {
        save.setGraphics(on ? 'high' : 'low');
        this.showStatus(on ? 'Graphics: High.' : 'Graphics: Low.');
      },
    });
    quality.setDepth(14);
    label('HD graphics', 2);
    this.focusables.push({
      focus: (on) => quality.setFocused(on),
      activate: () => quality.toggle(),
    });

    const fullscreenCell = cell(3);
    const fullscreenToggle = new ToggleSwitch(
      this,
      fullscreenCell.centerX,
      fullscreenCell.controlY,
      {
        width: grid.toggleWidth,
        height: grid.controlHeight,
        on: fullscreen.active,
        onChange: (on) => {
          const action = on ? fullscreen.enter() : fullscreen.exit();
          void action.then(() => fullscreenToggle.setOn(fullscreen.active, false));
        },
      },
    );
    fullscreenToggle.setDepth(14);
    label('Full screen', 3);
    this.focusables.push({
      focus: (on) => fullscreenToggle.setFocused(on),
      activate: () => fullscreenToggle.toggle(),
    });
    this.unsubscribeFullscreen = fullscreen.subscribe((active) => {
      fullscreenToggle.setOn(active, false);
    });

    if (grid.dividerY !== null) {
      const divider = this.add.graphics().setDepth(13);
      divider.lineStyle(2, 0xd2a45c, 0.7);
      divider.lineBetween(grid.dividerLeft, grid.dividerY, grid.dividerRight, grid.dividerY);
    }

    const resetCell = cell(4);
    label('High scores', 4);
    const reset = new MenuButton(this, resetCell.centerX, resetCell.controlY, 'Reset score', {
      width: grid.buttonWidth,
      height: grid.controlHeight,
      fontSize: buttonFont,
      onClick: () => this.openResetDialog(),
    });
    reset.setDepth(14);
    this.focusables.push({
      focus: (on) => reset.setFocused(on),
      activate: () => reset.trigger(),
    });

    const deleteCell = cell(5);
    label('Saved data', 5);
    const deleteButton = new MenuButton(this, deleteCell.centerX, deleteCell.controlY, 'Delete data', {
      width: grid.buttonWidth,
      height: grid.controlHeight,
      fontSize: buttonFont,
      variant: 'danger',
      onClick: () => this.openDeleteDialog(),
    });
    deleteButton.setDepth(14);
    this.focusables.push({
      focus: (on) => deleteButton.setFocused(on),
      activate: () => deleteButton.trigger(),
    });

    this.setFocus(0);
    this.bindKeys();
  }

  private bindKeys(): void {
    bindKeyOnce(this.input.keyboard, 'UP', () => this.moveFocus(-1));
    bindKeyOnce(this.input.keyboard, 'W', () => this.moveFocus(-1));
    bindKeyOnce(this.input.keyboard, 'DOWN', () => this.moveFocus(1));
    bindKeyOnce(this.input.keyboard, 'S', () => this.moveFocus(1));
    bindKeyOnce(this.input.keyboard, 'LEFT', () => this.moveFocus(-1, true));
    bindKeyOnce(this.input.keyboard, 'A', () => this.moveFocus(-1, true));
    bindKeyOnce(this.input.keyboard, 'RIGHT', () => this.moveFocus(1, true));
    bindKeyOnce(this.input.keyboard, 'D', () => this.moveFocus(1, true));
    bindKeyOnce(this.input.keyboard, 'ENTER', () => this.activateFocus());
    bindKeyOnce(this.input.keyboard, 'SPACE', () => this.activateFocus());
    bindKeyOnce(this.input.keyboard, 'ESC', () => {
      if (!this.dialogOpen) this.scene.start(SCENES.TITLE);
    });
  }

  private row(label: string, x: number, y: number, u: number): void {
    this.add
      .text(x, y, label, {
        fontFamily: MENU_FONT,
        fontSize: `${Math.max(9, Math.round(18 * u))}px`,
        color: MENU.ink,
      })
      .setOrigin(0, 0.5)
      .setDepth(14);
  }

  private setFocus(index: number): void {
    if (this.focusables.length === 0) return;
    const total = this.focusables.length;
    this.focusIndex = ((index % total) + total) % total;
    this.focusables.forEach((item, i) => item.focus(i === this.focusIndex));
  }

  private moveFocus(delta: number, horizontal = false): void {
    if (this.dialogOpen) return;
    const total = this.focusables.length;
    if (total === 0) return;
    const before = this.focusIndex;

    if (horizontal) {
      if (this.focusColumns <= 1) return;
      const cols = this.focusColumns;
      const row = Math.floor(this.focusIndex / cols);
      const col = this.focusIndex % cols;
      const rowStart = row * cols;
      const rowCount = Math.min(cols, total - rowStart);
      const nextCol = (((col + delta) % rowCount) + rowCount) % rowCount;
      this.setFocus(rowStart + nextCol);
    } else if (this.focusColumns > 1) {
      const cols = this.focusColumns;
      const rows = Math.ceil(total / cols);
      const row = Math.floor(this.focusIndex / cols);
      const col = this.focusIndex % cols;
      const nextRow = (((row + delta) % rows) + rows) % rows;
      const rowStart = nextRow * cols;
      const rowCount = Math.min(cols, total - rowStart);
      this.setFocus(rowStart + Math.min(col, rowCount - 1));
    } else {
      this.setFocus(this.focusIndex + delta);
    }

    if (this.focusIndex !== before) playSfx(this, 'menu-move');
  }

  private activateFocus(): void {
    if (this.dialogOpen) return;
    this.focusables[this.focusIndex]?.activate();
  }

  private openResetDialog(): void {
    if (this.dialogOpen) return;
    this.dialogOpen = true;
    new ConfirmDialog(this, {
      title: 'RESET SCORE?',
      message: 'Clear all saved level high scores?\nThis cannot be undone.',
      confirmLabel: 'Reset score',
      onConfirm: () => {
        this.dialogOpen = false;
        save.resetScores();
        this.showStatus('High scores cleared.');
      },
      onCancel: () => {
        this.dialogOpen = false;
      },
    });
  }

  private openDeleteDialog(): void {
    if (this.dialogOpen) return;
    this.dialogOpen = true;
    new ConfirmDialog(this, {
      title: 'DELETE DATA?',
      message: 'Delete all progress, unlocks, settings and scores?\nThis cannot be undone.',
      confirmLabel: 'Delete data',
      onConfirm: () => {
        this.dialogOpen = false;
        save.reset();
        this.build();
        this.showStatus('Saved data deleted.');
      },
      onCancel: () => {
        this.dialogOpen = false;
      },
    });
  }

  private showStatus(message: string): void {
    if (this.compact) {
      showMobileNotice(message);
      return;
    }
    const status = this.statusText;
    if (!status) return;
    status.setText(message);
    this.time.delayedCall(1800, () => {
      if (status.active && status.text === message) status.setText('');
    });
  }
}
