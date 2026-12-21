import type {Point} from "../../protocol.js";
import {findPath,type TileMap} from "../map.js";
import {avenues,crossings,outer,extent} from "./archipelago.js";
import {CITY_ROADS} from "./cityLayout.js";
import {green,walkSignal,supplyY,bridgeHeight,islandWalker} from "./islandSchedule.js";
import {offsets,perimeter} from "./outerLoop.js";
import type {Sign,Turn} from "./navigation.js";
import {clearCrossing,laneY,profiles,type RoadBand,type Route} from "./trafficRoutes.js";
import {worldPosition,type TrafficVehicle} from "./traffic.js";
import {makePoint,shore} from "./voyage.js";

export type Street={road:RoadBand;direction:Sign;at:number};
export type Curb=Street & {walk:Point[]};
export const reverse=(d:Sign):Sign=>d===1?-1:1;
const bands=new Map<string,RoadBand>();
export function islandRoad(vertical:boolean,center:number,lane:number) {
  const id=[vertical?"vertical":"horizontal",center,lane].join("/");
  let road=bands.get(id);
  if(!road) {
    const offset=offsets[lane]*(vertical?-1:1);
    road={id,vertical,centerY:center,firstLaneY:center-offset,lastLaneY:center+offset,
      edge:5.85,green,walkSignal,crossings,intersections:[perimeter,...avenues,extent-perimeter],
      serviceCrossings:vertical && center===120?[0,1,2,3].map(i=>serviceRoad(i).centerY):undefined};
    bands.set(id,road);
  }
  return road;
}
export function serviceRoad(company:number) {
  const id="service/"+company;
  let road=bands.get(id);
  if(!road) {
    const centerY=supplyY(company)+3.3;
    road={id,centerY,firstLaneY:centerY-.61,lastLaneY:centerY+.61,crossings:[],
      edge:5.85,sidewalk:1.35,green,intersections:[80,120,160]};
    bands.set(id,road);
  }
  return road;
}
export function curb(place:string,p:Point,vertical:boolean,direction:Sign,kind:Route["kind"],map:TileMap) {
  const wide=outer(place);
  const roads=wide?avenues.map(c=>islandRoad(vertical,c,kind==="bus"?2:1)):
    CITY_ROADS.filter(r=>!!r.vertical===vertical && r.id!=="station-avenue" && r.id!=="plaza-avenue");
  const along=vertical?p.y:p.x,across=vertical?p.x:p.y;
  const candidates:Array<Street & {point:Point;distance:number}>=[];
  for(const road of roads) {
    const side=direction*(vertical?-1:1);
    const y=road.centerY+side*(wide?6:2);
    const cross=road.intersections??CITY_ROADS.filter(r=>!!r.vertical!==vertical).map(r=>r.centerY);
    for(let at=wide?19:6;at<shore(place)-(wide?19:6);at++) {
      if(!clearCrossing(road,at,kind)||cross.some(c=>Math.abs(c-at)<(wide?9:5))) continue;
      const point=makePoint(vertical,at,y);
      if(!map.walkable.has(point.x+","+point.y)) continue;
      candidates.push({road,direction,at,point,distance:Math.abs(at-along)+Math.abs(y-across)});
    }
  }
  for(const c of candidates.sort((a,b)=>a.distance-b.distance)) {
    const walk=findPath(map,p,c.point,new Set());
    if(walk) return {road:c.road,direction,at:c.at,walk:[p,...walk]};
  }
}
export function driver(id:string,kind:Route["kind"],place:string,start:Street,model=0):TrafficVehicle {
  const {road,direction,at:x}=start;
  const profile=profiles[kind];
  const v:TrafficVehicle={id,kind,road,direction,x,y:0,model,clock:-1,cycle:model,
    speed:0,cruise:profile.cruise,length:profile.length,serviceTime:0,width:shore(place),
    served:true,stop:Infinity,state:"depart",terminal:false,managed:true};
  v.y=laneY(v,x);
  return v;
}
export function routeDriver(v:TrafficVehicle,turns:Turn[]=[],at=Infinity,label="Transit") {
  v.stop=turns.length?Infinity:at;
  v.served=!Number.isFinite(v.stop);
  v.journey=turns.length?{turns,at,label}:undefined;
  v.state="depart";v.serviceTime=0;
}
export const heading=(v:TrafficVehicle)=>v.journey?.heading??(v.road.vertical?v.direction*Math.PI/2:v.direction>0?0:Math.PI);

// A merge reserves the space behind the incoming vehicle as well as the
// gap ahead. The driver waiting inside never participates in the queue.
export function clearToJoin(v:TrafficVehicle,fleet:TrafficVehicle[],people:readonly Point[],both=false) {
  const p=worldPosition(v);
  if(people.some(q=>Math.abs(q.x-p.x)<(v.road.vertical?1:v.length/2+1) &&
    Math.abs(q.y-p.y)<(v.road.vertical?v.length/2+1:1))) return false;
  return !fleet.some(w=>{
    if(w===v || w.state==="depot") return false;
    if(w.road===v.road && (both || w.direction===v.direction)) {
      const closing=(v.x-w.x)*w.direction>=0?w.speed*.8:0;
      // A stopped queue already has the normal .58 tile bumper gap.
      // Requiring a moving driver's margin here can trap a truck forever.
      const margin=w.speed<.02?.56:1.1;
      return Math.abs(w.x-v.x)<(v.length+w.length)/2+margin+closing;
    }
    const turn=w.journey?.turns[0];
    return w.journey?.reserved && turn?.road===v.road && Math.abs(v.x-w.road.centerY)<(v.road.edge??2)+v.length+2;
  });
}

export function islandWalkers(seconds:number) {
  const pedestrians:Point[]=[];
  for(let i=0;i<110;i++) {
    const p=islandWalker(i,seconds);
    if(bridgeHeight(p)>0) continue;
    pedestrians.push(p);
  }
  return pedestrians;
}
