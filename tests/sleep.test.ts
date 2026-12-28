import test from "node:test";
import assert from "node:assert/strict";
import {createTestWorld} from "../src/world/factory.js";
import {Activity} from "../src/world/city/activity.js";
import {RoadNetwork} from "../src/world/city/roadNetwork.js";
import {supplier} from "../src/world/city/freight.js";
import {terminals,type Trip} from "../src/world/city/archipelago.js";
import {main} from "../src/world/city/voyage.js";
import {travelPose} from "../src/world/city/tunnel.js";
import {DailyMeter} from "../src/world/freeQuota.js";
import {isEnvelope} from "../src/realtime.js";
import type {Intention} from "../src/protocol.js";

const east="isle/east";
const point=terminals(main).center;
const fixture=()=>{
  let now=1_000_000,seq=0;
  const {world,store}=createTestWorld(()=>now);
  world.liveCalendar=true;
  const act=(id:string,intention:Intention)=>{
    const envelope={seq:++seq,actionId:"sleep"+seq,intention};
    assert.ok(isEnvelope(envelope));
    return world.handle(id,envelope).result;
  };
  const advance=(ms=100)=>{
    now+=ms;
    world.stepCity(ms,100);
  };
  return {world,store,act,advance};
};

test("one passenger prewarms the far portal and releases the original shore in both directions",()=>{
  for(const [from,to] of [[main,east],[east,main]]) {
    const trip:Trip={from,to,start:0,duration:0,origin:terminals(from).center,target:terminals(to).center,mode:"bus"};
    for(const [distance,expected] of [[5,[from]],[42,[from,to]],[57,[to]],[97,[to]]] as const) {
      trip.live={...travelPose(distance),place:distance<49?from:to,x:0,y:120,
        mode:"bus",heading:from===main?0:Math.PI,walk:false,moving:true};
      const activity=new Activity();
      activity.passenger(trip,0);
      assert.deepEqual([...activity.places.keys()],expected);
      activity.observe(from,trip.origin);
      assert.ok(activity.places.has(from));
    }
  }
});

test("a solo ferry round trip suspends city physics, prepares the next shore and resumes the same residents",()=>{
  const {world,store,advance,act}=fixture();
  world.join("ana");
  store.setPosition("ana",terminals(main).port);
  const sail=(from:string,to:string)=>{
    assert.ok(act("ana",{kind:"voyage",mode:"ferry",to,target:terminals(to).port}).ok);
    const trip=world.getSnapshot(from,"ana").passport!.trip!;
    const half=trip.legs![0].ms;
    advance(half-3000);
    assert.ok(!world.activeDistricts(to));
    advance();
    assert.ok(world.activeDistricts(from) && world.activeDistricts(to));
    advance(3100);
    advance();
    assert.ok(!world.activeDistricts(from) && world.activeDistricts(to));
    advance(Math.ceil(half));
    assert.equal(world.getPlace("ana"),to);
  };
  advance();
  const city=world["city"]!;
  const person=city.residents[0];
  sail(main,east);
  const state=JSON.stringify(city.residents),cars=world.cityFrame().cars;
  for(let i=0;i<10;i++) advance();
  assert.equal(JSON.stringify(city.residents),state);
  assert.deepEqual(world.cityFrame().cars,cars);
  sail(east,main);
  store.setPosition("ana",point);
  advance();
  assert.equal(city.residents[0],person);
  assert.notEqual(JSON.stringify(city.residents),state);
  assert.equal(world.activeDistricts(east),undefined);
  assert.ok(world.activeDistricts(main)?.contains(point));
  const saved=world.checkpoint();
  world.disconnect("ana");
  advance(86400000);
  assert.equal(world.activeDistricts(main),undefined);
  assert.equal(world.hasTownPlayers(),false);
  assert.deepEqual(world.checkpoint(),saved);
});

test("a distant district sleeps until a visitor or the same island's camera needs it",()=>{
  const {world,store,advance,act}=fixture();
  world.join("ana");advance();
  const far={x:310,y:310};
  const resident=world["city"]!.residents.find(c=>c.profession==="local" && !c.busy)!;
  Object.assign(resident,far,{activity:"resting",breakTime:5,path:[]});
  advance();
  assert.equal(resident.breakTime,5);
  assert.ok(!world.activeDistricts(main)!.contains(far));
  assert.ok(!act("ana",{kind:"survey",place:east,point:far}).ok);
  assert.ok(!act("ana",{kind:"survey",place:main,point:{x:-1,y:0}}).ok);
  assert.ok(act("ana",{kind:"survey",place:main,point:far}).ok);
  advance();
  assert.ok(resident.breakTime<5);
  assert.ok(world.activeDistricts(main)!.contains(point));
  world.join("ben");
  store.setPosition("ben",far);
  act("ana",{kind:"survey",place:main,point:null});
  advance();
  assert.ok(world.activeDistricts(main)!.contains(far));
  world.disconnect("ben");advance();
  assert.ok(!world.activeDistricts(main)!.contains(far));
  assert.equal(world.getPlace("ana"),main);
});

test("a supplier reaches a live shop without running the remote island's streets",()=>{
  const net=new RoadNetwork(false),activity=new Activity();
  activity.observe(main,point);
  const west="isle/west";
  net.run(supplier(net,west,0));
  for(let t=0;t<360000;t+=100) {
    net.step([],[],new Map(),t,1,activity);
    assert.equal(net.poses(west).length,0);
    if(net.poses(main).some(m=>m[7]!=null)) return;
  }
  assert.fail("The supplier did not unload on the observed shore");
});

test("hibernation eligibility excludes a gap even if the same isolate wakes after midnight",()=>{
  const meter=new DailyMeter(0);
  meter.runningAt(1000,false);
  meter.runningAt(8_000_000,true);
  meter.advance(8_000_500);
  assert.equal(meter.counters.activeMs,1500);
  meter.runningAt(8_000_600,false);
  meter.runningAt(90_000_000,true);
  assert.equal(meter.counters.activeMs,0);
  meter.advance(90_000_100);
  assert.equal(meter.counters.activeMs,100);
});
