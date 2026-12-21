import type {Point} from "../../protocol.js";
import {CITY_ROADS} from "./cityLayout.js";
import {avenueGreen} from "./traffic.js";
import {avenues} from "./archipelago.js";

export type RoadSignal={before:number;after:number;at:number;center:number;vertical:boolean};
export type RoadSlice={from:number;to:number;ms:number;hold?:boolean;ramp?:1|-1};
const distance=(a:Point,b:Point)=>Math.hypot(a.x-b.x,a.y-b.y);

export function roadSignals(place:string,path:Point[],clearance:number):RoadSignal[] {
  const result:RoadSignal[]=[];
  let travelled=0;
  for(let i=1;i<path.length;i++) {
    const a=path[i-1],b=path[i],dx=b.x-a.x,dy=b.y-a.y;
    const vertical=Math.abs(dx)<.001,horizontal=Math.abs(dy)<.001;
    if(!vertical&&!horizontal) {travelled+=distance(a,b);continue;}
    const start=vertical?a.y:a.x,end=vertical?b.y:b.x,direction=Math.sign(end-start);
    if(!direction) continue;
    const coordinate=vertical?a.x:a.y;
    const crossingRoads=vertical?CITY_ROADS.filter(r=>!r.vertical):CITY_ROADS.filter(r=>r.vertical);
    const parallelRoads=vertical?CITY_ROADS.filter(r=>r.vertical):CITY_ROADS.filter(r=>!r.vertical);
    const candidates=place.startsWith("isle/")?avenues:crossingRoads.map(r=>r.centerY);
    const centers=place.startsWith("isle/")?avenues:parallelRoads.map(r=>r.centerY);
    const center=centers.reduce((best,value)=>Math.abs(value-coordinate)<Math.abs(best-coordinate)?value:best,centers[0]??coordinate);
    const span=Math.abs(end-start);
    for(const at of candidates) {
      const approach=(at-start)*direction;
      if(approach<=clearance||span-approach<=clearance) continue;
      const before=travelled+approach-clearance,after=travelled+approach+clearance;
      if(result.some(r=>Math.abs(r.before-before)<.1)) continue;
      result.push({before,after,at,center,vertical});
    }
    travelled+=span;
  }
  return result.sort((a,b)=>a.before-b.before);
}

export function roadTimeline(signals:RoadSignal[],total:number,speed:number,startClock:number):RoadSlice[] {
  if(!signals.length) return [{from:0,to:total,ms:Math.round(total/speed*1000)}];
  const result:RoadSlice[]=[];
  let distanceAt=0,elapsed=0;
  const move=(to:number,ramp?:1|-1)=>{
    if(to<=distanceAt+.0001) return;
    const length=to-distanceAt,ms=Math.round(length/speed*1000*(ramp?1.25:1));
    result.push({from:distanceAt,to,ms,ramp});
    distanceAt=to;elapsed+=ms;
  };
  for(const signal of signals) {
    move(signal.before,-1);
    let delay=0;
    while(delay<18000&&avenueGreen(signal.at,signal.center,startClock+elapsed+delay)===signal.vertical) delay+=100;
    if(delay) {result.push({from:signal.before,to:signal.before,ms:delay,hold:true});elapsed+=delay;}
    move(signal.after,1);
  }
  move(total,-1);
  return result;
}
