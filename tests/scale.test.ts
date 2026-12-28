import test from "node:test";
import assert from "node:assert/strict";
import {DailyMeter,quotaState,admissionSettings,free} from "../src/world/freeQuota.js";
import {createTestWorld} from "../src/world/factory.js";
import {TOWN_SQUARE_CAFE_DOOR} from "../src/world/townSquareLayout.js";
import {cityPackets,isEnvelope} from "../src/realtime.js";
import {CityWire,restoreFrame} from "../src/world/city/wire.js";
import {stridePath,strideTiles} from "../src/world/movement.js";
import {RoadFleet} from "../src/world/city/roadFleet.js";
import {Activity} from "../src/world/city/activity.js";
import {terminals} from "../src/world/city/archipelago.js";
import {climateAt,YEAR_MS} from "../src/world/city/climate.js";
import type {CityFrame,MotorPose} from "../src/world/city/frame.js";

test("a held key reserves bounded legal movement and releasing retains only the current step",()=>{
  let now=1000;
  const {world,store}=createTestWorld(()=>now);
  world.join("ana");
  store.setPosition("ana",{x:38,y:38});
  const mapRevision=world.getSnapshot("town-square","ana").revision;
  const stride={kind:"stride",direction:"down",single:false,mapRevision} as const;
  const act={seq:1,actionId:"1",intention:stride};
  assert.ok(isEnvelope(act));
  assert.ok(!isEnvelope({...act,intention:{...stride,direction:"float"}}));
  const move=world.handle("ana",act).result;
  assert.ok(move.ok);
  const {path,stepDurationsMs}=move.data as {path:{x:number;y:number}[];stepDurationsMs:number[]};
  assert.ok(path.length>=3 && path.length<=strideTiles);
  assert.equal(stepDurationsMs[0],625);
  now+=800;
  const release=world.handle("ana",{seq:2,actionId:"2",intention:{kind:"stop",finishStep:true}}).result;
  assert.deepEqual((release.data as {path:unknown}).path,path.slice(0,2));
  assert.deepEqual(store.getPosition("ana"),path[1]);
  now+=1000;
  assert.deepEqual(world.checkpoint().members[0].position,path[1]);
  const tap=world.handle("ana",{seq:3,actionId:"3",intention:{...stride,single:true}}).result;
  assert.deepEqual((tap.data as {path:unknown}).path,[path[2]]);
  world.disconnect("ana");
  assert.deepEqual(store.getPosition("ana"),path[1]);
});

test("held directions respect corners, blockers and exits and stop after sixteen tiles",()=>{
  const p={x:0,y:0};
  assert.deepEqual(stridePath(p,"down-right",false,q=>q.x!==1 && q.y<3,()=>false),[{x:0,y:1},{x:0,y:2}]);
  assert.equal(stridePath(p,"down",false,()=>true,q=>q.y===4).length,4);
  assert.equal(stridePath(p,"up",false,()=>true,()=>false).length,16);
});

test("regional changes preserve doors, corners, vehicle identities, zero values and roster changes",()=>{
  const a:CityFrame={type:"city",place:"isle/east",serverNow:1,clock:1,cars:[],riders:[],waves:[],actors:[],calls:[],
    motors:[["one",1,2,1,"bus",2,3],["two",3,2,1,"truck",2,0,.3],["three",7,3,1,"taxi",5,0]]};
  const motors:MotorPose[]=[a.motors![2],["one",0,0,0,"bus",2,0],["two",3,2,1,"truck",2,0,.5],["four",8,0,0,"taxi",0,0]];
  const b={...a,clock:2,motors};
  const wire=new CityWire(true),ws={};
  wire.packet(ws,a);
  const delta=JSON.parse(wire.packet(ws,b));
  assert.equal(delta.motors[0],2);
  assert.deepEqual(restoreFrame(delta,a),b);
  assert.equal(restoreFrame(delta,{...a,place:"isle/west"}),undefined);
  assert.equal(JSON.parse(wire.packet(ws,{...a,place:"isle/west"})).type,"city");
  assert.equal(a.motors![0][1],1);
});

