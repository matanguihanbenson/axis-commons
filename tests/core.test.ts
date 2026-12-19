import test from "node:test";
import assert from "node:assert/strict";
import { createTestWorld } from "../src/world/factory.js";
import { validateMove } from "../src/world/world.js";
import { createCafeMap, findPath } from "../src/world/map.js";

test("movement refuses out-of-bounds and teleport attempts", () => {
  const { world } = createTestWorld();
  world.join("ana");
  const refused = world.move("ana", "left");
  assert.equal(refused.ok, false);
  assert.equal(refused.message, "That move is not allowed.");

  const map = createCafeMap();
  const validation = validateMove(map, { x: 0, y: 0 }, { x: 2, y: 0 }, undefined, 0, new Set());
  assert.equal(validation.ok, false);
});

test("simultaneous seat claim has one winner", () => {
  const { world, store } = createTestWorld();
  world.join("ana");
  world.join("ben");
  store.setPosition("ana", { x: 0, y: 1 });
  store.setPosition("ben", { x: 3, y: 1 });

  const first = world.claimSeat("ana", "t1-s1");
  const second = world.claimSeat("ben", "t1-s1");
  assert.equal(first.ok, true);
  assert.equal(second.ok, false);
  assert.equal(second.message, "That seat is no longer available.");
});

test("duplicate action id does not duplicate a seat", () => {
  const { world, store } = createTestWorld();
  world.join("ana");
  store.setPosition("ana", { x: 0, y: 1 });

  const first = world.handle("ana", {
    seq: 1,
    actionId: "claim-1",
    intention: { kind: "claimSeat", seatId: "t1-s1" }
  });
  const duplicate = world.handle("ana", {
    seq: 2,
    actionId: "claim-1",
    intention: { kind: "claimSeat", seatId: "t1-s1" }
  });

  assert.equal(first.result.ok, true);
  assert.equal(duplicate.result.ok, true);
  assert.equal(store.getMemberSeat("ana"), "t1-s1");
});

test("seat is held for 30 seconds and can be reclaimed", () => {
  let now = 1_000;
  const { world, store } = createTestWorld(() => now);
  world.join("ana");
  world.join("ben");
  store.setPosition("ana", { x: 0, y: 1 });
  store.setPosition("ben", { x: 2, y: 1 });

  assert.equal(world.claimSeat("ana", "t1-s1").ok, true);
  world.disconnect("ana", now);

  now = 1_001;
  assert.equal(world.claimSeat("ana", "t1-s1").ok, true);

  world.disconnect("ana", now);
  now = 32_000;
  assert.equal(world.claimSeat("ben", "t1-s1").ok, true);

  now = 32_001;
  const refused = world.claimSeat("ana", "t1-s1");
  assert.equal(refused.ok, false);
  assert.equal(refused.message, "That seat is no longer available.");
});

test("Cheers stamp is awarded once under retry", () => {
  const { world, store } = createTestWorld();
  world.join("ana");
  world.join("ben");
  store.setPosition("ana", { x: 0, y: 1 });
  store.setPosition("ben", { x: 3, y: 1 });
  assert.equal(world.claimSeat("ana", "t1-s1").ok, true);
  assert.equal(world.claimSeat("ben", "t1-s2").ok, true);

  assert.equal(world.orderDrink("ana").ok, true);
  assert.equal(world.orderDrink("ben").ok, true);

  const first = world.chooseCheers("ana");
  const second = world.chooseCheers("ben");
  assert.equal(first.ok, true);
  assert.equal(second.ok, true);
  assert.equal(store.hasAward("ana", "first-round"), true);
  assert.equal(store.hasAward("ben", "first-round"), true);

  const retry = world.chooseCheers("ana");
  assert.equal(retry.ok, false);
  assert.equal(retry.message, "You already have that stamp.");
});

test("table chat does not reach an observer", () => {
  const { world, store } = createTestWorld();
  world.join("ana");
  world.join("ben");
  store.setPosition("ana", { x: 0, y: 1 });
  assert.equal(world.claimSeat("ana", "t1-s1").ok, true);

  assert.equal(world.tableChat("ana", "Hello table").ok, true);
  assert.deepEqual(world.getVisibleChat("ben"), []);
  assert.equal(world.getVisibleChat("ana").length, 1);
});

test("Orbit accept creates a mutual relationship", () => {
  const { world, store } = createTestWorld();
  world.join("ana");
  world.join("ben");

  assert.equal(world.orbitInvite("ana", "ben").ok, true);
  assert.equal(world.orbitAccept("ben", "ana").ok, true);
  assert.equal(store.hasOrbitPair("ana", "ben"), true);
});

