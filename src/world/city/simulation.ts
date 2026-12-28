import {enterPassage} from "./islandLinks.js";
import type {Activity} from "./activity.js";
import type {RoadNetwork} from "./roadNetwork.js";
import {Households} from "./households.js";
import {Residences} from "./residences.js";
import {PlayerCars} from "./playerCars.js";
import { rampPose, cityFleet, driverPose, owners, parkStep } from "./parking.js";
import { climateAt } from "./climate.js";
import { sendIdle } from "./navigation.js";
import { HallVisits } from "./station.js";
import type { Point } from "../../protocol.js";
import { CITY_ROADS } from "./cityLayout.js";
import { stepTraffic, worldPosition } from "./traffic.js";
import { cancelJob, pickup, report, stepJob, streetActors, view, type Job } from "./dispatch.js";
import { encounter, population, pose, pursue, react, resume, walkCitizen, type Citizen } from "./residents.js";
import { profiles } from "./trafficRoutes.js";
import { PLATFORM_MS, doorFraction, departure, trainAt, trains, railSign, type Line } from "./transit.js";
import type { ActorPose, CityFrame } from "./frame.js";

const nearRoad=(vertical:boolean)=>new Set(CITY_ROADS.filter(r=>!!r.vertical===vertical)
  .flatMap(r=>[-2,-1,0,1,2].map(offset=>r.centerY+offset)));
const roadX=nearRoad(true),roadY=nearRoad(false);

function vehiclePath(booking:Booking) {
  const car=booking.job?.car;
  if(!car) return;
  let road=car.road;
  const points:Point[]=[];
  for(const next of car.journey?.turns??[]) {
    const x=next.road.centerY,y=road.centerY;
    points.push(road.vertical?{x:y,y:x}:{x,y});
    road=next.road;
  }
  const {x,y}=booking.vehicle?booking.line.to:booking.line.from;
  points.push({x,y});
  return points;
}

interface Booking {
  id:string;
  npc?:Citizen;
  line:Line;
  job?:Job;
  vehicle?:string;
  platformSlot?:number;
  liftAt?:number;
  exitAt?:number;
}

export class City {
  readonly fleet=cityFleet();
  readonly halls=new HallVisits();
  readonly residents:Citizen[];
  readonly homes:Households;
  readonly jobs:Job[]=[];
  readonly bookings=new Map<string,Booking>();
  private readonly waves=new Map<string,number>();
  private serial=0;
  clock=0;
  date?:string;
  surface?:import("./climate.js").Surface;

  constructor(private random:()=>number=Math.random,count=308,leases=new Residences(),cars=new PlayerCars()) {
    this.residents=population(random,count);
    if(count) this.residents.push(...owners(this.fleet));
    this.homes=new Households(this.residents,this.fleet,leases,cars);
  }

  book(id:string,line:Line,npc?:Citizen) {
    if (this.bookings.has(id)) return false;
    let job:Job|undefined;
    if (line.mode!=="train") {
      // Pool bus passengers on the same trip. A cab is exclusive.
      if(line.mode==="bus") job=this.jobs.find(j=>{
        if(j.line!==line && (!line.hail || j.line?.id!==line.id)) return false;
        if(j.stage==="waiting" || j.stage==="responding") return true;
        // Scheduled passengers are already at the curb. A second request
        // can arrive after dispatch, while the bus is still boarding.
        return !line.hail && j.stage==="helping" && j.car?.state==="service" &&
          j.car.serviceTime<profiles.bus.dwell-1;
      });
      if(job?.line?.hail && line.hail) job.line.hail.readyAt=Math.max(job.line.hail.readyAt,line.hail.readyAt);
      if (!job) {
        if (npc && this.jobs.some(j=>j.line===line && j.stage!=="unloading")) return false;
        const reason=!npc?"Passenger request":npc.cashBag?"Taking shopping home":
          npc.goal.activity==="at work"?"Commuting to work":npc.goal.activity==="home"?"Going home":
          npc.goal.activity==="shopping"?"Heading to the shops":npc.goal.activity==="resting"?"Looking for a rest":"Travelling across town";
        job=pickup("trip-"+ ++this.serial,line,id,npc?.sprite??"",!npc,reason+" · "+line.to.name);
        if (npc && job.kind==="taxi" && this.jobs.some(j=>j.kind==="taxi" && j.road===job!.road &&
            j.side===job!.side && j.stage==="waiting")) return false;
        this.jobs.push(job);
        if(line.hail) stepJob(job,this.fleet,0,this.clock);
      }
    }
    let platformSlot:number|undefined;
    if (line.mode==="train") {
      const taken=new Set([...this.bookings.values()].filter(b=>!b.vehicle && b.line.from===line.from)
        .map(b=>b.platformSlot));
      if (npc) this.halls.enter(id,npc.sprite,line.from.id,this.clock);
      platformSlot=0;
      while (taken.has(platformSlot)) platformSlot++;
    }
    const liftAt=line.mode==="train" && !npc?this.clock:undefined;
    this.bookings.set(id,{id,npc,line,job,platformSlot,liftAt});
    return true;
  }

