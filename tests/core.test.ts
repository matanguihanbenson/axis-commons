import test from "node:test";
import assert from "node:assert/strict";
import { createTestWorld } from "../src/world/factory.js";
import { validateMove } from "../src/world/world.js";
import { createCafeMap } from "../src/world/map.js";

test("movement refuses out-of-bounds and teleport attempts", () => {
  const { world } = createTestWorld();
  world.join("maya");
  const refused = world.move("maya", "left");
  assert.equal(refused.ok, false);
  assert.equal(refused.message, "That move is not allowed.");

  const map = createCafeMap();
  const validation = validateMove(map, { x: 0, y: 0 }, { x: 2, y: 0 }, undefined, 0, new Set());
  assert.equal(validation.ok, false);
});

test("simultaneous seat claim has one winner", () => {
  const { world, store } = createTestWorld();
  world.join("maya");
  world.join("noor");
  store.setPosition("maya", { x: 0, y: 1 });
  store.setPosition("noor", { x: 3, y: 1 });

  const first = world.claimSeat("maya", "t1-s1");
  const second = world.claimSeat("noor", "t1-s1");
  assert.equal(first.ok, true);
  assert.equal(second.ok, false);
  assert.equal(second.message, "That seat is no longer available.");
});

test("duplicate action id does not duplicate a seat", () => {
  const { world, store } = createTestWorld();
  world.join("maya");
  store.setPosition("maya", { x: 0, y: 1 });

  const first = world.handle("maya", {
    seq: 1,
    actionId: "claim-1",
    intention: { kind: "claimSeat", seatId: "t1-s1" }
  });
  const duplicate = world.handle("maya", {
    seq: 2,
    actionId: "claim-1",
    intention: { kind: "claimSeat", seatId: "t1-s1" }
  });

  assert.equal(first.result.ok, true);
  assert.equal(duplicate.result.ok, true);
  assert.equal(store.getMemberSeat("maya"), "t1-s1");
});

test("seat is held for 30 seconds and can be reclaimed", () => {
  let now = 1_000;
  const { world, store } = createTestWorld(() => now);
  world.join("maya");
  world.join("noor");
  store.setPosition("maya", { x: 0, y: 1 });
  store.setPosition("noor", { x: 2, y: 1 });

  assert.equal(world.claimSeat("maya", "t1-s1").ok, true);
  world.disconnect("maya", now);

  now = 1_001;
  assert.equal(world.claimSeat("maya", "t1-s1").ok, true);

  world.disconnect("maya", now);
  now = 32_000;
  assert.equal(world.claimSeat("noor", "t1-s1").ok, true);

  now = 32_001;
  const refused = world.claimSeat("maya", "t1-s1");
  assert.equal(refused.ok, false);
  assert.equal(refused.message, "That seat is no longer available.");
});

test("Cheers stamp is awarded once under retry", () => {
  const { world, store } = createTestWorld();
  world.join("maya");
  world.join("noor");
  store.setPosition("maya", { x: 0, y: 1 });
  store.setPosition("noor", { x: 3, y: 1 });
  assert.equal(world.claimSeat("maya", "t1-s1").ok, true);
  assert.equal(world.claimSeat("noor", "t1-s2").ok, true);

  assert.equal(world.orderDrink("maya").ok, true);
  assert.equal(world.orderDrink("noor").ok, true);

  const first = world.chooseCheers("maya");
  const second = world.chooseCheers("noor");
  assert.equal(first.ok, true);
  assert.equal(second.ok, true);
  assert.equal(store.hasAward("maya", "first-round"), true);
  assert.equal(store.hasAward("noor", "first-round"), true);

  const retry = world.chooseCheers("maya");
  assert.equal(retry.ok, false);
  assert.equal(retry.message, "You already have that stamp.");
});

test("table chat does not reach an observer", () => {
  const { world, store } = createTestWorld();
  world.join("maya");
  world.join("noor");
  store.setPosition("maya", { x: 0, y: 1 });
  assert.equal(world.claimSeat("maya", "t1-s1").ok, true);

  assert.equal(world.tableChat("maya", "Hello table").ok, true);
  assert.deepEqual(world.getVisibleChat("noor"), []);
  assert.equal(world.getVisibleChat("maya").length, 1);
});

test("Orbit accept creates a mutual relationship", () => {
  const { world, store } = createTestWorld();
  world.join("maya");
  world.join("noor");

  assert.equal(world.orbitInvite("maya", "noor").ok, true);
  assert.equal(world.orbitAccept("noor", "maya").ok, true);
  assert.equal(store.hasOrbitPair("maya", "noor"), true);
});

test("Orbit decline removes the request without a relationship", () => {
  const { world, store } = createTestWorld();
  world.join("maya");
  world.join("noor");

  assert.equal(world.orbitInvite("maya", "noor").ok, true);
  assert.equal(world.orbitDecline("noor", "maya").ok, true);
  assert.equal(store.hasOrbitPair("maya", "noor"), false);
  assert.equal(
    store.getOrbitRequests().some((request) => request.from === "maya" && request.to === "noor"),
    false
  );
});