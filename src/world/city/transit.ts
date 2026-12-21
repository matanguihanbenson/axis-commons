import { railPosition } from "./railPath.js";
import type {Point} from "../../protocol.js";
import {STATIONS} from "../townSquareLayout.js";

export type Mode = "train" | "taxi" | "bus";
export interface Stop extends Point { id:string; name:string }
export interface Line {
  id:string;
  mode:Mode;
  from:Stop;
  to:Stop;
  hail?:import("./ridePlanner.js").RidePlan;
  pickupSide?:1|-1;
  dropSide?:1|-1;
}
export const plaza = {id:"park",name:"Liwasan Park",x:38,y:43};
const east = {id:"east",name:"Civic Square",x:46,y:43};
const west = {id:"west",name:"West Station",x:15,y:43};
export const terminal = {id:"terminal",name:"Bus Terminal",x:36,y:22};
const gardens = {id:"gardens",name:"West Gardens",x:14,y:25};
const south = {id:"south",name:"Market Street",x:30,y:47};
const pier = {id:"pier",name:"Blossom Pier",x:58,y:47};
const hotel = {id:"hotel",name:"Bay Hotel",x:14,y:47};
const stopPairs:[Mode,Stop,Stop][]=[
  ["bus",terminal,{...gardens,x:15}],["bus",{...plaza,x:39},west],["bus",{...hotel,x:15},{...pier,x:57}],
  ["bus",{...hotel,x:15},{id:"campus",name:"University Row",x:103,y:47}],
  ["bus",{id:"campus",name:"University Row",x:103,y:43},west],
  ["bus",{id:"campus",name:"University Row",x:103,y:47},{id:"market",name:"East Market",x:255,y:47}],
  ["bus",{id:"market",name:"East Market",x:255,y:43},{id:"campus",name:"University Row",x:103,y:43}],
  ["taxi",plaza,west],["taxi",east,west],["taxi",hotel,south],
  ["taxi",south,pier],["taxi",{id:"clinic",name:"Clinic",x:40,y:47},pier],
  ["taxi",{id:"island",name:"Blossom Island",x:58,y:43},plaza]
];
for (const from of STATIONS) for (const to of STATIONS) if (from!==to) stopPairs.push(["train",from,to]);
export const LINES:Line[]=stopPairs.map(([mode,from,to])=>({id:[mode,from.id,to.id].join("/"),mode,from,to}));
// These services leave the park heading west and use a connecting boulevard.
for (const [mode,to,dropSide] of [
  ["bus",{id:"fair",name:"Orchard Fair",x:31,y:90},1],
  ["taxi",{id:"zoo",name:"Canopy Zoo",x:14,y:86},-1],
  ["taxi",gardens,-1]
] as const) {
  const from=mode==="bus"?{...plaza,x:39}:plaza;
  LINES.push({id:mode+"/park/"+to.id,mode,from,to,pickupSide:-1,dropSide});
}
export const routeById = new Map(LINES.map(line=>[line.id,line]));
export const nearStop = (at:Point,stop:Point)=>Math.abs(at.x-stop.x)+Math.abs(at.y-stop.y)<=1;
export const curbOf = (stop:Stop)=>stop.id==="terminal"?23:stop.y;

// Motion is a function of host dwell time, shared by late joiners too.
export function doorFraction(elapsed:number,dwell:number) {
  const t=Math.min(1,Math.max(0,Math.min(elapsed,dwell-elapsed)/Math.min(.78,dwell*.25)));
  return t*t*(3-2*t);
}

export const DWELL=6;
export const RUN=10;
export const HOP=DWELL+RUN;
const last=STATIONS.length-1;
export const TRAIN_COUNT=last*2/4;
export const HEADWAY=4*HOP;
export const trains=Array.from({length:TRAIN_COUNT},(_,i)=>i?"train-"+i:"train");
const order=new Map(STATIONS.map((s,i)=>[s.id,i]));
export function railSign(from:Stop,to:Stop) {
  return Math.sign(order.get(to.id)!-order.get(from.id)!);
}

// Trains are evenly spaced along both halves of the same reversing service.
export function trainAt(seconds:number,index=0) {
  const phase=(Math.floor(seconds/HOP)+1+index*4)%(last*2);
  const i=phase<=last?phase:2*last-phase;
  const direction=phase<last?1:-1;
  const start=STATIONS[i],next=STATIONS[i+direction];
  const elapsed=seconds%HOP;
  const t=Math.max(0,(elapsed-DWELL)/RUN);
  const progress=t*t*(3-2*t);
  const pos=railPosition(i,direction,progress);
  return {...pos,index:i,direction,progress,station:t===0?start.id:undefined,next:next.name,
    doors:elapsed<DWELL,opening:doorFraction(elapsed,DWELL),countdown:Math.ceil((elapsed<DWELL?DWELL:HOP)-elapsed)};
}

export function departure(seconds:number,from:Stop,to:Stop) {
  const i=order.get(from.id)!;
  const phase=railSign(from,to)>0?i:2*last-i;
  const elapsed=((seconds-(phase-1)*HOP)%HEADWAY+HEADWAY)%HEADWAY;
  return elapsed<DWELL?0:Math.ceil(HEADWAY-elapsed);
}
