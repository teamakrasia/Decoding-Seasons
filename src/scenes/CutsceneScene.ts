import Phaser from 'phaser';
import { GAME, SCENES } from '@/config/game';
import { WORLD1_BACKDROPS } from '@/config/backdrops';
import { THEMES } from '@/config/theme';
import {
  CUTSCENES,
  SPEAKERS,
  type Beat,
  type CutsceneEffect,
  type CutsceneId,
  type Speaker,
} from '@/content/cutscenes';
import {
  currentMusicRequest,
  MUSIC,
  MUSIC_VOLUME,
  playMusic,
  playSfx,
  unlockAudio,
} from '@/core/audio';
import { bindKeyOnce, input } from '@/systems/InputManager';
import { fullscreenReservedWidth } from '@/systems/MobileShell';
import { save } from '@/systems/SaveManager';
import { isCompactViewport, isTouchFirst, safeAreaBounds } from '@/systems/device';
import { endingLineup } from '@/ui/endingLayout';
import {
  addCompactCreamPanel,
  addCreamPanel,
  compactPanelRim,
  creamPanelSlice,
} from '@/ui/CreamPanel';
import { createBakedProceduralBackground, createBakedScenery, createBakedSpringSky } from '@/core/bakedScenery';
import { MenuBackdrop } from '@/ui/menuBackdrop';
import { MenuButton } from '@/ui/MenuButton';
import { MENU, MENU_FONT, uiScale } from '@/ui/menuTheme';

export interface CutsceneData {
  id: CutsceneId;
  /** Runs once the scene ends or is skipped. */
  onDone: (from: Phaser.Scene) => void;
  /** Draw the meadow menu backdrop instead of dimming what is underneath. */
  backdrop?: boolean;
}

const TYPE_MS = 18;
const FLICKER_STEP_MS = 360; // slow enough to stay under three flashes a second
const FLICKER_SEASONS = ['spring', 'summer', 'rainy', 'autumn', 'winter'] as const;
const WORDLESS_MS = FLICKER_STEP_MS * FLICKER_SEASONS.length;
const SKY_MS = 3000;
const THE_END_MS = 3800;
const ENDING_SKIES = FLICKER_SEASONS;
const CONFETTI = [0xff8ba5, 0xffd166, 0x7ef2d0, 0x9fd8ff, 0xf5a623];
const CORE_DARK = 0x12040a;
const CODE_ROWS = 18;
/** What Patch falls past on the way into Core.dll. */
const CORE_LINES = [
  'call heat()  // undefined',
  'season[5] = undefined;',
  'wind.take();',
  'return null;',
  'ERROR 500',
  'freeze(patch);',
  'import rain from null;',
  'deploy("v2.0", Friday);',
];

const reducedMotion = (): boolean =>
  Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);

export interface PlayCutsceneOptions {
  /** Play the cutscene even if the player has already seen it (e.g. New Game). */
  replay?: boolean;
}

/**
 * Play a cutscene in place of `from`, unless the player has already seen it,
 * in which case `onDone` runs straight away. Pass `replay: true` to always play.
 */
export function playCutscene(
  from: Phaser.Scene,
  id: CutsceneId,
  onDone: CutsceneData['onDone'],
  options: PlayCutsceneOptions = {},
): void {
  if (!options.replay && save.hasSeen(id)) {
    onDone(from);
    return;
  }
  from.scene.start(SCENES.CUTSCENE, { id, onDone, backdrop: true } satisfies CutsceneData);
}

/**
 * Play the unseen cutscenes in `ids`, one after another, on top of `from`,
 * which keeps drawing but ignores keys and taps until the last one ends.
 */