  cancel(id:string,reset=false) {
    const b=this.bookings.get(id);
    if (!b || (b.vehicle || b.exitAt!==undefined) && !reset) return false;
    this.bookings.delete(id);
    const job=b.job;
    if (job) {
      const next=[...this.bookings.values()].find(r=>r.job===job);
      if (!next) cancelJob(job);
      else if (job.rider===id) {
        job.rider=next.id;
        job.sprite=next.npc?.sprite??"";
        job.player=!next.npc;
      }
    }
    return true;
  }

  report(id:string) {
    const job=this.jobs.find(j=>j.id===id);
    return !!job && report(job);
  }

  greet(id:string) {
    this.waves.set(id,this.clock+2000);
  }

  private encounters(people:Citizen[]) {
    const others=people.filter(p=>p.profession!=="local" && !p.caution);
    for (const c of people) {
      if(c.busy) continue;
      for (const other of others) {
        const event=encounter(c,other);
        if (!event || this.jobs.some(j=>j.road===event.road && j.kind===event.kind)) continue;
        react(c,other);
        this.jobs.push({...event,id:"incident-"+ ++this.serial,rider:c.id,sprite:c.sprite,
          player:false,stage:"incident",elapsed:0});
        break;
      }
    }
  }

  private riders(arrive:(id:string,at:Point,line:Line)=>void) {
    this.halls.advance(this.clock);
    const services=trains.map((id,i)=>({id,...trainAt(this.clock/1000,i)})).filter(t=>t.doors && t.opening>=.68);
    for (const [id,b] of this.bookings) {
      const {line,job}=b;
      if (job) {
        if (job.car && (job.stage==="leaving" || job.stage==="helping" && job.car.serviceTime>=2.6)) b.vehicle=job.car.id;
        if (job.stage!=="complete") continue;
      } else {
        if (this.halls.inside(id)) continue;
        if (b.npc && b.vehicle==="exit") {
          this.bookings.delete(id);
          resume(b.npc,line.to);
          continue;
        }
        // The gate authorizes access. Nobody can board until the lift and
        // platform walk finish, even if a train is already at the station.
        if(b.exitAt===undefined) {
          b.liftAt??=this.clock;
          if(this.clock-b.liftAt<PLATFORM_MS) continue;
          if(!b.vehicle) b.vehicle=services.find(t=>t.station===line.from.id && t.direction===railSign(line.from,line.to))?.id;
          if(!services.some(t=>t.id===b.vehicle && t.station===line.to.id)) continue;
          b.exitAt=this.clock;
          b.vehicle=undefined;
        }
        if(this.clock-b.exitAt<PLATFORM_MS) continue;
        if (b.npc) {
          this.halls.enter(id,b.npc.sprite,line.to.id,this.clock,true);
          b.vehicle="exit";
          continue;
        }
      }
      this.bookings.delete(id);
      if (b.npc) resume(b.npc,line.to);
      else arrive(id,{x:line.to.x,y:line.to.y},line);
    }
  }

