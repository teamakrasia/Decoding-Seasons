import type { LevelDef, SpawnSpec } from '@/types';

/**
 * Playable sequential movement & combat trial ("Training Ground").
 * Plays right after the New Game intro lore and before 1-1 Spring.
 * Features unlimited tries and in-world signposts for every mechanic.
 */

export interface TrainingSign {
  tileX: number;
  tileY: number;
  title: string;
  keys: string;
}

export const TRAINING_SIGNS: TrainingSign[] = [
  { tileX: 6, tileY: 11, title: '1. JUMP', keys: 'SPACE' },
  { tileX: 20, tileY: 9, title: '2. WALL JUMP', keys: 'A/D + SPACE' },
  { tileX: 35, tileY: 2, title: '3. CLIMB FLOATING ROCK', keys: 'W / S (UP / DOWN)' },
  { tileX: 54, tileY: 11, title: '4. AIR DASH', keys: 'SHIFT / L' },
  { tileX: 69, tileY: 6, title: '5. GRAPPLE & SWING', keys: 'HOLD E' },
  { tileX: 86, tileY: 11, title: '6. SLASH ARMORED BUG', keys: 'J / X' },
  { tileX: 98, tileY: 11, title: '7. POGO OVER SPIKES', keys: 'S + J/X IN AIR' },
  { tileX: 108, tileY: 11, title: 'MAIN GAME', keys: 'REACH GOAL -> 1-1' },
];

export function buildTrainingLevel(): LevelDef {
  const width = 112;
  const height = 17;
  const grid: string[][] = Array.from({ length: height }, () =>
    Array.from({ length: width }, () => '.'),
  );

  const set = (x: number, y: number, ch: string): void => {
    if (x >= 0 && x < width && y >= 0 && y < height) grid[y][x] = ch;
  };
  const rect = (x0: number, x1: number, y0: number, y1: number, ch: string): void => {
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) set(x, y, ch);
    }
  };

  // Base floor across the level (carved out for pits below)
  rect(0, width - 1, 15, 16, '#');

  // --- Stage 1: Run & Jump (cols 0..16) ---
  rect(8, 9, 15, 16, '.'); // small starter pit
  rect(10, 12, 13, 13, '='); // stepped platform

  // --- Stage 2: Wall Slide & Wall Jump Chimney (cols 17..28) ---
  // Kick back and forth between col 17 and col 22 to reach the top ledge at row 7.
  rect(17, 17, 4, 12, '#');
  rect(22, 22, 7, 14, '#');
  rect(23, 28, 7, 7, '#');
  rect(23, 28, 8, 14, '.'); // open space below the exit ledge

  // --- Stage 3: Floating Rock Climb (cols 29..49) ---
  // Pit underneath forces attaching to the floating rocks' vine faces and climbing up/down.
  rect(29, 44, 15, 16, '.');
  // Floating rock 1 with climbable vine faces on both sides
  rect(32, 32, 5, 12, 'V');
  rect(33, 36, 5, 12, '#');
  rect(37, 37, 5, 12, 'V');
  // Floating rock 2
  rect(40, 40, 4, 11, 'V');
  rect(41, 43, 4, 11, '#');
  // Safety catch ledge on the far side
  rect(45, 49, 15, 16, '#');

  // --- Stage 4: Air Dash Gap (cols 50..62) ---
  // 6-tile pit (wide for plain jump, clean with jump + air dash)
  rect(52, 57, 15, 16, '.');

  // --- Stage 5: Grapple & Swing Chasm (cols 63..80) ---
  // 10-tile open chasm with a pull anchor ('o') and a swing anchor ('*')
  rect(65, 74, 15, 16, '.');
  set(69, 10, 'o');
  set(73, 9, '*');

  // --- Stage 6: Slash Armored Bug (cols 81..92) ---
  // Flat ground with an armored chaser (stomp-proof; must slash or dash-attack)
  // Floor is already solid here.

  // --- Stage 7: Pogo Over Spikes (cols 93..105) ---
  rect(96, 101, 14, 14, '^');

  // --- Goal area (cols 106..111) ---
  const objects: SpawnSpec[] = [
    // Helpful coins guiding the path through every obstacle
    { type: 'coin', x: 8, y: 12 },
    { type: 'coin', x: 19, y: 10 },
    { type: 'coin', x: 25, y: 6 },
    { type: 'coin', x: 35, y: 4 },
    { type: 'coin', x: 42, y: 3 },
    { type: 'coin', x: 54, y: 12 },
    { type: 'coin', x: 69, y: 12 },
    { type: 'coin', x: 98, y: 11 },
    // Armored bug to slash in Stage 6
    { type: 'enemy.chaser', x: 86, y: 14 },
    // Goal at the end -> starts main game (1-1 Spring)
    { type: 'goal', x: 108, y: 14 },
  ];

  return {
    id: 'training',
    world: 1,
    name: 'Training Ground',
    season: 'spring',
    tileSize: 32,
    playerStart: { x: 2, y: 14 },
    legend: {
      '#': 'solid',
      '=': 'oneway',
      '^': 'spike',
      V: 'climb',
      o: 'anchor',
      '*': 'swing',
    },
    map: grid.map((row) => row.join('')),
    objects,
    hint: 'Complete all 7 movement & combat moves to begin 1-1. Unlimited tries!',
  };
}
