import Phaser from 'phaser';
import { SCENES } from '@/config/game';
import {
  CREDITS_CLOSING,
  CREDITS_SECTIONS,
  CREDITS_TITLE,
} from '@/content/credits';
import { fadeOutMusic, MUSIC, MUSIC_VOLUME, playMusic, unlockAudio } from '@/core/audio';
import { bindKeyOnce } from '@/systems/InputManager';
import { fullscreenReservedWidth } from '@/systems/MobileShell';
import { isCompactViewport, isTouchFirst, safeAreaBounds } from '@/systems/device';
import { MenuBackdrop } from '@/ui/menuBackdrop';
import { MenuButton } from '@/ui/MenuButton';
import { MENU_FONT } from '@/ui/menuTheme';

export interface CreditsData {
  /** Scene to return to when credits end or are skipped. */
  returnTo?: string;
}

const SCROLL_SPEED = 48; // px/s
const FAST_SPEED = 160; // px/s while holding Space/Down/pointer
/** How long "Thank you for playing!" holds before auto-fading back to menu. */
const CLOSING_HOLD_MS = 4500;
/** Fade-out duration for both music and screen on auto-return. */
const AUTO_FADE_MS = 2200;

/**
 * Movie-style rolling credits:
 * 1. Background dim overlay fades in alongside the ending music.
 * 2. Large game title fades in alone at center screen and holds briefly.
 * 3. Credits scroll smoothly up from below the bottom edge of the screen.
 * 4. Rests on "Thank you for playing!" until Enter or tap.
 */
export class CreditsScene extends Phaser.Scene {
  private returnTo: string = SCENES.TITLE;
  private backdrop?: MenuBackdrop;
  private roll?: Phaser.GameObjects.Container;
  private closing?: Phaser.GameObjects.Container;
  private rollEndY = 0;
  private phase: 'intro' | 'scroll' | 'closing' = 'intro';
  private holding = false;
  private downKey?: Phaser.Input.Keyboard.Key;
  private spaceKey?: Phaser.Input.Keyboard.Key;
  private closed = false;
  private autoExitTimer?: Phaser.Time.TimerEvent;

  constructor() {
    super(SCENES.CREDITS);
  }

  create(data: CreditsData = {}): void {
    this.returnTo = data.returnTo ?? SCENES.TITLE;
    this.phase = 'intro';
    this.holding = false;
    this.closed = false;

    unlockAudio(this);
    const key = this.cache.audio.exists(MUSIC.ending) ? MUSIC.ending : MUSIC.resultClear;
    playMusic(this, key, MUSIC_VOLUME.ending);

    this.downKey = this.input.keyboard?.addKey(Phaser.Input.Keyboard.KeyCodes.DOWN);
    this.spaceKey = this.input.keyboard?.addKey(Phaser.Input.Keyboard.KeyCodes.SPACE);
    this.input.on('pointerdown', this.onPointerDown, this);
    this.input.on('pointerup', this.onPointerUp, this);
    bindKeyOnce(this.input.keyboard, 'ESC', () => this.exit());
    bindKeyOnce(this.input.keyboard, 'ENTER', () => {
      if (this.phase === 'closing') this.exit();
    });

    this.scale.on(Phaser.Scale.Events.RESIZE, this.build, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.scale.off(Phaser.Scale.Events.RESIZE, this.build, this);
      this.input.off('pointerdown', this.onPointerDown, this);
      this.input.off('pointerup', this.onPointerUp, this);
      this.input.keyboard?.removeAllListeners();
      this.backdrop?.destroy();
      this.backdrop = undefined;
    });

