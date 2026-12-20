import test from "node:test";
import assert from "node:assert/strict";
import { createTestWorld } from "../src/world/factory.js";
import { validateMove, World } from "../src/world/world.js";
import { createCafeMap, createTownSquareMap, findPath, isWalkable } from "../src/world/map.js";
import {
  MARKET, BOULEVARDS, SIDE_CROSSINGS, TOWN_SQUARE_BUILDING_FOOTPRINTS, scenery,
  TOWN_SQUARE_HEIGHT,
  TOWN_SQUARE_ROADS,
  TOWN_SQUARE_CAFE_DOOR,
  TOWN_SQUARE_BUS_TERMINAL,
  TOWN_SQUARE_SPAWN,
  TOWN_SQUARE_WIDTH,
  townSquareTiles
} from "../src/world/townSquareLayout.js";
import {
  BUILD_STAGE_MS,
  BUILD_STAGES,
  LOT_RELEASE_MS,
  buildStageAt,
  isNextToLot,
  lotBounds,
  LOT_SPECS
} from "../src/world/homes.js";
import { allowMessage } from "../src/world/rateLimit.js";
import { isAllowedSize } from "../src/world/validation.js";
import { walkStepDurationMs } from "../src/world/movement.js";
import { availableStall, landmarks, stallAt } from "../web/src/isometric/visits.js";
import { facingRow, outfitFor } from "../web/src/isometric/wardrobe.js";
import { streetActors, stepCalls, streetCalls, requestHelp } from "../web/src/isometric/serviceJobs.js";
import { NPC_JOBS } from "../src/world/npcs.js";
import { createTraffic, stepTraffic } from "../web/src/isometric/traffic.js";
import { directionFromKeyboard, directionFromScreenVector } from "../web/src/isometric/keyboard.js";
import { CITY_ROADS, TRAFFIC_ROADS } from "../web/src/isometric/cityLayout.js";
import { inverseProjectPoint, pickTile, projectTile, projectWorldPoint } from "../web/src/isometric/projection.js";
import { easeCameraPosition, followCamera, positionAlongWalk } from "../web/src/motion.js";

function lotNeighbor(lotId: string): { x: number; y: number } {
  const lot = LOT_SPECS.find((entry) => entry.id === lotId)!;
  const bounds = lotBounds(lot);
  return bounds.minX > 0
    ? { x: bounds.minX - 1, y: bounds.minY }
    : { x: bounds.minX + bounds.width, y: bounds.minY };
}

test("movement refuses out-of-bounds and teleport attempts", () => {
  const { world } = createTestWorld();
  world.join("ana", "cafe-corner");
  const refused = world.move("ana", "left");
  assert.equal(refused.ok, false);
  assert.equal(refused.message, "That move is not allowed.");

  const map = createCafeMap();
  const validation = validateMove(map, { x: 0, y: 0 }, { x: 2, y: 0 }, undefined, 0, new Set());
  assert.equal(validation.ok, false);
});

test("simultaneous seat claim has one winner", () => {
  const { world, store } = createTestWorld();
  world.join("ana", "cafe-corner");
  world.join("ben", "cafe-corner");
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
  world.join("ana", "cafe-corner");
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
  world.join("ana", "cafe-corner");
  world.join("ben", "cafe-corner");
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
  world.join("ana", "cafe-corner");
  world.join("ben", "cafe-corner");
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
  world.join("ana", "cafe-corner");
  world.join("ben", "cafe-corner");
  store.setPosition("ana", { x: 0, y: 1 });
  assert.equal(world.claimSeat("ana", "t1-s1").ok, true);

  assert.equal(world.tableChat("ana", "Hello table").ok, true);
  assert.deepEqual(world.getVisibleChat("ben"), []);
  assert.equal(world.getVisibleChat("ana").length, 1);
});

test("Orbit accept creates a mutual relationship", () => {
  const { world, store } = createTestWorld();
  world.join("ana", "cafe-corner");
  world.join("ben", "cafe-corner");

  assert.equal(world.orbitInvite("ana", "ben").ok, true);
  assert.equal(world.orbitAccept("ben", "ana").ok, true);
  assert.equal(store.hasOrbitPair("ana", "ben"), true);
});

test("Orbit decline removes the request without a relationship", () => {
  const { world, store } = createTestWorld();
  world.join("ana", "cafe-corner");
  world.join("ben", "cafe-corner");

  assert.equal(world.orbitInvite("ana", "ben").ok, true);
  assert.equal(world.orbitDecline("ben", "ana").ok, true);
  assert.equal(store.hasOrbitPair("ana", "ben"), false);
  assert.equal(
    store.getOrbitRequests().some((request) => request.from === "ana" && request.to === "ben"),
    false
  );
});
test("diagonal move is accepted", () => {
  let now = 1000;
  const { world, store } = createTestWorld(() => now);
  world.join("ana", "cafe-corner");
  store.setPosition("ana", { x: 7, y: 0 });
  now = 1200;
  const result = world.move("ana", "down-right", undefined, now);
  assert.equal(result.ok, true);
  assert.deepEqual((result.data as { position?: { x: number; y: number } })?.position, { x: 8, y: 1 });
});

test("walking follows measured pace and diagonal distance", () => {
  assert.equal(walkStepDurationMs({ x: 0, y: 0 }, { x: 1, y: 0 }), 625);
  assert.equal(walkStepDurationMs({ x: 0, y: 0 }, { x: 1, y: 1 }), 884);
});

test("stopping after a completed tile does not add a second walk delay", () => {
  let now = 1000;
  const { world } = createTestWorld(() => now);
  world.join("ana");
  const first = world.move("ana", "right", undefined, now);
  assert.equal(first.ok, true);
  const stepMs = (first.data as { stepMs: number }).stepMs;
  now += stepMs;
  const stopped = world.stop("ana", now);
  assert.equal(stopped.ok, true);
  assert.equal((stopped.data as { nextMoveAt?: number }).nextMoveAt, now);
  now += 1;
  assert.equal(world.move("ana", "right", undefined, now).ok, true);
});

