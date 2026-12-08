"use client";

import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { Canvas } from "@react-three/fiber";
import { Callbacks, ColyseusSDK, type Room } from "@colyseus/sdk";
import { Predict } from "@colyseus/sdk/predict";
import { createClient as createBrowserClient } from "@/lib/supabase/client";
import { CameraRig } from "@/components/club/camera-rig";
import { makeControls, type Controls, type Game } from "@/components/club/controls";
import { ClubEnvironment } from "@/components/club/environment";
import { Hud } from "@/components/club/hud";
import { Joystick } from "@/components/club/joystick";
import { NetDriver } from "@/components/club/net-driver";
import { PlayerView } from "@/components/club/player-view";
import { Tutorial } from "@/components/club/tutorial";
import { VoicePanel } from "@/components/club/voice-panel";
import { COPY } from "@/lib/copy";
import { CLUBS, attireOfDay, onDanceFloor, type ClubId } from "@/shared/clubs";
import { stepEntity, type EntityState, type MoveInputLike } from "@/shared/movement";
import type { CharacterId } from "@/shared/protocol";

type Status = "connecting" | "online" | "error" | "closed";

export function ClubClient({ club, character, serverUrl }: { club: ClubId; character: CharacterId; serverUrl?: string }) {
  const def = CLUBS[club];
  const [controls] = useState<Controls>(() => makeControls(def.spawn));
  const [game, setGame] = useState<Game | null>(null);
  const [ids, setIds] = useState<string[]>([]);
  const [status, setStatus] = useState<Status>("connecting");
  const [error, setError] = useState("");
  const [danceOpen, setDanceOpen] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [ready, setReady] = useState(false); // your own character is on screen
  const [touch, setTouch] = useState(false);
  const [notice, setNotice] = useState("");
  const noticeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Connect to the club room. Re-runs if you press "try again".
  useEffect(() => {
    let cancelled = false;
    let joined: Room | null = null;
    (async () => {
      try {
        const supabase = createBrowserClient();
        const { data } = await supabase.auth.getSession();
        const token = data.session?.access_token;
        if (!token) throw new Error(COPY.club.loginAgain);

        // Same machine as the website unless an explicit URL is set. This is what lets a
        // phone or another laptop on your Wi-Fi reach the server at your computer's address.
        const server = serverUrl || process.env.NEXT_PUBLIC_GAME_SERVER_URL || `ws://${window.location.hostname}:2567`;
        const sdk = new ColyseusSDK(server);
        sdk.auth.token = token;
        const room = await sdk.joinOrCreate("club", { club });
        if (cancelled) { room.leave(); return; }
        joined = room;

        // The SDK types are generic over the server; we keep this loosely typed.
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const predict: any = Predict.get(room);
        // Everyone else: smooth between server snapshots. You: predicted instantly.
        predict.attachAll("players", { mode: "lerp", fields: ["x", "z"], smoothMs: 65 });
        const input = room.input({ mode: "reliable" });
        await new Promise<void>((resolve) => room.onStateChange.once(() => resolve()));
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const self = (room.state as any).players.get(room.sessionId);
        predict.reconciler(self, {
          input,
          fields: ["x", "z", "vx", "vz", "rot"],
          // The same function the server runs. That sameness is what keeps prediction honest.
          step: (ctx: { dt: number }, predicted: EntityState, command: MoveInputLike) => stepEntity(predicted, command, ctx.dt, def),
        });

        const callbacks = Callbacks.get(room);
        callbacks.onAdd("players", (_p: unknown, key: unknown) => { const id = String(key); setIds((prev) => (prev.includes(id) ? prev : [...prev, id])); });
        callbacks.onRemove("players", (_p: unknown, key: unknown) => { const id = String(key); setIds((prev) => prev.filter((x) => x !== id)); });
        room.onLeave(() => { if (!cancelled) setStatus("closed"); });

        controls.target = { x: self.x, z: self.z };
        setGame({ room, predict, input });
        setStatus("online");
      } catch (e) {
        if (cancelled) return;
        const msg = e instanceof Error ? e.message : String(e);
        setError(/failed to fetch|networkerror|load failed|econnrefused/i.test(msg) ? COPY.club.unreachable : msg);
        setStatus("error");
      }
    })();
    return () => {
      cancelled = true;
      joined?.leave();
      setGame(null);
      setIds([]);
      setReady(false);
    };
  }, [club, attempt, def, serverUrl, controls]);

  // Keyboard: movement keys feed the controls ref, V toggles the overhead camera.
  useEffect(() => {
    const typing = (e: KeyboardEvent) => ["INPUT", "TEXTAREA", "SELECT"].includes((e.target as HTMLElement)?.tagName);
    const down = (e: KeyboardEvent) => {
      if (typing(e)) return;
      const k = e.key.toLowerCase();
      if (k === "v" && !e.repeat) controls.overhead = !controls.overhead;
      if (k.startsWith("arrow")) e.preventDefault();
      controls.keys.add(k);
    };
    const up = (e: KeyboardEvent) => controls.keys.delete(e.key.toLowerCase());
    const blur = () => controls.keys.clear();
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    window.addEventListener("blur", blur);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
      window.removeEventListener("blur", blur);
    };
  }, [controls]);

  // Phones and tablets get the on-screen stick.
  useEffect(() => {
    const mq = window.matchMedia("(pointer: coarse)");
    const update = () => setTouch(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);

  const flash = useCallback((message: string) => {
    setNotice(message);
    if (noticeTimer.current) clearTimeout(noticeTimer.current);
    noticeTimer.current = setTimeout(() => setNotice(""), 2600);
  }, []);

  const emote = useCallback(
    (id: string) => {
      if (!game) return;
      if (id === "sit") {
        // The server refuses this too; checking here lets us explain why.
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const me = (game.room.state as any).players.get(game.room.sessionId);
        if (me && onDanceFloor(def, game.predict.value(me, "x") as number, game.predict.value(me, "z") as number)) {
          flash(COPY.club.noSit);
          setDanceOpen(false);
          return;
        }
      }
      game.room.send("emote", { id });
      setDanceOpen(false);
    },
    [game, def, flash]
  );

  const toggleView = useCallback(() => { controls.overhead = !controls.overhead; }, [controls]);
  const markReady = useCallback(() => setReady(true), []);

  return (
    <main className="fixed inset-0 bg-night">
      <Canvas camera={{ position: [0, 3, def.spawn.z + 1], fov: 55, near: 0.1, far: 80 }} dpr={[1, 2]}>
        <Suspense fallback={null}>
          <ClubEnvironment club={def} />
          <CameraRig controls={controls} club={def} />
          {game && <NetDriver game={game} controls={controls} />}
          {game && ids.map((id) => <PlayerView key={id} game={game} id={id} controls={controls} onReady={id === game.room.sessionId ? markReady : undefined} />)}
        </Suspense>
      </Canvas>

      <Hud
        club={def}
        attire={attireOfDay(def)}
        online={ids.length}
        character={character}
        danceOpen={danceOpen}
        touch={touch}
        notice={notice}
        onDanceToggle={() => setDanceOpen((o) => !o)}
        onEmote={emote}
        onToggleView={toggleView}
      />
      {touch && <Joystick controls={controls} />}
      {game && <VoicePanel game={game} club={club} />}
      <Tutorial />

      {status === "online" && !ready && (
        <div className="absolute inset-0 z-20 grid place-items-center bg-night text-center">
          <p className="neon font-display text-xl">{COPY.club.dressing}</p>
        </div>
      )}

      {status !== "online" && (
        <div className="absolute inset-0 z-30 grid place-items-center bg-night/80 px-4 text-center">
          <div>
            <p className="neon font-display text-xl">
              {status === "connecting" ? COPY.club.connecting : status === "error" ? COPY.club.failed(error) : COPY.club.closed}
            </p>
            {status !== "connecting" && (
              <button onClick={() => { setStatus("connecting"); setAttempt((a) => a + 1); }} className="mt-4 rounded-lg bg-coral px-5 py-2.5 font-display text-sm font-semibold text-night hover:bg-gold">
                {COPY.club.retry}
              </button>
            )}
          </div>
        </div>
      )}
    </main>
  );
}
