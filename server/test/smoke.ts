// Run with the server up and ALLOW_DEV_AUTH=1:  npm run smoke
import { ColyseusSDK } from "@colyseus/sdk";
import { CLUBS, onDanceFloor } from "../../shared/clubs";
import { blocked } from "../../shared/movement";
import { STAND_UP_MS } from "../../shared/protocol";

const URL = process.env.SERVER_URL ?? "ws://localhost:2567";
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
let failed = 0;
const check = (name: string, ok: boolean, extra = "") => {
  console.log(`${ok ? "PASS" : "FAIL"}  ${name} ${extra}`);
  if (!ok) failed++;
};

async function join(token: string | undefined, club = "lagos") {
  const client = new ColyseusSDK(URL);
  if (token) client.auth.token = token;
  const room: any = await client.joinOrCreate("club", { club });
  await new Promise<void>((res) => (room.state?.players?.get?.(room.sessionId) ? res() : room.onStateChange.once(() => res())));
  return room;
}
async function walk(room: any, mx: number, mz: number, steps: number) {
  const input = room.input({ mode: "reliable" });
  for (let i = 0; i < steps; i++) { input.data.mx = mx; input.data.mz = mz; input.send(); }
  await sleep(steps * 40 + 300);
}
/** Send inputs and look at the state straight away, before the quiet-client timer can kick in. */
async function walkQuick(room: any, mx: number, mz: number, steps: number) {
  const input = room.input({ mode: "reliable" });
  for (let i = 0; i < steps; i++) { input.data.mx = mx; input.data.mz = mz; input.send(); }
  await sleep(120);
}
const emote = async (room: any, id: string) => { room.send("emote", { id }); await sleep(450); };

const alice = await join("dev:Alice:suzy");
const me = () => alice.state.players.get(alice.sessionId);
check("join works with a valid token", !!me(), `(name=${me()?.name}, character=${me()?.character})`);
check("the player carries an account id for voice matching", me().uid === "dev-Alice", `(uid=${me().uid})`);
check("attire of the day is set", alice.state.attire.length > 0, `(${alice.state.attire})`);
check("spawn is off the dance floor", !onDanceFloor(CLUBS.lagos, me().x, me().z));

const z0 = me().z;
await walk(alice, 0, -100, 30);
const moved = z0 - me().z;
check("30 steps forward is about 1 second of walking", moved > 1.2 && moved < 1.8, `(moved ${moved.toFixed(2)} m)`);
await walkQuick(alice, 0, -100, 10);
check("moving sets the walk animation", me().anim === "walk", `(anim=${me().anim})`);
await walk(alice, 0, 0, 3);
check("stopping goes back to idle", me().anim === "idle");

// ---- stuck-walking fix: a client that goes quiet must not keep walking
await walkQuick(alice, 0, -100, 3);
check("walking right now", me().anim === "walk", `(anim=${me().anim})`);
await sleep(700);
check("a silent client stops 'walking on the spot'", me().anim === "idle", `(anim=${me().anim})`);

// ---- sitting rules (we are near the entrance, not on the dance floor yet?)
const onFloorNow = onDanceFloor(CLUBS.lagos, me().x, me().z);
check("still off the dance floor before the sit test", !onFloorNow, `(z=${me().z.toFixed(2)})`);
await emote(alice, "sit");
check("sit works off the dance floor", me().anim === "sit", `(anim=${me().anim})`);
const zSit = me().z;
await walk(alice, 0, -100, 15);
check("a seated player can't walk", Math.abs(me().z - zSit) < 0.001 && me().anim === "sit", `(moved ${(zSit - me().z).toFixed(3)} m)`);
await emote(alice, "talk");
check("Talk while seated becomes the seated talking animation", me().anim === "sit_talk", `(anim=${me().anim})`);
await emote(alice, "wave");
check("wave from a seat plays the stand-up first", me().anim === "stand_up", `(anim=${me().anim})`);
await emote(alice, "dance");
check("can't start another emote while standing up", me().anim === "stand_up");
await sleep(STAND_UP_MS + 200);
check("then the wave starts after standing up", me().anim === "wave", `(anim=${me().anim})`);
await emote(alice, "sit");
alice.send("emote", { id: "stand" });
await sleep(300);
check("a seated player who tries to walk stands up first", me().anim === "stand_up", `(anim=${me().anim})`);
await sleep(STAND_UP_MS + 200);
check("and then is idle, free to walk", me().anim === "idle", `(anim=${me().anim})`);

// ---- walk onto the dance floor, then try to sit
for (let i = 0; i < 3; i++) await walk(alice, 0, -100, 60);
check("now standing on the dance floor", onDanceFloor(CLUBS.lagos, me().x, me().z), `(z=${me().z.toFixed(2)})`);
await emote(alice, "sit");
check("sitting is refused on the dance floor", me().anim !== "sit", `(anim=${me().anim})`);
await emote(alice, "dance");
check("dancing is allowed on the dance floor", me().anim === "dance");

// ---- emote validation + walls
await emote(alice, "dance_twerk");
check("emote from the wrong character is refused", me().anim === "dance", `(anim=${me().anim})`);
for (let i = 0; i < 7; i++) await walk(alice, 0, 100, 60);
check("the back wall stops you", me().z <= CLUBS.lagos.size.d / 2 - 0.3 + 1e-6, `(z=${me().z.toFixed(2)})`);

// ---- rooms
const bob = await join("dev:Bob:ricky");
await sleep(300);
check("second player lands in the same room", bob.roomId === alice.roomId && alice.state.players.size === 2, `(players=${alice.state.players.size})`);
const seoul = await join("dev:Kim:suzy", "seoul");
check("a different club is a different room", seoul.roomId !== alice.roomId && seoul.state.club === "seoul");

let rej1 = ""; try { await join(undefined); } catch (e: any) { rej1 = String(e?.message ?? e); }
check("no token is refused", rej1.length > 0, `(${rej1})`);
let rej2 = ""; try { await join("dev:X:ricky", "mars"); } catch (e: any) { rej2 = String(e?.message ?? e); }
check("unknown club is refused", rej2.length > 0, `(${rej2})`);

check("bar blocks you", blocked(CLUBS.lagos, -14.8, 0) === true && blocked(CLUBS.lagos, -14.4, 0) === false);
check("booth blocks you", blocked(CLUBS.nyc, 0, -11.5) === true);

await alice.leave(); await bob.leave(); await seoul.leave();
console.log(failed === 0 ? "\nALL GOOD" : `\n${failed} FAILED`);
process.exit(failed === 0 ? 0 : 1);