test("Orbit decline removes the request without a relationship", () => {
  const { world, store } = createTestWorld();
  world.join("ana");
  world.join("ben");

  assert.equal(world.orbitInvite("ana", "ben").ok, true);
  assert.equal(world.orbitDecline("ben", "ana").ok, true);
  assert.equal(store.hasOrbitPair("ana", "ben"), false);
  assert.equal(
    store.getOrbitRequests().some((request) => request.from === "ana" && request.to === "ben"),
    false
  );
});
test("diagonal move is accepted", () => {
  const { world } = createTestWorld();
  world.join("ana");
  const result = world.move("ana", "down-right");
  assert.equal(result.ok, true);
  assert.deepEqual((result.data as { position?: { x: number; y: number } })?.position, { x: 1, y: 1 });
});

test("diagonal corner is blocked", () => {
  const map = createCafeMap();
  map.walkable.delete("1,0");
  const validation = validateMove(map, { x: 0, y: 0 }, { x: 1, y: 1 }, undefined, 0, new Set());
  assert.equal(validation.ok, false);
});

test("diagonal is not faster than straight", () => {
  let now = 1000;
  const { world } = createTestWorld(() => now);
  world.join("ana");
  assert.equal(world.move("ana", "down-right", undefined, now).ok, true);
  now = 1050;
  assert.equal(world.move("ana", "down-right", undefined, now).ok, false);
  now = 1100;
  assert.equal(world.move("ana", "down-right", undefined, now).ok, true);
});

test("click path is found around a blocked tile", () => {
  const map = createCafeMap();
  const blocked = new Set(["1,0"]);
  const path = findPath(map, { x: 0, y: 0 }, { x: 2, y: 0 }, blocked);
  assert.ok(path);
  assert.equal(path![path!.length - 1].x, 2);
  assert.equal(path![path!.length - 1].y, 0);
  assert.ok(path!.length > 1);
  assert.equal(path!.some((point) => point.x === 1 && point.y === 0), false);
});

test("path to a blocked tile is refused", () => {
  const { world, store } = createTestWorld();
  world.join("ana");
  world.join("ben");
  store.setPosition("ben", { x: 1, y: 0 });
  const result = world.walk("ana", { x: 1, y: 0 }, createCafeMap().revision);
  assert.equal(result.ok, false);
});

test("stop cancels an active walk", () => {
  let now = 1000;
  const { world } = createTestWorld(() => now);
  world.join("ana");
  const walked = world.walk("ana", { x: 3, y: 0 }, undefined, now);
  assert.equal(walked.ok, true);
  now = 1100;
  const stopped = world.stop("ana", now);
  assert.equal(stopped.ok, true);
  assert.deepEqual((stopped.data as { position?: { x: number; y: number } })?.position, { x: 1, y: 0 });
});

test("a forged position is refused", () => {
  const { world } = createTestWorld();
  world.join("ana");
  const result = world.handle("ana", {
    seq: 1,
    actionId: "forged-position",
    intention: { kind: "move", direction: "up", position: { x: 9, y: 9 } } as any
  });
  assert.equal(result.result.ok, false);
});

test("avatar look is saved and shown to others", () => {
  const { world } = createTestWorld();
  world.join("ana");
  world.join("ben");
  assert.equal(world.setAvatar("ana", "avatar2").ok, true);
  const snapshot = world.getSnapshot("cafe-corner");
  assert.equal(snapshot.members.find((member) => member.id === "ana")?.avatar, "avatar2");
});

test("walking through a doorway changes place", () => {
  const { world, store } = createTestWorld();
  world.join("ana");
  store.setPosition("ana", { x: 8, y: 3 });
  const result = world.move("ana", "right");
  assert.equal(result.ok, true);
  assert.equal((result.data as { place?: string })?.place, "plaza");
  assert.deepEqual((result.data as { position?: { x: number; y: number } })?.position, { x: 0, y: 3 });
  assert.equal(world.getPlace("ana"), "plaza");
});

test("presence is separated by place", () => {
  const { world, store } = createTestWorld();
  world.join("ana");
  world.join("ben");
  store.setPosition("ana", { x: 8, y: 3 });
  world.move("ana", "right");
  const cafeSnapshot = world.getSnapshot("cafe-corner");
  const plazaSnapshot = world.getSnapshot("plaza");
  assert.equal(cafeSnapshot.members.some((member) => member.id === "ana"), false);
  assert.equal(plazaSnapshot.members.some((member) => member.id === "ana"), true);
  assert.equal(plazaSnapshot.members.some((member) => member.id === "ben"), false);
});

