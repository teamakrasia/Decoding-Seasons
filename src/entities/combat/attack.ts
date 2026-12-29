import { TUNING } from '@/config/physics';

/** The six melee shapes: three side combo hits, up, down (pogo), dash. */
export type AttackKind = 'side1' | 'side2' | 'side3' | 'up' | 'down' | 'dash';

export interface Rect {
  /** Left edge, world px. */
  x: number;
  /** Top edge, world px. */
  y: number;
  width: number;
  height: number;
}

export interface BodyBounds {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

const SIDE_KINDS: readonly AttackKind[] = ['side1', 'side2', 'side3'];

export const SIDE_COMBO: readonly AttackKind[] = SIDE_KINDS;

/** Next side-combo index: 0→1→2→0, or 0 when the combo window lapsed. */
export function nextComboStep(step: number, comboActive: boolean): number {
  return comboActive ? (step + 1) % SIDE_COMBO.length : 0;
}

export interface AttackChoice {
  up: boolean;
  down: boolean;
  onGround: boolean;
  dashing: boolean;
  /** Current side combo step (0..2); only used when the next hit is a side hit. */
  comboStep: number;
  comboActive: boolean;
}

/** Pick which attack a press resolves to, following dash > up > air-down > side. */
export function chooseAttack(choice: AttackChoice): AttackKind {
  if (choice.dashing) return 'dash';
  if (choice.up) return 'up';
  if (choice.down && !choice.onGround) return 'down';
  return SIDE_KINDS[nextComboStep(choice.comboStep, choice.comboActive)] ?? 'side1';
}

export function attackAnimKey(kind: AttackKind): string {
  switch (kind) {
    case 'side1':
      return 'player-attack1';
    case 'side2':
      return 'player-attack2';
    case 'side3':
      return 'player-attack3';
    case 'up':
      return 'player-attackUp';
    case 'down':
      return 'player-attackDown';
    case 'dash':
      return 'player-attack1';
  }
}

/** World-space hit rectangle for an attack shape at the hero's current body. */
export function attackBox(body: BodyBounds, facing: number, kind: AttackKind): Rect {
  const cx = (body.left + body.right) / 2;
  const cy = (body.top + body.bottom) / 2;

  if (kind === 'up') {
    return {
      x: cx - TUNING.attackUpWidth / 2,
      y: body.top - TUNING.attackUpRange,
      width: TUNING.attackUpWidth,
      height: TUNING.attackUpRange,
    };
  }
  if (kind === 'down') {
    return {
      x: cx - TUNING.attackDownWidth / 2,
      y: body.bottom,
      width: TUNING.attackDownWidth,
      height: TUNING.attackDownRange,
    };
  }

  const reach = kind === 'dash' ? TUNING.dashAttackRange : TUNING.attackRange;
  return {
    x: facing >= 0 ? body.right : body.left - reach,
    y: cy - TUNING.attackHeight / 2,
    width: reach,
    height: TUNING.attackHeight,
  };
}

export function rectsOverlap(a: Rect, b: BodyBounds): boolean {
  return a.x < b.right && a.x + a.width > b.left && a.y < b.bottom && a.y + a.height > b.top;
}
