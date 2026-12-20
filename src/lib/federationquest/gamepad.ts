/**
 * Gamepad helpers for Federation Quest.
 *
 * These functions are pure and do not touch the DOM. The page passes the pads
 * from navigator.getGamepads() into readPads(), and pass the same list into
 * playRumble(). Tests pass fake pads.
 *
 * Standard gamepad layout (W3C):
 *   0 = A, 1 = B, 2 = X, 5 = RB, 7 = RT, 9 = Start,
 *   12 = Up, 13 = Down, 14 = Left, 15 = Right
 *   axes[0] = left stick X, axes[1] = left stick Y
 *
 * A or B jumps. Press A or B again in the air to fly with the suit jets.
 * X, RB or RT fires the blaster. Start pauses. A or Start confirms menus.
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

export type PadInput = {
  connected: boolean;
  left: boolean;
  right: boolean;
  jump: boolean;
  shoot: boolean;
  confirm: boolean;
  start: boolean;
};

/** The stick must pass this point before it counts as a direction. */
export const STICK_DEADZONE = 0.35;

const NO_PAD: PadInput = {
  connected: false,
  left: false,
  right: false,
  jump: false,
  shoot: false,
  confirm: false,
  start: false,
};

function isDown(pad: PadLike, index: number): boolean {
  const button = pad.buttons?.[index];
  if (!button) return false;
  if (button.pressed === true) return true;
  return typeof button.value === "number" && Number.isFinite(button.value) && button.value > 0.5;
}

function axisValue(pad: PadLike, index: number): number {
  const value = pad.axes?.[index];
  return typeof value === "number" && Number.isFinite(value) ? value : 0;
}

/** Read one pad. */
export function readPad(pad: PadLike | null | undefined): PadInput {
  if (!pad) return NO_PAD;
  const x = axisValue(pad, 0);
  const confirm = isDown(pad, 0);
  return {
    connected: true,
    left: isDown(pad, 14) || x < -STICK_DEADZONE,
    right: isDown(pad, 15) || x > STICK_DEADZONE,
    // A jumps. B also jumps, because many players expect it on a platformer.
    jump: confirm || isDown(pad, 1),
    // X, RB or RT fires the blaster.
    shoot: isDown(pad, 2) || isDown(pad, 5) || isDown(pad, 7),
    confirm,
    start: isDown(pad, 9),
  };
}

/** Read every connected pad and merge them, so any pad can play. */
export function readPads(pads: ArrayLike<PadLike | null | undefined> | null | undefined): PadInput {
  if (!pads) return NO_PAD;
  const out: PadInput = { ...NO_PAD };
  for (let i = 0; i < pads.length; i++) {
    const pad = pads[i];
    if (!pad || pad.connected === false) continue;
    const state = readPad(pad);
    out.connected = true;
    out.left = out.left || state.left;
    out.right = out.right || state.right;
    out.jump = out.jump || state.jump;
    out.shoot = out.shoot || state.shoot;
    out.confirm = out.confirm || state.confirm;
    out.start = out.start || state.start;
  }
  return out;
}

/* --------------------------------- rumble --------------------------------- */

export type RumbleEffect = "stomp" | "hit" | "hurt" | "die" | "warp" | "clear";

type RumbleSpec = { duration: number; strong: number; weak: number };

const RUMBLE: Record<RumbleEffect, RumbleSpec> = {
  stomp: { duration: 60, strong: 0.25, weak: 0.45 },
  hit: { duration: 70, strong: 0.3, weak: 0.5 },
  hurt: { duration: 190, strong: 0.7, weak: 0.6 },
  die: { duration: 320, strong: 0.9, weak: 0.7 },
  warp: { duration: 160, strong: 0.35, weak: 0.6 },
  clear: { duration: 380, strong: 0.35, weak: 0.6 },
};

export type RumblePadLike = {
  connected?: boolean;
  vibrationActuator?: {
    playEffect?: (
      type: "dual-rumble",
      params: { duration: number; startDelay: number; strongMagnitude: number; weakMagnitude: number }
    ) => unknown;
  } | null;
  /** Older browsers use a pulse API instead of vibrationActuator. */
  hapticActuators?: ArrayLike<object | null | undefined> | null;
};

const RUMBLE_PRIORITY: Record<RumbleEffect, number> = { stomp: 1, hit: 2, warp: 3, hurt: 3, die: 4, clear: 5 };

const SFX_RUMBLE: Record<string, RumbleEffect> = {
  stomp: "stomp",
  asteroid: "hit",
  shieldBreak: "hurt",
  die: "die",
  gameover: "die",
  warp: "warp",
  rift: "warp",
  clear: "clear",
  leader: "clear",
  victory: "clear",
};

/** Pick the strongest rumble for the sound events of one frame. */
export function rumbleEffectForSfx(names: readonly string[]): RumbleEffect | null {
  let effect: RumbleEffect | null = null;
  for (const name of names) {
    const next = SFX_RUMBLE[name];
    if (!next) continue;
    if (effect === null || RUMBLE_PRIORITY[next] > RUMBLE_PRIORITY[effect]) effect = next;
  }
  return effect;
}

function swallow(result: unknown): void {
  if (result && typeof (result as Promise<unknown>).catch === "function") {
    (result as Promise<unknown>).catch(() => {});
  }
}

/** Ask each connected pad to shake. Does nothing when rumble is not supported. */
export function playRumble(
  pads: ArrayLike<RumblePadLike | null | undefined> | null | undefined,
  effect: RumbleEffect
): void {
  if (!pads) return;
  const spec = RUMBLE[effect];
  for (let i = 0; i < pads.length; i++) {
    const pad = pads[i];
    if (!pad || pad.connected === false) continue;
    try {
      const actuator = pad.vibrationActuator;
      if (actuator && typeof actuator.playEffect === "function") {
        swallow(
          actuator.playEffect("dual-rumble", {
            duration: spec.duration,
            startDelay: 0,
            strongMagnitude: spec.strong,
            weakMagnitude: spec.weak,
          })
        );
        continue;
      }
      const legacy = pad.hapticActuators?.[0] as { pulse?: (value: number, duration: number) => unknown } | null | undefined;
      if (legacy && typeof legacy.pulse === "function") {
        swallow(legacy.pulse(spec.strong, spec.duration));
      }
    } catch {
      /* Rumble is optional. */
    }
  }
}
