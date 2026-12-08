"use client";

import { Suspense, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { Html } from "@react-three/drei";
import type { Group } from "three";
import { Avatar } from "@/components/avatar/avatar";
import type { Controls, Game } from "@/components/club/controls";
import { isLocked, type CharacterId } from "@/shared/protocol";

const lerpAngle = (a: number, b: number, t: number) => {
  let diff = (b - a) % (Math.PI * 2);
  if (diff > Math.PI) diff -= Math.PI * 2;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return a + diff * t;
};

type Props = { game: Game; id: string; controls: Controls; onReady?: () => void };

/** One person in the room. You are predicted instantly, everyone else is smoothed. */
export function PlayerView({ game, id, controls, onReady }: Props) {
  const isSelf = id === game.room.sessionId;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const first = (game.room.state as any).players.get(id);
  const character = ((first?.character as string) ?? "ricky") as CharacterId;
  const group = useRef<Group>(null);
  const tag = useRef<Group>(null);
  const anim = useRef("idle");
  const rot = useRef<number>(first?.rot ?? Math.PI);
  // For other people: how fast they are really moving, so a stuck "walk" label can't make them walk on the spot.
  const track = useRef({ x: NaN, z: NaN, speed: 0, walking: false });

  useFrame((_, dt) => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const p = (game.room.state as any).players.get(id);
    const g = group.current;
    if (!p || !g) return;

    const x = game.predict.value(p, "x") as number;
    const z = game.predict.value(p, "z") as number;
    g.position.set(x, 0, z);

    let target = p.rot as number;
    let walking: boolean;
    if (isSelf) {
      const vx = game.predict.value(p, "vx") as number;
      const vz = game.predict.value(p, "vz") as number;
      walking = vx !== 0 || vz !== 0;
      target = walking ? Math.atan2(vx, vz) : rot.current;
      controls.target.x = x;
      controls.target.z = z;
    } else {
      const t = track.current;
      if (!Number.isNaN(t.x) && dt > 0) {
        const inst = Math.hypot(x - t.x, z - t.z) / dt;
        t.speed += (inst - t.speed) * Math.min(1, dt * 12);
        if (!t.walking && t.speed > 0.35) t.walking = true;
        else if (t.walking && t.speed < 0.15) t.walking = false;
      }
      t.x = x;
      t.z = z;
      walking = t.walking;
    }

    // What to show: seated and standing-up states win; otherwise movement decides walk vs idle.
    const a = p.anim as string;
    anim.current = isLocked(a) ? a : walking ? "walk" : a === "walk" ? "idle" : a;

    // Name tag follows your head: lower when seated.
    if (tag.current) tag.current.position.y += ((isLocked(a) ? 1.5 : 2.05) - tag.current.position.y) * Math.min(1, dt * 10);

    rot.current = lerpAngle(rot.current, target, 1 - Math.exp(-14 * dt));
    g.rotation.y = rot.current;
  });

  return (
    <group ref={group}>
      <Suspense fallback={null}>
        <Avatar character={character} animRef={anim} onReady={onReady} />
      </Suspense>
      <group ref={tag} position={[0, 2.05, 0]}>
      <Html center distanceFactor={14} style={{ pointerEvents: "none" }}>
        <div
          style={{
            padding: "2px 8px",
            borderRadius: 999,
            background: isSelf ? "#ff4d7e" : "rgba(28,15,42,0.85)",
            color: isSelf ? "#1c0f2a" : "#fff4e8",
            fontSize: 13,
            fontWeight: 600,
            whiteSpace: "nowrap",
          }}
        >
          {first?.name as string}
        </div>
      </Html>
      </group>
    </group>
  );
}
