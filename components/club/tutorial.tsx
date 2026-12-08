"use client";

import { useEffect, useState } from "react";
import { COPY } from "@/lib/copy";

const VISITS = "club.tutorial.visits";
const OFF = "club.tutorial.off";
const SHOW_FOR_VISITS = 3;

/** Shows the quick instructions for your first few visits. Per browser for now. */
export function Tutorial() {
  const [show, setShow] = useState(false);
  const [touch, setTouch] = useState(false);

  useEffect(() => {
    // Decide after the first paint (the page is server-rendered, so browser-only facts come later).
    const frame = requestAnimationFrame(() => {
      setTouch(window.matchMedia("(pointer: coarse)").matches);
      try {
        if (localStorage.getItem(OFF) === "1") return;
        const n = Number(localStorage.getItem(VISITS) ?? "0");
        if (n < SHOW_FOR_VISITS) {
          localStorage.setItem(VISITS, String(n + 1));
          setShow(true);
        }
      } catch {
        /* storage blocked: skip the tutorial */
      }
    });
    return () => cancelAnimationFrame(frame);
  }, []);

  if (!show) return null;
  const t = COPY.tutorial;
  const tips = touch ? t.tipsTouch : t.tips;
  return (
    <div className="absolute inset-0 z-20 grid place-items-center bg-night/70 px-4 backdrop-blur-sm">
      <div className="w-full max-w-md rounded-2xl border border-white/15 bg-stage p-6">
        <h2 className="neon font-display text-2xl">{t.title}</h2>
        <ul className="mt-4 space-y-2 text-sm text-bone/85">
          {tips.map((tip) => (
            <li key={tip} className="flex gap-2">
              <span className="text-coral" aria-hidden>●</span>
              <span>{tip}</span>
            </li>
          ))}
        </ul>
        <div className="mt-6 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => { try { localStorage.setItem(OFF, "1"); } catch {} setShow(false); }}
            className="text-xs text-bone/60 underline underline-offset-4 hover:text-gold"
          >
            {t.never}
          </button>
          <button type="button" onClick={() => setShow(false)} className="rounded-lg bg-coral px-5 py-2.5 font-display text-sm font-semibold text-night hover:bg-gold">
            {t.gotIt}
          </button>
        </div>
      </div>
    </div>
  );
}
