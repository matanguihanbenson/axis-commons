import test from "node:test";
import assert from "node:assert/strict";
import {createWorld} from "../src/world/factory.js";
import {cityPackets,isEnvelope} from "../src/realtime.js";
import {terminals} from "../src/world/city/archipelago.js";

test("a shared island frame stays separate from other shores and private passenger views",()=>{
  const east="isle/east",west="isle/west";
  const members=["passenger","first","second","neighbor"].map(id=>{
    const place=id==="neighbor"?west:east;
    return {id,place,position:terminals(place).center};
  });
  const {world}=createWorld(members.map(({id})=>({id,displayName:id})),()=>1000);
  world.restore({version:1,clock:1000,members});
  for(const {id} of members) assert.ok(world.join(id).ok);
  world.roadView=id=>id==="passenger"?{place:east,stage:"Boarding",z:0,x:2,y:3,heading:0,
    walk:false,mode:"taxi",u:.5,moving:false}:undefined;
  const frames=cityPackets(world);
  function receive(id:string) {
    let received="";
    frames(id,{send:text=>{received=text;}});
    return JSON.parse(received);
  }
  const first=receive("first"),passenger=receive("passenger"),neighbor=receive("neighbor");
  assert.equal(first.place,east);
  assert.equal(neighbor.place,west);
  assert.equal(passenger.journey.stage,"Boarding");
  assert.equal(first.journey,undefined);
  assert.equal(neighbor.journey,undefined);
  assert.deepEqual(receive("second"),first);
});

test("both hosts reject incomplete or unknown actions before dispatch",()=>{
  const valid=(intention:unknown,seq=1)=>isEnvelope({seq,intention,actionId:"unique-id"});
  assert.equal(valid({kind:"move",direction:"up"},1.5),false);
  assert.equal(valid({kind:"move",direction:"up"}),true);
  assert.equal(valid({kind:"planMeeting",memberId:"one"}),false);
  assert.equal(valid({kind:"motor",command:"teleport"}),false);
  assert.equal(valid({kind:"building",action:"openAll"}),false);
  assert.equal(valid({kind:"registerCraft",mode:"river"}),false);
  assert.equal(valid({kind:"voyage",mode:"taxi",to:"town-square",target:{x:3,y:4}}),true);
});

test("a new seat replaces the old hold and the last hold expires while idle",()=>{
  let now=100;
  const {world,store}=createWorld([{id:"one",displayName:"Luna"}],()=>now);
  assert.equal(world.join("ana").ok,false);
  world.join("one","cafe-corner");
  store.setPosition("one",{x:0,y:1});
  assert.ok(world.claimSeat("one","t1-s1").ok);
  world.disconnect("one");
  assert.equal(world.nextAlarmAt(),30100);
  now+=1000;
  world.join("one");
  store.setPosition("one",{x:3,y:1});
  assert.ok(world.claimSeat("one","t1-s2").ok);
  assert.equal(store.getSeat("t1-s1")?.heldFor,null);
  world.disconnect("one");
  assert.equal(world.nextAlarmAt(),31100);
  now+=30000;
  assert.ok(world.runAlarm());
  assert.equal(store.getSeat("t1-s2")?.heldFor,null);
  assert.equal(world.nextAlarmAt(),null);
});

test("activity deadlines advance NPCs without scheduling durable alarms",()=>{
  let now=1000;
  const {world,store}=createWorld([{id:"one",displayName:"Luna"}],()=>now);
  world.join("one","cafe-corner");
  world.getSnapshot("cafe-corner","one");
  assert.equal(world.nextPersistentAt(),null);
  const due=world.nextActivityAt();
  assert.ok(due!==null);
  now=due;
  assert.ok(world.runActivity());
  assert.ok(world.nextActivityAt()!>now);
  store.setPosition("one",{x:0,y:1});
  assert.ok(world.claimSeat("one","t1-s1").ok);
  world.disconnect("one");
  assert.equal(world.nextActivityAt(),null);
  assert.equal(world.nextPersistentAt(),now+30000);
});
