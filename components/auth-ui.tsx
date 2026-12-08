"use client";

import { useFormStatus } from "react-dom";

type FieldProps = {
  label: string;
  name: string;
  type?: string;
  autoComplete?: string;
  hint?: string;
  error?: string;
};

export function Field({ label, name, type = "text", autoComplete, hint, error }: FieldProps) {
  return (
    <label className="block">
      <span className="text-sm text-bone/80">{label}</span>
      <input
        name={name}
        type={type}
        autoComplete={autoComplete}
        required
        aria-invalid={!!error}
        className="mt-1 w-full rounded-lg border border-white/15 bg-night px-3 py-2.5 text-bone outline-none focus:border-coral focus:ring-2 focus:ring-coral/40"
      />
      {hint && !error && <span className="mt-1 block text-xs text-bone/60">{hint}</span>}
      {error && (
        <span role="alert" className="mt-1 block text-sm text-coral">
          {error}
        </span>
      )}
    </label>
  );
}

export function SubmitButton({ children }: { children: React.ReactNode }) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      className="w-full rounded-lg bg-coral px-4 py-3 font-display text-sm font-semibold text-night transition-colors hover:bg-gold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold disabled:opacity-60"
    >
      {pending ? "One sec…" : children}
    </button>
  );
}

export function FormError({ message }: { message?: string }) {
  if (!message) return null;
  return (
    <p role="alert" className="rounded-lg border border-coral/50 bg-coral/10 px-3 py-2 text-sm text-coral">
      {message}
    </p>
  );
}
