// Deterministic in-process receivers. No live Cloudflare connections.
import {createHash} from "node:crypto";
import {mkdirSync,writeFileSync} from "node:fs";
import assert from "node:assert/strict";
import {cityPackets,isEnvelope,presence} from "../dist/src/realtime.js";
import {createWorld} from "../dist/src/world/factory.js";
import {createTownSquareMap,isWalkable,getExit} from "../dist/src/world/map.js";
import {strideTiles} from "../dist/src/world/movement.js";
import {islands,islandMap,outer,terminals} from "../dist/src/world/city/archipelago.js";
import {CityWire} from "../dist/src/world/city/wire.js";
import {PresenceWire} from "../dist/src/presenceWire.js";
import {climateAt} from "../dist/src/world/city/climate.js";

let clock=Date.UTC(2026,5,17),seed=47111;
Math.random=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296);
const accounts=Array.from({length:100},(_,i)=>({id:"visitor"+i,displayName:"Visitor "+i}));
const {world}=createWorld(accounts,()=>clock);
world.liveCalendar=true;
const places=islands.map(({id:place})=>({place,position:outer(place)?islandMap(place).spawn:terminals(place).center}));
// Separate a sustained walking workload from the congested spawn test.
// Use real open ground in the map, one long path per row, no teleporting.
const walking=process.argv.includes("--walking");
function routes(place) {
  const map=outer(place)?islandMap(place):createTownSquareMap();
  const starts=[];
  for(let y=0;y<map.height;y++) {
    let run=0;
    for(let x=0;x<map.width;x++) {
      const p={x,y};
      run=isWalkable(map,p) && !getExit(map,p)?run+1:0;
      if(run>strideTiles) {
        starts.push({x:x-strideTiles,y});
        break;
      }
    }
  }
  assert.ok(starts.length>=20);
  return Array.from({length:20},(_,i)=>starts[Math.floor((i+.5)*starts.length/20)]);
}
const paths=walking?places.map(p=>routes(p.place)):[];
const members=accounts.map(({id},i)=>{
  const n=i%places.length,p=places[n];
  return {id,place:p.place,position:walking?paths[n][Math.floor(i/places.length)]:p.position};
});
world.restore({version:1,clock:0,members});
const moving=walking || process.argv.includes("--moving");
const legacy=process.argv.includes("--legacy"),peak=moving || process.argv.includes("--hundred")?100:10;
const directions=["down-right","down-left","up-right","up-left"];
let accepted=0,blocked=0,tiles=0;
const wire=new CityWire(!legacy),hash=createHash("sha256");
const rosters=legacy || process.argv.includes("--full-roster")?undefined:new PresenceWire();
let bytes=0,frames=0,alarms=0,heap=0;
const timings=[];
let awake;
for(let i=0;i<members.length;i+=peak) {
  const cohort=members.slice(i,i+peak).map(({id,place})=>{
    assert.equal(world.join(id).ok,true);
    assert.equal(world.getPlace(id),place);
    return {id,send(data){bytes+=Buffer.byteLength(data);frames++;hash.update(data);}};
  });
  assert.equal(new Set(cohort.map(c=>world.getPlace(c.id))).size,5);
  const revisions=new Map(moving?places.map(({place})=>[place,world.getSnapshot(place).revision]):[]);
  for(let j=0;j<peak*2;j++) {
    const start=performance.now();
    clock+=100;
    // Stagger real, validated inputs across the full population. One input
    // every 100 ms in aggregate, one every ten seconds per member.
    if(moving) {
      const actor=cohort[j%peak],place=world.getPlace(actor.id);
      const request={seq:j+1,actionId:"step-"+j,intention:{kind:"stride",single:false,
        direction:walking?(j<peak?"right":"left"):directions[(j+Math.floor(j/peak))%directions.length],
        mapRevision:revisions.get(place)}};
      assert.ok(isEnvelope(request));
      const {result}=world.handle(actor.id,request);
      actor.send(JSON.stringify(result));
      if(result.ok) {
        accepted++;
        tiles+=result.data.path.length;
        const batch=legacy?undefined:world.snapshotBatch();
        for(const c of cohort) if(legacy || world.getPlace(c.id)===place) c.send(presence(world,c.id,batch,rosters,c));
      } else {
        assert.match(result.message,/blocked/);
        blocked++;
      }
    }
    let publish=world.stepCity(100) || j===0;
    if((world.nextPersistentAt()??Infinity)<=clock) {
      alarms++;
      if(world.runAlarm()) publish=true;
    }
    const places=new Set();
    if((world.nextActivityAt()??Infinity)<=clock && world.runActivity(clock,places) && legacy) publish=true;
    const send=cityPackets(world),batch=legacy?undefined:world.snapshotBatch();
    for(const c of cohort) {
      if(publish || places.has(world.getPlace(c.id))) c.send(presence(world,c.id,batch,rosters,c));
      send(c.id,c,wire);
    }
    timings.push(performance.now()-start);
    heap=Math.max(heap,process.memoryUsage().heapUsed);
  }
  awake=Object.fromEntries(islands.map(({id})=>[id,world.activeDistricts(id)?.count??0]));
  for(const c of cohort) {world.disconnect(c.id);wire.forget(c);}
  assert.equal(world.hasTownPlayers(),false);
  for(const {id} of islands) assert.equal(world.activeDistricts(id),undefined);
}
const city=world.city,sky=climateAt(city.clock,city.date,city.surface);
timings.sort((a,b)=>a-b);
const pct=p=>+timings[Math.ceil(timings.length*p)-1].toFixed(2);
if(moving) assert.ok(accepted>0 && accepted+blocked===200);
if(walking) {
  assert.equal(accepted,200);
  assert.equal(tiles,200*strideTiles);
}
const report={players:accounts.length,concurrent:peak,legacy,islands:places.length,awake,steps:timings.length,
  ...(moving?{accepted,blocked,plannedTiles:tiles}:{}),
  phase:sky.phase,weather:sky.weather,residents:city.residents.length,fleet:city.fleet.length,
  regional:world.roads.motors.size,bytes,frames,alarms,peakNodeHeap:heap,p50:pct(.5),p95:pct(.95),max:pct(1),
  hash:hash.digest("hex")};
console.log(report);
mkdirSync("dist/checks",{recursive:true});
const mode=walking?"-walking":moving?"-moving":"";
writeFileSync("dist/checks/island-load-"+peak+mode+(legacy?"-legacy":"")+".json",JSON.stringify(report,null,2));
