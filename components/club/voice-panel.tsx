"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { Game } from "@/components/club/controls";
import { COPY } from "@/lib/copy";
import { VoiceChat, proximityVolume } from "@/lib/voice";

type Status = "off" | "connecting" | "on" | "error";

/** Join/leave voice and mute. Volume follows distance: close people are loud, far people fade out. */
export function VoicePanel({ game, club }: { game: Game; club: string }) {
  const box = useRef<HTMLDivElement>(null);
  const voice = useRef<VoiceChat | null>(null);
  const [status, setStatus] = useState<Status>("off");
  const [mic, setMic] = useState(false);
  const [note, setNote] = useState("");
  const v = COPY.club.voice;

  const sync = useCallback(() => {
    setMic(!!voice.current?.micOn);
    if (voice.current && !voice.current.connected) setStatus((s) => (s === "on" ? "off" : s));
  }, []);

  useEffect(() => {
    voice.current = new VoiceChat(box.current!, sync);
    return () => { voice.current?.disconnect(); };
  }, [sync]);

  // While connected, set everyone's volume from how far they are from you (10 times a second).
  useEffect(() => {
    if (status !== "on") return;
    const timer = setInterval(() => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const players = (game.room.state as any).players;
      const me = players.get(game.room.sessionId);
      if (!me) return;
      const mx = game.predict.value(me, "x") as number;
      const mz = game.predict.value(me, "z") as number;
      const volumes = new Map<string, number>();
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      players.forEach((p: any, id: string) => {
        if (id === game.room.sessionId || !p.uid) return;
        const d = Math.hypot((game.predict.value(p, "x") as number) - mx, (game.predict.value(p, "z") as number) - mz);
        volumes.set(p.uid as string, proximityVolume(d));
      });
      voice.current?.setVolumes(volumes);
    }, 100);
    return () => clearInterval(timer);
  }, [status, game]);

  const join = async () => {
    setStatus("connecting");
    setNote("");
    try {
      const res = await fetch("/api/livekit/token", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ club, roomId: game.room.roomId }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? v.failed);
      const { micDenied } = await voice.current!.connect(data.url, data.token, true);
      setStatus("on");
      if (micDenied) setNote(v.denied);
    } catch (e) {
      setStatus("error");
      setNote(e instanceof Error ? e.message : v.failed);
    }
  };

  const btn = "rounded-full border border-white/25 bg-night/80 px-4 py-2 text-sm font-semibold text-bone backdrop-blur hover:border-gold hover:text-gold";
  return (
    <div className="pointer-events-auto absolute bottom-4 left-1/2 z-10 flex -translate-x-1/2 flex-col items-center gap-2 text-center">
      <div ref={box} className="hidden" aria-hidden />
      {note && <p className="max-w-xs rounded-lg bg-night/85 px-3 py-1.5 text-xs text-bone/80">{note}</p>}
      <div className="flex gap-2">
        {(status === "off" || status === "error") && <button className={`${btn} border-coral text-coral`} onClick={join}>{v.join}</button>}
        {status === "connecting" && <span className={btn}>{v.connecting}</span>}
        {status === "on" && (
          <>
            <button className={btn} onClick={() => voice.current?.setMic(!mic).catch(() => setNote(v.denied))}>{mic ? v.mute : v.unmute}</button>
            <button className={btn} onClick={() => { voice.current?.disconnect(); setStatus("off"); }}>{v.leave}</button>
          </>
        )}
      </div>
      {status === "on" && <p className="text-[11px] text-bone/50">{v.hint}</p>}
    </div>
  );
}
