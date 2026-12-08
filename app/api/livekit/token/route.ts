import { AccessToken } from "livekit-server-sdk";
import { createClient } from "@/lib/supabase/server";
import { CLUB_IDS } from "@/shared/clubs";

/**
 * Gives a logged-in player a LiveKit ticket for the voice room of the club room they're in.
 * The LiveKit secret never leaves the server.
 */
export async function POST(request: Request) {
  const key = process.env.LIVEKIT_API_KEY;
  const secret = process.env.LIVEKIT_API_SECRET;
  const url = process.env.LIVEKIT_URL ?? process.env.NEXT_PUBLIC_LIVEKIT_URL; // LIVEKIT_URL is read at runtime
  if (!key || !secret || !url) {
    return Response.json({ error: "Voice isn't set up on this server yet." }, { status: 503 });
  }

  const body = (await request.json().catch(() => null)) as { club?: string; roomId?: string } | null;
  const club = body?.club;
  const roomId = body?.roomId;
  if (!club || !(CLUB_IDS as readonly string[]).includes(club) || !roomId || !/^[A-Za-z0-9_-]{1,64}$/.test(roomId)) {
    return Response.json({ error: "Bad request." }, { status: 400 });
  }

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return Response.json({ error: "Log in first." }, { status: 401 });

  const { data: profile } = await supabase.from("profiles").select("display_name").eq("id", user.id).single();
  if (!profile) return Response.json({ error: "Finish setting up your character first." }, { status: 403 });

  // identity = account id, which is what the game server publishes as each player's `uid`
  const ticket = new AccessToken(key, secret, { identity: user.id, name: profile.display_name, ttl: "2h" });
  ticket.addGrant({
    room: `club-${club}-${roomId}`,
    roomJoin: true,
    canPublish: true,
    canPublishData: false,
    canSubscribe: true,
  });

  return Response.json({ token: await ticket.toJwt(), url });
}
