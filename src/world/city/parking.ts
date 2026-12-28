import { createTownSquareMap, findPath, type TileMap } from "../map.js";
import { TOWN_SQUARE_BUILDING_FOOTPRINTS as buildings, TOWN_SQUARE_WIDTH, townSquareBlocked, BOULEVARDS } from "../townSquareLayout.js";
import { CITY_ROADS, TRAFFIC_ROADS } from "./cityLayout.js";
import { clearCrossing, laneY, profiles, type RoadBand } from "./trafficRoutes.js";
import { createTraffic, type TrafficVehicle } from "./traffic.js";
import { navigate, type Sign } from "./navigation.js";
import type { Citizen } from "./residents.js";
import type { ActorPose } from "./frame.js";

export interface Garage {
  id:string; x:number; y:number; road:RoadBand;
  kind:string; door:{x:number;y:number};
}
export interface Berth {
  home:Garage; away:Garage; destination:Garage; here:Garage;
  homeBay?:number;inside?:boolean;
  driver?:Citizen; parkedFor?:number; retry?:number; wait:number; motion?:"in"|"out"; depth:number;
}
const open=(x:number,y:number)=>!townSquareBlocked.has(x+","+y);
export const hospitals=buildings.filter(b=>b.sprite==="hospital");
export const bays=hospitals.flatMap(b=>TRAFFIC_ROADS.filter(r=>Math.abs(r.centerY-b.y-1)===5).map(road=>{
  const x=b.x<20?b.x+2:b.x-2,y=road.centerY+2*Math.sign(b.y-road.centerY);
  return {id:b.id+"-"+road.id,x,y,road,kind:"hospital",door:{x,y}};
}));

// The entrance must have an uninterrupted apron and a legal curb cut.
// Buildings without one share a nearby underground entrance.
const used:Garage[]=[];
for(const b of buildings) {
  if(!["apartment","hotel","house"].includes(b.sprite)) continue;
  const door={x:b.x+1,y:b.y+3};
  if(!open(door.x,door.y)) continue;
  const plazaBay=({"hotel-11-39":9,"hotel-44-49":42,"house-32-49":32} as Record<string,number>)[b.id];
  if(plazaBay) {
    used.push({id:b.id,x:plazaBay,y:b.y<45?43:47,road:TRAFFIC_ROADS.find(r=>r.centerY===45)!,kind:b.sprite,door});
    continue;
  }
  const near=TRAFFIC_ROADS.filter(r=>Math.abs(r.centerY-b.y-1)<=10)
    .sort((u,v)=>Math.abs(u.centerY-b.y-1)-Math.abs(v.centerY-b.y-1));
  for (const road of near) {
    const side=Math.sign(b.y+1-road.centerY);
    const y=road.centerY+side*2;
    const x=[1,2,0,3,-1,4,-2].map(i=>b.x+i).find(x=>
      x>=6 && x<=353 && clearCrossing(road,x,"private") && open(x,y) &&
      BOULEVARDS.every(c=>Math.abs(c-x)>5) &&
      ![...used,...bays].some(p=>p.road===road && Math.abs(p.x-x)<5) &&
      ![15,38,39,46,58].some(p=>road.centerY===45 && Math.abs(p-x)<4) &&
      !(road.centerY===27 && x>=26 && x<=46) &&
      Array.from({length:Math.abs(b.y+1-y)-1},(_,i)=>y+(i+1)*side).every(j=>open(x,j)));
    if (x===undefined) continue;
    used.push({id:b.id,x,y,road,kind:b.sprite,door});
    break;
  }
}
export const garages=[...used,...bays];
export const models=["Hatchback","Sedan","Estate","Crossover","Coupe","Minivan","Pickup","Compact"];
export function parked(home:Garage,away:Garage,n:number):TrafficVehicle {
  const kind=home.kind==="hospital"?"ambulance":"private";
  const {length,cruise}=profiles[kind];
  return {id:kind+"/"+home.id+"/"+n,kind,road:home.road,x:home.x,y:home.y,direction:1,
    length,cruise:cruise*(.86+(n*13%31)/100),cycle:n,model:n%40,
    width:TOWN_SQUARE_WIDTH,stop:Infinity,served:true,terminal:false,state:"depot",
    serviceTime:0,speed:0,clock:-1,berth:{home,away,here:home,destination:away,wait:(n*17%61)*.56,depth:1}};
}
// Keep the original commuter population when a corridor takes a building.
// Use a third bay at apartment decks with legal return trips. Leave private
// driveways single-car and the other three deck bays available to players.
const residentDrivers=256;
const extraHomes:{home:Garage;away:Garage}[]=[];
const garageRoutes=used.flatMap((home,i)=>{
  if(home.kind==="hotel") return [];
  const candidates=used.filter(g=>{
    const dx=Math.abs(g.x-home.x);
    if(g.kind==="house" || dx<14 || dx>=99) return false;
    if(g.road===home.road) return true;
    // A usable connector must leave braking space for the return trip too.
    if(Math.abs(g.road.centerY-home.road.centerY)>39) return false;
    return BOULEVARDS.some(x=>x>=Math.min(g.x,home.x)+11 && x<=Math.max(g.x,home.x)-11);
  });
  const hotels=candidates.filter(g=>g.kind==="hotel");
  const nearby=hotels.length?hotels:candidates;
  const curb=nearby.filter(g=>(g.y-g.road.centerY)*(g.x-home.x)>0 && (home.y-home.road.centerY)*(home.x-g.x)>0);
  const pool=curb.length?curb:nearby;
  const spaces=home.kind==="house"?1:2;
  if(spaces===2 && pool.length) extraHomes.push({home,away:pool[(i+2)%pool.length]});
  return pool.length?Array.from({length:spaces},(_,j)=>({home,away:pool[(i+j)%pool.length]})):[];
});

