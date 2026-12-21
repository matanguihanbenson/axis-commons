import test from "node:test";
import assert from "node:assert/strict";
import type { Intention } from "../src/protocol.js";
import { createTestWorld } from "../src/world/factory.js";
import { createTownSquareMap, isWalkable } from "../src/world/map.js";
import { STATIONS, RAIL_X, RAIL_PIERS, TOWN_SQUARE_ROADS, townSquareTiles } from "../src/world/townSquareLayout.js";
import { City } from "../src/world/city/simulation.js";
import { encounter, planRide, population } from "../src/world/city/residents.js";
import { stepJob } from "../src/world/city/dispatch.js";
import { LINES, trainAt, departure, routeById } from "../src/world/city/transit.js";
import { CityStream } from "../web/src/isometric/stream.js";

function seeded(seed:number) {
  return ()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
}

test("rail foundations stay clear of roads and each train keeps its direction",()=>{
  const map=createTownSquareMap();
  for (const y of RAIL_PIERS) {
    assert.ok(TOWN_SQUARE_ROADS.every(r=>y<r.startY || y>r.endY));
    assert.equal(townSquareTiles[y][RAIL_X],"pier");
    assert.equal(isWalkable(map,{x:RAIL_X,y}),false);
  }
  for (const line of LINES) {
    assert.ok(isWalkable(map,line.from),line.id);
    assert.ok(isWalkable(map,line.to),line.id);
  }
  for (let i=0;i<1280;i++) {
    const train=trainAt(i/10);
    const next=trainAt((i+1)/10);
    assert.ok(Math.hypot(next.x-train.x,next.y-train.y)<2.15);
    if (train.doors) assert.equal(train.y,STATIONS.find(s=>s.id===train.station)?.y);
    assert.equal(train.direction,next.direction);
  }
  assert.equal(departure(1,STATIONS[1],STATIONS[2]),0);
  assert.equal(departure(1,STATIONS[1],STATIONS[0]),31);
});

test("both players board one train and arrive on different tiles, with bookings checked by the host",()=>{
  let now=1000,seq=0;
  const {world,store}=createTestWorld(()=>now);
  const request=(id:string,intention:Intention)=>world.handle(id,{seq:++seq,actionId:"trip-"+seq,intention}).result.ok;
  const ticket={kind:"ride",line:"train/central/quay"} as const;
  for (const id of ["ana","ben"]) world.join(id);
  assert.equal(request("ana",ticket),false);
  store.setPosition("ana",{x:19,y:33});
  store.setPosition("ben",{x:19,y:34});
  assert.equal(request("ana",{kind:"ride",line:"unknown"}),false);
  for (const id of ["ana","ben"]) {
    assert.equal(request(id,ticket),false);
    assert.ok(request(id,{kind:"enterRail",station:"central"}));
    assert.equal(request(id,{kind:"loadCard"}),false);
    store.setPosition(id,{x:7,y:3});
    assert.equal(request(id,ticket),false);
    store.setPosition(id,{x:2,y:3});
    assert.ok(request(id,{kind:"loadCard"}));
    assert.equal(request(id,{kind:"loadCard"}),false);
    store.setPosition(id,{x:7,y:3});
    assert.equal(request(id,{kind:"ride",line:"train/north/quay"}),false);
  }
  assert.ok(request("ana",ticket));
  assert.ok(request("ana",{kind:"cancelRide"}));
  assert.equal(world.getSnapshot("station/central","ana").railBalance,5);
  for (const id of ["ana","ben"]) assert.ok(request(id,ticket));
  now+=100;
  world.stepCity(100);
  const rising=world.cityFrame().riders.filter(r=>!r.npc);
  assert.ok(rising.every(r=>r.liftAt===0 && !r.vehicle));
  now+=3200;world.stepCity(3200);
  const players=world.cityFrame().riders.filter(r=>!r.npc);
  assert.deepEqual(players.map(r=>r.vehicle),["train","train"]);
  assert.equal(request("ana",{kind:"cancelRide"}),false);
  assert.equal(request("ben",{kind:"move",direction:"up"}),false);
  now+=13700;world.stepCity(13700);
  const down=world.cityFrame().riders.filter(r=>!r.npc);
  assert.equal(down.length,2);
  assert.ok(down.every(r=>r.exitAt!==undefined && !r.vehicle));
  assert.equal(request("ana",{kind:"cancelRide"}),false);
  now+=3300;
  assert.ok(world.stepCity(3300));
  assert.ok(world.cityFrame().riders.every(r=>r.npc));
  for (const id of ["ana","ben"]) {
    const p=store.getPosition(id)!;
    assert.ok(Math.abs(p.x-7)+Math.abs(p.y-3)<=1);
    assert.equal(world.getPlace(id),"station/quay");
    assert.equal(world.getSnapshot("station/quay",id).railBalance,4);
  }
  assert.notDeepEqual(store.getPosition("ana"),store.getPosition("ben"));
  world.disconnect("ana");
  world.disconnect("ben");
  const clock=world.cityFrame().clock;
  world.stepCity(8000);
  assert.equal(world.cityFrame().clock,clock);
});

