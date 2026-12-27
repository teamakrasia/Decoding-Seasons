/** Code-drawn pickups. 32x32, origin = centre. */
import { type C, path, oval } from './draw';
import type { PowerUpKind } from '@/types';

const INK = '#2a1d3a';
function orb(c: C, color: string, lite: string, icon: () => void) {
  c.globalAlpha = 0.3; oval(c, 0, 0, 15, 15, lite); c.globalAlpha = 1;
  oval(c, 0, 0, 12, 12, INK); oval(c, 0, 0, 10.5, 10.5, color);
  oval(c, -4, -5, 3.5, 2.5, lite); icon();
}
const ICONS: Record<PowerUpKind, (c: C) => void> = {
  pepper: (c) => orb(c, '#e8452f', '#ff9a6e', () => {
    path(c, 'M-4 -3Q8 -4 5 4Q1 9 -6 7Q2 4 -4 -3Z', '#fff3b0'); path(c, 'M-2 -3Q-1 -8 3 -8', undefined, '#54c46a', 2);
  }),
  doublejump: (c) => orb(c, '#2f9fd0', '#b8f3ff', () => {
    path(c, 'M-6 0L0 -6L6 0M-6 6L0 0L6 6', undefined, '#fff', 3);
  }),
  shield: (c) => orb(c, '#4a6cf0', '#c4f1ff', () => {
    path(c, 'M0 -7L7 -4Q7 5 0 8Q-7 5 -7 -4Z', '#fff'); path(c, 'M0 -4V5', undefined, '#4a6cf0', 2);
  }),
  magnet: (c) => orb(c, '#8a5cd6', '#d9c2ff', () => {
    path(c, 'M-5 -6V1Q-5 7 0 7Q5 7 5 1V-6', undefined, '#fff', 4); path(c, 'M-5 -6v2M5 -6v2', undefined, '#ff4d5e', 4);
  }),
  health: (c) => orb(c, '#e8306f', '#ffc3dc', () => {
    path(c, 'M0 7C-12 -1 -5 -10 0 -4C5 -10 12 -1 0 7Z', '#fff');
  }),
};

export const powerupKey = (kind: PowerUpKind): string => `item-${kind}`;

export function drawPowerup(c: C, kind: PowerUpKind): void {
  ICONS[kind](c);
}

export const POWERUP_ART = Object.keys(ICONS) as PowerUpKind[];
