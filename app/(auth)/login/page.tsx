"use client";

import Link from "next/link";
import { useActionState } from "react";
import { signIn, type FormState } from "@/app/actions/auth";
import { Field, FormError, SubmitButton } from "@/components/auth-ui";
import { COPY } from "@/lib/copy";

const initial: FormState = {};

export default function LoginPage() {
  const [state, action] = useActionState(signIn, initial);
  const fe = state.fieldErrors ?? {};

  return (
    <>
      <h1 className="neon font-display text-3xl leading-tight">{COPY.login.title}</h1>
      <p className="mt-2 text-sm text-bone/70">{COPY.login.sub}</p>

      <form action={action} className="mt-6 space-y-4" noValidate>
        <FormError message={state.error} />
        <Field label="Email" name="email" type="email" autoComplete="email" error={fe.email} />
        <Field label="Password" name="password" type="password" autoComplete="current-password" error={fe.password} />
        <SubmitButton>{COPY.login.cta}</SubmitButton>
      </form>

      <p className="mt-6 text-sm text-bone/70">
        {COPY.login.switch}{" "}
        <Link href="/signup" className="text-gold underline underline-offset-4">
          {COPY.login.switchLink}
        </Link>
      </p>
    </>
  );
}
