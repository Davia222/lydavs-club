// One definition per club. The server uses it for collisions and spawn points,
// the web app uses the SAME list to draw the room, so what you see is what blocks you.
export const CLUB_IDS = ["lagos", "seoul", "nyc"] as const;
export type ClubId = (typeof CLUB_IDS)[number];

export type ObstacleKind = "booth" | "bar" | "speaker" | "couch" | "pillar" | "table";
/** Axis-aligned box on the floor: centre (x, z) and size (w along x, d along z). */
export type Obstacle = { kind: ObstacleKind; x: number; z: number; w: number; d: number; h: number };

export type ClubDef = {
  id: ClubId;
  name: string;
  country: string;
  tagline: string;
  sign: string;
  size: { w: number; d: number };
  /** The lit tiles in the middle. No sitting here. */
  danceFloor: { x: number; z: number; w: number; d: number };
  spawn: { x: number; z: number };
  obstacles: Obstacle[];
  palette: { floor: string; wall: string; neonA: string; neonB: string; accent: string };
  /** Dress code by weekday, Sunday first. */
  attire: string[];
};

// Same floor plan for every club for now. Entrance at +z, DJ booth at the back (-z).
const PLAN: Obstacle[] = [
  { kind: "booth", x: 0, z: -11.5, w: 8, d: 2.4, h: 1.2 },
  { kind: "speaker", x: -6.5, z: -12.6, w: 1.2, d: 1.2, h: 2.4 },
  { kind: "speaker", x: 6.5, z: -12.6, w: 1.2, d: 1.2, h: 2.4 },
  { kind: "bar", x: -15.8, z: 0, w: 1.6, d: 14, h: 1.1 },
  { kind: "couch", x: 15.2, z: -7, w: 1.8, d: 5, h: 0.9 },
  { kind: "couch", x: 15.2, z: -1, w: 1.8, d: 5, h: 0.9 },
  { kind: "table", x: 12.6, z: -4, w: 1.2, d: 1.2, h: 0.8 },
  { kind: "pillar", x: -10, z: 8, w: 1.1, d: 1.1, h: 4 },
  { kind: "pillar", x: 10, z: 8, w: 1.1, d: 1.1, h: 4 },
];

const base = {
  size: { w: 36, d: 28 },
  spawn: { x: 0, z: 9.2 },
  danceFloor: { x: 0, z: 2, w: 13.2, d: 8.8 },
  obstacles: PLAN,
};

export const CLUBS: Record<ClubId, ClubDef> = {
  lagos: {
    ...base,
    id: "lagos",
    name: "Lagos Nights",
    country: "Nigeria",
    tagline: "Afrobeats, amapiano, and zero chill.",
    sign: "LAGOS",
    palette: { floor: "#1a2e21", wall: "#244633", neonA: "#19c37d", neonB: "#ffb020", accent: "#ffffff" },
    attire: ["All white", "Ankara fit", "Gold and black", "Owambe night", "All black", "Street luxe", "Naija colours"],
  },
  seoul: {
    ...base,
    id: "seoul",
    name: "Seoul Neon",
    country: "South Korea",
    tagline: "K-pop, neon, and main character energy.",
    sign: "SEOUL",
    palette: { floor: "#241a3d", wall: "#33245a", neonA: "#ff4d9d", neonB: "#35e0ff", accent: "#fff4e8" },
    attire: ["Pastel", "All black", "Y2K", "Streetwear", "Neon", "Denim", "Idol stage fit"],
  },
  nyc: {
    ...base,
    id: "nyc",
    name: "New York Underground",
    country: "United States",
    tagline: "Hip-hop, house, and a bouncer who hates you.",
    sign: "NYC",
    palette: { floor: "#2b1c1d", wall: "#4a2a22", neonA: "#ff3b30", neonB: "#ffb020", accent: "#fff4e8" },
    attire: ["All black", "Denim on denim", "Hip-hop classic", "Suits", "Streetwear", "Throwback jersey", "White tee night"],
  },
};

export function attireOfDay(club: ClubDef, date = new Date()): string {
  return club.attire[date.getUTCDay()];
}

export function onDanceFloor(club: ClubDef, x: number, z: number): boolean {
  const f = club.danceFloor;
  return Math.abs(x - f.x) <= f.w / 2 && Math.abs(z - f.z) <= f.d / 2;
}
