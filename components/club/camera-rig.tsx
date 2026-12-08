"use client";

import { useEffect, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { Vector3 } from "three";
import type { Controls } from "@/components/club/controls";
import type { ClubDef } from "@/shared/clubs";

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const OVERHEAD = { pitch: 1.15, dist: 12 };

/**
 * Third-person camera: follows you from behind and a bit above.
 * Drag to orbit, scroll or pinch to zoom, V (or the View button) for overhead.
 * It never leaves the room: near a wall it moves in closer instead of ending up outside it.
 */
export function CameraRig({ controls, club }: { controls: Controls; club: ClubDef }) {
  const { gl, camera } = useThree();
  const pitch = useRef(controls.pitch);
  const dist = useRef(controls.dist);
  const want = useRef(new Vector3());
  const look = useRef(new Vector3());
  const placed = useRef(false);

  useEffect(() => {
    const el = gl.domElement;
    el.style.touchAction = "none"; // let us handle finger drags and pinches
    const pointers = new Map<number, { x: number; y: number }>();
    let pinchStart = 0;
    let distStart = 0;
    const spread = () => {
      const [a, b] = [...pointers.values()];
      return Math.hypot(a.x - b.x, a.y - b.y);
    };
    const down = (e: PointerEvent) => {
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      el.setPointerCapture(e.pointerId);
      if (pointers.size === 2) { pinchStart = spread(); distStart = controls.dist; }
    };
    const move = (e: PointerEvent) => {
      const p = pointers.get(e.pointerId);
      if (!p) return;
      const dx = e.clientX - p.x;
      const dy = e.clientY - p.y;
      p.x = e.clientX;
      p.y = e.clientY;
      if (pointers.size >= 2) {
        if (pinchStart > 0) controls.dist = clamp(distStart * (pinchStart / Math.max(spread(), 1)), 3, 16);
      } else {
        controls.yaw -= dx * 0.006;
        controls.pitch = clamp(controls.pitch + dy * 0.004, 0.2, 1.3);
      }
    };
    const up = (e: PointerEvent) => {
      pointers.delete(e.pointerId);
      el.releasePointerCapture?.(e.pointerId);
      pinchStart = 0;
    };
    const wheel = (e: WheelEvent) => { controls.dist = clamp(controls.dist + e.deltaY * 0.005, 3, 16); };
    el.addEventListener("pointerdown", down);
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerup", up);
    el.addEventListener("pointercancel", up);
    el.addEventListener("wheel", wheel, { passive: true });
    return () => {
      el.removeEventListener("pointerdown", down);
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerup", up);
      el.removeEventListener("pointercancel", up);
      el.removeEventListener("wheel", wheel);
    };
  }, [gl, controls]);

  useFrame((_, dt) => {
    const k = 1 - Math.exp(-8 * dt);
    pitch.current += ((controls.overhead ? OVERHEAD.pitch : controls.pitch) - pitch.current) * k;
    dist.current += ((controls.overhead ? OVERHEAD.dist : controls.dist) - dist.current) * k;

    const { x, z } = controls.target;
    const cp = Math.cos(pitch.current);
    const dx = Math.sin(controls.yaw) * cp * dist.current;
    const dz = Math.cos(controls.yaw) * cp * dist.current;
    const dy = Math.sin(pitch.current) * dist.current;

    // Spring arm: shorten the camera's offset until it is inside the walls.
    const limX = club.size.w / 2 - 0.8;
    const limZ = club.size.d / 2 - 0.8;
    let s = 1;
    if (dx !== 0) s = Math.min(s, Math.max(0, (dx > 0 ? limX - x : limX + x)) / Math.abs(dx));
    if (dz !== 0) s = Math.min(s, Math.max(0, (dz > 0 ? limZ - z : limZ + z)) / Math.abs(dz));
    s = Math.max(s, 0.3);

    want.current.set(x + dx * s, Math.max(1.8, 1.2 + dy * s), z + dz * s);
    if (!placed.current) { camera.position.copy(want.current); placed.current = true; } // first frame: no swoop from outside
    else camera.position.lerp(want.current, k);
    look.current.set(x, 1.1, z);
    camera.lookAt(look.current);
  });

  return null;
}
