import type {Point} from "../../protocol.js";
import {avenues,outer} from "./archipelago.js";
import {main} from "./voyage.js";
import {driver,heading,clearToJoin,routeDriver,reverse,islandRoad,islandWalkers,type Street} from "./islandRoads.js";
import {worldPosition,stepTraffic,type TrafficVehicle} from "./traffic.js";
import {profiles,type Route} from "./trafficRoutes.js";
import {doorFraction} from "./transit.js";
import type {MotorPose} from "./frame.js";
import {enterPassage,portalTo} from "./islandLinks.js";
import type {Activity} from "./activity.js";
import type {Sign,Turn} from "./navigation.js";

export type Motor={
  car:TrafficVehicle;place?:string;skin?:MotorPose[4];available?:boolean;
  parking?:Point & {heading:number;unloading?:number};
};
export type Task=Generator<void,void>;
export const end=(d:Sign)=>d===1?230:10;
export const travelTime=36000;
export const turn=(vertical:boolean,center:number,lane:number,direction:Sign):Turn=>
  ({road:islandRoad(vertical,center,lane),direction});

function trafficDemand(row:TrafficVehicle[]) {
  const loads=new Map<string,number>();
  const load=(leg:Turn)=>loads.get(leg.road.id+":"+leg.direction)??0;
  const add=(leg:Turn,weight:number)=>loads.set(leg.road.id+":"+leg.direction,load(leg)+weight);
  for(const other of row) {
    if(other.state==="depot") continue;
    add(other,other.state==="yield"?2:1);
    for(const leg of other.journey?.turns??[]) add(leg,1);
  }
  return {load,add};
}

// Lanes belong to a place. A driver can only be in one lane or one
// underground queue, even when both shores are being watched.
export class RoadFleet {
  clock=0;
  private readonly populated=new Set<string>();
  private activity?:Activity;
  private readonly tasks=new Map<Task,string|undefined>();
  readonly motors=new Set<Motor>();
  private readonly lanes=new Map<string,TrafficVehicle[]>();
  private people=new Map<string,Point[]>();
  protected locals:TrafficVehicle[]=[];
  private readonly gates=new Map<string,Motor[]>();
  readonly bays=new Map<string,Motor>();

  constructor(private readonly populate=true) {}

  spawn(id:string,place:string,kind:Route["kind"],start:Street,model=0) {
    const m:Motor={car:driver(id,kind,place,start,model)};
    this.motors.add(m);
    return m;
  }
  run(task:Task,place?:string) {this.tasks.set(task,place);}
  awake(place:string) {return !this.activity || this.activity.places.has(place);}
  traffic(place:string) {
    let row=this.lanes.get(place);
    if(!row) this.lanes.set(place,row=[]);
    return row;
  }
  pedestrians(place:string) {
    let row=this.people.get(place);
    if(!row) this.people.set(place,row=[]);
    return row;
  }
  canJoin(place:string,v:TrafficVehicle,both=false) {
    return clearToJoin(v,this.traffic(place),this.pedestrians(place),both);
  }
  *join(m:Motor,place:string,start:Street,both=false):Task {
    const {id,kind,model}=m.car;
    const v=driver(id,kind,place,start,model);
    const key=[place,start.road.id,start.direction,start.at].join(":");
    let queue=this.gates.get(key);
    if(!queue) this.gates.set(key,queue=[]);
    queue.push(m);
    while(!this.awake(place) || queue[0]!==m || !this.canJoin(place,v,both)) yield;
    queue.shift();
    if(!queue.length) this.gates.delete(key);
    v.clock=this.clock;
    m.car=v;m.place=place;
    this.traffic(place).push(v);
  }
  leave(m:Motor) {
    m.car.state="depot";
    m.place=undefined;
  }
  *wait(ms:number):Task {
    const until=this.clock+ms;
    while(this.clock<until) yield;
  }
  *drive(m:Motor,turns:Turn[]=[],at=Infinity):Task {
    routeDriver(m.car,turns,at);
    while(m.car.state!=="depot" && m.car.state!=="service") yield;
  }

  // Keep the existing drivers and suspended routes. Waking never
  // respawns the fleet or resamples vehicle identities.
  visit(place:string) {
    if(!outer(place) || this.populated.has(place)) return;
    this.populated.add(place);
    if(!this.populate) return;
    for(const vertical of [false,true]) for(const center of avenues) for(const direction of [1,-1] as const)
      for(let lane=0;lane<4;lane++) for(let i=0;i<6;i++) {
        const kind=lane===2?"bus":lane===1 && (i===1 || i===5)?"taxi":"private";
        const road=islandRoad(vertical,center,lane);
        const at=[21,60,100,140,180,218][i];
        const id=[place,road.id,direction,i].join("/");
        const m=this.spawn(id,place,kind,{road,direction,at},(i*7+lane+center)%37);
        if(lane===3 || lane===1 && i%2===0) {
          m.skin=lane===3?"cycle":"motorbike";
          m.car.length=lane===3?1:1.35;
          m.car.cruise=lane===3?2:3.8;
        }
        this.run(this.circulate(m,place,lane),place);
      }
  }

