import test from "node:test";
import assert from "node:assert/strict";
import {streetClock} from "../src/world/city/streetClock.js";
import {City} from "../src/world/city/simulation.js";
import {routeById,plaza} from "../src/world/city/transit.js";
import {laneY} from "../src/world/city/trafficRoutes.js";

test("a delayed server catches up street time in order without skipping the queue",()=>{
  const step=streetClock(0);
  assert.equal(step(3000),1200);
  assert.equal(step(3100),1200);
  assert.equal(step(3200),800);
  assert.equal(step(3150),0);
  assert.equal(step(3300),100);
});

test("two rainy park passengers clear the crossing despite three-second host gaps",()=>{
  let seed=229;
  const city=new City(()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296));
  const bus=city.fleet.find(v=>v.road.id==="plaza-avenue" && v.direction<0 && v.kind==="bus")!;
  city.clock=5011000;
  Object.assign(bus,{x:plaza.x+1,stop:plaza.x+1,served:false,speed:0,state:"service",serviceTime:0});
  bus.y=laneY(bus,bus.x);
  const step=streetClock(0);
  const line=routeById.get("bus/park/fair")!;
  let boarded=false;
  for(let time=3000;time<=150000;time+=3000) {
    if(time===63000) for(const id of ["ana","ben"]) assert.ok(city.book(id,line));
    for(let dt=step(time);dt>0;dt=step(time)) {
      if(time<=60000) bus.serviceTime=0;
      city.step(dt,[{x:38,y:43},{x:39,y:43}],()=>{});
      if(["ana","ben"].every(id=>city.bookings.get(id)?.vehicle===bus.id)) boarded=true;
      if(boarded && bus.x<35) return;
    }
  }
  assert.fail("The westbound bus never cleared the first crossing.");
});
