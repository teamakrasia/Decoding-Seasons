/**
 * One global input abstraction: keyboard and on-screen touch share the same
 * intents. Game code never asks "is Space down?" — it asks for the *intent*:
 * `input.left`, `input.right`, `input.jumpHeld`, `input.consumeJump()`.
 */

export type TouchAction =
  | 'left'
  | 'right'
  | 'jump'
  | 'dash'
  | 'grapple'
  | 'attack'
  | 'up'
  | 'down';

/** One frame's worth of player intent, consumed exactly once by the controller. */
export interface PlayerInput {
  left: boolean;
  right: boolean;
  up: boolean;
  down: boolean;
  jumpHeld: boolean;
  jumpPressed: boolean;
  dashPressed: boolean;
  grappleHeld: boolean;
  grapplePressed: boolean;
  attackHeld: boolean;
  attackPressed: boolean;
}

const LEFT_KEYS = ['ArrowLeft', 'KeyA'];
const RIGHT_KEYS = ['ArrowRight', 'KeyD'];
const DOWN_KEYS = ['ArrowDown', 'KeyS'];
const UP_KEYS = ['ArrowUp', 'KeyW'];
const JUMP_KEYS = ['Space', 'KeyZ', 'KeyK'];
const DASH_KEYS = ['ShiftLeft', 'ShiftRight', 'KeyL'];
const GRAPPLE_KEYS = ['KeyE'];
const ATTACK_KEYS = ['KeyJ', 'KeyX'];

const CAPTURED = new Set([
  ...LEFT_KEYS,
  ...RIGHT_KEYS,
  ...DOWN_KEYS,
  ...UP_KEYS,
  ...JUMP_KEYS,
  ...DASH_KEYS,
  ...GRAPPLE_KEYS,
  ...ATTACK_KEYS,
]);

export class InputManager {
  private held = new Set<string>();
  private jumpQueued = false;
  private dashQueued = false;
  private grappleQueued = false;
  private attackQueued = false;
  /**
   * Pointer ownership for on-screen controls. Each active Phaser pointer id
   * maps to at most one action, so two thumbs can hold right + jump without
   * releasing one another.
   */
  private touchByPointer = new Map<number, TouchAction>();

