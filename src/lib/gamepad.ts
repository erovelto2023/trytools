/**
 * Shared gamepad helpers for the browser games.
 *
 * The functions here are pure and do not touch the DOM. A page passes the pads
 * from navigator.getGamepads() into readPads(). Tests can call them with fake
 * pads.
 *
 * Standard gamepad layout (W3C):
 *   0 = A, 1 = B, 2 = X, 3 = Y, 4 = LB, 5 = RB, 6 = LT, 7 = RT, 8 = Back,
 *   9 = Start, 12 = Up, 13 = Down, 14 = Left, 15 = Right
 *   axes[0] = left stick X, axes[1] = left stick Y
 *
 * A confirms. B goes back. X, LB or RT is the fire / action button.
 * Start pauses. The stick and the D-pad move.
 */

export type PadButtonLike = {
  pressed?: boolean;
  value?: number;
};

export type PadLike = {
  id?: string;
  mapping?: string;
  connected?: boolean;
  axes?: ArrayLike<number>;
  buttons?: ArrayLike<PadButtonLike | undefined>;
};

export type PadState = {
  connected: boolean;
  left: boolean;
  right: boolean;
  up: boolean;
  down: boolean;
  /** A button. Confirms menus and drops pieces in grid games. */
  confirm: boolean;
  /** B button. Goes back, swaps a piece or cancels. */
  back: boolean;
  /** Start button. Pauses or resumes. */
  start: boolean;
  /** X, LB or RT. Fires, hits or acts. */
  fire: boolean;
  /** Y button. Extra action for games that need a second button. */
  aux: boolean;
  /** Left stick position on each axis, 0 inside the deadzone. */
  x: number;
  y: number;
};

/** The stick must pass this point before it counts as a direction. */
export const STICK_DEADZONE = 0.35;

export const NO_PAD: PadState = {
  connected: false,
  left: false,
  right: false,
  up: false,
  down: false,
  confirm: false,
  back: false,
  start: false,
  fire: false,
  aux: false,
  x: 0,
  y: 0,
};

function isDown(pad: PadLike, index: number): boolean {
  const button = pad.buttons?.[index];
  if (!button) return false;
  if (button.pressed === true) return true;
  return typeof button.value === "number" && Number.isFinite(button.value) && button.value > 0.5;
}

function axisValue(pad: PadLike, index: number): number {
  const value = pad.axes?.[index];
  if (typeof value !== "number" || !Number.isFinite(value)) return 0;
  return Math.max(-1, Math.min(1, value));
}

function cleanAxis(value: number): number {
  return Math.abs(value) < STICK_DEADZONE ? 0 : value;
}

/** Read one pad. */
export function readPad(pad: PadLike | null | undefined): PadState {
  if (!pad) return NO_PAD;
  const x = cleanAxis(axisValue(pad, 0));
  const y = cleanAxis(axisValue(pad, 1));
  return {
    connected: true,
    left: isDown(pad, 14) || x < 0,
    right: isDown(pad, 15) || x > 0,
    up: isDown(pad, 12) || y < 0,
    down: isDown(pad, 13) || y > 0,
    confirm: isDown(pad, 0),
    back: isDown(pad, 1),
    start: isDown(pad, 9),
    fire: isDown(pad, 2) || isDown(pad, 4) || isDown(pad, 7),
    aux: isDown(pad, 3),
    x,
    y,
  };
}

/** Read every connected pad and merge them, so any pad can play. */
export function readPads(pads: ArrayLike<PadLike | null | undefined> | null | undefined): PadState {
  if (!pads) return NO_PAD;
  const out: PadState = { ...NO_PAD };
  for (let i = 0; i < pads.length; i++) {
    const pad = pads[i];
    if (!pad || pad.connected === false) continue;
    const state = readPad(pad);
    out.connected = true;
    out.left = out.left || state.left;
    out.right = out.right || state.right;
    out.up = out.up || state.up;
    out.down = out.down || state.down;
    out.confirm = out.confirm || state.confirm;
    out.back = out.back || state.back;
    out.start = out.start || state.start;
    out.fire = out.fire || state.fire;
    out.aux = out.aux || state.aux;
    if (Math.abs(state.x) > Math.abs(out.x)) out.x = state.x;
    if (Math.abs(state.y) > Math.abs(out.y)) out.y = state.y;
  }
  return out;
}

/** Actions that are held now but were not held in the previous frame. */
export function newPresses(now: PadState, prev: PadState | null): PadState {
  if (!prev) return { ...now };
  return {
    ...now,
    left: now.left && !prev.left,
    right: now.right && !prev.right,
    up: now.up && !prev.up,
    down: now.down && !prev.down,
    confirm: now.confirm && !prev.confirm,
    back: now.back && !prev.back,
    start: now.start && !prev.start,
    fire: now.fire && !prev.fire,
    aux: now.aux && !prev.aux,
  };
}

/** Read the pads of this browser. Returns no pad when the API is missing. */
export function browserPads(): PadLike[] {
  if (typeof navigator === "undefined" || typeof navigator.getGamepads !== "function") return [];
  const out: PadLike[] = [];
  try {
    for (const pad of navigator.getGamepads()) {
      if (pad) out.push(pad);
    }
  } catch {
    return [];
  }
  return out;
}

/** One-line help text used in the "How to play" notes of the games. */
export const PAD_HELP =
  "Gamepad: D-pad or left stick moves, A confirms, B goes back, X (or LB/RT) fires or acts, Start pauses.";
