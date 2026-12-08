"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { loginSchema, signupSchema } from "@/lib/validation";
import { COPY } from "@/lib/copy";

export type FormState = {
  error?: string;
  fieldErrors?: Record<string, string>;
};

function firstErrors(error: z.ZodError): Record<string, string> {
  const flat = z.flattenError(error).fieldErrors as Record<string, string[] | undefined>;
  return Object.fromEntries(Object.entries(flat).map(([key, msgs]) => [key, msgs?.[0] ?? ""]));
}

export async function signUp(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = signupSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
    displayName: formData.get("displayName"),
    birthDate: formData.get("birthDate"),
  });
  if (!parsed.success) return { fieldErrors: firstErrors(parsed.error) };

  const supabase = await createClient();
  const { error } = await supabase.auth.signUp({
    email: parsed.data.email,
    password: parsed.data.password,
    // The database trigger reads these and refuses anyone under 18.
    options: {
      data: { display_name: parsed.data.displayName, birth_date: parsed.data.birthDate },
    },
  });

  if (error) {
    const exists = /already|registered/i.test(error.message);
    return { error: exists ? COPY.errors.exists : COPY.errors.generic };
  }
  redirect("/onboarding"); // new accounts set up their profile first
}

export async function signIn(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = loginSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
  });
  if (!parsed.success) return { fieldErrors: firstErrors(parsed.error) };

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword(parsed.data);
  if (error) return { error: COPY.errors.badLogin };
  redirect("/");
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}