  constructor() {
    if (typeof window === 'undefined') return;
    window.addEventListener('keydown', this.onKeyDown, { passive: false });
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onBlur);
    window.addEventListener('pagehide', this.onBlur);
    document.addEventListener('visibilitychange', this.onVisibilityChange);
  }

  private onKeyDown = (event: KeyboardEvent): void => {
    if (CAPTURED.has(event.code)) {
      // Do NOT preventDefault here: Phaser's KeyboardManager ignores events
      // that are already defaultPrevented, which would stop menus and scenes
      // from ever seeing arrow/space/WASD keydowns. Phaser's own capture list
      // already prevents page scrolling for the keys that need it.
      if (event.repeat) return;
      this.held.add(event.code);
      if (JUMP_KEYS.includes(event.code)) this.jumpQueued = true;
      if (DASH_KEYS.includes(event.code)) this.dashQueued = true;
      if (GRAPPLE_KEYS.includes(event.code)) this.grappleQueued = true;
      if (ATTACK_KEYS.includes(event.code)) this.attackQueued = true;
    }
  };

  private onKeyUp = (event: KeyboardEvent): void => {
    if (CAPTURED.has(event.code)) {
      this.held.delete(event.code);
    }
  };

  private onVisibilityChange = (): void => {
    if (document.hidden) this.clearAll();
  };

  private onBlur = (): void => {
    this.clearAll();
  };

  private hasTouch(action: TouchAction): boolean {
    for (const heldAction of this.touchByPointer.values()) {
      if (heldAction === action) return true;
    }
    return false;
  }

  get left(): boolean {
    return this.hasTouch('left') || LEFT_KEYS.some((k) => this.held.has(k));
  }

  get right(): boolean {
    return this.hasTouch('right') || RIGHT_KEYS.some((k) => this.held.has(k));
  }

  get down(): boolean {
    return this.hasTouch('down') || DOWN_KEYS.some((k) => this.held.has(k));
  }

  get up(): boolean {
    return this.hasTouch('up') || UP_KEYS.some((k) => this.held.has(k));
  }

  get grapple(): boolean {
    return this.hasTouch('grapple') || GRAPPLE_KEYS.some((k) => this.held.has(k));
  }

  get attackHeld(): boolean {
    return this.hasTouch('attack') || ATTACK_KEYS.some((k) => this.held.has(k));
  }

  consumeGrapple(): boolean {
    const queued = this.grappleQueued;
    this.grappleQueued = false;
    return queued;
  }

  consumeDash(): boolean {
    const queued = this.dashQueued;
    this.dashQueued = false;
    return queued;
  }

  consumeAttack(): boolean {
    const queued = this.attackQueued;
    this.attackQueued = false;
    return queued;
  }

  /**
   * Capture all player intents for one frame. Controllers should call this
   * once and pass the snapshot down, so abilities never compete for a press.
   */
  snapshot(): PlayerInput {
    return {
      left: this.left,
      right: this.right,
      up: this.up,
      down: this.down,
      jumpHeld: this.jumpHeld,
      jumpPressed: this.consumeJump(),
      dashPressed: this.consumeDash(),
      grappleHeld: this.grapple,
      grapplePressed: this.consumeGrapple(),
      attackHeld: this.attackHeld,
      attackPressed: this.consumeAttack(),
    };
  }

  /** True while a jump button is held — used for variable jump height. */
  get jumpHeld(): boolean {
    return this.hasTouch('jump') || JUMP_KEYS.some((k) => this.held.has(k));
  }

  /** True while the given pointer currently owns a touch action. */
  ownsPointer(pointerId: number): boolean {
    return this.touchByPointer.has(pointerId);
  }

  /**
   * Returns true exactly once per jump press. The player calls this every
   * frame; the result feeds the jump buffer.
   */
  consumeJump(): boolean {
    if (!this.jumpQueued) return false;
    this.jumpQueued = false;
    return true;
  }

  /**
   * Called by on-screen touch buttons. The pointer id makes each touch
   * independently releasable.
   */
  setTouch(action: TouchAction, pointerId: number, down: boolean): void {
    if (down) {
      const previous = this.touchByPointer.get(pointerId);
      this.touchByPointer.set(pointerId, action);
      if (action === 'jump' && previous !== 'jump') this.jumpQueued = true;
      if (action === 'dash' && previous !== 'dash') this.dashQueued = true;
      if (action === 'grapple' && previous !== 'grapple') this.grappleQueued = true;
      if (action === 'attack' && previous !== 'attack') this.attackQueued = true;
      return;
    }

    if (this.touchByPointer.get(pointerId) === action) {
      this.touchByPointer.delete(pointerId);
    }
  }

  /** Release whatever action the pointer owned. */
  releasePointer(pointerId: number): void {
    this.touchByPointer.delete(pointerId);
  }

  /** Drop only touch state; keyboard input is left alone. */
  clearTouch(): void {
    this.touchByPointer.clear();
  }

  /** Drop transient state between levels/overlays so nothing leaks through. */
  clearTransient(): void {
    this.jumpQueued = false;
    this.dashQueued = false;
    this.grappleQueued = false;
    this.attackQueued = false;
    this.touchByPointer.clear();
  }

  /** Full reset used by blur, tab hiding and the rotate gate. */
  clearAll(): void {
    this.held.clear();
    this.touchByPointer.clear();
    this.jumpQueued = false;
    this.dashQueued = false;
    this.grappleQueued = false;
    this.attackQueued = false;
  }

  destroy(): void {
    if (typeof window === 'undefined') return;
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onBlur);
    window.removeEventListener('pagehide', this.onBlur);
    document.removeEventListener('visibilitychange', this.onVisibilityChange);
  }
}

export const input = new InputManager();

/**
 * Bind a keydown handler that ignores auto-repeat events, so holding a key
 * only triggers once per press. Use this instead of
 * `keyboard.on('keydown-X', handler)` for any action that should not fire
 * repeatedly while a key is held (navigation, restart, pause, etc.).
 */
export function bindKeyOnce(
  keyboard: Phaser.Input.Keyboard.KeyboardPlugin | null | undefined,
  key: string,
  handler: () => void,
): void {
  keyboard?.on(`keydown-${key}`, (event: KeyboardEvent) => {
    if (event.repeat) return;
    handler();
  });
}
