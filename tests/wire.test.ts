import test from "node:test";
import assert from "node:assert/strict";
import {createTestWorld} from "../src/world/factory.js";
import {CityWire,changes,restoreFrame} from "../src/world/city/wire.js";
import {streetClock} from "../src/world/city/streetClock.js";
import type {CityFrame} from "../src/world/city/frame.js";

function frame(clock:number):CityFrame {
  return {type:"city",serverNow:clock+500,clock,calls:[],waves:[],riders:[],
    actors:[{id:"a",x:1,y:0,action:"walk",phase:1,facing:1,sprite:"worker",home:[3,5,1]},
      {id:"b",x:4,y:6,action:"wait",phase:1,facing:0,sprite:"nurse"}],
    cars:[[0,1,"cruise",undefined,-1,1,undefined,undefined,undefined,2.5],[4,5,"depot",undefined,1,1]]};
}

test("a compact frame preserves reordering, zero coordinates, moves and outfit changes",()=>{
  const a=frame(100),b=frame(200);
  b.actors.reverse();
  Object.assign(b.actors[1],{x:0,y:0,phase:2.3334});
  Object.assign(b.actors[0],{sprite:"medic",opacity:.6});
  b.cars[0][1]=.125;
  b.cars[0][9]=0;
  const delta=JSON.parse(JSON.stringify(changes(b,a)));
  assert.equal(restoreFrame(delta),undefined);
  assert.equal(restoreFrame(delta,frame(90)),undefined);
  assert.deepEqual(restoreFrame(delta,JSON.parse(JSON.stringify(a))),JSON.parse(JSON.stringify(b)));
  assert.equal(a.cars[0][1],1);
});

test("a late socket, a missed update and a return from a private trip each get a complete city",()=>{
  const wire=new CityWire(),a={},b={},c={};
  const first=frame(100),second=frame(200),third=frame(300);
  for(const socket of [a,b]) assert.equal(JSON.parse(wire.packet(socket,first)).type,"city");
  assert.equal(JSON.parse(wire.packet(a,second)).type,"city-delta");
  assert.equal(JSON.parse(wire.packet(c,second)).type,"city");
  wire.forget(c);
  assert.equal(JSON.parse(wire.packet(a,third)).type,"city-delta");
  for(const socket of [b,c]) assert.equal(JSON.parse(wire.packet(socket,third)).type,"city");
});

test("two full-city receivers recover the same uncropped server data on every tick",()=>{
  let clock=0;
  const {world}=createTestWorld(()=>clock);
  world.join("ana");world.join("ben");
  const sockets=[{},{}],wire=new CityWire(),states=new Map<object,CityFrame>();
  for(let i=0;i<12;i++) {
    clock+=100;world.stepCity(100);
    const current=world.cityFrame(),raw=JSON.stringify(current);
    for(const socket of sockets) {
      const encoded=wire.packet(socket,current);
      const packet=JSON.parse(encoded);
      const decoded=packet.type==="city"?packet:restoreFrame(packet,states.get(socket));
      assert.ok(decoded);
      if(i>0) assert.ok(encoded.length<raw.length);
      assert.deepEqual(decoded,JSON.parse(raw));
      states.set(socket,decoded);
    }
  }
});

test("Worker clock yields every two substeps without discarding an ordinary stall",()=>{
  const step=streetClock(0,250);
  let elapsed=0;
  for(let now=1500;now<=3000;now+=100) {
    const tick=step(now);
    assert.ok(tick<=250);
    elapsed+=tick;
  }
  assert.equal(elapsed,3000);
});
