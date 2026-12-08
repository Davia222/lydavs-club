import { test } from "node:test";
import assert from "node:assert/strict";
import { isAdult, loginSchema, signupSchema } from "../../lib/validation";

const NOW = new Date("2026-12-06T10:00:00Z");

test("18th birthday today is allowed, tomorrow is not", () => {
  assert.equal(isAdult("2008-12-06", NOW), true);
  assert.equal(isAdult("2008-12-07", NOW), false);
});

test("clearly adult and clearly young", () => {
  assert.equal(isAdult("1990-01-01", NOW), true);
  assert.equal(isAdult("2015-06-01", NOW), false);
});

test("garbage dates are refused", () => {
  assert.equal(isAdult("not-a-date", NOW), false);
  assert.equal(isAdult("", NOW), false);
});

const good = { email: "a@b.co", password: "longenough", displayName: "David", birthDate: "1990-05-05" };

test("a valid sign-up passes", () => {
  assert.equal(signupSchema.safeParse(good).success, true);
});

test("sign-up rejects under-18, short passwords, bad emails and bad names", () => {
  assert.equal(signupSchema.safeParse({ ...good, birthDate: "2015-01-01" }).success, false);
  assert.equal(signupSchema.safeParse({ ...good, password: "short" }).success, false);
  assert.equal(signupSchema.safeParse({ ...good, email: "nope" }).success, false);
  assert.equal(signupSchema.safeParse({ ...good, displayName: "x" }).success, false);
  assert.equal(signupSchema.safeParse({ ...good, displayName: "x".repeat(25) }).success, false);
});

test("login needs an email and a password", () => {
  assert.equal(loginSchema.safeParse({ email: "a@b.co", password: "x" }).success, true);
  assert.equal(loginSchema.safeParse({ email: "a@b.co", password: "" }).success, false);
});