test("two shores interleave on a single wire and reconstruct every public row exactly",()=>{
  let now=0;
  const {world}=createTestWorld(()=>now);
  const members=["ana","ben"].map((id,i)=>{
    const place=i?"isle/east":"isle/west";
    return {id,place,position:terminals(place).center};
  });
  world.restore({version:1,clock:0,members});
  const wire=new CityWire(true);
  const receivers=members.map(({id,place})=>{
    world.join(id);
    let previous:CityFrame|undefined;
    return {id,send(raw:string){
      const packet=JSON.parse(raw);
      const decoded=packet.type==="city"?packet:restoreFrame(packet,previous);
      assert.ok(decoded);
      if(previous) assert.equal(packet.type,"city-delta");
      const expected={...world.hallFrame(place),type:"city",cars:[],riders:[],calls:[],waves:[]};
      assert.deepEqual(decoded,JSON.parse(JSON.stringify(expected)));
      previous=decoded;
    }};
  });
  for(let n=0;n<8;n++){
    now+=100;
    world.stepCity(100);
    const send=cityPackets(world);
    for(const client of receivers) send(client.id,client,wire);
  }
});

test("scoped presence leaves a due doorway for the host to announce to both places",()=>{
  let now=1000;
  const {world}=createTestWorld(()=>now);
  world.join("ana");
  world.join("ben");
  const result=world.walk("ana",TOWN_SQUARE_CAFE_DOOR);
  assert.ok(result.ok);
  now+=60_000;
  world.snapshotBatch()("ben");
  const places=new Set<string>();
  assert.ok(world.runActivity(now,places));
  assert.equal(world.getPlace("ana"),"cafe-corner");
  assert.ok(places.has("town-square") && places.has("cafe-corner"));
});

test("a presence batch never reuses another member's inventory or awards",()=>{
  const {world,store}=createTestWorld(()=>1000);
  world.join("ana");world.join("ben");
  store.addAward("ana","private-stamp");
  const batch=world.snapshotBatch(),first=batch("ana"),second=batch("ben");
  assert.deepEqual(first,world.getSnapshot("town-square","ana"));
  assert.deepEqual(second,world.getSnapshot("town-square","ben"));
  assert.ok(first.members.find(m=>m.id==="ana")!.awards.includes("private-stamp"));
  assert.equal(second.members.find(m=>m.id==="ana")!.awards.length,0);
  assert.equal(world.getSnapshot("town-square").bag,undefined);
});

test("an empty shore retains every driver, lane and pending turn until the next visit",()=>{
  const net=new RoadFleet(),id="isle/east";
  const outside=new Map([[id,[]]]);
  const active=new Activity();
  active.observe(id,terminals(id).center);
  for(let t=100;t<=800;t+=100) net.step([],[],outside,t,1,active);
  const first=[...net.motors].find(m=>m.place===id && m.car.speed>0)!;
  const saved=net.poses(id);
  const vehicle=first.car;
  const asleep=new Activity();
  asleep.observe("isle/west",terminals("isle/west").center);
  for(const t of [900,2000,32000,72000]) net.step([],[],new Map(),t,1,asleep);
  assert.deepEqual(net.poses(id),saved);
  assert.equal(net.traffic(id).length,0);
  net.step([],[],outside,72100,1,active);
  assert.equal(first.car,vehicle);
  assert.notDeepEqual(net.poses(id),saved);
  assert.equal(net.motors.size,960);
});

test("on-demand forecasts agree across calendar wrap, reverse seeks and saved ground",()=>{
  const points=[0,1440000,76_125,16_800_000,YEAR_MS-1];
  const expected=points.map(t=>JSON.stringify(climateAt(t)));
  for(let i=points.length-1;i>=0;i--)
    assert.equal(JSON.stringify(climateAt(points[i]+YEAR_MS)),expected[i]);
  const state=climateAt(123,"2026-12-01",{water:2,snow:13});
  assert.deepEqual([state.water,state.snow],[2,13]);
});

test("quota checks count inbound messages once, survive idle restarts and reset at midnight UTC",()=>{
  const meter=new DailyMeter(1000);
  Object.assign(meter.counters,{http:9,inbound:21,alarms:2});
  meter.advance(2000);
  assert.equal(meter.usage().gbSeconds,.128);
  assert.equal(meter.usage().requests,13);
  const restored=new DailyMeter(8000,meter.counters);
  assert.deepEqual(restored.usage(),meter.usage());
  restored.counters.writes=70_000;
  assert.equal(quotaState(restored.usage()).status,"pause growth");
  assert.equal(quotaState(restored.usage(),0,.16).status,"close");
  restored.advance(86_401_000);
  assert.equal(restored.usage().gbSeconds,.128);
  assert.equal(restored.usage().requests,0);
  assert.equal(quotaState(restored.usage(),900_000_000).status,"close");
  assert.equal(quotaState({...restored.usage(),reads:free.reads+1}).exceeded[0],"reads");
  assert.equal(admissionSettings()?.capacity,12);
  assert.equal(admissionSettings("100","10")?.reserve,.1);
  assert.equal(admissionSettings("101"),undefined);
});
