import {driverFor,followRoute} from "./ridePlanner.js";
import { admit, launchAmbulance } from "./parking.js";
import { navigate } from "./navigation.js";
import { worldPosition } from "./traffic.js";
import type { TrafficVehicle } from "./traffic.js";
import { clearCrossing, profiles, type VehicleKind } from "./trafficRoutes.js";
import { purpose, type ActorPose, type CallView, type Stage } from "./frame.js";
import { curbOf, type Line } from "./transit.js";
import { BOULEVARDS } from "../townSquareLayout.js";
import { TRAFFIC_ROADS } from "./cityLayout.js";

export interface Job {
  id:string;
  kind:VehicleKind;
  road:string;
  side:1|-1;
  at:number;
  curb:number;
  destination:number;
  destinationY?:number;
  reason:string;
  rider:string;
  sprite:string;
  player:boolean;
  line?:Line;
  stage:Stage;
  elapsed:number;
  car?:TrafficVehicle;
}

export function pickup(id:string,line:Line,rider:string,sprite:string,player:boolean,reason:string):Job {
  if (line.mode==="train") throw new Error("Rail service uses the station timetable.");
  const curb=curbOf(line.from);
  const side=line.pickupSide??(line.to.x>line.from.x?1:-1);
  const road=line.hail?.pickup.road??TRAFFIC_ROADS.find(r=>r.centerY===curb-side*2 || (line.from.id==="terminal" && r.centerY===27))!;
  return {id,kind:line.mode,road:road.id,side,at:line.from.x,curb,destination:line.to.x,
    destinationY:line.hail?line.to.y:undefined,rider,sprite,player,line,reason,stage:"waiting",elapsed:0};
}

export function report(job:Job) {
  if (job.stage!=="incident") return false;
  job.stage="waiting";
  job.elapsed=0;
  return true;
}

export function view(job:Job):CallView {
  const {id,kind,road,at,curb,destination,reason,stage,car}=job;
  const riding = car && (stage==="leaving" || stage==="unloading")?worldPosition(car):undefined;
  return {id,kind,road,at,curb,destination,destinationY:job.destinationY,reason,stage,vehicle:car?.id,
    x:riding?riding.x:at,y:riding?riding.y:curb};
}

function assign(call:Job, fleet:TrafficVehicle[]) {
  if(call.line?.hail && call.kind!=="police" && call.kind!=="ambulance") {
    const driver=driverFor(fleet,call.kind,call.line.hail.pickup);
    if(!driver?.car) return;
    followRoute(driver.car,driver.route);
    driver.car.request=call.id;
    call.car=driver.car;
    call.stage="responding";
    call.elapsed=0;
    return;
  }
  const road=TRAFFIC_ROADS.find(r=>r.id===call.road)!;
  const stop=call.line ? call.at : [0,-1,1,-2,2,-3,3].map(dx=>call.at+dx).find(x=>
    x>=3 && BOULEVARDS.every(s=>Math.abs(x-s)>=4) && clearCrossing(road,x,call.kind));
  if (stop===undefined) return;
  if(call.kind==="ambulance") {
    const car=launchAmbulance(fleet,road,stop,call.side,call.id) ??
      launchAmbulance(fleet,road,stop,call.side===1?-1:1,call.id);
    if(!car) return;
    call.car=car;
    const bay=car.berth!.destination;
    call.destination=bay.x;
    call.destinationY=bay.y;
    call.stage="responding";
    call.elapsed=0;
    return;
  }
  const distance = (v:TrafficVehicle) => (stop-v.x)*call.side;
  let car:TrafficVehicle|undefined = fleet.filter(v=>v.kind===call.kind && v.direction===call.side && v.road.id===call.road &&
    v.state!=="depot" && !v.journey?.reserved && !v.request && (v.stop===stop && !v.served ||
      v.served && Math.abs(v.x-v.stop)>7 && distance(v)>v.speed*v.speed/(3*profiles[v.kind].acceleration)+1))
    .sort((a,b)=>distance(a)-distance(b))[0];
  // Compare the nearest direct approach with drivers that can turn in
  // from a boulevard. A driver committed to a junction must clear it first.
  let best=car?distance(car):Infinity;
  let via:TrafficVehicle|undefined;
  if (best>26 && (car || call.elapsed>.5 || !call.line)) for(const v of fleet) {
    if (!v.road.vertical || v.request || v.kind!==call.kind || !v.served || v.journey?.reserved ||
        v.state==="depot" || v.state==="service") continue;
    const before=(road.centerY-v.x)*v.direction,after=(stop-v.road.centerY)*call.side;
    const cost=before+after+8;
    if(before>=10 && after>=7 && cost<best) {best=cost;via=v;}
  }
  if(via) {
    const original=via.journey;
    via.journey=undefined;
    if(navigate(via,road,stop,call.side,call.reason)) car=via;
    else via.journey=original;
  }
  if (!car) return;
  if(car.road===road) car.journey=undefined;
  car.request=call.id;
  if (car.state==="service") car.serviceTime=0;
  if(!car.journey) {
    car.stop=stop;
    car.served=false;
  }
  call.car=car;
  call.stage="responding";
  call.elapsed=0;
}


