/**
 * Editable credits script rendered by CreditsScene.
 * Review/update docs/CREDITS_SCRIPT.md and mirror changes here.
 */
export interface CreditSection {
  role: string;
  names: string[];
}

export const CREDITS_TITLE = 'DECODING SEASONS';
export const CREDITS_SECTIONS: CreditSection[] = [
  { role: 'Created By', names: ['Team Akrasia'] },
  { role: 'Game Design & Programming', names: ['Team Akrasia'] },
  { role: 'Story & Dialogue', names: ['Team Akrasia'] },
  { role: 'Visual Art & Procedural Worlds', names: ['Team Akrasia'] },
  { role: 'Music & Sound Design', names: ['Team Akrasia'] },
  {
    role: 'Cast of Characters',
    names: [
      'Patch — The Hotfix',
      'Old Compiler — Spring',
      'Sunny Daemon — Summer',
      'Cloud Server — Rainy',
      'Stack Leaf — Autumn',
      'Frozen Thread — Winter',
      'Garbage Collector — Core.dll',
      'Hush — The Forgotten Season',
    ],
  },
  { role: 'Special Thanks', names: ['Everyone who playtested and reported bugs'] },
];
export const CREDITS_CLOSING = 'Thank you for playing!';
