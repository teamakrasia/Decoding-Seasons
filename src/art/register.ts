import Phaser from 'phaser';
import { SHEETS, renderSheet } from './sheets';

/** Call once in BootScene.create(), after createGameTextures(this). */
export function registerCharacterArt(scene: Phaser.Scene): void {
  const make = (w: number, h: number) => Object.assign(document.createElement('canvas'), { width: w, height: h });
  for (const sheet of SHEETS) {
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
}
