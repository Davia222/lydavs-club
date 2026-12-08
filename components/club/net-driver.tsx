"use client";

import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { moveVector, type Controls, type Game } from "@/components/club/controls";
import { isLocked, isSitting } from "@/shared/protocol";

/** Sends one input per simulation tick. The tick rate comes from the server, not the monitor. */
export function NetDriver({ game, controls }: { game: Game; controls: Controls }) {
  const standAsked = useRef(false);

  useFrame(() => {
    const steps = game.predict.tick(performance.now()) as number;
    if (steps === 0) return;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const me = (game.room.state as any).players.get(game.room.sessionId);
    const anim = (me?.anim as string) ?? "idle";
    const locked = isLocked(anim);

    for (let i = 0; i < steps; i++) {
      const v = moveVector(controls);
      const wantsMove = v.x !== 0 || v.z !== 0;
      if (!wantsMove) standAsked.current = false;
      if (locked) {
        // Seated or standing up: we don't walk. Trying to walk from a seat asks the server to stand us up first.
        if (wantsMove && isSitting(anim) && !standAsked.current) {
          game.room.send("emote", { id: "stand" });
          standAsked.current = true;
        }
        game.input.data.mx = 0;
        game.input.data.mz = 0;
      } else {
        game.input.data.mx = Math.round(v.x * 100);
        game.input.data.mz = Math.round(v.z * 100);
      }
      game.input.send();
    }
  });
  return null;
}