export function overlayCutscene(from: Phaser.Scene, ...ids: CutsceneId[]): void {
  const queue = ids.filter((id) => !save.hasSeen(id));
  if (queue.length === 0) return;
  const setInput = (enabled: boolean): void => {
    from.input.enabled = enabled;
    if (from.input.keyboard) from.input.keyboard.enabled = enabled;
  };
  const release = (): void => {
    setInput(true);
    from.scene.stop(SCENES.CUTSCENE);
  };

  // Snapshot once, before the first scene swaps the track.
  const resumeMusic = currentMusicRequest();
  const playNext = (): void => {
    const id = queue.shift();
    if (!id) {
      from.events.off(Phaser.Scenes.Events.SHUTDOWN, release);
      setInput(true);
      if (resumeMusic) playMusic(from, resumeMusic.key, resumeMusic.volume);
      return;
    }
    from.scene.launch(SCENES.CUTSCENE, {
      id,
      // Next tick, so the closing key press is not handled a second time.
      onDone: () => from.time.delayedCall(0, playNext),
    } satisfies CutsceneData);
  };

  setInput(false);
  from.events.once(Phaser.Scenes.Events.SHUTDOWN, release);
  playNext();
}

/**
 * Small handheld-style dialogue scene: portrait, typewriter box, skip button.
 * Enter, Space or a tap advances; Esc or Skip ends the whole scene.
 */
export class CutsceneScene extends Phaser.Scene {
  private cutscene!: CutsceneData;
  private index = 0;
  private line = '';
  private shown = 0;
  private closed = false;
  private text?: Phaser.GameObjects.Text;
  private typing?: Phaser.Time.TimerEvent;
  private wordless?: Phaser.Time.TimerEvent;
  private flicker?: Phaser.Time.TimerEvent;
  private backdrop?: MenuBackdrop;
  private shadow?: Phaser.GameObjects.Graphics;
  private ice: Phaser.GameObjects.Graphics[] = [];
  private faller?: Phaser.GameObjects.Image;
  private codeRain: Phaser.GameObjects.Text[] = [];
  private beatStartedAt = 0;
  private skyLayer?: Phaser.GameObjects.Container;
  private skyName?: Phaser.GameObjects.Text;
  private skyIndex = -1;
  private lastSpeaker?: string;

  constructor() {
    super(SCENES.CUTSCENE);
  }

  create(data: CutsceneData): void {
    this.cutscene = data;
    this.index = 0;
    this.closed = false;
    this.scene.bringToTop();

    // Story underscore. For overlay chats the underlying scene restores its own
    // track in `overlayCutscene`'s onDone; normal cutscenes hand off to the
    // destination scene, which fades in its track.
    unlockAudio(this);
    const pickMusic = (preferred: string, fallback: string, vol: number) =>
      playMusic(this, this.cache.audio.exists(preferred) ? preferred : fallback, vol);
    if (data.id === 'ending') {
      // Hide ResultScene completely so the victory card never bleeds through season crossfades.
      this.scene.setVisible(false, SCENES.RESULT);
      pickMusic(MUSIC.ending, MUSIC.resultClear, MUSIC_VOLUME.ending);
    } else if (data.id === 'boss-intro') {
      pickMusic(MUSIC.bossCutscene, MUSIC.cutscene, MUSIC_VOLUME.bossCutscene);
    } else if (data.id === 'boss-last-hp') {
      const key = this.cache.audio.exists(MUSIC.bossFinalCutscene)
        ? MUSIC.bossFinalCutscene
        : this.cache.audio.exists(MUSIC.bossCutscene)
          ? MUSIC.bossCutscene
          : MUSIC.cutscene;
      playMusic(this, key, MUSIC_VOLUME.bossFinalCutscene);
    } else if (data.id === 'definition') {
      const key = this.cache.audio.exists(MUSIC.bossDefeatCutscene)
        ? MUSIC.bossDefeatCutscene
        : this.cache.audio.exists(MUSIC.afterBoss)
          ? MUSIC.afterBoss
          : MUSIC.cutscene;
      playMusic(this, key, MUSIC_VOLUME.bossDefeatCutscene);
    } else if (data.id === 'epilogue') {
      pickMusic(MUSIC.afterBoss, MUSIC.cutscene, MUSIC_VOLUME.afterBoss);
    } else {
      playMusic(this, MUSIC.cutscene, MUSIC_VOLUME.cutscene);
    }
    this.input.once('pointerdown', () => unlockAudio(this));
    this.input.keyboard?.once('keydown', () => unlockAudio(this));

    this.input.on('pointerup', this.handlePointer, this);
    bindKeyOnce(this.input.keyboard, 'ENTER', () => this.advance());
    bindKeyOnce(this.input.keyboard, 'SPACE', () => this.advance());
    bindKeyOnce(this.input.keyboard, 'ESC', () => this.finish());
    this.scale.on(Phaser.Scale.Events.RESIZE, this.build, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.scale.off(Phaser.Scale.Events.RESIZE, this.build, this);
      this.input.off('pointerup', this.handlePointer, this);
      this.input.keyboard?.removeAllListeners();
      this.backdrop?.destroy();
      this.backdrop = undefined;
    });

