import { describe, expect, it } from 'vitest';
import { TUNING } from '@/config/physics';
import {
  attackAnimKey,
  attackBox,
  chooseAttack,
  nextComboStep,
  rectsOverlap,
} from '@/entities/combat/attack';

const body = { left: 100, right: 116, top: 200, bottom: 225 };

describe('attack rules', () => {
  it('cycles the three-hit side combo and resets after the window', () => {
    expect(nextComboStep(0, false)).toBe(0);
    expect(nextComboStep(0, true)).toBe(1);
    expect(nextComboStep(1, true)).toBe(2);
    expect(nextComboStep(2, true)).toBe(0);
    expect(nextComboStep(2, false)).toBe(0);
  });

  it('prioritises dash > up > air-down > side combo', () => {
    const base = { up: false, down: false, onGround: true, dashing: false, comboStep: 0, comboActive: false };
    expect(chooseAttack({ ...base, dashing: true, up: true })).toBe('dash');
    expect(chooseAttack({ ...base, up: true })).toBe('up');
    expect(chooseAttack({ ...base, down: true, onGround: false })).toBe('down');
    expect(chooseAttack({ ...base, down: true, onGround: true })).toBe('side1');
    expect(chooseAttack({ ...base, comboActive: true })).toBe('side2');
    expect(chooseAttack({ ...base, comboStep: 1, comboActive: true })).toBe('side3');
  });

  it('maps each attack kind to a hero animation', () => {
    expect(attackAnimKey('side1')).toBe('player-attack1');
    expect(attackAnimKey('side2')).toBe('player-attack2');
    expect(attackAnimKey('side3')).toBe('player-attack3');
    expect(attackAnimKey('up')).toBe('player-attackUp');
    expect(attackAnimKey('down')).toBe('player-attackDown');
    expect(attackAnimKey('dash')).toBe('player-attack1');
  });

  it('places side hitboxes in front of the hero, flipping with facing', () => {
    const right = attackBox(body, 1, 'side1');
    expect(right.x).toBe(body.right);
    expect(right.width).toBe(TUNING.attackRange);
    expect(rectsOverlap(right, { left: 130, right: 150, top: 200, bottom: 220 })).toBe(true);
    expect(rectsOverlap(right, { left: 50, right: 90, top: 200, bottom: 220 })).toBe(false);

    const left = attackBox(body, -1, 'side1');
    expect(left.x + left.width).toBe(body.left);
    expect(rectsOverlap(left, { left: 70, right: 90, top: 200, bottom: 220 })).toBe(true);
  });

  it('grows dash attacks and points up/down boxes away from the body', () => {
    const dash = attackBox(body, 1, 'dash');
    expect(dash.width).toBe(TUNING.dashAttackRange);

    const up = attackBox(body, 1, 'up');
    expect(up.y + up.height).toBe(body.top);
    expect(rectsOverlap(up, { left: 95, right: 120, top: 160, bottom: 190 })).toBe(true);
    expect(rectsOverlap(up, body)).toBe(false);

    const down = attackBox(body, 1, 'down');
    expect(down.y).toBe(body.bottom);
    expect(rectsOverlap(down, { left: 95, right: 120, top: 235, bottom: 260 })).toBe(true);
    expect(rectsOverlap(down, body)).toBe(false);
  });
});
