// A short deterministic simulation test, not 100 simultaneous connections.
import {createHash} from "node:crypto";
import {mkdirSync,writeFileSync} from "node:fs";
import assert from "node:assert/strict";
import {cityPackets,presence} from "../dist/src/realtime.js";
import {createWorld} from "../dist/src/world/factory.js";
import {islands,islandMap,outer,terminals} from "../dist/src/world/city/archipelago.js";
import {CityWire} from "../dist/src/world/city/wire.js";
import {climateAt} from "../dist/src/world/city/climate.js";

let clock=Date.UTC(2026,5,17),seed=47111;
Math.random=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296);
const accounts=Array.from({length:100},(_,i)=>({id:"visitor"+i,displayName:"Visitor "+i}));
const {world}=createWorld(accounts,()=>clock);
world.liveCalendar=true;
const places=islands.map(({id:place})=>({place,position:outer(place)?islandMap(place).spawn:terminals(place).center}));
const members=accounts.map(({id},i)=>({id,...places[i%places.length]}));
world.restore({version:1,clock:0,members});
const wire=new CityWire(),hash=createHash("sha256");
let bytes=0,frames=0,alarms=0,peak=0;
const timings=[];
for(let i=0;i<members.length;i+=10) {
  const cohort=members.slice(i,i+10).map(({id,place})=>{
    assert.equal(world.join(id).ok,true);
    assert.equal(world.getPlace(id),place);
    return {id,send(data){bytes+=Buffer.byteLength(data);frames++;hash.update(data);}};
  });
  assert.equal(new Set(cohort.map(c=>world.getPlace(c.id))).size,5);
  for(let j=0;j<20;j++) {
    const start=performance.now();
    clock+=100;
    let publish=world.stepCity(100) || j===0;
    if((world.nextPersistentAt()??Infinity)<=clock) {
      alarms++;
      if(world.runAlarm()) publish=true;
    }
    if((world.nextActivityAt()??Infinity)<=clock && world.runActivity()) publish=true;
    const send=cityPackets(world);
    for(const c of cohort) {
      if(publish) c.send(presence(world,c.id));
      send(c.id,c,wire);
    }
    timings.push(performance.now()-start);
    peak=Math.max(peak,process.memoryUsage().heapUsed);
  }
  for(const c of cohort) {world.disconnect(c.id);wire.forget(c);}
  assert.equal(world.hasTownPlayers(),false);
}
const city=world.city,sky=climateAt(city.clock,city.date,city.surface);
timings.sort((a,b)=>a-b);
const pct=p=>+timings[Math.ceil(timings.length*p)-1].toFixed(2);
const report={players:accounts.length,concurrent:10,islands:places.length,steps:timings.length,
  phase:sky.phase,weather:sky.weather,residents:city.residents.length,fleet:city.fleet.length,
  regional:world.roads.motors.size,bytes,frames,alarms,peakNodeHeap:peak,p50:pct(.5),p95:pct(.95),max:pct(1),
  hash:hash.digest("hex")};
console.log(report);
mkdirSync("dist/checks",{recursive:true});
writeFileSync("dist/checks/island-load.json",JSON.stringify(report,null,2));