test("a bus pools passengers, a taxi stays private and a cancelled pickup releases its car",()=>{
  const city=new City(Math.random,0);
  const bus=routeById.get("bus/park/west")!;
  const taxi=routeById.get("taxi/park/west")!;
  for (const id of ["a","b"]) city.book(id,bus);
  assert.equal(city.jobs.length,1);
  assert.ok(city.cancel("a"));
  assert.equal(city.jobs[0].rider,"b");
  for (const id of ["c","d"]) city.book(id,taxi);
  assert.equal(city.jobs.length,3);
  const job=city.jobs[1];
  stepJob(job,city.fleet.filter(v=>v.direction!==job.side),.1);
  assert.equal(job.stage,"waiting");
  stepJob(job,city.fleet,.1);
  assert.ok(job.car?.request);
  assert.ok(city.cancel("c"));
  assert.equal(job.car.request,undefined);
  const arrived:string[]=[];
  city.step(135000,[],(id,p)=>{
    assert.deepEqual(p,{x:15,y:43});
    arrived.push(id);
  });
  assert.deepEqual(arrived.sort(),["b","d"]);
  assert.equal(city.jobs.length,0);
});

test("street incidents require contact, a purchase or opposing bicycle movement",()=>{
  const [courier,local]=population(seeded(7),2);
  Object.assign(local,{x:14,y:47,breakTime:0,path:[{x:15,y:47}],direction:{x:1,y:0}});
  Object.assign(courier,{x:15,y:47,breakTime:0,path:[{x:13,y:47}],direction:{x:-1,y:0}});
  assert.equal(encounter(local,courier),undefined);
  courier.x=14;
  assert.equal(encounter(local,courier)?.kind,"ambulance");
  courier.direction.x=1;
  assert.equal(encounter(local,courier),undefined);
  courier.profession="pickpocket";
  local.cashBag=false;
  assert.equal(encounter(local,courier),undefined);
  local.cashBag=true;
  assert.equal(encounter(local,courier)?.kind,"police");
  local.busy=true;
  assert.equal(encounter(local,courier),undefined);
});

test("empty streets produce no calls and commuters generate trips and incidents through their actions",()=>{
  const empty=new City(seeded(2026),0);
  empty.step(30000,[],()=>{});
  assert.equal(empty.jobs.length,0);
  const city=new City(seeded(2026));
  const modes=new Set(), incidents=new Set(), stages=new Set();
  for (let i=0;i<1800;i++) {
    city.step(100,[],()=>assert.fail("An NPC was treated as a player"));
    for (const r of city.bookings.values()) if (r.vehicle) modes.add(r.line.mode);
    for (const j of city.jobs) {
      assert.ok(city.residents.some(c=>c.id===j.rider && c.busy));
      if (j.line) continue;
      incidents.add(j.kind);
      stages.add(j.stage);
      if (j.stage==="incident") {
        assert.ok(city.report(j.id));
        assert.equal(city.report(j.id),false);
      }
      if (j.stage==="helping") {
        const actors=city.snapshot(i*100).actors;
        assert.equal(actors.filter(a=>a.id===j.rider).length,1);
        assert.ok(actors.some(a=>a.id===j.car!.id+"/staff"));
      }
    }
  }
  assert.deepEqual(modes,new Set(["bus","taxi","train"]));
  assert.deepEqual(incidents,new Set(["police","ambulance"]));
  assert.ok(stages.has("helping") && stages.has("unloading"));
});