  // The host calls this only while the town is occupied. Rendering never advances this clock.
  step(ms:number,players:readonly Point[],arrive:(id:string,at:Point,line:Line)=>void,streetBudget=ms,
    roads?:RoadNetwork,outside=new Map<string,Point[]>(),activity?:Activity) {
    const districts=activity?.places.get("town-square");
    const sleeping=!!activity && !districts;
    // Weather and departures use elapsed time even when the host stalls.
    // Sample each dwell window to avoid skipping boarding or disembarkation.
    const streetTime=Math.min(ms,streetBudget);
    for(let delay=ms-streetTime;delay>0;delay-=3000) {
      this.clock+=Math.min(3000,delay);
      if(!sleeping) this.riders(arrive);
    }
    // A 101 ms timer interval should not run a second full city update for
    // the spare millisecond. Preserve the same bounded substeps after a stall.
    const count=Math.ceil(streetTime/125);
    for(let i=0;i<count;i++) {
      const tick=Math.floor((i+1)*streetTime/count)-Math.floor(i*streetTime/count),dt=tick/1000;
      this.clock+=tick;
      const sky=climateAt(this.clock,this.date,this.surface,tick);
      if(this.date) this.surface={water:sky.water,snow:sky.snow};
      if(sleeping) {
        roads?.step(this.fleet,[],outside,this.clock,sky.grip,activity);
        continue;
      }
      const street=roads?.traffic("town-square");
      parkStep(street?.length?street:this.fleet,dt,this.clock,districts);
      // Never freeze a pedestrian in a live crossing. Work already
      // assigned to a passenger or responder keeps its original clock.
      const residents=districts?this.residents.filter(c=>districts.contains(c) ||
        c.path.length && (roadX.has(Math.round(c.x)) || roadY.has(Math.round(c.y)))):this.residents;
      if (this.clock%1200<tick) for (const c of residents) pursue(c,residents);
      for (const c of residents) walkCitizen(c,dt*(1-.22*sky.cover-.055*sky.wet),this.random,line=>this.book(c.id,line,c));
      this.homes.step(this.clock,sky.hour,districts);
      this.encounters(residents);
      for (const job of this.jobs) stepJob(job,this.fleet,dt,this.clock);
      this.riders(arrive);
      if(this.clock%2400<tick) sendIdle(this.fleet,Math.floor(this.clock/2400),districts);
      for (let i=this.jobs.length-1;i>=0;i--) {
        const job=this.jobs[i];
        if (job.stage!=="complete") continue;
        if (!job.line) {
          const c=this.residents.find(p=>p.id===job.rider)!;
          resume(c,{x:job.destination,y:job.destinationY??job.curb},job.kind==="ambulance");
        }
        this.jobs.splice(i,1);
      }
      for (const [id,until] of this.waves) if (until<=this.clock) this.waves.delete(id);
      const pedestrians=residents.filter(c=>!c.busy &&
        (roadX.has(Math.round(c.x)) || roadY.has(Math.round(c.y))));
      const people=[...players,...pedestrians];
      if(roads) roads.step(this.fleet,people,outside,this.clock,sky.grip,activity);
      else {
        stepTraffic(this.fleet,people,this.clock,sky.grip);
        for(const v of this.fleet) if(v.state==="depot") enterPassage(v,this.clock);
      }
    }
  }

  snapshot(serverNow:number,visible:(id:string)=>boolean=()=>true):CityFrame {
    const actors:ActorPose[]=this.jobs.flatMap(j=>streetActors(j).map(p=>({...p,callId:j.id})));
    for(const v of this.fleet) if(v.kind==="private") actors.push(...driverPose(v));
    for (const c of this.residents) {
      if (this.halls.inside(c.id) || c.activity==="home" && !c.busy) continue;
      const b=this.bookings.get(c.id);
      if (!c.busy || b && !b.vehicle && b.job?.rider!==c.id) {
        const p=pose(c,this.clock/1000);
        if (b?.job) p.label="Waiting for bus";
        actors.push(p);
      }
    }
    const seconds=this.clock/1000;
    return {type:"city",clock:this.clock,date:this.date,surface:this.surface,serverNow,windows:this.homes.lights(),
      drivers:this.fleet.flatMap((v,index)=>v.owner?[{index,id:v.state!=="depot" && visible(v.owner)?v.owner:"",model:v.model!}]:[]),
      cars:this.fleet.map(v=>{
        const pose=rampPose(v),p=v.owner && v.state==="depot"?{x:0,y:0}:pose??worldPosition(v);
        return [p.x,p.y,v.state,v.request,v.direction,Number(!!v.road.vertical),pose?.heading??v.journey?.heading,v.journey?.label,v.berth?.motion?v.berth.depth:undefined,Math.round(v.speed*10)/10,
          v.state==="service" && v.kind!=="private" ? doorFraction(v.serviceTime,profiles[v.kind].dwell) : undefined];
      }),
      actors,calls:this.jobs.map(view),waves:[...this.waves.keys()],
      riders:[...this.bookings.values()].filter(b=>!this.halls.inside(b.id) && (b.npc || visible(b.id))).map(b=>({
        id:b.id,npc:!!b.npc,line:b.line.id,mode:b.line.mode,vehicle:b.vehicle,
        pickup:b.line.hail && b.job ? {from:b.line.from,to:b.line.to,call:b.job.id,path:vehiclePath(b),
          driver:b.job.car?this.fleet.indexOf(b.job.car):undefined}:undefined,
        platformSlot:b.vehicle?undefined:b.platformSlot,
        liftAt:b.vehicle?undefined:b.liftAt,exitAt:b.exitAt,
        wait:b.line.mode==="train"&&!b.vehicle?departure(seconds,b.line.from,b.line.to):0
      }))};
  }
}
