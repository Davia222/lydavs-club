import { PLAYER_RADIUS, WALK_SPEED } from "./protocol";
import type { ClubDef } from "./clubs";

export interface EntityState { x: number; z: number; vx: number; vz: number; rot: number }
export interface MoveInputLike { mx: number; mz: number }

/** True when a circle at (x, z) overlaps a wall or an obstacle. */
export function blocked(club: ClubDef, x: number, z: number): boolean {
  const r = PLAYER_RADIUS;
  if (Math.abs(x) > club.size.w / 2 - r || Math.abs(z) > club.size.d / 2 - r) return true;
  for (const o of club.obstacles) {
    if (Math.abs(x - o.x) < o.w / 2 + r && Math.abs(z - o.z) < o.d / 2 + r) return true;
  }
  return false;
}

/**
 * The one movement step, run identically by the server (once per received input)
 * and by the client's prediction. Pure: no clocks, no randomness.
 * Input is a direction in hundredths (-100..100), already relative to the world.
 */
export function stepEntity(e: EntityState, input: MoveInputLike, dt: number, club: ClubDef): void {
  let dx = input.mx / 100;
  let dz = input.mz / 100;
  const len = Math.hypot(dx, dz);
  if (len > 1) { dx /= len; dz /= len; }

  let vx = dx * WALK_SPEED;
  let vz = dz * WALK_SPEED;

  // Axis by axis so you slide along walls instead of sticking to them.
  let nx = e.x + vx * dt;
  if (blocked(club, nx, e.z)) { nx = e.x; vx = 0; }
  let nz = e.z + vz * dt;
  if (blocked(club, nx, nz)) { nz = e.z; vz = 0; }

  e.x = nx;
  e.z = nz;
  e.vx = vx;
  e.vz = vz;
  if (vx !== 0 || vz !== 0) e.rot = Math.atan2(vx, vz); // face where you're walking
}
