import { schema, t, type SchemaType } from "@colyseus/schema";

/** One input frame. Direction in hundredths, already world-relative. */
export const MoveInput = schema({
  mx: t.int8(),
  mz: t.int8(),
});
export type MoveInput = SchemaType<typeof MoveInput>;

export const Player = schema({
  /** Account id. The voice chat uses it to match a voice to a person in the room. */
  uid: t.string(),
  name: t.string(),
  character: t.string(),
  x: t.number(),
  z: t.number(),
  vx: t.number(),
  vz: t.number(),
  rot: t.number(),
  /** "idle", "walk" or an emote id. */
  anim: t.string(),
});
export type Player = SchemaType<typeof Player>;

export const ClubState = schema({
  club: t.string(),
  attire: t.string(),
  players: t.map(Player),
});
export type ClubState = SchemaType<typeof ClubState>;
