"use client";

import Link from "next/link";
import { useActionState } from "react";
import { signUp, type FormState } from "@/app/actions/auth";
import { Field, FormError, SubmitButton } from "@/components/auth-ui";
import { COPY } from "@/lib/copy";

const initial: FormState = {};

export default function SignupPage() {
  const [state, action] = useActionState(signUp, initial);
  const fe = state.fieldErrors ?? {};

  return (
    <>
      <h1 className="neon font-display text-3xl leading-tight">{COPY.signup.title}</h1>
      <p className="mt-2 text-sm text-bone/70">{COPY.signup.sub}</p>

      <form action={action} className="mt-6 space-y-4" noValidate>
        <FormError message={state.error} />
        <Field label="Display name" name="displayName" autoComplete="nickname" error={fe.displayName} hint="2 to 24 characters. This is what people see." />
        <Field label="Email" name="email" type="email" autoComplete="email" error={fe.email} />
        <Field label="Password" name="password" type="password" autoComplete="new-password" error={fe.password} hint="At least 8 characters." />
        <Field label="Date of birth" name="birthDate" type="date" autoComplete="bday" error={fe.birthDate} hint="18+ only. We check this on our server too." />
        <SubmitButton>{COPY.signup.cta}</SubmitButton>
      </form>

      <p className="mt-6 text-sm text-bone/70">
        {COPY.signup.switch}{" "}
        <Link href="/login" className="text-gold underline underline-offset-4">
          {COPY.signup.switchLink}
        </Link>
      </p>
    </>
  );
}
