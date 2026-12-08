import { ColyseusSDK } from "@colyseus/sdk";
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const client = new ColyseusSDK("ws://localhost:2567");
client.auth.token = "dev:Bob:suzy";
const room: any = await client.joinOrCreate("club", { club: "lagos" });
await new Promise<void>((res) => room.onStateChange.once(() => res()));
const input = room.input({ mode: "reliable" });
room.send("emote", { id: "dance" });
for (let i = 0; i < 40; i++) { input.data.mx = 0; input.data.mz = 0; input.send(); await sleep(33); }
room.send("emote", { id: "dance" });
await sleep(30000);
