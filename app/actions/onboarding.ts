"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { onboardingSchema } from "@/lib/onboarding";
import { COPY } from "@/lib/copy";
import type { FormState } from "@/app/actions/auth";

export async function saveOnboarding(_prev: FormState, formData: FormData): Promise<FormState> {
  let raw: unknown;
  try {
    raw = JSON.parse(String(formData.get("payload")));
  } catch {
    return { error: COPY.errors.generic };
  }

  const parsed = onboardingSchema.safeParse(raw);
  if (!parsed.success) return { error: COPY.onboarding.invalid };

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  // RLS only lets users update their own row, and only these columns.
  const { error } = await supabase
    .from("profiles")
    .update({
      country: parsed.data.country,
      interests: parsed.data.interests,
      favorite_club: parsed.data.club,
      avatar_config: { character: parsed.data.character },
    })
    .eq("id", user.id);

  if (error) return { error: COPY.errors.generic };
  redirect("/club");
}