test("screen arrows map to screen directions on the isometric tile grid", () => {
  assert.equal(directionFromKeyboard(new Set(["arrowup"]), true), "up-left");
  assert.equal(directionFromKeyboard(new Set(["arrowright"]), true), "up-right");
  assert.equal(directionFromKeyboard(new Set(["arrowup", "arrowleft"]), true), "left");
  assert.equal(directionFromKeyboard(new Set(["arrowdown", "arrowright"]), true), "right");
  assert.equal(directionFromKeyboard(new Set(["arrowup"]), false), "up");
  assert.equal(directionFromScreenVector(0, 0), null);
});

test("isometric projection places 2:1 tiles and picks their centers", () => {
  const tile = { x: 5, y: 7 };
  const projected = projectTile(tile, 18);
  assert.deepEqual(inverseProjectPoint(projected, 18), tile);
  assert.deepEqual(pickTile(projectWorldPoint(tile, 18), 18), tile);
});

test("six two-way streets maintain spacing, direction, varied pace and offscreen recycling", () => {
  const fleet = createTraffic(TRAFFIC_ROADS, TOWN_SQUARE_WIDTH);
  assert.equal(TRAFFIC_ROADS.length, 6);
  assert.equal(TOWN_SQUARE_HEIGHT, 72);
  assert.ok(new Set(fleet.map(v => v.cruise)).size > 15);
  let wraps = 0;
  for (let t = 0; t < 120000; t += 80) {
    const before = fleet.map(v => v.x);
    stepTraffic(fleet, [], t);
    for (const [i,v] of fleet.entries()) {
      const dx = v.direction * (v.x - before[i]);
      if (dx < 0) {
        assert.ok(before[i] < -24 || before[i] > TOWN_SQUARE_WIDTH + 24);
        wraps++;
      } else assert.ok(dx <= .46);
      assert.ok(v.direction * (v.y - v.road.centerY) >= .74);
      for (const other of fleet) {
        if (other === v || other.road !== v.road || other.direction !== v.direction) continue;
        assert.ok(Math.abs(other.x - v.x) >= (other.length + v.length) / 2);
      }
    }
  }
  assert.ok(wraps > 0);
});

test("vehicles brake for a crossing, queue and resume", () => {
  const [rear, lead] = createTraffic(TRAFFIC_ROADS,72);
  Object.assign(lead,{x:7,served:true});
  Object.assign(rear,{x:1,served:true});
  for (let t=0;t<=6000;t+=50) stepTraffic([rear,lead],[{x:12,y:9}],t);
  assert.ok(lead.x + lead.length/2 < 12);
  assert.ok(rear.x < lead.x && rear.speed < .1 && lead.speed < .1);
  for (let t=6050;t<=11000;t+=50) stepTraffic([rear,lead],[],t);
  assert.ok(lead.x > 12 && rear.speed > 0);
});

test("only reported street encounters dispatch vehicles, with continuous identities", () => {
  const fleet = createTraffic(CITY_ROADS,72);
  const calls = streetCalls();
  for (const c of calls) {
    assert.equal(requestHelp(c),false);
    assert.equal(c.stage,"walking");
  }
  for (let t=0;t<=1000;t+=50) stepTraffic(fleet,[],t);
  assert.ok(fleet.every(car=>!car.request && !Number.isFinite(car.stop)));
  const stages = new Map(calls.map(c=>[c.id,new Set<string>()]));
  const actions = new Set<string>();
  const riders = new Map(calls.map(c=>[c.id,streetActors(c)[0].id]));
  for (let t=1050;t<=121000;t+=50) {
    stepCalls(calls,fleet,.05);
    stepTraffic(fleet,[],t);
    for (const c of calls) {
      const history = stages.get(c.id)!;
      history.add(c.stage);
      if (c.car) {
        assert.ok(history.has("incident") && history.has("waiting"));
        assert.equal(c.car.kind,c.kind);
        assert.equal(c.car.road.id,c.road);
        assert.equal(c.car.stop,c.at);
        if (c.car.state==="service") {
          assert.equal(c.car.speed,0);
          assert.ok(Math.abs(c.car.x-c.at)<.01);
          if (c.car.terminal) assert.ok(c.car.y<c.car.road.centerY-1.5);
        }
      }
      for (const actor of streetActors(c)) {
        if (!c.trips && actor.id.includes("/resident/")) assert.equal(actor.id,riders.get(c.id));
        actions.add(actor.sprite+"/"+actor.action);
      }
    }
  }
  for (const [id,history] of stages) for (const stage of ["walking","incident","waiting","responding","helping","leaving","away"]) {
    assert.ok(history.has(stage),id+" never reached "+stage);
  }
  for (const call of calls.filter(c=>c.kind!=="police")) {
    assert.ok(stages.get(call.id)?.has("unloading"),call.id+" missing drop-off");
    assert.ok(stages.get(call.id)?.has("arrived"),call.id+" did not arrive");
    assert.ok((call.destination-call.at)*call.side>7);
  }
  for (const action of ["medic/tend","medic/push","shopper/ride","taxi-driver/open","shopper/hail",
    "bus-driver/open","elder/walk","police/signal","citizen/cycle","citizen/escape"]) assert.ok(actions.has(action),action);
});

test("wardrobes keep stable identities and all eight walk directions", () => {
  const residents = Array.from({length:48},(_,i)=>outfitFor("neighbor/"+i,"citizen"));
  assert.equal(new Set(residents.map(r=>r.body)).size,2);
  assert.ok(new Set(residents.map(r=>r.shirt)).size>=4);
  assert.deepEqual(residents[4],outfitFor("neighbor/4","citizen"));
  assert.equal(outfitFor("response","medic").accessory,"cross");
  assert.equal(outfitFor("officer","police").accessory,"cap");
  for (let i=0;i<8;i++) assert.equal(facingRow(-Math.sin(i*Math.PI/4),Math.cos(i*Math.PI/4)),i);
  assert.equal(facingRow(0,0,7),7);
});

