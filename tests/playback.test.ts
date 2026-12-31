import assert from "node:assert/strict";
import test from "node:test";
import {CityStream} from "../web/src/isometric/stream.js";
import type {CityFrame} from "../src/world/city/frame.js";

function packet(clock:number,serverNow=clock):CityFrame {
  return {type:"city",clock,serverNow,actors:[],cars:[[clock/500,5,"cruise",undefined,1,0]],riders:[],waves:[],calls:[]};
}

test("a rider tracks the dispatched bus and occupied cars without blending unrelated distant traffic",()=>{
  const stream=new CityStream();
  for(const t of [0,100]) {
    const f=packet(t);
    f.cars=Array.from({length:4},()=>[...f.cars[0]]);
    f.cars[2][3]="service";
    f.drivers=[{index:1,id:"ben",model:0}];
    f.riders=[{id:"ana",npc:false,vehicle:"bus",line:"ride",mode:"bus",wait:0,
      pickup:{driver:0,call:"ride",from:{x:0,y:0},to:{x:0,y:5}}}];
    stream.receive(f,t+100);
  }
  const frame=stream.sample(285,{x:0,y:0,scale:1},1280,800)!;
  assert.deepEqual(frame.cars.map(car=>car[0]),[.1,.1,.1,0]);
  assert.equal(stream.sample(440)!.cars[3][0],.2);
});

test("repeated double steps keep the street moving between confirmed frames",()=>{
  const stream=new CityStream();
  let previous=0;
  for(let now=0;now<=4200;now+=16) {
    const tick=Math.floor(now/200)*200;
    if(now%200<16) stream.receive(packet(tick),now);
    const frame=stream.sample(now)!;
    assert.ok(frame.clock>=previous && frame.clock<=tick);
    if(now>=800) {
      assert.ok(frame.clock>previous,"stationary at "+now);
      assert.ok(frame.clock-previous<19);
    }
    previous=frame.clock;
  }
  // A long interruption must still finish on the last confirmed pose.
  for(let now=4208;now<5000;now+=16) previous=stream.sample(now)!.clock;
  assert.equal(previous,4000);
});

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
