import type { Point } from "../../protocol.js";
import type { TileMap } from "../map.js";
import { BOULEVARDS, districtIndex, DISTRICTS } from "../townSquareLayout.js";
import { garages, type Garage } from "./parking.js";

export const publicGarages=garages.filter(g=>g.kind==="hotel" || g.kind==="apartment");
export const deckId=(id:string)=>"parking/"+id;
export const deckAt=(place:string)=>place.startsWith("parking/")?publicGarages.find(g=>deckId(g.id)===place):undefined;
export const garageName=(g:Garage)=>DISTRICTS[districtIndex(g)]+" · "+(g.kind==="hotel"?"Hotel":"Apartments")+" "+g.x+" / "+g.y;
export const lift={x:1,y:5};
export const ramp={x:13,y:5};
export const bays=Array.from({length:6},(_,i)=>({x:4+i%3*3,y:i<3?2:8}));
export const beside=(i:number)=>({x:bays[i].x-1,y:bays[i].y});
export const near=(a:Point,b:Point)=>Math.abs(a.x-b.x)+Math.abs(a.y-b.y)<=1;
export function deckMap(g:Garage):TileMap {
  const walkable=new Set<string>();
  for(let y=1;y<=9;y++) for(let x=1;x<=12;x++) {
    if(bays.some(b=>b.x===x && Math.abs(b.y-y)<=1)) continue;
    if(x===12 && Math.abs(y-5)<=1 || (x===2 || x===8) && (y===1 || y===9)) continue;
    walkable.add(x+","+y);
  }
  return {id:deckId(g.id),width:15,height:11,spawn:lift,revision:"b1-1",walkable,seats:new Map(),tables:new Map(),exits:[]};
}

// Direct services and cross-street turns use the same braking distances as
// the navigator. An out-and-back trip must be legal in both directions.
export function connections(from:Garage) {
  return publicGarages.filter(to=>{
    const distance=Math.abs(to.x-from.x);
    if(from===to || distance<7) return false;
    return from.road===to.road || BOULEVARDS.some(x=>x>Math.min(from.x,to.x)+10 && x<Math.max(from.x,to.x)-10);
  }).sort((a,b)=>Math.abs(from.x-a.x)+Math.abs(from.y-a.y)-Math.abs(from.x-b.x)-Math.abs(from.y-b.y));
}

export type CarCommand="enter"|"street"|"register"|"board"|"out"|"drive"|"park"|"faster"|"slower"|"brake"|"left"|"right"|"cancel";
export type MotorIntent={kind:"motor";command:CarCommand;target?:string;value?:number};
export type Phase="parked"|"seated"|"exiting"|"street"|"arrived"|"parking";
export type Registration={model:number;garage:string;bay:number};
export type CarView=Registration & {phase:Phase;destination?:string;gear:number;started:number};
export interface GarageView {
  car?:CarView;
  reserved?:number[];
  vehicles: Array<CarView & {owner:string}>;
}
export const manoeuvreMs=3800;