export function cancelJob(job:Job) {
  if (job.car) {
    job.car.request=undefined;
    if (job.car.state!=="service") {
      job.car.served=true;
      if(job.line?.hail && !job.car.journey?.reserved) {
        job.car.journey=undefined;
        job.car.stop=Infinity;
      }
    }
  }
  job.stage="complete";
}

export function stepJob(job:Job, fleet:TrafficVehicle[],dt:number,now=0) {
  job.elapsed+=dt;
  const car=job.car;
  const transition=(stage:Stage)=>{job.stage=stage;job.elapsed=0;};
  switch(job.stage) {
    case "incident":
      if (job.elapsed>=5) report(job);
      break;
    case "waiting":
      assign(job,fleet);
      break;
    case "responding":
      if (car?.state==="service") {
        if(job.line?.hail && now<job.line.hail.readyAt) car.serviceTime=0;
        else transition("helping");
      }
      break;
    case "helping":
      if (!car || car.state==="service") break;
      if (job.kind==="police") return transition("complete");
      car.request=job.id;
      if(job.kind==="ambulance") {
        const ward=car.berth!.destination;
        navigate(car,ward.road,ward.x,car.direction,"Emergency department");
      } else if(job.line?.hail) {
        followRoute(car,job.line.hail.trip);
      } else if(job.line?.dropSide) {
        const {to,dropSide}=job.line;
        const target=TRAFFIC_ROADS.find(r=>r.centerY===to.y-dropSide*2)!;
        if(!navigate(car,target,to.x,dropSide,to.name)) throw Error("Unreachable curb "+job.line.id);
      }
      transition("leaving");
      break;
    case "leaving":
      if(job.kind==="ambulance" || job.line?.dropSide) {
        if(car?.state==="service") transition("unloading");
        break;
      }
      // Leave the terminal on its original curve before steering to the second stop.
      if (!car || Math.abs(car.x-job.at)<7) break;
      if (car.stop!==job.destination) {
        car.stop=job.destination;
        car.served=false;
      }
      if (car.state==="service") transition("unloading");
      break;
    case "unloading":
      if (car && car.state!=="service") {
        if(job.kind==="ambulance") admit(car);
        transition("complete");
      }
      break;
  }
}

const clamp = (t:number) => Math.min(1,Math.max(0,t));

