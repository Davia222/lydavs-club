import { defineServer, defineRoom } from "colyseus";
import { ClubRoom } from "./rooms/ClubRoom";

const server = defineServer({
  rooms: {
    // One room per club, filled up to the cap, then a new copy opens.
    club: defineRoom(ClubRoom).filterBy(["club"]),
  },
  express: (app) => {
    app.get("/health", (_req, res) => {
      res.json({ ok: true });
    });
  },
});

export default server;
