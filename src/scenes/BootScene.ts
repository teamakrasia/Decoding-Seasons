import Phaser from 'phaser';
import { registerCharacterArt } from '@/art/register';
import { WORLD1_BACKDROPS, WORLD2_MENU_BACKDROP, BOSS_COVER_CARD } from '@/config/backdrops';
import { bossBackdropAssets } from '@/config/bossBackdrop';
import { SCENES } from '@/config/game';
import { loadTuningOverrides } from '@/config/physics';
import { registerAnimations } from '@/core/animations';
import { createGameTextures } from '@/core/textures';
import { PLAYER_SPEC } from '@/content/player';
import { MUSIC_ASSETS } from '@/core/audio';

/**
 * Boot: build the generated art and restore tuning, then move on.
 * Nothing is drawn here — this scene exists so the rest of the game can assume
 * textures already exist. Animations are registered at the end of preload, so
 * custom spritesheets have loaded by then.
 */
export class BootScene extends Phaser.Scene {
  constructor() {
    super(SCENES.BOOT);
  }

  create(): void {
    loadTuningOverrides();
    createGameTextures(this);
    registerCharacterArt(this);
    this.scene.start(SCENES.PRELOAD);
  }
}

/**
 * Preload: the place to load external files.
 *
 * Loads the painted backdrops and audio before the menus
 * and levels start. See docs/CHARACTERS.md for the full draw → export → load walkthrough.
 */
export class PreloadScene extends Phaser.Scene {
  constructor() {
    super(SCENES.PRELOAD);
  }

  private showLoadingBar(): void {
    const w = this.scale.width;
    const h = this.scale.height;
    const cx = w / 2;
    const cy = h / 2;
    const barW = Math.min(380, Math.max(200, w - 80));
    const barH = 22;
    const left = cx - barW / 2;
    const top = cy - barH / 2 + 12;

    // Warm sky-blue backdrop matching the menu sky.
    this.add.rectangle(0, 0, w, h, 0x8ad9ea).setOrigin(0);

    const label = this.add
      .text(cx, top - 36, 'LOADING... 0%', {
        fontFamily: '"PressStart2P", "Courier New", monospace',
        fontSize: '14px',
        color: '#6b3d16',
        padding: { left: 6, right: 6, top: 10, bottom: 10 },
      })
      .setOrigin(0.5);

    const frame = this.add.graphics();
    frame.fillStyle(0x9a5a12, 1).fillRoundedRect(left - 4, top - 4, barW + 8, barH + 8, 10);
    frame.fillStyle(0xfff2ce, 1).fillRoundedRect(left, top, barW, barH, 7);

    const fill = this.add.graphics();
    // Draw Patch running on top of the bar using the pre-baked hero-v2 sheet if present.
    const hasHero = this.textures.exists('hero-v2');
    const runner = hasHero
      ? this.add.sprite(left, top - 2, 'hero-v2', 8).setOrigin(0.5, 46 / 64).setScale(1.1)
      : undefined;
    let step = 0;

    const update = (progress: number): void => {
      const p = Phaser.Math.Clamp(progress, 0, 1);
      fill.clear();
      if (p > 0.01) {
        fill.fillStyle(0xc88428, 1).fillRoundedRect(left + 2, top + 2, (barW - 4) * p, barH - 4, 5);
        fill.fillStyle(0xffd47a, 1).fillRoundedRect(left + 4, top + 3, Math.max(0, (barW - 8) * p), 5, 3);
      }
      label.setText(`LOADING... ${Math.round(p * 100)}%`);
      if (runner) {
        runner.x = left + barW * p;
        step = (step + 1) % 10;
        // Run frames are 8..17 on hero-v2 (idle is 0..7).
        runner.setFrame(8 + step);
      }
    };
    update(0);
    this.load.on('progress', update);
  }

  preload(): void {
    this.showLoadingBar();
    // Menu art exported from the DECODING SEASONS Figma file. These live in `public/`
    // so the menus never depend on temporary remote asset URLs.
    // World 1 gameplay backdrops: a clean painted panorama, a seamless cloud
    // strip and (for Summer/Autumn) sun art per season, exported from the
    // DECODING SEASONS Figma file ("level bg"). Loaded once here so entering a level
    // never decodes or uploads a texture mid-game.
    for (const art of Object.values(WORLD1_BACKDROPS)) {
      this.load.image(art.texture, art.path);
      this.load.image(art.clouds.texture, art.clouds.path);
      if (art.sun) this.load.image(art.sun.texture, art.sun.path);
    }

    // World 2 boss arena art ("The Error"): the twilight chamber and one
    // weather/focal pair per phase, all exported locally from the Figma Boss
    // section. Loaded once here so phase flips never decode or upload mid-fight.
    for (const art of bossBackdropAssets()) {
      this.load.image(art.texture, art.path);
    }

    // World 2 level-select backdrop: painted twilight menu scene with the
    // drifting cloud layer composited over it.
    this.load.image(WORLD2_MENU_BACKDROP.texture, WORLD2_MENU_BACKDROP.path);

    // World 2 (The Error) level card art.
    this.load.image(BOSS_COVER_CARD.texture, BOSS_COVER_CARD.path);

    // Music (SFX are synthesized in code so no extra files are required).
    // Every track is preloaded once so scenes can cross-fade between them
    // without decoding mid-transition.
    for (const [key, path] of Object.entries(MUSIC_ASSETS)) {
      this.load.audio(key, path);
    }
  }

  create(): void {
    // The painted backdrops are anti-aliased illustrations, not pixel art, and
    // they are drawn scaled to the viewport while parallax-scrolling. Bilinear
    // filtering keeps them smooth; the game-wide nearest filter from
    // `pixelArt: true` makes them shimmer on fractional scales.
    for (const art of Object.values(WORLD1_BACKDROPS)) {
      for (const key of [art.texture, art.clouds.texture, art.sun?.texture]) {
        if (key) this.textures.get(key)?.setFilter(Phaser.Textures.FilterMode.LINEAR);
      }
    }
    // Boss arena layers are smooth painted art too (scaled cover-fit and
    // cross-faded between phases), so keep them bilinear as well.
    for (const art of bossBackdropAssets()) {
      this.textures.get(art.texture)?.setFilter(Phaser.Textures.FilterMode.LINEAR);
    }
    // World 2 level-select backdrop is cover-fit painted art; keep it smooth.
    this.textures
      .get(WORLD2_MENU_BACKDROP.texture)
      ?.setFilter(Phaser.Textures.FilterMode.LINEAR);

    // Boss/error level card is a painted image.
    this.textures
      .get(BOSS_COVER_CARD.texture)
      ?.setFilter(Phaser.Textures.FilterMode.LINEAR);

    // Animations are registered *after* preload, so a custom hero sheet is
    // guaranteed to exist when the animation frames are resolved.
    registerAnimations(this, PLAYER_SPEC);
    void this.startWhenFontsReady();
  }

  private async startWhenFontsReady(): Promise<void> {
    try {
      if ('fonts' in document) {
        await Promise.all([
          document.fonts.load('16px "PressStart2P"'),
          document.fonts.load('16px "Jersey20"'),
          document.fonts.ready,
        ]);
      }
    } catch {
      // Font loading failed; fall back to system fonts.
    }
    this.scene.start(SCENES.TITLE);
  }
}