export function streetActors(call:Job): ActorPose[] {
  const {kind,stage,elapsed,at,curb,car,side,rider:resident,sprite} = call;
  if(call.line?.hail) {
    // Players are drawn by the shared avatar layer. Only the driver exits.
    if(!car || stage!=="helping" || !car.road || kind==="police" || kind==="ambulance") return [];
    const t=clamp(car.serviceTime/profiles[kind].dwell);
    const u=Math.min(clamp(t/.24),clamp((1-t)/.32));
    const p=worldPosition(car),v=Number(!!car.road.vertical);
    return [{id:car.id+"/staff",sprite:kind+"-driver",phase:car.serviceTime,action:u<1?"walk":"open",
      x:p.x+(at-p.x)*u-side*(1-v)*.72,y:p.y+(curb-p.y)*u-side*v*.72,
      facing:side*(t>.68?1:-1),opacity:Math.min(1,t*9,(1-t)*9)}];
  }
  const notes=purpose[kind];
  if (stage==="complete") return [];
  if (stage==="unloading") {
    const vehicle=call.car;
    const t=vehicle ? clamp(vehicle.serviceTime/profiles[kind].dwell) : 1;
    const progress=clamp((t-.1)/.52);
    const end=call.destination;
    const sidewalk=call.destinationY??call.line?.to.y??(curb===23?25:curb);
    const aid=kind==="ambulance";
    const door=end+side*(aid?-1.3:kind==="bus"?1.15:0);
    const x=door+(end-door)*progress+(vehicle||aid?0:side*elapsed);
    const y=sidewalk+((vehicle?.y??sidewalk)+side*.39-sidewalk)*(1-progress);
    const opacity=vehicle?clamp(progress*5):clamp(3-elapsed);
    const poses:ActorPose[]=[{id:resident,sprite,x,y,phase:elapsed,opacity,facing:side,
      action:aid?"ride":vehicle && progress===1?"wait":"walk",label:aid?"Hospital arrival":"Arrived"}];
    if (aid && vehicle) {
      const approach = Math.min(progress,clamp((1-t)/.38));
      poses.push({id:vehicle.id+"/staff",sprite:"medic",phase:elapsed,action:t<.62?"push":"walk",
        x:door+(end-door-side*.61)*approach,y:vehicle.y+(sidewalk-vehicle.y)*approach,
        facing:side,opacity:Math.min(1,t*10,(1-t)*10)});
    }
    return call.player ? poses.filter(p=>p.id!==resident) : poses;
  }
  const x=at;
  const active = stage==="helping" && !!car;
  const t = active ? clamp(car.serviceTime/profiles[kind].dwell) : 0;
  const door = (active?car.x:at) + side*(kind==="ambulance"?-1.3:kind==="bus"?1.15:0);
  const edge = car ? car.y+side*.39 : curb;
  const boarding = kind==="police" ? 0 : clamp((t-(kind==="ambulance" ? .58 : .28))/.38);
  const citizen:ActorPose = {
    id:resident, sprite,
    phase:elapsed, action:boarding>0?"walk":kind==="taxi"?"hail":"wait",
    x:x+(door-x)*boarding, y:curb+(edge-curb)*boarding, facing:side,
    dy:boarding?edge-curb:undefined,
    opacity:1-clamp((boarding-.78)*5),
    label:stage==="incident"||stage==="waiting"?notes[1]:stage==="responding"?notes[2]:
      active && t<.7?notes[3]:undefined
  };
  if (kind==="ambulance") citizen.action=boarding>0?"ride":"injured";
  const actors:ActorPose[] = [];
  if (!call.player && stage!=="leaving") actors.push(citizen);
  if (active) {
    const aid = kind==="ambulance";
    const approach = Math.min(clamp(t/.24),clamp((1-t)/.32));
    const crew = {ambulance:"medic",police:"police",taxi:"taxi-driver",bus:"bus-driver"}[kind];
    actors.push({id:car.id+"/staff",sprite:crew,phase:car.serviceTime,
      action:t<.24||t>.68 ? aid && t>.68?"push":"walk":aid?"tend":kind==="police"?"signal":"open",
      x:door + (at-door-side*.61)*approach,y:edge+(curb-edge)*approach,
      facing:side*(t>.68?1:-1), dy:side*(t>.68?-1:1), opacity:Math.min(1,t*9,(1-t)*9)});
  }
  return actors;
}
