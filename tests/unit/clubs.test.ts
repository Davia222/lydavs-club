import { test } from "node:test";
import assert from "node:assert/strict";
import { CLUB_IDS, CLUBS, attireOfDay, onDanceFloor } from "../../shared/clubs";
import { EMOTES, isLocked, isSitting } from "../../shared/protocol";
import { blocked } from "../../shared/movement";

test("every club has a name, a sign and a dress code for every weekday", () => {
  for (const id of CLUB_IDS) {
    const c = CLUBS[id];
    assert.equal(c.id, id);
    assert.ok(c.name.length > 0 && c.sign.length > 0);
    assert.equal(c.attire.length, 7);
  }
});

test("the dress code follows the day of the week", () => {
  const sunday = new Date("2026-12-06T12:00:00Z"); // a Sunday
  const monday = new Date("2026-12-07T12:00:00Z");
  assert.equal(attireOfDay(CLUBS.lagos, sunday), CLUBS.lagos.attire[0]);
  assert.equal(attireOfDay(CLUBS.lagos, monday), CLUBS.lagos.attire[1]);
});

test("nobody spawns inside a wall, obstacle or on the dance floor", () => {
  for (const id of CLUB_IDS) {
    const c = CLUBS[id];
    for (const a of [0, 1, 2, 3, 4, 5]) {
      const x = c.spawn.x + Math.cos(a * 2.399963) * 1.3;
      const z = c.spawn.z + Math.sin(a * 2.399963) * 0.8;
      assert.equal(blocked(c, x, z), false, `${id} spawn ${a} is blocked`);
      assert.equal(onDanceFloor(c, x, z), false, `${id} spawn ${a} is on the dance floor`);
    }
  }
});

test("dance floor edges", () => {
  const c = CLUBS.lagos;
  assert.equal(onDanceFloor(c, c.danceFloor.x, c.danceFloor.z), true);
  assert.equal(onDanceFloor(c, c.danceFloor.x + c.danceFloor.w, c.danceFloor.z), false);
});

test("seated and standing-up states lock movement", () => {
  assert.equal(isSitting("sit"), true);
  assert.equal(isSitting("sit_talk"), true);
  assert.equal(isLocked("stand_up"), true);
  assert.equal(isLocked("idle"), false);
  assert.equal(isLocked("dance"), false);
});

test("emotes are per character and the automatic states aren't emotes", () => {
  for (const list of Object.values(EMOTES)) {
    assert.ok(!list.includes("walk") && !list.includes("idle") && !list.includes("stand_up"));
  }
  assert.ok(EMOTES.ricky.includes("dance_twerk") && !EMOTES.suzy.includes("dance_twerk"));
});
