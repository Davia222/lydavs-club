"use client";

import { useRef, useState } from "react";
import type { Controls } from "@/components/club/controls";

const RADIUS = 56; // how far the knob can travel, in px

/** On-screen walking stick for phones and tablets. */
export function Joystick({ controls }: { controls: Controls }) {
  const base = useRef<HTMLDivElement>(null);
  const [knob, setKnob] = useState({ x: 0, y: 0 });
  const active = useRef<number | null>(null);

  const update = (e: React.PointerEvent) => {
    const r = base.current!.getBoundingClientRect();
    let dx = e.clientX - (r.left + r.width / 2);
    let dy = e.clientY - (r.top + r.height / 2);
    const len = Math.hypot(dx, dy);
    if (len > RADIUS) { dx = (dx / len) * RADIUS; dy = (dy / len) * RADIUS; }
    setKnob({ x: dx, y: dy });
    const mag = Math.min(1, Math.hypot(dx, dy) / RADIUS);
    const live = mag >= 0.15; // small dead zone so a resting thumb doesn't creep
    controls.joy.x = live ? dx / RADIUS : 0;
    controls.joy.y = live ? -dy / RADIUS : 0;
  };
  const end = () => { active.current = null; setKnob({ x: 0, y: 0 }); controls.joy.x = 0; controls.joy.y = 0; };

  return (
    <div
      ref={base}
      className="pointer-events-auto absolute bottom-8 left-6 z-10 h-36 w-36 touch-none select-none rounded-full border border-white/25 bg-night/60 backdrop-blur"
      onPointerDown={(e) => { active.current = e.pointerId; e.currentTarget.setPointerCapture(e.pointerId); update(e); }}
      onPointerMove={(e) => { if (active.current === e.pointerId) update(e); }}
      onPointerUp={end}
      onPointerCancel={end}
      aria-label="Walking stick"
    >
      <div
        className="absolute left-1/2 top-1/2 h-14 w-14 rounded-full bg-coral/90 shadow-lg"
        style={{ transform: `translate(calc(-50% + ${knob.x}px), calc(-50% + ${knob.y}px))` }}
      />
    </div>
  );
}