const displaced=Math.max(0,residentDrivers-garageRoutes.length);
for(let i=0;i<Math.min(displaced,extraHomes.length);i++)
  garageRoutes.push(extraHomes[Math.floor(i*extraHomes.length/displaced)]);

export function cityFleet() {
  const fleet=createTraffic(CITY_ROADS,TOWN_SQUARE_WIDTH);
  for (const [i,{home,away}] of garageRoutes.entries()) fleet.push(parked(home,away,i));
  for (const bay of bays) fleet.push(parked(bay,bays.find(b=>b.road===bay.road && b!==bay)!,fleet.length));
  return fleet;
}

export function owners(fleet:TrafficVehicle[]) {
  const list:Citizen[]=[];
  for(const car of fleet) {
    if(car.kind!=="private") continue;
    const b=car.berth!;
    const home={...b.home.door,activity:"home"},work={...b.away.door,activity:"at work"};
    const driver:Citizen={id:"driver/"+car.cycle,sprite:car.cycle%8?"citizen":"elder",home,work,
      ...home,unit:car.cycle+501,goal:work,profession:"local",direction:{x:1,y:0},speed:1.2,
      busy:true,fatigue:0,caution:0,breakTime:0,path:[],cashBag:false};
    b.driver=driver;
    list.push(driver);
  }
  return list;
}

function safe(car:TrafficVehicle,all:TrafficVehicle[],at:Garage,entering=false) {
  // A right turn into a driveway never crosses the opposing lane. Holding
  // for its queue would also hold the ambulance waiting to turn behind us.
  const crosses=(at.y-at.road.centerY)*car.direction<0;
  return !all.some(v=>{
    if(v===car || v.state==="depot" || v.road!==at.road) return false;
    if(entering && (v.direction===car.direction || !crosses)) return false;
    const closing=Math.max(0,v.speed*Math.sign(at.x-v.x)*v.direction);
    // Once the rear axle has passed the driveway a stationary vehicle
    // does not occupy the swept path of the car turning in behind it.
    const beyond=(v.x-at.x)*v.direction>0;
    const margin=entering?(beyond?-.42:.12):1.2;
    return Math.abs(v.x-at.x)<(car.length+v.length)/2+margin+closing*1.9;
  });
}
export function leave(car:TrafficVehicle,destination:Garage,direction:Sign,all:TrafficVehicle[],label:string) {
  const b=car.berth!;
  car.direction=direction;
  if(!safe(car,all,b.here)) return false;
  car.state="depart";
  car.stop=Infinity;
  car.served=true;
  if(!navigate(car,destination.road,destination.x,direction,label)) {
    car.state="depot";
    return false;
  }
  b.motion="out";
  b.destination=destination;
  if (b.driver) {
    b.driver.activity="driving";
    b.driver.goal=destination===b.home?b.driver.home:b.driver.work;
  }
  return true;
}

// The hospital crew waits inside its bay until dispatch has a patient.
// A second avenue can be served between the two connecting boulevards.
export function launchAmbulance(fleet:TrafficVehicle[],road:RoadBand,x:number,side:Sign,id:string) {
  for(const v of fleet.filter(v=>v.kind==="ambulance").sort((a,b)=>Number(b.road===road)-Number(a.road===road))) {
    if(v.state!=="depot" || v.request) continue;
    const b=v.berth!;
    if((x-b.here.x)*side<5 || (v.road!==road && (x<32 || x>40))) continue;
    const end=bays.find(p=>p.road===v.road && p!==b.here)!;
    if(!leave(v,{...end,road,x},side,fleet,"Emergency pickup")) continue;
    b.destination=end;
    v.request=id;
    return v;
  }
}
export function admit(car:TrafficVehicle) {
  const b=car.berth!;
  car.x=b.destination.x;
  b.motion="in";
  b.depth=0;
  car.speed=0;
  car.request=undefined;
  car.journey=undefined;
}

