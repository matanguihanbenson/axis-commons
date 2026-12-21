import assert from "node:assert/strict";
import test from "node:test";
import {createTownSquareMap} from "../src/world/map.js";
import {islandMap,terminals} from "../src/world/city/archipelago.js";
import {TRAFFIC_ROADS} from "../src/world/city/cityLayout.js";
import {driver} from "../src/world/city/islandRoads.js";
import {RoadNetwork} from "../src/world/city/roadNetwork.js";
import {unload,supplier,delivery} from "../src/world/city/freight.js";
import {main} from "../src/world/city/voyage.js";

import {CityStream} from "../web/src/isometric/stream.js";
import type {CityFrame,MotorPose} from "../src/world/city/frame.js";
const east="isle/east";

test("live traffic follows identity across reordering and never blends across a portal",()=>{
  const stream=new CityStream();
  const feed=(clock:number,motors:MotorPose[])=>{
    const frame:CityFrame={type:"city",clock,serverNow:clock,motors,actors:[],cars:[],calls:[],riders:[],waves:[]};
    stream.receive(frame,clock);
  };
  feed(100,[["truck",60,9,3.1,"truck",2,1],["bus",359,9,0,"bus",1,1]]);
  feed(200,[["bus",0,9,0,"bus",1,1],["truck",61,10,-3.1,"truck",2,1]]);
  const [truck,bus]=stream.sample(285)!.motors!;
  assert.equal(truck[1],60.5);
  assert.equal(truck[2],9.5);
  assert.ok(Math.abs(truck[3]-Math.PI)<.001);
  assert.equal(bus[1],359);
});

test("a truck yields to the sidewalk, queues local traffic while swinging, and frees both lanes to unload",()=>{
  const net=new RoadNetwork(false);
  const start={road:TRAFFIC_ROADS[0],direction:1 as const,at:64};
  const m=net.spawn("truck",main,"truck",start);
  const local=driver("local","taxi",main,{...start,at:56});
  net.run((function*(){
    yield* net.join(m,main,start);
    yield* net.drive(m,[],64);
    yield* unload(net,m,main,-1);
    yield* net.drive(m);
  })());
  let queued=false,passed=false,resumed=false;
  for(let t=0;t<36000;t+=100) {
    net.step([local],t<4500?[{x:64,y:11}]:[],new Map(),t,1);
    if(t<4500) assert.equal(m.parking,undefined);
    if(m.car.maneuver && m.car.direction===1) {
      assert.ok(local.x<61);
      if(local.speed<.05) queued=true;
    }
    if(m.parking?.unloading!==undefined) {
      assert.ok(m.parking.y>13);
      if(local.x>66) passed=true;
    }
    if(m.car.direction===-1 && m.car.x<62) resumed=true;
  }
  assert.ok(queued && passed && resumed,JSON.stringify({queued,passed,resumed}));
  assert.equal(net.bays.size,0);
});

test("a live passenger waits for a local queue and the same driver emerges in island traffic",()=>{
  const net=new RoadNetwork(false);
  const home=createTownSquareMap();
  const trip=net.book(main,east,home.spawn,terminals(east).center,"bus",0,id=>id===main?home:islandMap(id))!;
  assert.ok(trip);
  net.step([],[],new Map(),0,1);
  const m=[...net.motors][0];
  const blocker=driver("local","taxi",main,{road:m.car.road,at:62,direction:1});
  blocker.state="service";
  const stages=new Set<string>();
  for(let t=100;t<500000;t+=100) {
    net.step(t<80000?[blocker]:[],[],new Map(),t,.9);
    if(t<80000) assert.ok(m.car.x<60 && m.place===main);
    stages.add(trip.live!.stage);
    if(trip.live!.stage==="Arrived") break;
  }
  assert.ok(stages.has("Boarding") && stages.has("Glass passage") && stages.has("Alighting") && stages.has("Arrived"),
    JSON.stringify([[...stages],trip.live,m.car]));
  assert.ok(m.place===east && m.car.state!=="depot");
});

test("a supplier reaches the side of a Liwasan shop and an island truck serves both branches",()=>{
  const net=new RoadNetwork(false);
  net.run(supplier(net,"isle/west",0));
  net.run(delivery(net,east,1));
  const seen=new Set<number>();
  for(let t=0;t<320000;t+=200) {
    net.step([],[],new Map(),t,1);
    for(const m of net.motors) if(m.parking?.unloading!==undefined) seen.add(m.parking.x);
    if(seen.has(57.4) && seen.has(105) && seen.has(144)) return;
  }
  assert.fail(JSON.stringify([[...seen],[...net.motors]]));
});

test("opposing suppliers take turns at the same bay without trapping each other",()=>{
  const net=new RoadNetwork(false);
  for(const place of [east,"isle/west"]) net.run(supplier(net,place,2));
  const served=new Set<string>();
  for(let t=0;t<750000;t+=200) {
    net.step([],[],new Map(),t,1);
    const visitors=[...net.motors].filter(m=>m.place===main && m.parking?.unloading!=null);
    assert.ok(visitors.length<=1);
    for(const m of visitors) served.add(m.car.id);
    if(served.size===2 && !net.bays.size) return;
  }
  assert.fail(JSON.stringify([...net.motors].map(m=>[m.car.id,m.car.road.id,m.car.x,m.car.state])));
});