  // Share demand within a tick so dispatch on a newly visited island
  // does not scan the full fleet separately for every new driver.
  private readonly demand=new Map<string,ReturnType<typeof trafficDemand>>();

  protected *circulate(m:Motor,place:string,lane:number):Task {
    const v=m.car;
    if(!m.place) {
      while(!this.canJoin(place,v)) yield;
      m.place=place;this.traffic(place).push(v);
    }
    m.available=true;
    v.circulating=true;
    while(m.available) {
      if(!this.awake(place)) {yield;continue;}
      const vertical=!!v.road.vertical,dir=v.direction;
      let demand=this.demand.get(place);
      if(!demand) this.demand.set(place,demand=trafficDemand(this.traffic(place)));
      const {load,add}=demand;
      const options=avenues.filter(c=>(c-v.x)*dir>=18);
      options.push(end(dir));
      let best=Infinity,route:Turn[]=[];
      const cycle=v.cycle++,index=avenues.indexOf(v.road.centerY);
      for(let i=1;i<avenues.length;i++) {
        const next=avenues[(index+i)%avenues.length];
        const across=next>v.road.centerY?1:-1;
        const back=turn(vertical,next,lane,reverse(dir));
        for(let k=0;k<options.length;k++) {
          const via=options[(cycle+k+lane)%options.length];
          const link=turn(!vertical,via,lane,across);
          const far=dir*across*(vertical?-1:1)<0;
          // Crossing six lanes takes longer than turning around the curb.
          const cost=load(back)+load(link)+(far?7:0)+(via===end(dir)?3:0)+k*.13;
          if(cost<best) {best=cost;route=[link,back];}
        }
      }
      for(const leg of route) add(leg,1);
      routeDriver(v,route);
      while(m.available && v.journey?.turns.length) yield;
    }
  }


  private *returnTrip(v:TrafficVehicle,place:string,road:number):Task {
    const d=v.direction,vertical=!!v.road.vertical,lane=v.kind==="bus"?2:0;
    const start={road:islandRoad(vertical,road,lane),direction:d,at:d===1?0:239};
    const m=this.spawn(v.id,place,v.kind,start,v.model);
    yield* this.wait(travelTime);
    yield* this.join(m,place,start);
    const next=avenues[(avenues.indexOf(road)+1)%avenues.length];
    yield* this.drive(m,[turn(!vertical,end(d),lane,next>road?1:-1),turn(vertical,next,lane,reverse(d))]);
    this.leave(m);
    yield* this.wait(travelTime);
    this.motors.delete(m);
    if(v.passage) v.passage.back=this.clock;
  }

  step(local:TrafficVehicle[],people:Point[],outside:Map<string,Point[]>,now:number,grip:number,activity?:Activity) {
    this.clock=now;this.locals=local;
    this.activity=activity;
    this.people.clear();
    this.lanes.clear();
    this.demand.clear();
    if(this.awake(main)) {
      this.people.set(main,[...people]);
      this.lanes.set(main,[...local]);
    }
    for(const id of activity?.places.keys()??outside.keys()) this.visit(id);
    // The same pedestrian timetable serves every awake outer island.
    let scheduled:Point[]|undefined;
    for(const id of this.populated) if(this.awake(id)) {
      scheduled??=islandWalkers(now/1000);
      this.people.set(id,[...outside.get(id)??[],...scheduled]);
    }
    for(const m of this.motors) if(m.place && this.awake(m.place) && (!m.parking || m.car.maneuver))
      this.traffic(m.place).push(m.car);
    for(const [task,place] of this.tasks) {
      if(place && !this.awake(place)) continue;
      if(task.next().done) this.tasks.delete(task);
    }
    for(const [place,vehicles] of this.lanes) if(this.awake(place))
      stepTraffic(vehicles,this.pedestrians(place),now,grip,activity?.places.get(place));
    if(!this.awake(main)) return;
    for(const v of local) {
      if(v.managed || v.state!=="depot" || v.berth || v.request || v.passage || v.serviceTime>0 ||
        v.road.id==="station-avenue" || v.road.id==="plaza-avenue") continue;
      const to=portalTo(!!v.road.vertical,v.direction);
      // A vehicle heading to an unobserved island keeps a return timetable.
      // Never strand the active city's entire fleet at a sleeping portal.
      if(!this.awake(to)) {enterPassage(v,now);continue;}
      v.passage={to,at:now,back:Infinity};
      this.run(this.returnTrip(v,to,avenues[v.road.centerY%avenues.length]));
    }
  }

  poses(place:string) {
    const result:MotorPose[]=[];
    for(const m of this.motors) {
      const v=m.car;
      if(m.place!==place || !m.parking && v.state==="depot") continue;
      const p=m.parking??worldPosition(v);
      const row:MotorPose=[v.id,p.x,p.y,m.parking?.heading??heading(v),m.skin??v.kind,v.model??0,Math.round(v.speed*10)/10];
      if(m.parking?.unloading!==undefined) row[7]=m.parking.unloading;
      if(v.state==="service" && (v.kind==="taxi" || v.kind==="bus")) row[8]=doorFraction(v.serviceTime,profiles[v.kind].dwell);
      result.push(row);
    }
    return result;
  }

}