test("redirecting preserves the current segment and never starts at the reserved endpoint", () => {
  let now = 1000;
  const {world} = createTestWorld(()=>now);
  world.join("ana","cafe-corner");
  world.walk("ana",{x:5,y:0});
  now += 740;
  assert.equal(world.move("ana","right").ok,false);
  const snapshot = () => world.getSnapshot("cafe-corner").members.find(m=>m.id==="ana")!;
  const before = positionAlongWalk(snapshot(),now,false);
  assert.ok(world.walk("ana",{x:2,y:3}).ok);
  assert.deepEqual(positionAlongWalk(snapshot(),now,false),before);
  assert.deepEqual(snapshot().pathStart,{x:1,y:0});
});

test("all jobs use valid tiles and active NPCs wake the world alarm", () => {
  const {world} = createTestWorld(()=>1000);
  world.join("ana");
  for (const job of NPC_JOBS) {
    const map = job.placeId === "town-square" ? createTownSquareMap() : createCafeMap();
    for (const step of job.steps) if (step.tile) assert.ok(isWalkable(map,step.tile),job.id);
  }
  const alarm = world.nextAlarmAt(1000)!;
  assert.ok(alarm > 1000 && world.runAlarm(alarm));
  world.disconnect("ana");
  assert.equal(world.nextAlarmAt(),null);
});

test("purchases require arrival, stay private, respect tickets and deduplicate retries", () => {
  let now = 1000;
  const {world} = createTestWorld(()=>now);
  world.join("ana");
  const buy = (seq:number) => world.handle("ana",{seq,actionId:"buy"+seq,intention:{kind:"buy",stallId:MARKET[0].id}});
  assert.ok(world.walk("ana",{x:32,y:39}).ok);
  assert.equal(buy(1).result.ok,false);
  now += 20000;
  assert.ok(buy(2).result.ok);
  assert.equal(buy(2).fresh,false);
  assert.deepEqual(world.getSnapshot("town-square","ana").bag,[MARKET[0].item]);
  assert.deepEqual(world.getSnapshot("town-square","ben").bag,[]);
  for (let i=3;i<=5;i++) assert.ok(buy(i).result.ok);
  assert.equal(buy(6).result.ok,false);
});

test("diagonal corner is blocked", () => {
  const map = createCafeMap();
  map.walkable.delete("1,0");
  const validation = validateMove(map, { x: 0, y: 0 }, { x: 1, y: 1 }, undefined, 0, new Set());
  assert.equal(validation.ok, false);
});

