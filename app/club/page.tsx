import { Suspense } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { ClubClient } from "@/components/club/club-client";
import { PageLoading } from "@/components/page-loading";
import { createClient } from "@/lib/supabase/server";
import { COPY } from "@/lib/copy";
import { CLUB_IDS, type ClubId } from "@/shared/clubs";

const isClub = (v: unknown): v is ClubId => typeof v === "string" && (CLUB_IDS as readonly string[]).includes(v);

export default function ClubPage({ searchParams }: { searchParams: Promise<{ club?: string }> }) {
  return (
    <Suspense fallback={<PageLoading text={COPY.club.connecting} />}>
      <ClubGate searchParams={searchParams} />
    </Suspense>
  );
}

async function ClubGate({ searchParams }: { searchParams: Promise<{ club?: string }> }) {
  await connection(); // per-request: reads your session
  const { club: requested } = await searchParams;

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: profile } = await supabase
    .from("profiles")
    .select("avatar_config, favorite_club")
    .eq("id", user.id)
    .single();

  const character = profile?.avatar_config?.character;
  if (character !== "ricky" && character !== "suzy") redirect("/onboarding");

  const club: ClubId = isClub(requested) ? requested : isClub(profile?.favorite_club) ? profile.favorite_club : "lagos";
  // Read at request time, so one built image works in every environment.
  return <ClubClient club={club} character={character} serverUrl={process.env.GAME_SERVER_URL ?? ""} />;
}
