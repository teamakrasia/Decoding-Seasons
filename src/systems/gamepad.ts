/**
 * Controller support: pad state is replayed as keyboard events, so gameplay,
 * menus, pause and cutscenes all respond without their own gamepad code.
 */
const CODES: Record<string, number> = {
  Space: 32, Escape: 27, ShiftLeft: 16, KeyE: 69, KeyJ: 74,
  ArrowLeft: 37, ArrowUp: 38, ArrowRight: 39, ArrowDown: 40,
};

/** Standard-mapping button index -> key. A jump, B/Start back, X/RB/RT dash, Y grapple, LB attack, d-pad move. */
const BUTTONS: [number, string][] = [
  [0, 'Space'], [3, 'KeyE'], [4, 'KeyJ'], [1, 'Escape'], [9, 'Escape'], [2, 'ShiftLeft'], [5, 'ShiftLeft'], [7, 'ShiftLeft'],
  [12, 'ArrowUp'], [13, 'ArrowDown'], [14, 'ArrowLeft'], [15, 'ArrowRight'],
];
const DEADZONE = 0.4;

export interface PadState {
  buttons: readonly { pressed: boolean }[];
  axes: readonly number[];
}

export function padKeys(pad: PadState): Set<string> {
  const keys = new Set<string>();
  for (const [index, code] of BUTTONS) if (pad.buttons[index]?.pressed) keys.add(code);
  const [x = 0, y = 0] = pad.axes;
  if (x < -DEADZONE) keys.add('ArrowLeft');
  if (x > DEADZONE) keys.add('ArrowRight');
  // Vertical needs a firmer push so a diagonal run does not flick menus.
  if (y < -0.7) keys.add('ArrowUp');
  if (y > 0.7) keys.add('ArrowDown');
  return keys;
}

export function startGamepad(): void {
  if (typeof navigator.getGamepads !== 'function') return;
  let held = new Set<string>();
  const send = (type: string, code: string) =>
    window.dispatchEvent(
      new KeyboardEvent(type, {
        code,
        key: code === 'Space' ? ' ' : code,
        keyCode: CODES[code],
        bubbles: true,
        cancelable: true,
      } as KeyboardEventInit),
    );
  const poll = () => {
    const next = new Set<string>();
    for (const pad of navigator.getGamepads()) {
      if (pad?.connected) for (const code of padKeys(pad)) next.add(code);
    }
    for (const code of next) if (!held.has(code)) send('keydown', code);
    for (const code of held) if (!next.has(code)) send('keyup', code);
    held = next;
    requestAnimationFrame(poll);
  };
  requestAnimationFrame(poll);
}
