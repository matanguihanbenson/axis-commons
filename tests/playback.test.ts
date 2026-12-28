import assert from "node:assert/strict";
import test from "node:test";
import {CityStream} from "../web/src/isometric/stream.js";
import type {CityFrame} from "../src/world/city/frame.js";

function packet(clock:number,serverNow=clock):CityFrame {
  return {type:"city",clock,serverNow,actors:[],cars:[[clock/500,5,"cruise",undefined,1,0]],riders:[],waves:[],calls:[]};
}

test("batched city ticks interpolate by distance in simulation time and never extrapolate",()=>{
  const stream=new CityStream();
  stream.receive(packet(0),100);
  stream.receive(packet(100),200);
  let last=stream.sample(285)!.clock;
  assert.equal(last,50);
  // A 300 ms pause, then two snapshots with identical wall timestamps.
  for(let now=300;now<=500;now+=20) {
    const tick=stream.sample(now)!.clock;
    assert.ok(tick>=last && tick<=100);
    last=tick;
  }
  stream.receive(packet(300,401),501);
  stream.receive(packet(400,401),501);
  for(let now=520;now<1200;now+=20) {
    const frame=stream.sample(now)!;
    assert.ok(frame.clock>=last && frame.clock-last<=24 && frame.clock<=400);
    assert.ok(Math.abs(frame.cars[0][0]-frame.clock/500)<1e-6);
    last=frame.clock;
  }
  assert.equal(last,400);
  stream.clear();
  stream.receive(packet(0),1300);
  assert.equal(stream.sample(1310)?.clock,0);
});