test("snapshot playback interpolates between host ticks and never sweeps recycled cars across town",()=>{
  const city=new City(seeded(88),1);
  const stream=new CityStream();
  const a=city.snapshot(1000);
  city.step(100,[],()=>{});
  const b=city.snapshot(1100);
  b.cars[0][0]=a.cars[0][0]+.4;
  b.cars[1][0]=a.cars[1][0]-124;
  b.actors[0].y=a.actors[0].y+.2;
  stream.receive(a,1200);
  stream.receive(b,1300);
  stream.receive(a,1350);
  const frame=stream.sample(1385)!;
  assert.equal(frame.clock,50);
  assert.ok(Math.abs(frame.cars[0][0]-a.cars[0][0]-.2)<.00001);
  assert.equal(frame.cars[1][0],a.cars[1][0]);
  assert.ok(Math.abs(frame.actors[0].y-a.actors[0].y-.1)<.00001);
  stream.clear();
  assert.equal(stream.sample(1400),undefined);
});

test("simultaneous walks to one pickup reserve adjacent spots and premature boarding is refused",()=>{
  const {world,store}=createTestWorld(()=>5000);
  for (const id of ["ana","ben"]) world.join(id);
  for (const id of ["ana","ben"]) {
    assert.ok(world.walk(id,{x:19,y:33}).ok);
    const p=store.getPosition(id)!;
    assert.ok(Math.abs(p.x-19)+Math.abs(p.y-33)<=1);
    assert.equal(world.handle(id,{seq:1,actionId:"early-"+id,
      intention:{kind:"ride",line:"train/central/quay"}}).result.ok,false);
  }
  assert.notDeepEqual(store.getPosition("ana"),store.getPosition("ben"));
});

test("a disconnect releases a platform space but reconnect preserves a boarded passenger",()=>{
  const {world,store}=createTestWorld(()=>5000);
  const book=(id:string,seq:number)=>world.handle(id,{seq,actionId:id+seq,
    intention:{kind:"ride",line:"train/central/north"}}).result.ok;
  for (const id of ["ana","ben"]) {
    world.join(id,"station/central");
    store.setPosition(id,{x:2,y:3});
    assert.ok(world.handle(id,{seq:1,actionId:"load-"+id,intention:{kind:"loadCard"}}).result.ok);
    store.setPosition(id,{x:7,y:3});
    assert.ok(book(id,2));
  }
  const riders=()=>world.cityFrame().riders.filter(r=>!r.npc);
  assert.deepEqual(riders().map(r=>r.platformSlot),[0,1]);
  world.disconnect("ana");
  assert.deepEqual(riders().map(r=>r.platformSlot),[1]);
  world.reconnect("ana");
  assert.ok(book("ana",3));
  world.stepCity(32900);
  world.disconnect("ben");
  assert.equal(riders().length,1);
  world.reconnect("ben");
  assert.ok(riders()[0].vehicle?.startsWith("train"));
  assert.equal(riders()[1].vehicle,riders()[0].vehicle);
  world.stepCity(20000);
  assert.equal(riders().length,0);
  assert.equal(world.getPlace("ben"),"station/north");
});

test("long trips with shopping can hail a cab from a safe curb along the actual route",()=>{
  const start={x:8,y:11},end={x:57,y:11};
  const trip=planRide(start,end,true)!;
  assert.equal(trip.mode,"taxi");
  assert.equal(trip.from.y,11);
  assert.equal(trip.to.y,11);
  assert.notEqual(planRide(start,end,false)?.id,trip.id);
  assert.notEqual(planRide(start,{x:45,y:11},true)?.to.x,trip.to.x);
  assert.equal(planRide(start,{x:10,y:11},true),undefined);
});
