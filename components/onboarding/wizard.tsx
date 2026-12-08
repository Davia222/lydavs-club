"use client";

import { useActionState, useState } from "react";
import { AnimatePresence, MotionConfig, motion } from "motion/react";
import { saveOnboarding } from "@/app/actions/onboarding";
import type { FormState } from "@/app/actions/auth";
import { FormError, SubmitButton } from "@/components/auth-ui";
import { CharacterPreview } from "@/components/onboarding/character-preview";
import { CHARACTERS, type CharacterId } from "@/lib/characters";
import { COUNTRIES, INTERESTS } from "@/lib/onboarding";
import { CLUBS, CLUB_IDS } from "@/shared/clubs";
import { COPY } from "@/lib/copy";

const initial: FormState = {};
const pill = "rounded-full border px-3 py-1.5 text-sm transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold";
const on = "border-coral bg-coral text-night";
const off = "border-white/20 text-bone hover:border-gold";

export function Wizard({ name }: { name: string }) {
  const [state, action] = useActionState(saveOnboarding, initial);
  const [step, setStep] = useState(0);
  const [interests, setInterests] = useState<string[]>([]);
  const [country, setCountry] = useState("");
  const [club, setClub] = useState("");
  const [character, setCharacter] = useState<CharacterId>("ricky");

  const copy = COPY.onboarding;
  const canNext = step === 0 ? interests.length > 0 : step === 1 ? !!country && !!club : true;
  const toggleInterest = (v: string) =>
    setInterests((list) => (list.includes(v) ? list.filter((x) => x !== v) : list.length < 10 ? [...list, v] : list));

  return (
    <MotionConfig reducedMotion="user">
      <p className="text-sm text-bone/70">{copy.welcome(name)}</p>
      <p className="mt-1 text-xs text-bone/50">Step {step + 1} of 3</p>

      <form action={action} className="mt-4">
        <input type="hidden" name="payload" value={JSON.stringify({ interests, country, club, character })} />

        <AnimatePresence mode="wait">
          <motion.div
            key={step}
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -20 }}
            transition={{ duration: 0.18 }}
          >
            <h1 className="neon font-display text-2xl">{copy.steps[step].title}</h1>
            <p className="mt-2 text-sm text-bone/70">{copy.steps[step].sub}</p>

            {step === 0 && (
              <div className="mt-5 flex flex-wrap gap-2">
                {INTERESTS.map((i) => (
                  <button
                    key={i}
                    type="button"
                    aria-pressed={interests.includes(i)}
                    onClick={() => toggleInterest(i)}
                    className={`${pill} ${interests.includes(i) ? on : off}`}
                  >
                    {i}
                  </button>
                ))}
              </div>
            )}

            {step === 1 && (
              <div className="mt-5 space-y-5">
                <label className="block">
                  <span className="text-sm text-bone/80">Your country</span>
                  <select
                    value={country}
                    onChange={(e) => setCountry(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-white/15 bg-night px-3 py-2.5 text-bone outline-none focus:border-coral focus:ring-2 focus:ring-coral/40"
                  >
                    <option value="">Pick one</option>
                    {COUNTRIES.map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </label>
                <div className="grid gap-3 sm:grid-cols-3">
                  {CLUB_IDS.map((id) => (
                    <button
                      key={id}
                      type="button"
                      aria-pressed={club === id}
                      onClick={() => setClub(id)}
                      className={`rounded-xl border p-4 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold ${club === id ? "border-coral bg-coral/15" : "border-white/15 hover:border-gold"}`}
                    >
                      <span className="block font-display text-sm">{CLUBS[id].name}</span>
                      <span className="mt-1 block text-xs text-bone/70">{CLUBS[id].tagline}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {step === 2 && (
              <div className="mt-5 space-y-4">
                <div className="h-[400px] overflow-hidden rounded-xl bg-night/60">
                  <CharacterPreview id={character} />
                </div>
                <div className="flex gap-2">
                  {(Object.keys(CHARACTERS) as CharacterId[]).map((id) => (
                    <button
                      key={id}
                      type="button"
                      aria-pressed={character === id}
                      onClick={() => setCharacter(id)}
                      className={`${pill} ${character === id ? on : off}`}
                    >
                      {CHARACTERS[id].label}
                    </button>
                  ))}
                </div>
                <FormError message={state.error} />
              </div>
            )}
          </motion.div>
        </AnimatePresence>

        <div className="mt-6 flex items-center justify-between gap-3">
          {step > 0 ? (
            <button type="button" onClick={() => setStep(step - 1)} className="text-sm text-bone/70 underline underline-offset-4 hover:text-gold">
              {copy.back}
            </button>
          ) : (
            <span />
          )}
          {step < 2 ? (
            <button
              type="button"
              disabled={!canNext}
              onClick={() => setStep(step + 1)}
              className="rounded-lg bg-coral px-5 py-2.5 font-display text-sm font-semibold text-night transition-colors hover:bg-gold disabled:opacity-40"
            >
              {copy.next}
            </button>
          ) : (
            <div className="w-48">
              <SubmitButton>{copy.finish}</SubmitButton>
            </div>
          )}
        </div>
      </form>
    </MotionConfig>
  );
}