const rampSeconds=2.1;
const mergeLength=.85;
export function parkStep(fleet:TrafficVehicle[],dt:number,now:number,districts?:import("./activity.js").Districts) {
  for (const v of fleet) {
    const b=v.berth;
    if(!b) continue;
    if(districts && v.state==="depot" && !v.owner && !b.motion && !districts.contains(b.here)) continue;
    if(b.motion) {
      const entering=b.motion==="in";
      const at=entering?b.destination:b.here;
      b.depth=Math.min(1,Math.max(0,b.depth+(entering?1:-1)*dt/rampSeconds));
      const lane=laneY(v,v.x);
      v.y=lane+(at.y-lane)*b.depth*b.depth*(3-2*b.depth);
      v.clock=now;
      if(entering && b.depth===1) {
        b.here=at;
        v.state="depot";
        b.wait=100+(v.cycle*23)%170;
        b.parkedFor=0;
        if(b.driver) {
          Object.assign(b.driver,at.door,{activity:at===b.home?"home":"at work"});
        }
      } else if(entering || b.depth>0) continue;
      if(!entering) v.speed=2*mergeLength/rampSeconds;
      b.motion=undefined;
    }
    if (!b.driver && !v.owner) continue;
    if(v.state==="service") {
      if(v.serviceTime>=.4 && safe(v,fleet,b.destination,true)) admit(v);
      else v.serviceTime=Math.min(.5,v.serviceTime);
    }
    if(v.state!=="depot" || v.owner) continue;
    v.clock=now;
    if(b.parkedFor!==undefined) b.parkedFor+=dt;
    b.wait=Math.max(0,b.wait-dt);
    b.retry=Math.max(0,(b.retry??0)-dt);
    if(b.inside || b.wait || b.retry) continue;
    const to=b.here===b.home?b.away:b.home;
    if(!leave(v,to,to.x>v.x?1:-1,fleet,to===b.home?"Home":to.kind+" parking")) b.retry=.65;
  }
}

// Reuse the pedestrian route in reverse after parking. Waiting for a break
// in traffic must not send the driver back along the pavement each retry.
const approaches=new Map<Garage,{x:number;y:number}[]>();
let footpaths:TileMap|undefined;
function apron(garage:Garage) {
  let path=approaches.get(garage);
  if(!path) {
    const steps=findPath(footpaths??=createTownSquareMap(),garage.door,garage,new Set(["32,34"]));
    path=steps?[garage.door,...steps]:[];
    approaches.set(garage,path);
  }
  return path;
}
export function driverPose(v:TrafficVehicle):ActorPose[] {
  const b=v.berth;
  if(!b?.driver || v.state!=="depot" || b.homeBay!==undefined && b.here===b.home) return [];
  const path=apron(b.here);
  if(!path.length) return [];
  const count=path.length-1;
  const elapsed=b.parkedFor??Infinity;
  const returning=elapsed<b.wait;
  const seconds=returning?elapsed:b.wait;
  const distance=seconds*Math.max(1.28,count/5);
  if(distance>count || !returning && seconds===0) return [];
  const step=Math.min(count,Math.floor(distance));
  const from=path[count-step],to=path[Math.max(0,count-step-1)];
  const t=distance-step,sign=returning?1:-1;
  const dx=to.x-from.x,dy=to.y-from.y;
  const {id,sprite,unit,home}=b.driver;
  return [{id,sprite,x:from.x+dx*t,y:from.y+dy*t,dy:(dx+dy)*sign,facing:(dx-dy)*sign,
    phase:returning?seconds:Math.max(0,6-seconds),action:seconds?"walk":"wait",
    home:[home.x,home.y,b.home.kind==="house"?0:unit],
    label:returning?undefined:"To my "+models[v.model!%models.length].toLowerCase()}];
}

// Follow a quarter bend between the recessed door and the traffic lane.
// The vehicle retains its lane reservation until the tail is inside.
export function rampPose(v:TrafficVehicle) {
  const b=v.berth;
  if(!b?.motion) return;
  const toRoad=b.motion==="out",gate=toRoad?b.here:b.destination;
  const t=b.depth;
  const y=laneY(v,v.x);
  const offset=gate.y+Math.sign(gate.y-gate.road.centerY)*.95-y;
  const dx=(toRoad?-1:1)*v.direction*mergeLength;
  return {x:gate.x+dx*(2*t-t*t),y:y+offset*t*t,
    heading:Math.atan2((toRoad?-1:1)*offset*t,v.direction*mergeLength*(1-t))};
}
