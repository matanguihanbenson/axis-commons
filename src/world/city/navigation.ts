import type { TrafficVehicle } from "./traffic.js";
import { TOWN_SQUARE_BUILDING_FOOTPRINTS as buildings, townSquareBlocked } from "../townSquareLayout.js";
import { CROSS_TRAFFIC, TRAFFIC_ROADS } from "./cityLayout.js";
import { clearCrossing, type RoadBand } from "./trafficRoutes.js";

export type Sign=1|-1;
export interface Turn {road:RoadBand;direction:Sign}
export interface Journey {
  turns:Turn[];
  at:number;
  label:string;
  reserved?:boolean;
  curve?:number;
  heading?:number;
}
export const insideEdge=1.86;

// All avenues cross every boulevard. Test each possible connector and take
// the shortest legal path that approaches the destination on its curb side.
export function navigate(car:TrafficVehicle,end:RoadBand,at:number,side:Sign,label:string) {
  if(car.journey || car.state==="depot" || !clearCrossing(end,at,car.kind)) return false;
  const turns:Turn[]=[];
  const origin=car.road;
  if(origin===end) {
    if(side!==car.direction || (at-car.x)*side<5) return false;
  } else {
    if(!!origin.vertical===!!end.vertical) {
      const cross=origin.vertical?TRAFFIC_ROADS:CROSS_TRAFFIC;
      let best=Infinity,via:RoadBand|undefined;
      for(const road of cross) {
        const first=(road.centerY-car.x)*car.direction,last=(at-road.centerY)*side;
        if(first>=10 && last>=7 && first+last<best) {
          best=first+last;via=road;
        }
      }
      if (!via) return false;
      turns.push({road:via,direction:end.centerY>origin.centerY?1:-1});
    } else if((end.centerY-car.x)*car.direction<10 || (at-origin.centerY)*side<7) return false;
    turns.push({road:end,direction:side});
  }
  car.journey={turns,at,label};
  car.stop=turns.length?Infinity:at;
  car.served=turns.length>0;
  return true;
}

// Index building addresses by the curb they face. Avoid asking a driver to
// stop at an intersection, on a zebra crossing, or in front of a wall.
const addresses=new Map([...TRAFFIC_ROADS,...CROSS_TRAFFIC].map(road=>{
  const parallel=road.vertical?TRAFFIC_ROADS:CROSS_TRAFFIC;
  const list=buildings.flatMap(b=>{
    const x=b.x+1,y=b.y+1;
    const at=road.vertical?y:x;
    const delta=(road.vertical?x:y)-road.centerY;
    if(Math.abs(delta)>15 || parallel.some(r=>Math.abs(at-r.centerY)<6)) return [];
    const curb=road.centerY+Math.sign(delta)*2;
    if(townSquareBlocked.has(road.vertical?curb+","+at:at+","+curb)) return [];
    const side=(road.vertical?-delta:delta)>0?1 as const:-1 as const;
    return [{at,side,service:b.sprite,label:b.sprite+" · "+road.id.replaceAll("-"," ")}];
  });
  return [road,list] as const;
}));

// Keep a pool on local streets between calls. Other drivers have a destination
// and may be diverted to collect a rider or respond to an incident.
export function sendIdle(fleet:TrafficVehicle[],period:number,districts?:import("./activity.js").Districts) {
  // Include inbound vehicles when assigning an idle driver. Always picking
  // the first suitable address sends whole fleets to the same few blocks.
  const loads=new Map<RoadBand,number>();
  const add=(road:RoadBand)=>loads.set(road,(loads.get(road)??0)+1);
  for(const v of fleet) if(v.state!=="depot") {
    add(v.road);
    for(const t of v.journey?.turns??[]) add(t.road);
  }
  for(const [i,v] of fleet.entries()) {
    if(!v.roaming || v.journey || v.request || !v.served || v.state!=="cruise" ||
        Math.abs(v.x-v.stop)<8) continue;
    if(districts && !districts.corridor(!!v.road.vertical,v.road.centerY)) continue;
    const seed=i*7+v.cycle+period;
    const cross=v.road.vertical?TRAFFIC_ROADS:CROSS_TRAFFIC;
    const ahead=cross.filter(r=>(r.centerY-v.x)*v.direction>=11 && !(v.kind==="bus" && v.road.vertical && r.centerY<72)).sort((a,b)=>(a.centerY-b.centerY)*v.direction);
    for(let i=0;i<ahead.length;i++) {
      const road=ahead[(i+seed%Math.min(3,ahead.length))%ahead.length];
      if((loads.get(road)??0)>=14) continue;
      const stops=addresses.get(road)!.filter(s=>(s.at-v.road.centerY)*s.side>=9 &&
          Math.abs(s.at-v.road.centerY)<78 && clearCrossing(road,s.at,v.kind));
      if(!stops.length) continue;
      const preferred=v.kind==="ambulance"?"clinic":v.kind==="bus"?"apartment":v.kind==="taxi"?"hotel":"office";
      const matches=stops.filter(s=>s.service===preferred);
      const pool=matches.length?matches:stops;
      const stop=pool[seed%pool.length];
      if(navigate(v,road,stop.at,stop.side,stop.label)) {add(road);break;}
    }
  }
}

export function junction(car:TrafficVehicle,turn:Turn) {
  return car.road.vertical?car.road.centerY*1000+turn.road.centerY:turn.road.centerY*1000+car.road.centerY;
}

// The opposing lanes have matching offsets, so both tangencies are the
// same distance from the curb. Give a longer wheelbase a wider path.
export function turnInset(car:TrafficVehicle) {
  return (car.road.edge??insideEdge)+Math.max(.28,(car.length-1.3)*.32);
}
export function bendSpeed(car:TrafficVehicle,turn:Turn,grip:number) {
  const near=car.direction*turn.direction*(car.road.vertical?-1:1)>0;
  const offset=Math.abs(car.road.lastLaneY-car.road.centerY);
  const radius=turnInset(car)+(near?-offset:offset);
  return Math.min(car.cruise,Math.sqrt(radius*(car.kind==="bus"?1.03:1.55)*grip));
}

export function roundCorner(car:TrafficVehicle,dt:number,grip=1) {
  const route=car.journey!,turn=route.turns[0];
  const a=turn.road.centerY-car.direction*turnInset(car);
  const b=car.direction===1?car.road.lastLaneY:car.road.firstLaneY;
  const c=turn.direction===1?turn.road.lastLaneY:turn.road.firstLaneY;
  const d=car.road.centerY+turn.direction*turnInset(car);
  const radius=Math.abs(c-a);
  const speed=bendSpeed(car,turn,grip);
  car.speed=Math.min(speed,car.speed+dt*1.4*grip);
  const u=Math.min(1,(route.curve??0)+dt*car.speed/(radius*Math.PI/2));
  const sin=Math.sin(u*Math.PI/2),cos=Math.cos(u*Math.PI/2);
  car.x=a+(c-a)*sin;
  car.y=b+(d-b)*(1-cos);
  route.curve=u;
  const dx=(c-a)*cos,dy=(d-b)*sin;
  route.heading=car.road.vertical?Math.atan2(dx,dy):Math.atan2(dy,dx);
  if(u<1) return;
  car.road=turn.road;
  car.direction=turn.direction;
  car.x=d;
  car.y=c;
  car.terminal=car.kind==="bus" && car.road.id==="station-avenue";
  route.turns.shift();
  route.reserved=route.curve=route.heading=undefined;
  if(!route.turns.length) {car.stop=route.at;car.served=!Number.isFinite(route.at);}
}