    this.showBeat();
  }

  private get beats(): Beat[] {
    return CUTSCENES[this.cutscene.id];
  }

  private showBeat(): void {
    const beat = this.beats[this.index];
    this.typing?.remove();
    this.wordless?.remove();
    this.flicker?.remove();
    this.cameras.main.resetFX();

    this.line = beat.say?.[1] ?? '';
    this.shown = 0;
    this.beatStartedAt = this.time.now;
    this.build();
    this.runEffects(beat.effects ?? []);

    if (!beat.say) {
      if (beat.effects?.includes('the-end')) {
        this.wordless = this.time.delayedCall(THE_END_MS, () => this.advance());
        return;
      }
      if (beat.hold) return;
      const ms = beat.effects?.includes('seasons') ? SKY_MS * ENDING_SKIES.length : WORDLESS_MS;
      this.wordless = this.time.delayedCall(ms, () => this.advance());
      return;
    }
    this.typing = this.time.addEvent({
      delay: (beat.say && (SPEAKERS[beat.say[0]] as Speaker).typeMs) || TYPE_MS,
      repeat: this.line.length - 1,
      callback: () => {
        this.shown += 1;
        this.text?.setText(this.line.slice(0, this.shown));
      },
    });
  }

  private advance(): void {
    if (this.closed) return;
    if (this.shown < this.line.length) {
      this.typing?.remove();
      this.shown = this.line.length;
      this.text?.setText(this.line);
      return;
    }
    this.index += 1;
    if (this.index < this.beats.length) this.showBeat();
    else this.finish();
  }

  private finish(): void {
    if (this.closed) return;
    const id = this.cutscene.id;
    this.closed = true;
    save.markSeen(id);
    input.clearTransient();
    if (id === 'ending') {
      // Stop ResultScene cleanly and hand straight off to CreditsScene (scene.start stops this scene).
      this.scene.stop(SCENES.RESULT);
      this.scene.start(SCENES.CREDITS, { returnTo: SCENES.TITLE });
      return;
    }
    this.scene.stop();
    this.cutscene.onDone(this);
  }

  private handlePointer(
    _pointer: Phaser.Input.Pointer,
    over: Phaser.GameObjects.GameObject[],
  ): void {
    if (!over.some((object) => object instanceof MenuButton)) this.advance();
  }

  override update(time: number): void {
    if (this.codeRain.length > 0 && !reducedMotion()) this.moveFall(time);
    if (this.skyLayer) this.paintSky(time);
  }

  private runEffects(effects: CutsceneEffect[]): void {
    if (effects.includes('crack')) playSfx(this, 'shield-break');
    if (reducedMotion()) return;
    if (effects.includes('crack')) this.openGround();
    if (effects.includes('fall')) this.cameras.main.fadeIn(350, 18, 4, 10);
    if (effects.includes('shake')) this.cameras.main.shake(420, 0.01);
    if (effects.includes('tear')) this.tear();
    if (effects.includes('shadow') && this.shadow) {
      this.tweens.add({ targets: this.shadow, alpha: { from: 0, to: this.shadow.alpha }, duration: 700 });
    }
    // It lingers a moment too long, then goes.
    if (effects.includes('vanish') && this.shadow) {
      this.tweens.add({ targets: this.shadow, alpha: 0, delay: 1100, duration: 500 });
    }
    if (!effects.includes('flicker')) return;

    const wash = this.add
      .rectangle(0, 0, this.scale.width, this.scale.height, THEMES.spring.sky, 0.7)
      .setOrigin(0)
      .setDepth(9);
    let step = 0;
    this.flicker = this.time.addEvent({
      delay: FLICKER_STEP_MS,
      repeat: FLICKER_SEASONS.length - 1,
      callback: () => {
        step += 1;
        const season = FLICKER_SEASONS[step];
        if (season) wash.setFillStyle(THEMES[season].sky, 0.7);
        else wash.destroy();
      },
    });
  }

  /** Red strips that slide in from alternate sides, like a torn frame. */
  private tear(): void {
    const { width, height } = this.scale;
    [0.18, 0.37, 0.55, 0.71, 0.86].forEach((at, i) => {
      const bar = this.add
        .rectangle(i % 2 ? width : -width, height * at, width, 6 + (i % 3) * 8, 0x7a1220, 0.85)
        .setOrigin(0, 0.5)
        .setDepth(9);
      this.tweens.add({
        targets: bar,
        x: 0,
        duration: 260,
        delay: i * 90,
        hold: 500,
        yoyo: true,
        onComplete: () => bar.destroy(),
      });
    });
  }

  /* ------------------------------------------------------------- layout */

  private build(): void {
    const w = this.scale.width;
    const h = this.scale.height;
    if (w < 10 || h < 10) return;

    this.backdrop?.destroy();
    this.backdrop = undefined;
    this.text = undefined;
    this.shadow = undefined;
    this.ice = [];
    this.faller = undefined;
    this.codeRain = [];
    this.skyLayer = undefined;
    this.skyName = undefined;
    this.skyIndex = -1;
    // Hops and confetti would otherwise keep running on destroyed objects after a resize.
    this.tweens.killAll();
    this.children.removeAll(true);
    if (this.cutscene.backdrop) this.backdrop = new MenuBackdrop(this, w, h);

    const isEnding = this.cutscene.id === 'ending';
    const isParty = isEnding && this.beats.slice(0, this.index + 1).some((beat) => beat.effects?.includes('party'));
    // Always interactive, so taps never reach the scenes underneath.
    // During ending (before party), use an opaque backing so ResultScene never bleeds through.
    this.add
      .rectangle(0, 0, w, h, isEnding ? 0x160f20 : 0x1b1208, this.cutscene.backdrop || isParty ? 0.001 : isEnding ? 1 : 0.52)
      .setOrigin(0)
      .setDepth(isParty ? 1 : 8)
      .setInteractive();

    // Subtle cinematic letterbox bars on non-compact screens.
    const barH = isCompactViewport(w, h) ? 14 : 28;
    this.add.rectangle(0, 0, w, barH, 0x0b0712, 0.72).setOrigin(0).setDepth(14);
    this.add.rectangle(0, h - barH, w, barH, 0x0b0712, 0.72).setOrigin(0).setDepth(14);

    const { insets } = safeAreaBounds(w, h);
    new MenuButton(
      this,
      w - insets.right - fullscreenReservedWidth() - 56,
      insets.top + 32,
      'Skip',
      {
        width: 92,
        height: 44,
        fontSize: 11,
        onClick: () => this.finish(),
      },
    ).setDepth(20);

    // The shadow stays for every beat after the one that brings it in.
    if (this.beats.slice(0, this.index + 1).some((beat) => beat.effects?.includes('shadow'))) {
      this.drawShadow(w, h);
    }
    if (this.beats[this.index]?.effects?.includes('crack')) this.drawIce(w, h);
    // Like the shadow, the fall carries on behind every later line.
    if (this.beats.slice(0, this.index + 1).some((beat) => beat.effects?.includes('fall'))) {
      this.drawFall(w, h);
    }

    const effects = this.beats[this.index]?.effects;
    if (effects?.includes('seasons')) this.drawSeasons(w, h);
    // The party stays for every beat after the one that starts it.
    if (this.beats.slice(0, this.index + 1).some((beat) => beat.effects?.includes('party'))) {
      this.drawParty(w, h);
    }
    if (effects?.includes('the-end')) this.drawTheEnd(w, h);

    const spoken = this.beats[this.index]?.say;
    if (spoken) this.drawBox(w, h, SPEAKERS[spoken[0]]);
  }

  /** A broken error window in silhouette, above the dialogue box. */
  private drawShadow(w: number, h: number): void {
    const width = Math.min(h * 0.6, w * 0.5);
    const height = width * 0.66;
    const bar = height * 0.2;
    const x = (w - width) / 2;
    const y = h * 0.32 - height / 2;
    const g = this.add.graphics().setDepth(9).setAlpha(0.9);
    g.fillStyle(0x1a070c).fillRect(x, y, width, height);
    g.fillStyle(0x4a1620).fillRect(x + 6, y + 6, width - 12, bar);
    // Close button.
    const c = bar * 0.55;
    const cx = x + width - 6 - c;
    const cy = y + 6 + bar / 2;
    g.lineStyle(3, 0xa83b2a).lineBetween(cx - c / 2, cy - c / 2, cx + c / 2, cy + c / 2);
    g.lineBetween(cx - c / 2, cy + c / 2, cx + c / 2, cy - c / 2);
    // Broken lines where the message should be.
    [0.62, 0.4, 0.51].forEach((length, i) => {
      g.fillStyle(0x4a1620);
      g.fillRect(x + width * 0.12, y + height * (0.42 + i * 0.17), width * length, height * 0.07);
    });
    this.shadow = g;
  }

  /** Patch with feet at (x, y), about as tall as before (29px art at h / 180). */
  private addPatch(x: number, y: number, h: number, anim: 'idle' | 'fall'): Phaser.GameObjects.Image {
    const key = `hero-v2-hd-${anim}`;
    const frame = this.anims.get(key).frames[0]!.textureFrame;
    return this.add
      .image(x, y, 'hero-v2-hd', frame)
      .setOrigin(0.5, 46 / 64)
      .setScale(Math.max(2, Math.round(h / 180)) / 3)
      .setDepth(9);
  }

  /** An ice floor, already cracked down the middle beneath Patch. */
  private drawIce(w: number, h: number): void {
    const top = h * 0.55;
    const seam = [0, -14, 10, -8, 16, -10, 0].map(
      (dx, i, all) => new Phaser.Math.Vector2(w / 2 + dx, top + ((h - top) * i) / (all.length - 1)),
    );
    // The dark that shows once the halves slide apart.
    this.add.rectangle(0, top, w, h - top, CORE_DARK).setOrigin(0).setDepth(9);
    this.ice = [-1, 1].map((side) => {
      const edge = side < 0 ? 0 : w;
      const g = this.add.graphics().setDepth(9);
      g.fillStyle(0xbcdcee).fillPoints(
        [new Phaser.Math.Vector2(edge, top), ...seam, new Phaser.Math.Vector2(edge, h)],
        true,
      );
      g.fillStyle(0xf2fbff).fillRect(side < 0 ? 0 : w / 2, top, w / 2, 8);
      g.lineStyle(3, 0x4d7f9e).strokePoints(seam);
      [1, 3, 5].forEach((i) => {
        const from = seam[i]!;
        const reach = side * (40 + i * 18);
        g.lineBetween(from.x, from.y, from.x + reach * 0.5, from.y - 12);
        g.lineBetween(from.x + reach * 0.5, from.y - 12, from.x + reach, from.y + 6);
      });
      return g;
    });
    this.faller = this.addPatch(w / 2, top, h, 'idle');
  }

  /** The halves part, then Patch drops through. */
  private openGround(): void {
    this.ice.forEach((half, i) => {
      this.tweens.add({
        targets: half,
        x: (i ? 1 : -1) * this.scale.width * 0.2,
        delay: 700,
        duration: 500,
        ease: 'Quad.easeIn',
      });
    });
    this.tweens.add({
      targets: this.faller,
      y: this.scale.height + 120,
      delay: 1000,
      duration: 650,
      ease: 'Quad.easeIn',
    });
  }

  private drawFall(w: number, h: number): void {
    this.add.rectangle(0, 0, w, h, CORE_DARK).setOrigin(0).setDepth(9);
    const size = Math.max(12, Math.round(h / 50));
    this.codeRain = Array.from({ length: CODE_ROWS }, (_, i) => {
      const line = this.add
        .text(0, 0, CORE_LINES[i % CORE_LINES.length]!, {
          fontFamily: GAME.MONO,
          fontSize: `${size + (i % 3) * 2}px`,
          color: '#e0564a',
        })
        .setAlpha(0.35 + (i % 4) * 0.15)
        .setDepth(9);
      // Golden-ratio steps spread the columns evenly without randomness.
      return line.setX(((i * 0.618) % 1) * Math.max(0, w - line.width - 16) + 8);
    });
    this.faller = this.addPatch(w / 2, h * 0.3, h, 'fall');
    this.moveFall(reducedMotion() ? 0 : this.time.now);
  }

  /** Positions depend only on the clock, so a new line of dialogue causes no jump. */
  private moveFall(time: number): void {
    const h = this.scale.height;
    // One row each and one speed, so lines never run into each other.
    const step = (h + 48) / CODE_ROWS;
    this.codeRain.forEach((line, i) => {
      line.y = Phaser.Math.Wrap(i * step - time * 0.25, -24, h + 24);
    });
    this.faller?.setY(h * 0.3 + Math.sin(time / 260) * 6).setAngle(Math.sin(time / 420) * 9);
  }

  /** Builds the real painted level backdrop (exact sky, sun & clouds) for a given season. */
  private makeSeasonBackdrop(season: keyof typeof THEMES, w: number, h: number): Phaser.GameObjects.Container {
    const theme = THEMES[season];
    const pan = 180;
    const targetW = w + pan;
    const container = this.add.container(0, 0).setDepth(9);

    // Solid full-bleed season sky base so zero black edge or void can ever appear.
    container.add(this.add.rectangle(-20, -20, targetW + 60, h + 40, theme.sky, 1).setOrigin(0, 0));

    if (season !== 'spring' && season in WORLD1_BACKDROPS) {
      const art = WORLD1_BACKDROPS[season as keyof typeof WORLD1_BACKDROPS];
      if (this.textures.exists(art.texture)) {
        const bg = this.add.image(0, 0, art.texture).setOrigin(0, 0);
        const scale = Math.max(targetW / bg.width, h / bg.height);
        bg.setScale(scale);
        container.add(bg);

        if (art.sun && this.textures.exists(art.sun.texture)) {
          const sun = this.add
            .image(art.sun.x * bg.displayWidth, art.sun.y * bg.displayHeight, art.sun.texture)
            .setOrigin(0.5, 0.5)
            .setScale(scale);
          container.add(sun);
        }

        if (this.textures.exists(art.clouds.texture)) {
          const clouds = this.add.image(0, 0, art.clouds.texture).setOrigin(0, 0).setScale(scale);
          const cw = clouds.displayWidth;
          container.add(clouds);
          for (let cx = cw; cx < targetW + cw; cx += cw) {
            container.add(this.add.image(cx, 0, art.clouds.texture).setOrigin(0, 0).setScale(scale));
          }
        }
        return container;
      }
    }

    // Spring (or fallback): use the exact spring sky gradient + baked scenery spanning the full pan width.
    const view = { x: 0, y: 0, width: targetW, height: h, zoom: 1 };
    const parts =
      season === 'spring'
        ? [...createBakedSpringSky(this, theme, targetW, view, season), ...createBakedScenery(this, theme, targetW, view, false, undefined, season)]
        : [...createBakedProceduralBackground(this, theme, targetW, view, season), ...createBakedScenery(this, theme, targetW, view, false, undefined, season)];
    for (const part of parts) {
      part.setScrollFactor(0).setDepth(0);
      container.add(part);
    }
    return container;
  }

  private drawSeasons(w: number, h: number): void {
    this.skyLayer = this.add.container(0, 0).setDepth(9);
    this.skyName = this.add
      .text(w / 2, h * 0.44, '', {
        fontFamily: MENU_FONT,
        fontSize: `${Math.max(22, Math.round(h / 12))}px`,
        color: '#fff8e6',
        stroke: '#3a2214',
        strokeThickness: 7,
      })
      .setOrigin(0.5)
      .setDepth(12);
    this.paintSky(this.time.now);
  }

  /** Slower cinematic crossfade + subtle pan using real game seasonal backdrops. */
  private paintSky(time: number): void {
    const index = Phaser.Math.Clamp(
      Math.floor((time - this.beatStartedAt) / SKY_MS),
      0,
      ENDING_SKIES.length - 1,
    );
    if (index === this.skyIndex || !this.skyLayer) return;
    this.skyIndex = index;
    const season = ENDING_SKIES[index]!;
    const { width: w, height: h } = this.scale;
    const next = this.makeSeasonBackdrop(season, w, h);
    this.skyLayer.add(next);
    this.skyName?.setText(season.toUpperCase());

    if (reducedMotion()) {
      while (this.skyLayer.length > 1) this.skyLayer.getAt(0).destroy();
      return;
    }
    next.setAlpha(0);
    this.tweens.add({
      targets: next,
      alpha: 1,
      x: -40,
      duration: SKY_MS,
      ease: 'Sine.easeInOut',
      onComplete: () => {
        if (!this.skyLayer) return;
        while (this.skyLayer.length > 1) this.skyLayer.getAt(0).destroy();
      },
    });
    if (this.skyName) {
      this.skyName.setAlpha(0).setScale(0.94);
      this.tweens.add({
        targets: this.skyName,
        alpha: 1,
        scale: 1,
        duration: 450,
        hold: Math.max(200, SKY_MS - 900),
        yoyo: true,
        ease: 'Sine.easeInOut',
      });
    }
  }

  private drawParty(w: number, h: number): void {
    // Use the exact same MenuBackdrop (sky + grass platform) as CreditsScene for a seamless transition.
    this.backdrop = new MenuBackdrop(this, w, h);
    // Warm golden horizon glow to frame the celebration.
    this.add
      .rectangle(0, 0, w, h, 0xffe6b0, 0.1)
      .setOrigin(0)
      .setDepth(9)
      .setBlendMode(Phaser.BlendModes.ADD);

    const still = reducedMotion();
    endingLineup(w, h).forEach((actor, i) => {
      const anim = `${actor.texture}-${actor.texture.startsWith('keeper') ? 'wave' : 'idle'}`;
      const sprite = this.add
        .sprite(actor.x, actor.y, actor.texture, 0)
        .setOrigin(0.5, actor.originY)
        .setScale(actor.scale)
        .setDepth(10);
      if (still) return;
      sprite.play({ key: anim, repeat: -1 });
      this.tweens.add({
        targets: sprite,
        y: actor.y - 12,
        duration: 300,
        delay: i * 130,
        yoyo: true,
        repeat: -1,
        repeatDelay: 520,
        ease: 'Quad.easeOut',
      });
    });
    if (still) return;
    // Soft blossom petals & celebratory confetti drifting diagonally.
    for (let i = 0; i < 36; i++) {
      const bit = this.add
        .rectangle(((i * 0.618) % 1) * w, -20, 6, 9, CONFETTI[i % CONFETTI.length]!)
        .setDepth(11)
        .setAlpha(0.85);
      this.tweens.add({
        targets: bit,
        y: h + 20,
        x: bit.x + (i % 2 ? 32 : -24),
        angle: 360,
        duration: 3200 + (i % 5) * 450,
        delay: (i % 12) * 260,
        repeat: -1,
      });
    }
  }

  private drawTheEnd(w: number, h: number): void {
    const compact = isCompactViewport(w, h);
    const title = this.add
      .text(w / 2, h * (compact ? 0.14 : 0.17), 'THE END', {
        fontFamily: MENU_FONT,
        fontSize: `${Math.max(26, Math.round(h / 10))}px`,
        color: '#fff8e6',
        stroke: '#3a2214',
        strokeThickness: 8,
      })
      .setOrigin(0.5)
      .setDepth(13);
    if (!reducedMotion()) {
      title.setAlpha(0).setScale(0.92);
      this.tweens.add({ targets: title, alpha: 1, scale: 1, duration: 750, ease: 'Sine.easeOut' });
    }
  }

  private drawBox(w: number, h: number, speaker: Speaker): void {
    const compact = isCompactViewport(w, h);
    const u = compact ? 1 : uiScale(w, h);
    const { insets } = safeAreaBounds(w, h);
    const popup = !speaker.texture;
    const panelW = Math.min((popup ? 620 : 860) * u, w - insets.left - insets.right - 24);
    const panelH = popup ? (compact ? 136 : 170 * u) : compact ? 164 : 220 * u;
    const cx = w / 2;
    const inEndingParty =
      this.cutscene.id === 'ending' &&
      this.beats.slice(0, this.index + 1).some((beat) => beat.effects?.includes('party'));
    const cy = popup
      ? h / 2
      : inEndingParty
        ? Math.max(insets.top + 68 * u + panelH / 2, h * 0.28)
        : h - insets.bottom - 12 * u - panelH / 2;
    const rim = compact ? compactPanelRim(panelH) : creamPanelSlice(panelW, panelH);
    // Draw the cream dialogue panel directly with Graphics so it never drops its
    // center slices under NineSlice / pixelArt scaling.
    const boxLeft = cx - panelW / 2;
    const boxTop = cy - panelH / 2;
    const radius = Math.min(22, Math.round(panelH * 0.14));
    const panelG = this.add.graphics().setDepth(10);
    panelG.fillStyle(0x2a1808, 0.28).fillRoundedRect(boxLeft + 4, boxTop + 6, panelW, panelH, radius);
    panelG.fillStyle(0x9a5a12, 1).fillRoundedRect(boxLeft, boxTop, panelW, panelH, radius);
    panelG.fillStyle(0xc88428, 1).fillRoundedRect(boxLeft + 3, boxTop + 3, panelW - 6, panelH - 6, Math.max(4, radius - 3));
    panelG.fillStyle(0xfff2ce, 1).fillRoundedRect(boxLeft + 9, boxTop + 9, panelW - 18, panelH - 18, Math.max(4, radius - 6));

    const left = cx - panelW / 2 + rim + 16;
    const right = cx + panelW / 2 - rim - 16;
    const top = cy - panelH / 2 + rim + 8;
    const bottom = cy + panelH / 2 - rim - 6;

    const box = popup ? 0 : Math.min(104 * u, bottom - top);
    const gap = popup ? 0 : 14 * u;
    const textLeft = speaker.left ? left + box + gap : left;
    const textWidth = right - left - box - gap;

    if (speaker.texture) {
      const x = speaker.left ? left + box / 2 : right - box / 2;
      const y = (top + bottom) / 2;
      this.add.rectangle(x, y, box, box, 0xffe7b8, 0.8).setStrokeStyle(3, 0xd2a45c, 1).setDepth(11);
      const portrait = this.add.image(x, y, speaker.texture, 0).setDepth(12);
      const [focusY, fill] = speaker.focus ?? [0.5, 1];
      portrait.setOrigin(0.5, focusY);
      portrait.setScale((box * 0.85) / (Math.max(portrait.width, portrait.height) * fill));
      if (speaker.tint !== undefined) portrait.setTint(speaker.tint);
      if (!reducedMotion()) {
        if (this.lastSpeaker !== speaker.name) {
          portrait.setX(x + (speaker.left ? -18 : 18)).setAlpha(0);
          this.tweens.add({ targets: portrait, x, alpha: 1, duration: 220, ease: 'Quad.easeOut' });
        }
        this.tweens.add({
          targets: portrait,
          y: y - 3,
          duration: 950,
          yoyo: true,
          repeat: -1,
          ease: 'Sine.easeInOut',
        });
      }
      this.lastSpeaker = speaker.name;
    }

    const font = (size: number) => `${compact ? size : Math.max(9, Math.round(size * u))}px`;
    this.add
      .text(textLeft, top, speaker.name, {
        fontFamily: MENU_FONT,
        fontSize: font(12),
        color: '#93531a',
      })
      .setDepth(13);

    this.text = this.add
      .text(textLeft, top + 24 * u, this.line, {
        fontFamily: MENU_FONT,
        fontSize: font(popup ? 13 : 14),
        color: speaker.color ?? MENU.ink,
        wordWrap: { width: textWidth },
        lineSpacing: 8 * u,
      })
      .setDepth(13);
    // Centre popup text on its finished width so it does not slide while typing.
    if (popup) this.text.setX(cx - this.text.width / 2);
    this.text.setText(this.line.slice(0, this.shown));

    const cue = this.add
      .text(textLeft + textWidth, bottom, isTouchFirst() ? 'TAP  >' : 'ENTER  >', {
        fontFamily: MENU_FONT,
        fontSize: font(9),
        color: MENU.inkSoft,
      })
      .setOrigin(1, 1)
      .setDepth(13);
    if (!reducedMotion()) {
      this.tweens.add({ targets: cue, alpha: { from: 0.45, to: 1 }, duration: 650, yoyo: true, repeat: -1 });
    }
  }
}
