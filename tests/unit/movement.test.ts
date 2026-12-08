import { test } from "node:test";
import assert from "node:assert/strict";
import { CLUBS } from "../../shared/clubs";
import { blocked, stepEntity, type EntityState } from "../../shared/movement";
import { PLAYER_RADIUS, WALK_SPEED } from "../../shared/protocol";

const club = CLUBS.lagos;
const fresh = (x = 0, z = 2): EntityState => ({ x, z, vx: 0, vz: 0, rot: 0 });
const DT = 1 / 30;

test("one step at full push moves exactly one walking step", () => {
  const e = fresh();
  stepEntity(e, { mx: 0, mz: -100 }, DT, club);
  assert.ok(Math.abs(e.z - (2 - WALK_SPEED * DT)) < 1e-9);
  assert.equal(e.x, 0);
});

test("diagonal is not faster than straight", () => {
  const e = fresh();
  stepEntity(e, { mx: 100, mz: 100 }, DT, club);
  const speed = Math.hypot(e.vx, e.vz);
  assert.ok(Math.abs(speed - WALK_SPEED) < 1e-9, `speed was ${speed}`);
});

test("cheating with a huge vector is clamped by the same rule", () => {
  const e = fresh();
  stepEntity(e, { mx: 127, mz: 127 }, DT, club);
  assert.ok(Math.hypot(e.vx, e.vz) <= WALK_SPEED + 1e-9);
});

test("half a push walks at half speed", () => {
  const e = fresh();
  stepEntity(e, { mx: 0, mz: -50 }, DT, club);
  assert.ok(Math.abs(Math.abs(e.vz) - WALK_SPEED / 2) < 1e-9);
});

test("walls stop you and you can't leave the room", () => {
  const e = fresh(0, club.size.d / 2 - PLAYER_RADIUS - 0.01);
  for (let i = 0; i < 200; i++) stepEntity(e, { mx: 0, mz: 100 }, DT, club);
  assert.ok(e.z <= club.size.d / 2 - PLAYER_RADIUS + 1e-9);
});

test("you slide along a wall instead of sticking to it", () => {
  const e = fresh(0, club.size.d / 2 - PLAYER_RADIUS - 0.001);
  stepEntity(e, { mx: 100, mz: 100 }, DT, club); // pushing into the wall and sideways
  assert.ok(e.x > 0, "should still move sideways");
  assert.equal(e.vz, 0, "but not into the wall");
});

test("obstacles block (bar, booth)", () => {
  assert.equal(blocked(club, -14.8, 0), true);
  assert.equal(blocked(club, -14.4, 0), false);
  assert.equal(blocked(CLUBS.nyc, 0, -11.5), true);
});

test("you face the way you walk", () => {
  const e = fresh();
  stepEntity(e, { mx: 100, mz: 0 }, DT, club);
  assert.ok(Math.abs(e.rot - Math.PI / 2) < 1e-9);
});

test("standing still keeps your facing and zero velocity", () => {
  const e = fresh();
  e.rot = 1.23;
  stepEntity(e, { mx: 0, mz: 0 }, DT, club);
  assert.equal(e.rot, 1.23);
  assert.equal(e.vx, 0);
  assert.equal(e.vz, 0);
});
