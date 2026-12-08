import { Suspense } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { PageLoading } from "@/components/page-loading";
import { createClient } from "@/lib/supabase/server";
import { COPY } from "@/lib/copy";

export default function HomePage() {
  return (
    <Suspense fallback={<PageLoading text={COPY.club.connecting} />}>
      <Router />
    </Suspense>
  );
}

// Sends you where you belong: login, onboarding, or the club.
async function Router(): Promise<never> {
  await connection();
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: profile } = await supabase
    .from("profiles")
    .select("avatar_config")
    .eq("id", user.id)
    .single();

  redirect(profile?.avatar_config?.character ? "/club" : "/onboarding");
}
