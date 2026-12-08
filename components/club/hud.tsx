"use client";

import Link from "next/link";
import { signOut } from "@/app/actions/auth";
import { COPY } from "@/lib/copy";
import { CLUBS, CLUB_IDS, type ClubDef } from "@/shared/clubs";
import { DANCES, EMOTE_LABELS, type CharacterId } from "@/shared/protocol";

type Props = {
  club: ClubDef;
  attire: string;
  online: number;
  character: CharacterId;
  danceOpen: boolean;
  touch: boolean;
  notice: string;
  onDanceToggle: () => void;
  onEmote: (id: string) => void;
  onToggleView: () => void;
};

const btn = "rounded-xl border border-white/20 bg-night/80 px-4 py-2.5 text-sm font-semibold text-bone backdrop-blur transition-colors hover:border-gold hover:text-gold focus-visible:outline-2 focus-visible:outline-gold";

export function Hud({ club, attire, online, character, danceOpen, touch, notice, onDanceToggle, onEmote, onToggleView }: Props) {
  const c = COPY.club;
  return (
    <div className="pointer-events-none absolute inset-0 z-10">
      {/* top left: where you are */}
      <div className="pointer-events-auto absolute left-4 top-4 max-w-[60vw] sm:max-w-[70vw]">
        <h1 className="neon font-display text-lg sm:text-2xl">{club.name}</h1>
        <p className="mt-1 text-xs text-bone/70">{club.country} · {c.online(online)}</p>
        <p className="mt-2 inline-block rounded-full bg-gold px-3 py-1 text-xs font-bold text-night">
          {c.dressCode}: {attire}
        </p>
      </div>

      {/* top right: other clubs and leaving */}
      <div className="pointer-events-auto absolute right-4 top-4 flex max-w-[40vw] flex-col items-end gap-2 text-xs">
        <div className="flex flex-wrap justify-end gap-2">
          {CLUB_IDS.filter((id) => id !== club.id).map((id) => (
            <Link key={id} href={`/club?club=${id}`} className="rounded-full border border-white/20 bg-night/80 px-3 py-1 text-bone hover:border-gold hover:text-gold">
              {CLUBS[id].name}
            </Link>
          ))}
        </div>
        <form action={signOut}>
          <button className="text-bone/60 underline underline-offset-4 hover:text-gold">{c.leave}</button>
        </form>
      </div>

      {/* a short message when you try something that isn't allowed */}
      {notice && (
        <p role="status" className="pointer-events-none absolute left-1/2 top-28 -translate-x-1/2 rounded-full bg-coral px-4 py-2 text-center text-sm font-semibold text-night shadow-lg">
          {notice}
        </p>
      )}

      {/* right side: actions */}
      <div className="pointer-events-auto absolute right-4 top-1/2 flex -translate-y-1/2 items-center gap-2">
        {danceOpen && (
          <div className="flex flex-col gap-2">
            {DANCES[character].map((id) => (
              <button key={id} className={btn} onClick={() => onEmote(id)}>{EMOTE_LABELS[id]}</button>
            ))}
          </div>
        )}
        <div className="flex flex-col gap-2">
          <button className={`${btn} border-coral text-coral`} aria-expanded={danceOpen} onClick={onDanceToggle}>{c.actions.dance}</button>
          <button className={btn} onClick={() => onEmote("wave")}>{c.actions.wave}</button>
          <button className={btn} onClick={() => onEmote("talk")}>{c.actions.talk}</button>
          <button className={btn} onClick={() => onEmote("sit")}>{c.actions.sit}</button>
          <button className={btn} onClick={onToggleView}>{c.view}</button>
        </div>
      </div>

      {/* bottom: controls hint (desktop only; phones have the stick and the tutorial) */}
      {!touch && (
        <p className="absolute bottom-4 left-4 rounded-full bg-night/70 px-3 py-1 text-xs text-bone/70">{c.hints}</p>
      )}
    </div>
  );
}