test("cafe actions are refused in the plaza", () => {
  const { world, store } = createTestWorld();
  world.join("ana");
  store.setPosition("ana", { x: 8, y: 3 });
  world.move("ana", "right");
  assert.equal(world.claimSeat("ana", "t1-s1").ok, false);
  assert.equal(world.orderDrink("ana").ok, false);
  assert.equal(world.tableChat("ana", "hello").ok, false);
});

test("leaving a seat frees it", () => {
  const { world, store } = createTestWorld();
  world.join("ana");
  store.setPosition("ana", { x: 0, y: 1 });
  assert.equal(world.claimSeat("ana", "t1-s1").ok, true);
  store.setPosition("ana", { x: 8, y: 3 });
  assert.equal(world.move("ana", "right").ok, true);
  assert.equal(store.getMemberSeat("ana"), undefined);
  assert.equal(store.getSeat("t1-s1")?.occupant, null);
});

test("reconnect returns to the same place", () => {
  const { world, store } = createTestWorld();
  world.join("ana");
  store.setPosition("ana", { x: 8, y: 3 });
  world.move("ana", "right");
  world.disconnect("ana");
  const result = world.reconnect("ana");
  assert.equal((result.data as { place?: string })?.place, "plaza");
});

function setupSharedTable(world: ReturnType<typeof createTestWorld>["world"], store: ReturnType<typeof createTestWorld>["store"]): void {
  world.join("ana");
  world.join("ben");
  store.setPosition("ana", { x: 0, y: 1 });
  store.setPosition("ben", { x: 3, y: 1 });
  world.claimSeat("ana", "t1-s1");
  world.claimSeat("ben", "t1-s2");
  world.orbitInvite("ana", "ben");
  world.orbitAccept("ben", "ana");
}

test("plan proposal is refused without Orbit or a shared table", () => {
  const { world, store } = createTestWorld();
  world.join("ana");
  world.join("ben");
  store.setPosition("ana", { x: 0, y: 1 });
  store.setPosition("ben", { x: 3, y: 1 });
  world.claimSeat("ana", "t1-s1");
  world.claimSeat("ben", "t1-s2");
  assert.equal(world.proposePlan("ana", "ben", "morning").ok, false);
});

test("plan proposal is accepted once per pair", () => {
  const { world, store } = createTestWorld();
  setupSharedTable(world, store);
  assert.equal(world.proposePlan("ana", "ben", "morning").ok, true);
  assert.equal(world.proposePlan("ana", "ben", "afternoon").ok, false);
  assert.equal(world.getPlanRequestsForMember("ben").length, 1);
});

test("accepting a plan makes a plan for both", () => {
  const { world, store } = createTestWorld();
  setupSharedTable(world, store);
  assert.equal(world.proposePlan("ana", "ben", "morning").ok, true);
  assert.equal(world.acceptPlan("ben", "ana").ok, true);
  assert.equal(world.getPlansForMember("ana").some((plan) => plan.with === "ben" && plan.slot === "morning"), true);
  assert.equal(world.getPlansForMember("ben").some((plan) => plan.with === "ana" && plan.slot === "morning"), true);
});

test("declining a plan leaves no plan", () => {
  const { world, store } = createTestWorld();
  setupSharedTable(world, store);
  assert.equal(world.proposePlan("ana", "ben", "morning").ok, true);
  assert.equal(world.declinePlan("ben", "ana").ok, true);
  assert.equal(world.getPlansForMember("ana").length, 0);
  assert.equal(world.getPlansForMember("ben").length, 0);
  assert.equal(world.getPlanRequestsForMember("ben").length, 0);
});

test("a plan can be cancelled", () => {
  const { world, store } = createTestWorld();
  setupSharedTable(world, store);
  world.proposePlan("ana", "ben", "morning");
  world.acceptPlan("ben", "ana");
  assert.equal(world.cancelPlan("ana", "ben").ok, true);
  assert.equal(world.getPlansForMember("ana").length, 0);
  assert.equal(world.getPlansForMember("ben").length, 0);
});

test("duplicate proposal does not make two requests", () => {
  const { world, store } = createTestWorld();
  setupSharedTable(world, store);
  assert.equal(world.proposePlan("ana", "ben", "morning").ok, true);
  assert.equal(world.proposePlan("ana", "ben", "morning").ok, false);
  assert.equal(world.getPlanRequestsForMember("ben").length, 1);
});

test("plan state survives reconnect", () => {
  const { world, store } = createTestWorld();
  setupSharedTable(world, store);
  world.proposePlan("ana", "ben", "evening");
  world.acceptPlan("ben", "ana");
  world.disconnect("ana");
  world.reconnect("ana");
  assert.equal(world.getPlansForMember("ana").some((plan) => plan.with === "ben" && plan.slot === "evening"), true);
});
