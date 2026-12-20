import type { Season } from '@/types';

export interface BackdropArt {
  /** Phaser texture key, registered in `PreloadScene`. */
  texture: string;
  /** File under `public/`, served from the site root. */
  path: string;
  /**
   * Horizontal centre of the sun in the artwork as a fraction of its width
   * (0..1). Used to keep the sun in view when the panorama is wider than the
   * level. Omit for artwork without a sun.
   */
  sunX?: number;
}

/**
 * World 1 gameplay backdrops, one per season. Exported from the DECODIN SEASONS
 * Figma file's "level bg" section (one 6580x922 frame per season).
 *
 * Figma's asset endpoint renders at most 4096px wide, so each source is
 * 4096x574 (about 0.62x of the frame). That works out to roughly one artwork
 * pixel per design pixel once the camera zoom is applied, and keeps each
 * texture under 10 MB of GPU memory.
 */
export const WORLD1_BACKDROPS: Record<Season, BackdropArt> = {
  spring: { texture: 'bg-world1-spring', path: 'backgrounds/world1/spring.png' },
  summer: { texture: 'bg-world1-summer', path: 'backgrounds/world1/summer.png', sunX: 0.801 },
  rainy: { texture: 'bg-world1-rainy', path: 'backgrounds/world1/rainy.png' },
  autumn: { texture: 'bg-world1-autumn', path: 'backgrounds/world1/autumn.png', sunX: 0.819 },
  winter: { texture: 'bg-world1-winter', path: 'backgrounds/world1/winter.png' },
};
