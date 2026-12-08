import type { Room } from "@colyseus/sdk";

/** Mutable input and camera state. Lives in a ref, read every frame, never re-rendered. */
export type Controls = {
  yaw: number;
  pitch: number;
  dist: number;
  overhead: boolean;
  keys: Set<string>;
  /** On-screen stick (phones and tablets): x right, y forward, each -1 to 1. */
  joy: { x: number; y: number };
  target: { x: number; z: number };
};

export const makeControls = (spawn: { x: number; z: number }): Controls => ({
  yaw: 0,
  pitch: 0.55, // a little above, like GTA
  dist: 6,
  overhead: false,
  keys: new Set(),
  joy: { x: 0, y: 0 },
  target: { ...spawn },
});

/** Everything the 3D scene needs from the network, created once we're connected. */
export type Game = {
  room: Room;
  // The SDK's prediction helper and input handle. Typed loosely on purpose.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  predict: any;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  input: any;
};

/** Keys and the stick turned into a world direction, relative to where the camera looks. */
export function moveVector(c: Controls): { x: number; z: number } {
  const k = c.keys;
  let f = (k.has("w") || k.has("arrowup") ? 1 : 0) - (k.has("s") || k.has("arrowdown") ? 1 : 0) + c.joy.y;
  let r = (k.has("d") || k.has("arrowright") ? 1 : 0) - (k.has("a") || k.has("arrowleft") ? 1 : 0) + c.joy.x;
  const len = Math.hypot(f, r);
  if (len < 0.01) return { x: 0, z: 0 };
  if (len > 1) { f /= len; r /= len; } // never faster than a walk; a half-pushed stick walks slower
  const fx = -Math.sin(c.yaw), fz = -Math.cos(c.yaw); // forward (away from the camera)
  const rx = Math.cos(c.yaw), rz = -Math.sin(c.yaw); // right
  return { x: fx * f + rx * r, z: fz * f + rz * r };
}