test("diagonal is not faster than straight", () => {
  let now = 1000;
  const { world, store } = createTestWorld(() => now);
  world.join("ana", "cafe-corner");
  store.setPosition("ana", { x: 0, y: 5 });
  now = 1100;
  assert.equal(world.move("ana", "down-right", undefined, now).ok, true);
  now = 1200;
  assert.equal(world.move("ana", "down-right", undefined, now).ok, false);
  now = 1984;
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

test("active walk snapshots include the start tile for avatar facing", () => {
  let now = 1000;
  const { world } = createTestWorld(() => now);
  world.join("ana", "cafe-corner");
  now = 4000;
  assert.equal(world.walk("ana", { x: 2, y: 0 }, undefined, now).ok, true);
  const member = world.getSnapshot("cafe-corner").members.find((entry) => entry.id === "ana");
  assert.deepEqual(member?.pathStart, { x: 0, y: 0 });
});

test("a new path can start as soon as the previous path finishes", () => {
  let now = 1000;
  const { world } = createTestWorld(() => now);
  world.join("ana", "cafe-corner");
  now = 1300;
  const first = world.walk("ana", { x: 2, y: 0 }, undefined, now);
  assert.equal(first.ok, true);
  const firstData = first.data as { startedAt: number; stepDurationsMs: number[] };
  now = firstData.startedAt + firstData.stepDurationsMs.reduce((sum, value) => sum + value, 0);
  assert.equal(world.walk("ana", { x: 2, y: 2 }, undefined, now).ok, true);
});

test("walk rendering interpolates between server path points", () => {
  const position = positionAlongWalk(
    {
      position: { x: 2, y: 0 },
      pathStart: { x: 0, y: 0 },
      path: [{ x: 1, y: 0 }, { x: 2, y: 0 }],
      pathStartedAt: 100,
      stepMs: 200
    },
    200,
    false
  );
  assert.deepEqual(position, { x: 0.5, y: 0 });
});

test("walk rendering snaps during place transitions and reduced motion", () => {
  const placeTransition = {
    position: { x: 3, y: 2 },
    pathStart: { x: 0, y: 0 },
    path: [{ x: 1, y: 0 }],
    pathStartedAt: 100,
    stepMs: 200
  };
  assert.deepEqual(positionAlongWalk(placeTransition, 150, false), { x: 3, y: 2 });

  const activeWalk = {
    position: { x: 1, y: 0 },
    pathStart: { x: 0, y: 0 },
    path: [{ x: 1, y: 0 }],
    pathStartedAt: 100,
    stepMs: 200
  };
  assert.deepEqual(positionAlongWalk(activeWalk, 150, false), { x: 0.25, y: 0 });
  assert.deepEqual(positionAlongWalk(activeWalk, 150, true), { x: 1, y: 0 });
});

test("camera easing is frame-time based and reduced motion snaps", () => {
  const oneFrame = easeCameraPosition(0, 100, 100, 10, false);
  const twoFrames = easeCameraPosition(
    easeCameraPosition(0, 100, 50, 10, false),
    100,
    50,
    10,
    false
  );
  assert.ok(Math.abs(oneFrame - twoFrames) < 1e-10);
  assert.equal(easeCameraPosition(0, 100, 50, 10, true), 100);
  const camera={x:4608,y:2464,scale:.4,anchor:.64};
  const zoomed={...camera,scale:1};
  const transition=followCamera(camera,zoomed,16,false);
  assert.equal(transition.x,camera.x);
  assert.equal(transition.y,camera.y);
  assert.ok(transition.scale>camera.scale && transition.scale<zoomed.scale);
  assert.deepEqual(followCamera(camera,zoomed,16,true),zoomed);
});

test("path to a blocked tile is refused", () => {
  const { world, store } = createTestWorld();
  world.join("ana", "cafe-corner");
  world.join("ben", "cafe-corner");
  store.setPosition("ben", { x: 1, y: 0 });
  const result = world.walk("ana", { x: 1, y: 0 }, createCafeMap().revision);
  assert.equal(result.ok, false);
});

test("stop cancels an active walk", () => {
  let now = 1000;
  const { world } = createTestWorld(() => now);
  world.join("ana", "cafe-corner");
  now = 4000;
  const walked = world.walk("ana", { x: 3, y: 0 }, undefined, now);
  assert.equal(walked.ok, true);
  now = 4625;
  const stopped = world.stop("ana", now);
  assert.equal(stopped.ok, true);
  assert.deepEqual((stopped.data as { position?: { x: number; y: number } })?.position, { x: 1, y: 0 });
});

test("a forged position is refused", () => {
  const { world } = createTestWorld();
  world.join("ana", "cafe-corner");
  const result = world.handle("ana", {
    seq: 1,
    actionId: "forged-position",
    intention: { kind: "move", direction: "up", position: { x: 9, y: 9 } } as any
  });
  assert.equal(result.result.ok, false);
});

test("avatar look is saved and shown to others", () => {
  const { world } = createTestWorld();
  world.join("ana", "cafe-corner");
  world.join("ben", "cafe-corner");
  assert.equal(world.setAvatar("ana", "avatar2").ok, true);
  const snapshot = world.getSnapshot("cafe-corner");
  assert.equal(snapshot.members.find((member) => member.id === "ana")?.avatar, "avatar2");
});

test("male base sprite avatar is selectable and saved", () => {
  const { world } = createTestWorld();
  world.join("ana", "cafe-corner");
  assert.equal(world.setAvatar("ana", "male-base").ok, true);
  assert.equal(world.getSnapshot("cafe-corner").members[0]?.avatar, "male-base");
  assert.equal(world.setAvatar("ana", "unknown-avatar").ok, false);
});

test("walking through a doorway changes place", () => {
  let now = 1000;
  const { world, store } = createTestWorld(() => now);
  world.join("ana", "cafe-corner");
  store.setPosition("ana", { x: 8, y: 3 });
  now = 2500;
  const result = world.move("ana", "right", undefined, now);
  assert.equal(result.ok, true);
  assert.equal((result.data as { place?: string })?.place, "town-square");
  assert.deepEqual((result.data as { position?: { x: number; y: number } })?.position, TOWN_SQUARE_CAFE_DOOR);
  assert.equal(world.getPlace("ana"), "town-square");
});

test("presence is separated by place", () => {
  let now = 1000;
  const { world, store } = createTestWorld(() => now);
  world.join("ana", "cafe-corner");
  world.join("ben", "cafe-corner");
  store.setPosition("ana", { x: 8, y: 3 });
  now = 2500;
  world.move("ana", "right", undefined, now);
  const cafeSnapshot = world.getSnapshot("cafe-corner");
  const townSquareSnapshot = world.getSnapshot("town-square");
  assert.equal(cafeSnapshot.members.some((member) => member.id === "ana"), false);
  assert.equal(townSquareSnapshot.members.some((member) => member.id === "ana"), true);
  assert.equal(townSquareSnapshot.members.some((member) => member.id === "ben"), false);
});

test("cafe actions are refused in the town square", () => {
  const { world, store } = createTestWorld();
  world.join("ana");
  store.setPosition("ana", { x: 8, y: 3 });
  world.move("ana", "right");
  assert.equal(world.claimSeat("ana", "t1-s1").ok, false);
  assert.equal(world.orderDrink("ana").ok, false);
  assert.equal(world.tableChat("ana", "hello").ok, false);
});

test("leaving a seat frees it", () => {
  let now = 1000;
  const { world, store } = createTestWorld(() => now);
  world.join("ana", "cafe-corner");
  store.setPosition("ana", { x: 0, y: 1 });
  assert.equal(world.claimSeat("ana", "t1-s1").ok, true);
  store.setPosition("ana", { x: 8, y: 3 });
  now = 2500;
  assert.equal(world.move("ana", "right", undefined, now).ok, true);
  assert.equal(store.getMemberSeat("ana"), undefined);
  assert.equal(store.getSeat("t1-s1")?.occupant, null);
});

test("reconnect returns to the same place", () => {
  let now = 1000;
  const { world, store } = createTestWorld(() => now);
  world.join("ana", "cafe-corner");
  store.setPosition("ana", { x: 8, y: 3 });
  now = 2500;
  world.move("ana", "right", undefined, now);
  world.disconnect("ana", now);
  const result = world.reconnect("ana");
  assert.equal((result.data as { place?: string })?.place, "town-square");
});

function setupSharedTable(world: ReturnType<typeof createTestWorld>["world"], store: ReturnType<typeof createTestWorld>["store"]): void {
  world.join("ana", "cafe-corner");
  world.join("ben", "cafe-corner");
  store.setPosition("ana", { x: 0, y: 1 });
  store.setPosition("ben", { x: 3, y: 1 });
  world.claimSeat("ana", "t1-s1");
  world.claimSeat("ben", "t1-s2");
  world.orbitInvite("ana", "ben");
  world.orbitAccept("ben", "ana");
}

test("plan proposal is refused without Orbit or a shared table", () => {
  const { world, store } = createTestWorld();
  world.join("ana", "cafe-corner");
  world.join("ben", "cafe-corner");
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

test("malformed envelope does not crash handle", () => {
  const { world } = createTestWorld();
  const result = world.handle("ana", { seq: 1, actionId: "bad", intention: null } as any);
  assert.equal(result.result.ok, false);
  assert.equal(result.fresh, false);
});

test("forged direction is refused", () => {
  const { world } = createTestWorld();
  world.join("ana", "cafe-corner");
  const result = world.handle("ana", {
    seq: 1,
    actionId: "bad-direction",
    intention: { kind: "move", direction: "sideways" } as any
  });
  assert.equal(result.result.ok, false);
});

test("orbit pairs are scoped to the receiving member", () => {
  const { world, store } = createTestWorld();
  world.join("ana", "cafe-corner");
  world.join("ben", "cafe-corner");
  world.join("observer");
  world.orbitInvite("ana", "ben");
  world.orbitAccept("ben", "ana");
  world.orbitInvite("ben", "observer");
  world.orbitAccept("observer", "ben");
  const snapshot = world.getSnapshot("cafe-corner", "ana");
  assert.equal(snapshot.orbitPairs.some((pair) => pair.includes("ana") && pair.includes("ben")), true);
  assert.equal(snapshot.orbitPairs.some((pair) => pair.includes("ben") && pair.includes("observer")), false);
});

test("seat tile is not walkable", () => {
  const map = createCafeMap();
  assert.equal(isWalkable(map, { x: 1, y: 1 }), false);
});

test("walking releases a held seat", () => {
  let now = 1000;
  const { world, store } = createTestWorld(() => now);
  world.join("ana", "cafe-corner");
  store.setPosition("ana", { x: 0, y: 1 });
  assert.equal(world.claimSeat("ana", "t1-s1").ok, true);
  store.setPosition("ana", { x: 0, y: 2 });
  now = 4000;
  assert.equal(world.walk("ana", { x: 2, y: 2 }, undefined, now).ok, true);
  assert.equal(store.getMemberSeat("ana"), undefined);
  assert.equal(store.getSeat("t1-s1")?.occupant, null);
});

test("first move starts immediately and the next move respects walking speed", () => {
  let now = 1000;
  const { world } = createTestWorld(() => now);
  world.join("ana", "cafe-corner");
  assert.equal(world.move("ana", "down", undefined, now).ok, true);
  now += 100;
  assert.equal(world.move("ana", "down", undefined, now).ok, false);
  now += 525;
  assert.equal(world.move("ana", "down", undefined, now).ok, true);
});

test("a diagonal step can start as soon as the prior cardinal step finishes", () => {
  let now = 1000;
  const { world, store } = createTestWorld(() => now);
  world.join("ana", "cafe-corner");
  store.setPosition("ana", { x: 2, y: 2 });
  assert.equal(world.move("ana", "down", undefined, now).ok, true);
  now += 625;
  assert.equal(world.move("ana", "down-right", undefined, now).ok, true);
});

test("action ids are scoped to the member", () => {
  const { world, store } = createTestWorld();
  world.join("ana", "cafe-corner");
  world.join("ben", "cafe-corner");
  store.setPosition("ana", { x: 0, y: 1 });
  store.setPosition("ben", { x: 3, y: 1 });
  const anaResult = world.handle("ana", {
    seq: 1,
    actionId: "same-id",
    intention: { kind: "claimSeat", seatId: "t1-s1" }
  });
  const benResult = world.handle("ben", {
    seq: 1,
    actionId: "same-id",
    intention: { kind: "claimSeat", seatId: "t1-s1" }
  });
  assert.equal(anaResult.result.ok, true);
  assert.equal(benResult.result.ok, false);
});

test("cached action replay is not fresh", () => {
  const { world, store } = createTestWorld();
  world.join("ana", "cafe-corner");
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
  assert.equal(first.fresh, true);
  assert.equal(duplicate.fresh, false);
});

test("table chat result carries cleaned text", () => {
  const { world, store } = createTestWorld();
  world.join("ana", "cafe-corner");
  store.setPosition("ana", { x: 0, y: 1 });
  assert.equal(world.claimSeat("ana", "t1-s1").ok, true);
  const result = world.tableChat("ana", "  hello table  ");
  assert.equal(result.ok, true);
  assert.equal((result.data as { text?: string })?.text, "hello table");
});

test("awards and drink status are hidden from other members", () => {
  const { world, store } = createTestWorld();
  world.join("ana", "cafe-corner");
  world.join("ben", "cafe-corner");
  store.setPosition("ana", { x: 0, y: 1 });
  store.setPosition("ben", { x: 3, y: 1 });
  assert.equal(world.claimSeat("ana", "t1-s1").ok, true);
  assert.equal(world.claimSeat("ben", "t1-s2").ok, true);
  assert.equal(world.orderDrink("ana").ok, true);
  const snapshot = world.getSnapshot("cafe-corner", "ben");
  const ana = snapshot.members.find((member) => member.id === "ana");
  assert.equal(ana?.drink, undefined);
  assert.deepEqual(ana?.awards, []);
});


test("rate limiter allows 20 messages then refuses", () => {
  const state = { messageCount: 0, windowStart: 1000, violations: 0 };
  for (let i = 0; i < 20; i += 1) {
    assert.equal(allowMessage(state, 1000).allowed, true);
  }
  const refused = allowMessage(state, 1000);
  assert.equal(refused.allowed, false);
  assert.equal(refused.disconnect, false);
});

test("rate limiter disconnects after three violations", () => {
  const state = { messageCount: 0, windowStart: 1000, violations: 0 };
  for (let i = 0; i < 20; i += 1) {
    allowMessage(state, 1000);
  }
  allowMessage(state, 1000);
  allowMessage(state, 1000);
  const third = allowMessage(state, 1000);
  assert.equal(third.disconnect, true);
});

test("oversized messages are rejected", () => {
  assert.equal(isAllowedSize("a".repeat(16384)), true);
  assert.equal(isAllowedSize("a".repeat(16385)), false);
});

test("town square is the default spawn zone", () => {
  const { world } = createTestWorld();
  const result = world.join("ana");
  assert.equal(world.getPlace("ana"), "town-square");
  assert.deepEqual((result.data as { position?: { x: number; y: number } })?.position, TOWN_SQUARE_SPAWN);
  assert.equal(isWalkable(createTownSquareMap(), TOWN_SQUARE_SPAWN), true);
});

test("players join on nearby open tiles instead of sharing a spawn tile", () => {
  const { world } = createTestWorld();
  const ana = world.join("ana").data as { position: { x: number; y: number } };
  const ben = world.join("ben").data as { position: { x: number; y: number } };
  assert.deepEqual(ana.position, TOWN_SQUARE_SPAWN);
  assert.notDeepEqual(ben.position, ana.position);
  assert.equal(Math.max(Math.abs(ben.position.x - ana.position.x), Math.abs(ben.position.y - ana.position.y)), 1);
  assert.equal(isWalkable(createTownSquareMap(), ben.position), true);
});

test("entering a place uses a nearby open arrival tile", () => {
  const { world, store } = createTestWorld();
  world.join("ana", "cafe-corner");
  world.join("ben");
  store.setPosition("ana", { x: 9, y: 3 });
  store.setPosition("ben", { x: TOWN_SQUARE_CAFE_DOOR.x - 1, y: TOWN_SQUARE_CAFE_DOOR.y });
  const entered = world.move("ben", "right");
  const arrival = (entered.data as { position?: { x: number; y: number } })?.position;
  assert.equal(entered.ok, true);
  assert.equal(world.getPlace("ben"), "cafe-corner");
  assert.notDeepEqual(arrival, store.getPosition("ana"));
  assert.equal(isWalkable(createCafeMap(), arrival!), true);
});

test("walking through the cafe door enters the cafe", () => {
  let now = 1000;
  const { world, store } = createTestWorld(() => now);
  world.join("ana");
  store.setPosition("ana", { x: TOWN_SQUARE_CAFE_DOOR.x - 1, y: TOWN_SQUARE_CAFE_DOOR.y });
  now += 100;
  const result = world.move("ana", "right", undefined, now);
  assert.equal(result.ok, true);
  assert.equal((result.data as { place?: string })?.place, "cafe-corner");
  assert.equal(world.getPlace("ana"), "cafe-corner");
});

test("walking through the cafe exit returns to the town square", () => {
  let now = 1000;
  const { world, store } = createTestWorld(() => now);
  world.join("ana", "cafe-corner");
  store.setPosition("ana", { x: 8, y: 3 });
  now = 2500;
  const result = world.move("ana", "right", undefined, now);
  assert.equal(result.ok, true);
  assert.equal((result.data as { place?: string })?.place, "town-square");
  assert.equal(world.getPlace("ana"), "town-square");
});

test("lot tiles are fixed walkable corner plots", () => {
  const map = createTownSquareMap();
  assert.equal(map.width, 72);
  assert.equal(map.height, 72);
  assert.equal(LOT_SPECS.length, 4);
  for (const lot of LOT_SPECS) {
    assert.equal(lot.tiles.length, 4);
    for (const tile of lot.tiles) {
      assert.equal(isWalkable(map, tile), true);
    }
  }
});

test("town square traffic lanes stay closed except at marked crossings", () => {
  const map = createTownSquareMap();
  for (const road of TOWN_SQUARE_ROADS) {
    for (let y = road.startY; y <= road.endY; y += 1) {
      for (let x = 0; x < map.width; x += 1) {
        assert.equal(isWalkable(map, { x, y }), road.crossings.some((crossing) => crossing === x));
      }
    }
    const centerY = Math.floor((road.startY + road.endY) / 2);
    assert.equal(townSquareTiles[centerY][12], "crosswalk");
    assert.equal(townSquareTiles[centerY][0], "roadMark");
  }
});

test("bus terminal occupies its own lot beside a walkable sidewalk entrance", () => {
  const map = createTownSquareMap();
  const terminal = TOWN_SQUARE_BUS_TERMINAL;
  assert.equal(townSquareTiles[terminal.y][terminal.x], "busTerminal");
  for (let y = terminal.y; y < terminal.y + terminal.depth; y += 1) {
    for (let x = terminal.x; x < terminal.x + terminal.width; x += 1) {
      assert.equal(isWalkable(map, { x, y }), false);
    }
  }
  assert.equal(isWalkable(map, { x: 22, y: 11 }), true);
});

test("town paths reach every district and outer home lot", () => {
  const map = createTownSquareMap();
  for (const lot of LOT_SPECS) {
    const destination = lotNeighbor(lot.id);
    const path = findPath(map, TOWN_SQUARE_SPAWN, destination, new Set());
    assert.ok(path, `No path from the Plaza to ${lot.id}.`);
    assert.deepEqual(path[path.length - 1], destination);
  }
});

test("claim lot requires standing next to a free town square lot", () => {
  const { world, store } = createTestWorld(() => 1000);
  world.join("ana");
  const far = world.claimLot("ana", "lot-sw");
  assert.equal(far.ok, false);
  assert.equal(far.message, "Stand next to the lot to claim it.");
  store.setPosition("ana", lotNeighbor("lot-sw"));
  const claim = world.claimLot("ana", "lot-sw", 1000);
  assert.equal(claim.ok, true);
  assert.equal(store.getLot("lot-sw")?.owner, "ana");
  assert.equal(store.getHouse("house-lot-sw")?.state, "awaiting-blueprint");
});

test("one lot per player and a claimed lot cannot be claimed again", () => {
  const { world, store } = createTestWorld(() => 1000);
  world.join("ana");
  world.join("ben");
  store.setPosition("ana", lotNeighbor("lot-sw"));
  store.setPosition("ben", { x: 3, y: 9 });
  assert.equal(world.claimLot("ana", "lot-sw").ok, true);
  const secondPlayer = world.claimLot("ben", "lot-sw");
  assert.equal(secondPlayer.ok, false);
  assert.equal(secondPlayer.message, "That lot is no longer available.");
  store.setPosition("ana", lotNeighbor("lot-nw"));
  const secondLot = world.claimLot("ana", "lot-nw");
  assert.equal(secondLot.ok, false);
  assert.equal(secondLot.message, "You already have a lot.");
});

test("last lot race has one winner and duplicate action id is idempotent", () => {
  const { world, store } = createTestWorld(() => 1000);
  world.join("ana");
  world.join("ben");
  store.setPosition("ana", lotNeighbor("lot-sw"));
  store.setPosition("ben", { x: 3, y: 9 });
  const first = world.handle("ana", {
    seq: 1,
    actionId: "claim-lot-1",
    intention: { kind: "claimLot", lotId: "lot-sw" }
  });
  const second = world.handle("ben", {
    seq: 1,
    actionId: "claim-lot-1",
    intention: { kind: "claimLot", lotId: "lot-sw" }
  });
  assert.equal(first.result.ok, true);
  assert.equal(second.result.ok, false);
  assert.equal(second.result.message, "That lot is no longer available.");
  const replay = world.handle("ana", {
    seq: 2,
    actionId: "claim-lot-1",
    intention: { kind: "claimLot", lotId: "lot-sw" }
  });
  assert.equal(replay.result.ok, true);
  assert.equal(replay.fresh, false);
  assert.equal(store.getLot("lot-sw")?.owner, "ana");
});

test("lot is released after 14 days without a visit and all lots release at pilot end", () => {
  let now = 1000;
  const { world, store } = createTestWorld(() => now);
  world.join("ana");
  store.setPosition("ana", lotNeighbor("lot-sw"));
  assert.equal(world.claimLot("ana", "lot-sw", now).ok, true);
  now = 1000 + LOT_RELEASE_MS;
  assert.equal(world.releaseExpiredLots(now), true);
  assert.equal(store.getLot("lot-sw")?.owner, null);
  assert.equal(store.getHouse("house-lot-sw"), undefined);
  now += 1000;
  world.join("ana");
  store.setPosition("ana", lotNeighbor("lot-nw"));
  assert.equal(world.claimLot("ana", "lot-nw", now).ok, true);
  assert.equal(world.releaseAllLots().ok, true);
  assert.equal(store.getLot("lot-nw")?.owner ?? null, null);
  assert.equal(store.listHouses().length, 0);
});

test("blueprint pick stores style and starts build", () => {
  const now = 1_000_000;
  const { world, store } = createTestWorld(() => now);
  world.join("ana");
  store.setPosition("ana", lotNeighbor("lot-sw"));
  assert.equal(world.claimLot("ana", "lot-sw", now).ok, true);
  const bad = world.chooseBlueprint("ana", "lot-sw", "castle", now);
  assert.equal(bad.ok, false);
  assert.equal(bad.message, "That blueprint is not available.");
  const chosen = world.chooseBlueprint("ana", "lot-sw", "cottage", now);
  assert.equal(chosen.ok, true);
  const house = store.getHouse("house-lot-sw");
  assert.equal(house?.styleId, "cottage");
  assert.equal(house?.state, "building");
  assert.equal(house?.stage, 0);
  assert.equal(house?.stageStartedAt, now);
  const again = world.chooseBlueprint("ana", "lot-sw", "townhouse", now);
  assert.equal(again.ok, false);
});

test("build stage math at 0, 12, 24, 36, 48 and 60 minutes", () => {
  const minute = 60_000;
  const expected = [0, 1, 2, 3, 4, 5];
  for (let i = 0; i <= 5; i += 1) {
    const result = buildStageAt(0, i * 12 * minute);
    assert.equal(result.stage, expected[i]);
    assert.equal(result.finished, i === 5);
    assert.equal(result.remainingMs, i === 5 ? 0 : 12 * minute);
  }
});

test("single alarm advances stages in order and resumes after restart", () => {
  let now = 0;
  const minute = 60_000;
  const { world, store } = createTestWorld(() => now, 30_000, BUILD_STAGE_MS);
  world.join("ana");
  store.setPosition("ana", lotNeighbor("lot-sw"));
  assert.equal(world.claimLot("ana", "lot-sw", now).ok, true);
  assert.equal(world.chooseBlueprint("ana", "lot-sw", "townhouse", now).ok, true);
  world.disconnect("ana");
  assert.equal(world.nextAlarmAt(now), BUILD_STAGE_MS);

  now = 12 * minute - 1;
  assert.equal(world.runAlarm(now), false);
  assert.equal(store.getHouse("house-lot-sw")?.stage, 0);
  now = 12 * minute;
  assert.equal(world.runAlarm(now), true);
  assert.equal(store.getHouse("house-lot-sw")?.stage, 1);
  assert.equal(world.nextAlarmAt(now), 24 * minute);

  const maps = new Map([
    ["town-square", createTownSquareMap()],
    ["cafe-corner", createCafeMap()]
  ]);
  const restarted = new World(store, maps, () => now, 30_000, BUILD_STAGE_MS);
  now = 24 * minute;
  assert.equal(restarted.runAlarm(now), true);
  assert.equal(store.getHouse("house-lot-sw")?.stage, 2);
  assert.equal(restarted.runAlarm(now), false);
  now = 36 * minute;
  restarted.runAlarm(now);
  assert.equal(store.getHouse("house-lot-sw")?.stage, 3);
  now = 48 * minute;
  restarted.runAlarm(now);
  assert.equal(store.getHouse("house-lot-sw")?.stage, 4);
  now = 60 * minute;
  restarted.runAlarm(now);
  const finished = store.getHouse("house-lot-sw");
  assert.equal(finished?.state, "finished");
  assert.equal(finished?.stage, BUILD_STAGES.length);
  assert.equal(finished?.finishedAt, 60 * minute);
});

test("late joiner snapshot has current stage and time left", () => {
  let now = 0;
  const minute = 60_000;
  const { world, store } = createTestWorld(() => now);
  world.join("ana");
  store.setPosition("ana", lotNeighbor("lot-sw"));
  assert.equal(world.claimLot("ana", "lot-sw", now).ok, true);
  assert.equal(world.chooseBlueprint("ana", "lot-sw", "shop-house", now).ok, true);
  now = 30 * minute;
  world.join("ben");
  const snapshot = world.getSnapshot("town-square", "ben");
  const lot = snapshot.lots.find((item) => item.id === "lot-sw") as Record<string, any>;
  assert.equal(lot.owner, "ana");
  assert.equal(lot.ownerName, "Ana");
  assert.equal(lot.house.styleId, "shop-house");
  assert.equal(lot.house.stageName, "walls");
  assert.equal(lot.house.stage, 2);
  assert.equal(lot.house.remainingMs, 6 * minute);
});

test("only connected players occupy the map and appear in presence", () => {
  const { world } = createTestWorld();
  world.join("ana");
  assert.deepEqual(world.getSnapshot().members.map(m => m.id), ["ana"]);
  world.disconnect("ana");
  world.join("ben");
  assert.deepEqual(world.getSnapshot().members.map(m => m.id), ["ben"]);
  world.reconnect("ana");
  const [a,b] = world.getSnapshot().members;
  assert.notDeepEqual(a.position, b.position);
});

test("shop doors, all market counters and the terminal are reachable with staff at work", () => {
  const {world} = createTestWorld();
  world.join("ana");
  const map = createTownSquareMap();
  const occupied = new Set(world.getSnapshot().npcs.map(n => {
    const p = n.position as { x: number; y: number };
    return p.x + "," + p.y;
  }));
  for (const tile of [TOWN_SQUARE_CAFE_DOOR,{x:36,y:22},{x:36,y:71}]) {
    assert.ok(findPath(map,TOWN_SQUARE_SPAWN,tile,occupied));
  }
  for (const s of MARKET) {
    assert.ok([[0,1],[1,0],[0,-1],[-1,0]].some(([dx,dy]) =>
      findPath(map,TOWN_SQUARE_SPAWN,{x:s.x+dx,y:s.y+dy},occupied)), s.id);
  }
});

test("a short market walk enters Kape only at the actual end of the route", () => {
  let now = 1000;
  const {world,store} = createTestWorld(() => now);
  world.join("ana");
  store.setPosition("ana",{x:33,y:38});
  const result = world.walk("ana", TOWN_SQUARE_CAFE_DOOR);
  assert.ok(result.ok);
  const {stepDurationsMs} = result.data as {stepDurationsMs:number[]};
  assert.ok(stepDurationsMs.length <= 6);
  now += stepDurationsMs.reduce((a,b)=>a+b,0) - 1;
  world.runAlarm(now);
  assert.equal(world.getPlace("ana"),"town-square");
  world.runAlarm(++now);
  assert.equal(world.getPlace("ana"),"cafe-corner");
});

test("clicking the arrival tile can take you directly back through a doorway", () => {
  const { world, store } = createTestWorld();
  world.join("ana", "cafe-corner");
  store.setPosition("ana", { x: 9, y: 3 });
  assert.ok(world.walk("ana", { x: 9, y: 3 }).ok);
  assert.equal(world.getPlace("ana"), "town-square");
  assert.ok(world.walk("ana", TOWN_SQUARE_CAFE_DOOR).ok);
  assert.equal(world.getPlace("ana"), "cafe-corner");
});
test("first and second street axes, bridges and interactive city art agree with the map",()=>{
  const map=createTownSquareMap();
  for (const x of BOULEVARDS) for (let y=0;y<72;y++) {
    if (TOWN_SQUARE_ROADS.some(r=>r.startY<=y && y<=r.endY)) continue;
    for (const lane of [x-1,x,x+1]) assert.equal(isWalkable(map,{x:lane,y}),SIDE_CROSSINGS.includes(y),lane+","+y);
  }
  for (const tile of [{x:55,y:36},{x:64,y:41},{x:59,y:36},{x:36,y:22}]) {
    assert.ok(findPath(map,TOWN_SQUARE_SPAWN,tile,new Set()));
  }
  assert.equal(isWalkable(map,{x:55,y:35}),false);
  for (const b of TOWN_SQUARE_BUILDING_FOOTPRINTS) {
    assert.ok(b.sprite==="kape" || landmarks[b.sprite],b.sprite);
    for (let x=b.x;x<b.x+b.width;x++) for (let y=b.y;y<b.y+b.depth;y++)
      assert.equal(townSquareTiles[y][x],"building",b.id);
  }
  for (const prop of scenery) assert.ok(stallAt(prop) || landmarks[prop.sprite],prop.sprite);
  assert.equal(new Set(MARKET.map(s=>s.id)).size,MARKET.length);
});

test("a request can wait without a vehicle and cannot claim a passing car on the wrong side",()=>{
  const c=streetCalls().find(c=>c.kind==="taxi")!;
  stepCalls([c],[],8);
  assert.equal(c.stage,"incident");
  assert.ok(requestHelp(c));
  assert.equal(requestHelp(c),false);
  const fleet=createTraffic(TRAFFIC_ROADS,72);
  stepCalls([c],fleet.filter(v=>v.direction!==c.side),.1);
  assert.equal(c.stage,"waiting");
  assert.equal(c.car,undefined);
  for (const v of fleet) assert.equal(v.request,undefined);
});

test("opposing phases clear each intersection before cross traffic enters",()=>{
  const fleet=createTraffic(CITY_ROADS,72);
  const along=fleet.filter(c=>!c.road.vertical);
  const across=fleet.filter(c=>c.road.vertical);
  const passed=new Set<string>();
  for (let now=0;now<106000;now+=100) {
    stepTraffic(fleet,[],now);
    for (const v of across) {
      if (v.x>32 && v.x<40) passed.add(v.road.id+v.direction);
      for (const u of along) {
        if (Math.abs(u.x-v.road.centerY)>=u.length/2+1.55) continue;
        assert.ok(Math.abs(v.x-u.road.centerY)>=v.length/2+1.55,v.id+" conflicts with "+u.id);
      }
    }
  }
  assert.equal(passed.size,4);
});

test("theft and injury need an encounter before a witness can report them",()=>{
  const fleet=createTraffic(CITY_ROADS,72);
  for (const c of streetCalls().filter(c=>c.encounter)) {
    c.encounter!.speed=0;
    stepCalls([c],fleet,20);
    assert.equal(requestHelp(c),false);
    assert.equal(c.stage,"walking");
    assert.ok(streetActors(c).every(p=>p.action!=="injured"));
    c.encounter!.speed=1;
    stepCalls([c],fleet,3);
    assert.equal(c.encounter!.x,c.at);
    assert.equal(c.stage,"incident");
    assert.equal(requestHelp(c),true);
  }
});

test("market actions stay hidden while a route is pending or in motion",()=>{
  assert.equal(availableStall({x:33,y:38},true,"grill"),undefined);
  assert.equal(availableStall({x:38,y:38},false,"grill"),undefined);
  assert.equal(availableStall({x:33,y:38},false,"grill")?.id,"grill");
  assert.equal(availableStall({x:26,y:36},false,"market-1")?.id,"market-1");
});
