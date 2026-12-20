import type {Point} from "../../protocol.js";
import {STATIONS} from "../townSquareLayout.js";

export type Mode = "train" | "taxi" | "bus";
export interface Stop extends Point { id:string; name:string }
export interface Line {
  id:string;
  mode:Mode;
  from:Stop;
  to:Stop;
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
export const routeById = new Map(LINES.map(line=>[line.id,line]));
export const nearStop = (at:Point,stop:Point)=>Math.abs(at.x-stop.x)+Math.abs(at.y-stop.y)<=1;
export const curbOf = (stop:Stop)=>stop.id==="terminal"?23:stop.y;

export const DWELL=6;
export const RUN=10;
const sequence=[1,2,1,0];
export function trainAt(seconds:number) {
  const segment=DWELL+RUN;
  const index=Math.floor(seconds/segment)%sequence.length;
  const start=STATIONS[sequence[index]], next=STATIONS[sequence[(index+1)%sequence.length]];
  const elapsed=seconds%segment;
  const t=Math.max(0,(elapsed-DWELL)/RUN);
  const y=start.y+(next.y-start.y)*t*t*(3-2*t);
  return {y,station:t===0?start.id:undefined, next:next.name, direction:Math.sign(next.y-start.y),
    doors:elapsed<DWELL, countdown:Math.ceil((elapsed<DWELL?DWELL:segment)-elapsed)};
}

export function departure(seconds:number, from:Stop, to:Stop) {
  const direction=Math.sign(to.y-from.y);
  for (let i=0;i<=4;i++) {
    const edge=i===0 ? seconds : (Math.floor(seconds/(DWELL+RUN))+i)*(DWELL+RUN);
    const train=trainAt(edge);
    if (train.doors && train.station===from.id && train.direction===direction) return Math.ceil(edge-seconds);
  }
  return 0;
}
