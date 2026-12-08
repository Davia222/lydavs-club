// Character registry. Models are Mixamo/Fuse exports converted to GLB (textures
// compressed). Models are in metres (about 1.75 m tall) and stand on the floor at
// their own origin. Animation files share the model's bone names, so any clip plays
// on its own character. "idle" is built into model.glb.
import type { CharacterId } from "@/shared/protocol";
export type { CharacterId };

/** Models are already in metres. Change this to make everyone taller or shorter. */
export const CHARACTER_SCALE = 1;

export type Character = {
  id: CharacterId;
  label: string;
  model: string;
  clips: Record<string, string>;
};

const clip = (id: CharacterId, name: string) => `/models/${id}/anims/${name}.glb`;

export const CHARACTERS: Record<CharacterId, Character> = {
  ricky: {
    id: "ricky",
    label: "Ricky",
    model: "/models/ricky/model.glb",
    clips: {
      walk: clip("ricky", "walk"),
      wave: clip("ricky", "wave"),
      talk: clip("ricky", "talk"),
      sit: clip("ricky", "sit"),
      sit_talk: clip("ricky", "sit_talk"),
      stand_up: clip("ricky", "stand_up"),
      dance_hiphop: clip("ricky", "dance_hiphop"),
      dance_current: clip("ricky", "dance_current"),
      dance_twerk: clip("ricky", "dance_twerk"),
    },
  },
  suzy: {
    id: "suzy",
    label: "Suzy",
    model: "/models/suzy/model.glb",
    clips: {
      walk: clip("suzy", "walk"),
      wave: clip("suzy", "wave"),
      talk: clip("suzy", "talk"),
      sit: clip("suzy", "sit"),
      sit_talk: clip("suzy", "sit_talk"),
      stand_up: clip("suzy", "stand_up"),
      dance: clip("suzy", "dance"),
      dance_hiphop: clip("suzy", "dance_hiphop"),
      dance_hiphop_2: clip("suzy", "dance_hiphop_2"),
    },
  },
};
