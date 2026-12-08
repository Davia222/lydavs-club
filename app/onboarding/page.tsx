import { Suspense } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { PageLoading } from "@/components/page-loading";
import { Wizard } from "@/components/onboarding/wizard";
import { createClient } from "@/lib/supabase/server";
import { COPY } from "@/lib/copy";

export default function OnboardingPage() {
  return (
    <Suspense fallback={<PageLoading text={COPY.club.connecting} />}>
      <OnboardingGate />
    </Suspense>
  );
}

async function OnboardingGate() {
  await connection();
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: profile } = await supabase
    .from("profiles")
    .select("display_name")
    .eq("id", user.id)
    .single();

  return (
    <main className="relative min-h-dvh px-4 py-10">
      <div className="beams" aria-hidden />
      <div className="relative mx-auto w-full max-w-2xl">
        <p className="mb-6 font-display text-3xl leading-tight">Lydav&rsquo;s Club</p>
        <div className="rounded-2xl border border-white/10 bg-stage/90 p-6 backdrop-blur">
          <Wizard name={profile?.display_name ?? "friend"} />
        </div>
      </div>
    </main>
  );
}
