import { Room, Client, CloseCode, ServerError, type AuthContext, type StepContext } from "colyseus";
import { ClubState, MoveInput, Player } from "./schema/ClubState";
import { authenticate, type AuthPayload } from "../auth";
import { CLUBS, attireOfDay, onDanceFloor, type ClubDef, type ClubId } from "../../../shared/clubs";
import { EMOTES, MAX_PLAYERS_PER_ROOM, STAND_UP_MS, TICK_RATE, isLocked, isSitting } from "../../../shared/protocol";
import { stepEntity } from "../../../shared/movement";

const STILL = { mx: 0, mz: 0 };
/** Ticks with no input before a walking player is shown as standing still (about 1/3 second). */
const QUIET_TICKS = 10;

export class ClubRoom extends Room<{ state: ClubState; input: MoveInput }> {
  maxClients = MAX_PLAYERS_PER_ROOM;
  state = new ClubState();

  /** Per-client input buffer. `sanitize` clamps every value as it arrives. */
  inputs = this.defineInput(MoveInput, {
    bufferMaxSize: 64,
    sanitize: { mx: [-100, 100], mz: [-100, 100] },
  });

  private def!: ClubDef;
  private joinCount = 0;
  private lastEmoteAt = new Map<string, number>();
  /** What to do once someone finishes standing up. */
  private afterStandUp = new Map<string, string>();
  private quietTicks = new Map<string, number>();

  /** Runs at matchmaking time. Throwing here refuses the join. */
  static async onAuth(token: string, _options: unknown, _context: AuthContext) {
    return authenticate(token);
  }

  messages = {
    emote: (client: Client, message: { id?: string }) => {
      const player = this.state.players.get(client.sessionId);
      const auth = client.auth as AuthPayload;
      const id = message?.id;
      if (!player || typeof id !== "string") return;

      const now = Date.now();
      if (now - (this.lastEmoteAt.get(client.sessionId) ?? 0) < 400) return; // anti-spam
      this.lastEmoteAt.set(client.sessionId, now);

      if (player.anim === "stand_up") return; // still getting up

      // "stand" is sent by the client when a seated player tries to walk.
      if (id === "stand") {
        if (isSitting(player.anim)) this.standUp(client.sessionId, "idle");
        return;
      }
      if (!EMOTES[auth.character].includes(id)) return;

      const sitting = isSitting(player.anim);
      if (id === "sit") {
        if (sitting || onDanceFloor(this.def, player.x, player.z)) return; // no sitting on the dance floor
        player.vx = 0;
        player.vz = 0;
        player.anim = "sit";
        return;
      }
      if (id === "talk") {
        player.anim = sitting ? "sit_talk" : "talk"; // same button, seated version when seated
        return;
      }
      // Anything else from a seat: stand up first, then do it.
      if (sitting) this.standUp(client.sessionId, id);
      else player.anim = id;
    },
  };

  onCreate(options: { club?: string }) {
    const def = CLUBS[options?.club as ClubId];
    if (!def) throw new ServerError(400, "Unknown club.");
    this.def = def;
    this.state.club = def.id;
    this.state.attire = attireOfDay(def);
    this.setFixedTimestep((ctx) => this.step(ctx), TICK_RATE);
  }

  onJoin(client: Client) {
    const auth = client.auth as AuthPayload;
    // Spread arrivals around the entrance so nobody spawns inside someone else.
    const angle = this.joinCount++ * 2.399963;
    this.state.players.set(
      client.sessionId,
      new Player({
        uid: auth.userId,
        name: auth.name,
        character: auth.character,
        x: this.def.spawn.x + Math.cos(angle) * 1.3,
        z: this.def.spawn.z + Math.sin(angle) * 0.8,
        vx: 0,
        vz: 0,
        rot: Math.PI, // facing the DJ
        anim: "idle",
      })
    );
  }

  onLeave(client: Client, _code: CloseCode) {
    this.state.players.delete(client.sessionId);
    this.lastEmoteAt.delete(client.sessionId);
    this.afterStandUp.delete(client.sessionId);
    this.quietTicks.delete(client.sessionId);
  }

  private standUp(sessionId: string, next: string) {
    const player = this.state.players.get(sessionId);
    if (!player) return;
    player.anim = "stand_up";
    this.afterStandUp.set(sessionId, next);
    this.clock.setTimeout(() => {
      const p = this.state.players.get(sessionId);
      if (p && p.anim === "stand_up") p.anim = this.afterStandUp.get(sessionId) ?? "idle";
      this.afterStandUp.delete(sessionId);
    }, STAND_UP_MS);
  }

  /** One shared step per received input: the client predicts exactly what we apply. */
  private step(ctx: StepContext) {
    for (const [sessionId, player] of this.state.players) {
      const channel = this.inputs.get(sessionId);
      let consumed = 0;
      if (channel) {
        for (const input of channel) {
          consumed++;
          const locked = isLocked(player.anim);
          stepEntity(player, locked ? STILL : input, ctx.dt, this.def); // seated players can't walk
          if (locked) continue;
          const moving = player.vx !== 0 || player.vz !== 0;
          if (moving) player.anim = "walk";
          else if (player.anim === "walk") player.anim = "idle"; // emotes stay until you move
        }
      }
      // A client that stops sending (tab in the background, bad signal) must not
      // look like it's walking on the spot forever.
      if (consumed > 0) {
        this.quietTicks.set(sessionId, 0);
      } else {
        const quiet = (this.quietTicks.get(sessionId) ?? 0) + 1;
        this.quietTicks.set(sessionId, quiet);
        if (quiet >= QUIET_TICKS && player.anim === "walk") {
          player.anim = "idle";
          player.vx = 0;
          player.vz = 0;
        }
      }
    }
  }
}
