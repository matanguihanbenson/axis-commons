// Read the actual host lanes after a step. Do not alter dispatch or drive time.
import {writeFileSync} from "node:fs";
import {worldPosition} from "../dist/src/world/city/traffic.js";
import {heading} from "../dist/src/world/city/islandRoads.js";

const report={ticks:0,started:0,clock:0,overlaps:[],stalls:[],bays:[],peak:0};
const stopped=new Map(),hits=new Set(),bays=new Set();
const pending=new Map();
const contacts=new Set();
report.contacts=[];
report.reverse=[];
const previous=new Map();
// Conservative oriented body rectangles catch crossing and turning
// conflicts that cannot be detected by a straight lane bumper check.
function body(v) {
  const p=worldPosition(v),angle=heading(v);
  const w=v.length<1.6?.17:v.kind==="truck" || v.kind==="bus"?.56:.42;
  return {id:v.id,x:p.x,y:p.y,c:Math.cos(angle),s:Math.sin(angle),h:v.length/2-.035,w};
}
function intersects(a,b) {
  const x=a.x-b.x,y=a.y-b.y;
  if(x*x+y*y>21) return false;
  const dot=Math.abs(a.c*b.c+a.s*b.s),cross=Math.abs(a.c*b.s-a.s*b.c);
  return Math.abs(x*a.c+y*a.s)<a.h+b.h*dot+b.w*cross &&
    Math.abs(x*a.s-y*a.c)<a.w+b.w*dot+b.h*cross &&
    Math.abs(x*b.c+y*b.s)<b.h+a.h*dot+a.w*cross &&
    Math.abs(x*b.s-y*b.c)<b.w+a.w*dot+a.h*cross;
}
function inspectBodies(row,place,clock) {
  const grid=new Map();
  for(const v of row) {
    if(v.state==="depot" || v.berth?.motion || v.maneuver) continue;
    const b=body(v),key=Math.floor(b.x/5)*512+Math.floor(b.y/5);
    for(let i=-1;i<=1;i++) for(let j=-1;j<=1;j++) {
      const local=grid.get(key+i*512+j);
      if(!local) continue;
      for(const a of local) if(intersects(a,b)) {
        const pair=[a.id,b.id].sort().join("|");
        if(!contacts.has(pair)) {
          contacts.add(pair);
          report.contacts.push({clock,place,a,b});
        }
      }
    }
    if(!grid.has(key)) grid.set(key,[]);
    grid.get(key).push(b);
  }
}

let last=0;
export function observeTraffic(net,clock,label) {
  if(!net || clock-last<180) return;
  report.started ||= clock;
  report.ticks++; report.clock=clock;
  const waiting=new Set(),current=new Set();
  for(const place of ["town-square","isle/west"]) {
    const row=net.traffic(place);
    inspectBodies(row,place,clock);
    const lanes=new Map();
    report.peak=Math.max(row.length,report.peak);
    for(const v of row) {
      if(v.state==="depot" || v.berth?.motion || v.maneuver) continue;
      current.add(v);
      const p=worldPosition(v),q=previous.get(v),angle=heading(v);
      if(q && (p.x-q.x)*Math.cos(angle)+(p.y-q.y)*Math.sin(angle)<-.05 && report.reverse.length<50)
        report.reverse.push({clock,place,id:v.id,kind:v.kind,p,q,angle});
      previous.set(v,p);
      if(v.journey?.curve!=null) continue;
      const key=v.road.id+":"+v.direction;
      if(!lanes.has(key)) lanes.set(key,[]);
      lanes.get(key).push(v);
      if(v.speed<=.02 && v.state==="yield") {
        waiting.add(v);
        if(!stopped.has(v)) stopped.set(v,clock);
        if(clock-stopped.get(v)>90000) {
          const record={clock,place,key,id:v.id,x:v.x,from:stopped.get(v)};
          report.stalls.push(record);
          pending.set(v,record);
          stopped.set(v,Infinity);
        }
      }
    }
    for(const [key,cars] of lanes) {
      cars.sort((a,b)=>a.x-b.x);
      for(let i=1;i<cars.length;i++) {
        const a=cars[i-1],b=cars[i];
        const gap=b.x-a.x-(a.length+b.length)/2;
        if(gap<-.03 && !hits.has(a.id+"|"+b.id) && report.overlaps.length<60) {
          hits.add(a.id+"|"+b.id);
          report.overlaps.push([clock,place,key,a.id,b.id,a.x,b.x,gap]);
        }
      }
    }
    for(const m of net.motors) if(m.place===place && m.car.kind==="truck") {
      const p=m.parking??worldPosition(m.car);
      const action=m.parking?.unloading!=null?"unload":m.car.maneuver?"maneuver":m.parking?"parked":"road";
      const key=[place,m.car.id,action,action==="road"?"":m.car.x].join("/");
      if(bays.has(key)) continue;
      bays.add(key);
      report.bays.push([clock,place,m.car.id,action,p.x,p.y,m.parking?.heading??heading(m.car)]);
    }
  }
  for(const v of previous.keys()) if(!current.has(v)) previous.delete(v);
  for(const v of stopped.keys()) if(!waiting.has(v)) {
    const record=pending.get(v);
    if(record) record.resumed=clock;
    stopped.delete(v);pending.delete(v);
  }
  if(Math.floor(last/10000)!==Math.floor(clock/10000))
    writeFileSync("dist/checks/traffic-"+label+".json",JSON.stringify(report));
  last=clock;
}
