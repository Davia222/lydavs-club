// Contract shared by the web app and the game server. Plain TypeScript only.
export type CharacterId = "ricky" | "suzy";

/** Simulation rate in Hz. One input advances exactly one step. */
export const TICK_RATE = 30;
/** Walking only. Nobody runs in a club. Metres per second. */
export const WALK_SPEED = 1.5;
export const PLAYER_RADIUS = 0.3;
export const MAX_PLAYERS_PER_ROOM = 40;

/** Emotes each character can do. "walk" and "idle" are automatic. */
export const EMOTES: Record<CharacterId, readonly string[]> = {
  ricky: ["wave", "talk", "sit", "dance_hiphop", "dance_current", "dance_twerk"],
  suzy: ["wave", "talk", "sit", "dance", "dance_hiphop", "dance_hiphop_2"],
};

export const DANCES: Record<CharacterId, readonly string[]> = {
  ricky: ["dance_hiphop", "dance_current", "dance_twerk"],
  suzy: ["dance", "dance_hiphop", "dance_hiphop_2"],
};

export const EMOTE_LABELS: Record<string, string> = {
  wave: "Wave",
  talk: "Talk",
  sit: "Sit",
  dance: "Dance",
  dance_hiphop: "Hip hop",
  dance_hiphop_2: "Hip hop 2",
  dance_current: "Pass the current",
  dance_twerk: "Twerk",
};

/** How long the stand-up animation plays. Nobody can move or start another emote until it ends. */
export const STAND_UP_MS = 2400;

export const isSitting = (anim: string) => anim === "sit" || anim === "sit_talk";
/** While seated or standing up you can't walk. Both the server and your own screen enforce it. */
export const isLocked = (anim: string) => isSitting(anim) || anim === "stand_up";
