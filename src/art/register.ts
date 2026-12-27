import Phaser from 'phaser';
import { SHEETS, hdSheets, renderSheet } from './sheets';
import { POWERUP_ART, drawPowerup, powerupKey } from './items';
import { CARD_LOOKS, drawCard, drawPanel } from './ui';

/** Call once in BootScene.create(), after createGameTextures(this). */
export function registerCharacterArt(scene: Phaser.Scene): void {
  const make = (w: number, h: number) => Object.assign(document.createElement('canvas'), { width: w, height: h });
  for (const sheet of [...SHEETS, ...hdSheets]) {
    if (scene.textures.exists(sheet.key)) continue;
    const { canvas, ranges, total, at } = renderSheet(sheet, make);
    const tex = scene.textures.addCanvas(sheet.key, canvas);
    if (!tex) continue;
    for (let i = 0; i < total; i++) {
      const { x, y } = at(i);
      tex.add(i, 0, x, y, sheet.size, sheet.size);
    }
    tex.setFilter(Phaser.Textures.FilterMode.LINEAR);
    for (const [name, [, fps, repeat]] of Object.entries(sheet.anims)) {
      // The hero takes over the existing player-* keys; registerAnimations() skips keys that exist.
      const key = sheet.key === 'hero-v2' ? `player-${name}` : `${sheet.key}-${name}`;
      scene.anims.create({ key, frames: ranges[name].map((frame) => ({ key: sheet.key, frame })), frameRate: fps, repeat });
    }
  }

  const still = (key: string, w: number, h: number, draw: (c: CanvasRenderingContext2D) => void) => {
    if (scene.textures.exists(key)) return;
    const canvas = make(w, h);
    draw(canvas.getContext('2d')!);
    scene.textures.addCanvas(key, canvas)?.setFilter(Phaser.Textures.FilterMode.LINEAR);
  };
  for (const kind of POWERUP_ART) {
    still(powerupKey(kind), 32, 32, (c) => { c.translate(16, 16); drawPowerup(c, kind); });
  }
  still('ui-panel', 855, 546, (c) => drawPanel(c, 855, 546));
  for (const id of Object.keys(CARD_LOOKS)) {
    still(`card-${id}`, 550, 280, (c) => drawCard(c, 550, 280, id));
  }
}