    this.build();
  }

  private onPointerDown = (_p: Phaser.Input.Pointer, over: Phaser.GameObjects.GameObject[]): void => {
    if (over.some((o) => o instanceof MenuButton)) return;
    if (this.phase === 'closing') {
      this.exit();
      return;
    }
    this.holding = true;
  };

  private onPointerUp = (): void => {
    this.holding = false;
  };

  private exit(fadeOut = false): void {
    if (this.closed) return;
    this.closed = true;
    this.autoExitTimer?.remove();
    const goBack = (): void => {
      playMusic(this, MUSIC.menu, MUSIC_VOLUME.menu);
      if (this.returnTo === SCENES.SETTINGS) {
        this.scene.start(SCENES.SETTINGS);
      } else if (this.scene.isActive(this.returnTo) || this.scene.isPaused(this.returnTo)) {
        this.scene.stop();
      } else {
        this.scene.start(this.returnTo);
      }
    };
    if (!fadeOut) {
      // Manual Back/Skip/Enter returns immediately and restores menu music right away.
      goBack();
      return;
    }
    this.cameras.main.fadeOut(AUTO_FADE_MS, 12, 8, 18);
    fadeOutMusic(AUTO_FADE_MS, () => {
      if (this.sys.isActive()) goBack();
    });
  }

  private build(): void {
    const w = this.scale.width;
    const h = this.scale.height;
    if (w < 10 || h < 10) return;

    this.backdrop?.destroy();
    this.backdrop = undefined;
    this.tweens.killAll();
    this.children.removeAll(true);

    this.backdrop = new MenuBackdrop(this, w, h);
    const dim = this.add.rectangle(0, 0, w, h, 0x160f20, 0.72).setOrigin(0).setDepth(5);
    const compact = isCompactViewport(w, h);

    const { insets } = safeAreaBounds(w, h);
    const backBtn = new MenuButton(
      this,
      w - insets.right - fullscreenReservedWidth() - 56,
      insets.top + 32,
      this.returnTo === SCENES.SETTINGS ? '< Back' : 'Skip',
      {
        width: 92,
        height: 44,
        fontSize: 11,
        onClick: () => this.exit(),
      },
    ).setDepth(25);

    const titleSize = w < 700 ? 58 : compact ? 54 : 92;
    const roleSize = compact ? 10 : 13;
    const nameSize = compact ? 12 : 17;

    // Start the title dead-center; place the first credit past the bottom edge (h * 0.58).
    const roll = this.add.container(w / 2, h / 2).setDepth(10);

    const titleText = this.add
      .text(0, 0, CREDITS_TITLE, {
        fontFamily: '"Jersey20", "Arial Black", Impact, sans-serif',
        fontSize: `${titleSize}px`,
        color: '#fffcee',
        stroke: '#1f2e30',
        strokeThickness: 8,
        align: 'center',
      })
      .setOrigin(0.5, 0.5)
      .setShadow(0, 7, 'rgba(31,46,48,0.6)', 0);
    const titleRoom = w - 32;
    if (titleText.displayWidth > titleRoom) titleText.setScale(titleRoom / titleText.displayWidth);
    roll.add(titleText);

    // Guarantee zero credits are visible during the title fade-in and hold.
    let y = titleText.displayHeight / 2 + h * 0.58;

    for (const section of CREDITS_SECTIONS) {
      roll.add(
        this.add
          .text(0, y, section.role.toUpperCase(), {
            fontFamily: MENU_FONT,
            fontSize: `${roleSize}px`,
            color: '#ffd79a',
            align: 'center',
          })
          .setOrigin(0.5, 0),
      );
      y += roleSize + 12;

      for (const name of section.names) {
        roll.add(
          this.add
            .text(0, y, name, {
              fontFamily: MENU_FONT,
              fontSize: `${nameSize}px`,
              color: '#fff8e6',
              align: 'center',
              wordWrap: { width: Math.min(w - 64, 720) },
            })
            .setOrigin(0.5, 0),
        );
        y += nameSize + 10;
      }
      y += compact ? 32 : 52;
    }

    this.roll = roll;
    this.rollEndY = -y - 40;

    const closing = this.add.container(w / 2, h / 2).setDepth(12).setAlpha(0);
    closing.add(
      this.add
        .text(0, -14, CREDITS_CLOSING, {
          fontFamily: MENU_FONT,
          fontSize: `${compact ? 20 : 34}px`,
          color: '#fff8e6',
          stroke: '#3a2214',
          strokeThickness: 6,
          align: 'center',
        })
        .setOrigin(0.5),
    );
    closing.add(
      this.add
        .text(0, compact ? 28 : 42, isTouchFirst() ? 'TAP TO RETURN' : 'PRESS ENTER TO RETURN', {
          fontFamily: MENU_FONT,
          fontSize: `${compact ? 10 : 12}px`,
          color: '#ffd79a',
          align: 'center',
        })
        .setOrigin(0.5),
    );
    this.closing = closing;

    if (this.phase === 'intro') {
      dim.setAlpha(0);
      backBtn.setAlpha(0);
      titleText.setAlpha(0).setScale(titleText.scale * 0.94);
      const targetScale = titleText.scale / 0.94;
      this.tweens.add({ targets: dim, alpha: 0.72, duration: 800, ease: 'Sine.easeOut' });
      this.tweens.add({ targets: backBtn, alpha: 1, duration: 500, delay: 400, ease: 'Sine.easeOut' });
      this.tweens.add({
        targets: titleText,
        alpha: 1,
        scale: targetScale,
        duration: 1100,
        delay: 450,
        ease: 'Sine.easeOut',
        onComplete: () => {
          this.time.delayedCall(900, () => {
            if (!this.closed && this.phase === 'intro') this.phase = 'scroll';
          });
        },
      });
    }
  }

  override update(_time: number, delta: number): void {
    if (this.phase !== 'scroll' || !this.roll) return;
    const speed = this.holding || this.downKey?.isDown || this.spaceKey?.isDown ? FAST_SPEED : SCROLL_SPEED;
    this.roll.y -= (speed * Math.min(delta, 50)) / 1000;
    if (this.roll.y <= this.rollEndY) {
      this.phase = 'closing';
      this.roll.setVisible(false);
      if (this.closing) {
        this.tweens.add({ targets: this.closing, alpha: 1, duration: 700, ease: 'Sine.easeOut' });
      }
      this.autoExitTimer = this.time.delayedCall(CLOSING_HOLD_MS, () => this.exit(true));
    }
  }
}
