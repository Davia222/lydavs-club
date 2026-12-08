import { ServerError } from "colyseus";
import { createClient } from "@supabase/supabase-js";
import type { CharacterId } from "../../shared/protocol";

export type AuthPayload = { userId: string; name: string; character: CharacterId };

/**
 * Verifies the Supabase access token the browser sends and loads the player's own
 * profile with THEIR token, so row level security still applies. No service key here.
 */
export async function authenticate(token: string | undefined): Promise<AuthPayload> {
  if (!token) throw new ServerError(401, "Log in first.");

  // Local testing only: token "dev:Name:ricky". Refused in production.
  if (process.env.ALLOW_DEV_AUTH === "1" && process.env.NODE_ENV !== "production" && token.startsWith("dev:")) {
    const [, name = "Dev", character = "ricky"] = token.split(":");
    return { userId: `dev-${name}`, name: name.slice(0, 24), character: character === "suzy" ? "suzy" : "ricky" };
  }

  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) throw new ServerError(500, "Server auth is not configured.");

  const supabase = createClient(url, key, {
    global: { headers: { Authorization: `Bearer ${token}` } },
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { data: auth, error } = await supabase.auth.getUser(token);
  if (error || !auth.user) throw new ServerError(401, "Your session expired. Log in again.");

  const { data: profile } = await supabase
    .from("profiles")
    .select("display_name, avatar_config")
    .eq("id", auth.user.id)
    .single();

  const character = profile?.avatar_config?.character;
  if (!profile || (character !== "ricky" && character !== "suzy")) {
    throw new ServerError(403, "Finish setting up your character first.");
  }
  return { userId: auth.user.id, name: profile.display_name, character };
}
