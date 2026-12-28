import test from "node:test";
import assert from "node:assert/strict";
import {mkdtempSync,rmSync} from "node:fs";
import {join} from "node:path";
import {tmpdir} from "node:os";
import {localFile} from "../src/registrationFile.js";
import {createTestWorld} from "../src/world/factory.js";
import {readCheckpoint,type Checkpoint} from "../src/world/checkpoint.js";
import {buildingId,properties} from "../src/world/city/properties.js";
import {climateAt} from "../src/world/city/climate.js";
import {islandMap} from "../src/world/city/archipelago.js";
import type {Point} from "../src/protocol.js";

test("restart retains the shared winter street and each player's last completed tile",t=>{
  const dir=mkdtempSync(join(tmpdir(),"axis-save-"));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const file=localFile<Checkpoint>(dir,"world");
  assert.equal(file.load(),undefined);
  let now=Date.UTC(2026,11,24);
  const {world,store}=createTestWorld(()=>now);
  world.liveCalendar=true;
  world.join("ana");
  world.join("ben");
  world.stepCity(100);
  const walk=world.walk("ana",{x:38,y:41});
  assert.ok(walk.ok);
  const {stepDurationsMs,path}=walk.data as {stepDurationsMs:number[];path:Point[]};
  assert.ok(path.length>1);
  now+=stepDurationsMs[0]+1;
  const saved=world.checkpoint();
  assert.ok(saved.surface && saved.surface.snow>0);
  assert.notDeepEqual(store.getPosition("ana"),path[0]);
  file.save(saved);
  world.disconnect("ana");
  world.join("ana");
  assert.deepEqual(store.getPosition("ana"),path[0]);

  const next=createTestWorld(()=>now);
  next.world.liveCalendar=true;
  next.world.restore(file.load());
  assert.ok(next.world.join("ben").ok);
  assert.ok(next.world.join("ana").ok);
  assert.deepEqual(next.store.getPosition("ana"),path[0]);
  assert.deepEqual(next.store.getPosition("ben"),store.getPosition("ben"));
  const frame=next.world.cityFrame();
  assert.equal(frame.clock,saved.clock);
  assert.deepEqual(frame.surface,saved.surface);
  assert.equal(climateAt(frame.clock,frame.date,frame.surface).weather,"Snow");
  next.world.stepCity(100);
  assert.ok(next.world.checkpoint().surface!.snow>=saved.surface.snow);
});

test("a restored island can be entered before any trip, with a safe tile for each player",()=>{
  const {world,store}=createTestWorld();
  const place="isle/west",position=islandMap(place).spawn;
  world.restore({version:1,clock:123,members:["ana","ben"].map(id=>({id,place,position}))});
  assert.ok(world.join("ana").ok && world.join("ben").ok);
  assert.equal(world.getPlace("ana"),place);
  assert.deepEqual(store.getPosition("ana"),position);
  assert.notDeepEqual(store.getPosition("ben"),position);
});

test("an apartment checkpoint restores only with the matching room key",()=>{
  const {world}=createTestWorld();
  const b=properties.find(p=>p.kind==="apartment")!;
  const unit=301,place=buildingId(b,3,unit);
  world.residences.attach({load:()=>[["ana",{apartment:{building:b.id,unit}}]],save:()=>{}});
  world.restore({version:1,clock:0,members:["ana","ben"].map(id=>({id,place,position:{x:5,y:5}}))});
  assert.ok(world.join("ana").ok && world.join("ben").ok);
  assert.equal(world.getPlace("ana"),place);
  assert.equal(world.getPlace("ben"),"town-square");
});

test("reject invalid weather, skip unknown identities, stale rooms and blocked tiles",()=>{
  const {world,store}=createTestWorld();
  const save={version:1,clock:100,members:[
    {id:"ana",place:buildingId(properties[0],1,101),position:{x:5,y:5}},
    {id:"ben",place:"town-square",position:{x:-100,y:-100}},
    {id:"stranger",place:"town-square",position:{x:38,y:38}}
  ]};
  assert.throws(()=>readCheckpoint({...save,surface:{snow:29,water:0}}),/Invalid world/);
  assert.throws(()=>readCheckpoint({...save,version:2}),/Invalid world/);
  world.restore(save);
  assert.deepEqual(world.checkpoint().members.map(m=>m.id),["ben"]);
  world.join("ana");
  assert.equal(world.getPlace("ana"),"town-square");
  assert.notEqual(store.getPosition("ben")?.x,-100);
});

test("retained snow and water cross midnight and melt gradually when it warms",()=>{
  const surface={snow:12,water:1};
  const winter=climateAt(16*60000,"2026-12-24",surface,100);
  assert.equal(winter.snow,12);
  assert.ok(winter.water>.9);
  const spring=climateAt(16*60000,"2027-04-01",surface,100);
  assert.ok(spring.snow>11.9 && spring.snow<12);
});
