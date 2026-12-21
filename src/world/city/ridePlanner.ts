import type {Point} from "../../protocol.js";
import {findPath,manhattan,type TileMap} from "../map.js";
import {districtIndex,DISTRICTS,TOWN_SQUARE_CAFE_DOOR,COAST_START,TOWN_SQUARE_WIDTH,townSquareBlocked} from "../townSquareLayout.js";
import {CITY_ROADS,CROSS_TRAFFIC,TRAFFIC_ROADS} from "./cityLayout.js";
import type {Journey,Sign,Turn} from "./navigation.js";
import {garages} from "./parking.js";
import type {TrafficVehicle} from "./traffic.js";
import {clearCrossing,type RoadBand} from "./trafficRoutes.js";
import type {Line} from "./transit.js";

export type StreetMode="taxi"|"bus";
type Curb=Turn & {at:number;point:Point};
export type RidePlan={pickup:Curb;drop:Curb;trip:Journey;target:Point;readyAt:number};
const key=(p:Point)=>p.x+","+p.y;
const crosses=(road:RoadBand)=>road.vertical?TRAFFIC_ROADS:CROSS_TRAFFIC;
const points: Curb[]=[];
for(const road of CITY_ROADS) {
  const cross=crosses(road);
  for(let at=5;at<(road.vertical?COAST_START:TOWN_SQUARE_WIDTH)-5;at++) {
    if(cross.some(r=>Math.abs(r.centerY-at)<5) || !clearCrossing(road,at,"taxi")) continue;
    for(const direction of [1,-1] as const) {
      const y=road.centerY+direction*(road.vertical?-2:2);
      const point=road.vertical?{x:y,y:at}:{x:at,y};
      if(townSquareBlocked.has(key(point)) || garages.some(g=>g.road===road && Math.abs(g.x-at)<3)) continue;
      // The recessed terminal has its own service curve and fixed platform.
      if(road.id==="station-avenue" && direction<0 && at>=31 && at<=41) continue;
      points.push({road,direction,at,point});
    }
  }
}

type Start={road:RoadBand;direction:Sign;at:number;car?:TrafficVehicle};
type State=Start & {distance:number;turns:Turn[]};

// Search directed approaches, not just junctions. A car can only turn at
// a junction in front of it and must arrive on the passenger's curb side.
function approachRoute(starts:Start[],ends:{curb:Curb;steps:number}[],label:string,connectors=crosses) {
  const queue:State[]=[],best=new Map<number,number>();
  const add=(s:State)=>{
    const k=(s.road.vertical?1:-1)*(s.road.centerY*10000+(s.direction+1)*1000+s.at);
    if((best.get(k)??Infinity)<=s.distance) return;
    best.set(k,s.distance);
    let l=0,r=queue.length;
    while(l<r){const m=(l+r)>>1;if(queue[m].distance>s.distance) l=m+1;else r=m;}
    queue.splice(l,0,s);
  };
  let answer:{car?:TrafficVehicle;route:Journey;distance:number;drop:Curb}|undefined;
  for(const start of starts) add({...start,distance:0,turns:[]});
  while(queue.length) {
    const s=queue.pop()!;
    if(answer && s.distance>=answer.distance) break;
    const {road,direction,at,turns}=s;
    const minimum=turns.length?5:s.car?Math.max(2,s.car.speed*s.car.speed/2.2+1):5;
    for(const {curb:end,steps} of ends) {
      if(road!==end.road || direction!==end.direction) continue;
      const left=(end.at-at)*direction,distance=s.distance+left+steps*15;
      if(left>=minimum && (!answer || distance<answer.distance)) {
        answer={car:s.car,route:{turns,at:end.at,label},distance,drop:end};
      }
    }
    for(const next of connectors(road)) {
      const leg=(next.centerY-at)*direction;
      // Divided roads have a wider turn box and an upstream zebra.
      const inset=road.edge?14:turns.length?8:7;
      if(leg<inset || answer && s.distance+leg>=answer.distance) continue;
      for(const sign of [1,-1] as const) {
        const turn={road:next,direction:sign};
        add({...turn,car:s.car,at:road.centerY,distance:s.distance+leg+6,turns:[...turns,turn]});
      }
    }
  }
  return answer;
}

export function driverFor(fleet:TrafficVehicle[],mode:StreetMode,curb:Curb,connectors=crosses) {
  const starts:Start[]=[];
  for(const car of fleet) {
    if(car.kind!==mode || car.request || car.journey?.reserved || car.state==="depot") continue;
    if(car.road===curb.road && car.direction===curb.direction && !car.served && car.stop===curb.at)
      return {car,distance:0,route:{turns:[],at:curb.at,label:"Pickup"}};
    if(car.state==="service" || !car.served && !car.journey) continue;
    starts.push({car,road:car.road,at:car.x,direction:car.direction});
  }
  return approachRoute(starts,[{curb,steps:0}],"Pickup",connectors);
}

export function followRoute(car:TrafficVehicle,plan:Journey) {
  car.journey={...plan,turns:[...plan.turns]};
  car.served=!!plan.turns.length;
  car.stop=car.served?Infinity:plan.at;
  if(car.state==="service") car.serviceTime=0;
}

function nearby(map:TileMap,p:Point,mode:StreetMode,blocked:Set<string>) {
  const sorted=points.filter(c=>Math.abs(c.point.x-p.x)<=32 && Math.abs(c.point.y-p.y)<=32 &&
    clearCrossing(c.road,c.at,mode) && !blocked.has(key(c.point)))
    .sort((a,b)=>manhattan(p,a.point)-manhattan(p,b.point));
  const found:{curb:Curb;steps:number}[]=[];
  for(const curb of sorted.slice(0,24)) {
    const path=findPath(map,p,curb.point,blocked);
    if(path) found.push({curb,steps:path.length});
    if(found.length>=10) break;
  }
  return found.sort((a,b)=>a.steps-b.steps).slice(0,8);
}

export function phoneLine(map:TileMap,at:Point,target:Point,mode:StreetMode,occupied:Set<string>,fleet:TrafficVehicle[]):Line|undefined {
  if(!Number.isInteger(target.x) || !Number.isInteger(target.y) || !map.walkable.has(key(target)) || manhattan(at,target)<6) return;
  const to=nearby(map,target,mode,new Set());
  const blocked=new Set([...occupied,key(TOWN_SQUARE_CAFE_DOOR)]);
  const from=nearby(map,at,mode,blocked);
  const name=target.y>=COAST_START?"Pearl Beach":DISTRICTS[districtIndex(target)];
  let best=Infinity,result:Line|undefined;
  for(const {curb:pickup,steps} of from) {
    // A tiny reduction in driving time should never mean a long walk.
    const lower=steps*58+manhattan(pickup.point,target)-4;
    if(lower>=best) continue;
    const approach=driverFor(fleet,mode,pickup);
    if(!approach || lower+approach.distance*.6>=best) continue;
    const ends=to.filter(({curb})=>manhattan(pickup.point,curb.point)>=5);
    if(!ends.length) continue;
    const drive=approachRoute([pickup],ends,name);
    if(!drive) continue;
    const cost=steps*58+approach.distance*.6+drive.distance;
    if(cost>=best) continue;
    best=cost;
    const drop=drive.drop;
    const id=mode+"/"+key(pickup.point)+"/"+key(drop.point);
    result={mode,id,from:{...pickup.point,id:"here",name:"Your curb"},to:{...drop.point,id:"there",name},
      pickupSide:pickup.direction,dropSide:drop.direction,
      hail:{pickup,drop,target,trip:drive.route,readyAt:0}};
  }
  return result;
}
