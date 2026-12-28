import {createWorld} from "../dist/src/world/factory.js";
import {cityPackets,presence} from "../dist/src/realtime.js";
import {CityWire,restoreFrame} from "../dist/src/world/city/wire.js";
import assert from "node:assert/strict";
import {climateAt} from "../dist/src/world/city/climate.js";
import {writeFileSync,mkdirSync} from "node:fs";
import {createHash} from "node:crypto";
mkdirSync("dist/checks",{recursive:true});
const ids=["first","second"], steps=Number(process.argv[3]??600), label=process.argv[2]??"after";
let clock=Date.UTC(2026,5,17),seed=47111;
Math.random=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296);
if(!/^[a-z0-9-]+$/i.test(label) || !Number.isSafeInteger(steps) || steps<50) throw Error("Provide a short label and at least 50 ticks.");
const {world}=createWorld(ids.map(id=>({id,displayName:id})),()=>clock);
world.liveCalendar=true;
for(const id of ids) world.join(id);
const hash=createHash("sha256");
let bytes=0,activity=0,alarms=0,packets=0;
const verify=process.argv.includes("--compare");
let compactBytes=0,original;
const client={send(t){bytes+=Buffer.byteLength(t);packets++;hash.update(t);original=t;}};
const wire=new CityWire();
const receivers=ids.map(()=>{
  let previous;
  return {send(t){
    compactBytes+=Buffer.byteLength(t);
    const value=JSON.parse(t);
    previous=value.type==="city"?value:restoreFrame(value,previous);
    assert.deepEqual(previous,JSON.parse(original));
  }};
});
const cpu=()=>{const {user,system}=process.threadCpuUsage?.()??process.cpuUsage();return (user+system)/1000};
const step=[],sync=[],total=[];
let maxHeap=0,base=cpu();
for(let i=0;i<steps;i++){
  const t0=performance.now();
  clock+=100;
  let publish=world.stepCity(100);
  if((world.nextPersistentAt()??Infinity)<=clock){
    alarms++;
    if(world.runAlarm()) publish=true;
  }
  if((world.nextActivityAt()??Infinity)<=clock) {
    activity++;
    if(world.runActivity()) publish=true;
  }
  const t1=performance.now();
  const send=cityPackets(world);
  for(const id of ids) {
    if(publish) {
      const packet=presence(world,id);
      client.send(packet);
      if(verify) compactBytes+=Buffer.byteLength(packet);
    }
    send(id,client);
    if(verify) send(id,receivers[ids.indexOf(id)],wire);
  }
  const t2=performance.now();
  step.push(t1-t0);sync.push(t2-t1);total.push(t2-t0);
  if(i%20===0) maxHeap=Math.max(maxHeap,process.memoryUsage().heapUsed);
}
const cpuMs=cpu()-base;
function stats(s) {
  const a=s.slice(40).sort((a,b)=>a-b);
  return {avg:a.reduce((p,v)=>p+v,0)/a.length,p50:a[Math.floor(.5*a.length)],p95:a[Math.floor(.95*a.length)],p99:a[Math.floor(.99*a.length)],max:a.at(-1)};
}
const city=world.city,sky=climateAt(city.clock,city.date,city.surface);
const result={steps,label,sky:[sky.phase,sky.weather],residents:city.residents.length,fleet:city.fleet.length,regional:world.roads.motors.size,bytes,activity,alarms,packets,sim:stats(step),send:stats(sync),total:stats(total),cpuMs,maxHeap,hash:hash.digest("hex")};
if(verify) result.compactBytes=compactBytes;
console.log(JSON.stringify(result));
writeFileSync("dist/checks/sim-"+label+".json",JSON.stringify(result,null,2));
