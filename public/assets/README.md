# Game assets

Files in `public/assets/` are served from the site root, so a file at
`public/assets/hero.png` is loaded as `assets/hero.png` (never
`public/assets/hero.png`).

## Current art

- `hero.png` — 256×32 eight-frame hero strip (idle, run ×4, jump, fall, hurt).
- `npc_assets/` — seasonal NPC portraits.
- `power ups/` — power-up icons.
- `boss elements/` — boss arena tiles, projectiles, and effects.

## Adding art

Draw characters at 32×32 per frame on a transparent background and export at
1× — the game uses `pixelArt: true`, so do not upscale in the editor. Load new
files in `src/scenes/BootScene.ts` (`PreloadScene.preload()`) and point the
matching texture key at them. See [`docs/CHARACTERS.md`](../../docs/CHARACTERS.md)
and [`docs/ASSETS.md`](../../docs/ASSETS.md) for the full pipeline.

Keep the art your own, CC0, or properly licensed, and record the source in
`docs/ASSETS.md` or a `CREDITS.md`.
