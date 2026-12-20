"use client";

import { useEffect, useRef, useState, type MutableRefObject } from "react";
import { browserPads, newPresses, readPads, NO_PAD, type PadState } from "./gamepad";

export type PadAction = "left" | "right" | "up" | "down" | "confirm" | "back" | "start" | "fire" | "aux";

const ORDER: PadAction[] = ["confirm", "start", "back", "fire", "aux", "left", "right", "up", "down"];

export type GamepadHandle = {
  /** Held state of the pad, updated every animation frame. Read it in the game loop. */
  padRef: MutableRefObject<PadState>;
  /** True while at least one pad is connected. */
  padConnected: boolean;
  /** Name of the first connected pad, or an empty string. */
  padName: string;
};

/**
 * Poll the connected gamepads and call onAction on each new button press.
 * Held state is in padRef. Keyboard and touch input stay separate.
 */
export function useGamepad(
  onAction: (action: PadAction, pad: PadState) => void,
  options?: { enabled?: boolean }
): GamepadHandle {
  const padRef = useRef<PadState>(NO_PAD);
  const prevRef = useRef<PadState | null>(null);
  const handlerRef = useRef(onAction);
  const enabledRef = useRef(options?.enabled !== false);
  const nameRef = useRef("");
  const [padName, setPadName] = useState("");
  const [padConnected, setPadConnected] = useState(false);

  handlerRef.current = onAction;
  enabledRef.current = options?.enabled !== false;

  useEffect(() => {
    let raf = 0;
    const loop = (): void => {
      if (!enabledRef.current) {
        padRef.current = NO_PAD;
        prevRef.current = null;
      } else {
        const pads = browserPads();
        const now = readPads(pads);
        const presses = newPresses(now, prevRef.current);
        prevRef.current = now;
        padRef.current = now;
        for (const action of ORDER) {
          if (presses[action]) handlerRef.current(action, now);
        }
        const first = pads.find((p) => p && p.connected !== false);
        const name = first?.id ?? "";
        if (name !== nameRef.current) {
          nameRef.current = name;
          setPadName(name);
          setPadConnected(name !== "");
        }
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []);

  return { padRef, padConnected, padName };
}
