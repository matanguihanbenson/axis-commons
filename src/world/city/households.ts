import type {Point} from "../../protocol.js";
import {findPath,manhattan,type TileMap} from "../map.js";
import {beside,deckId,deckMap,lift,manoeuvreMs,type GarageView} from "./decks.js";
import {buildingId,floorOf,front,inside,interiorMap,properties,property,threshold,type Property} from "./properties.js";
import {route,type Citizen} from "./residents.js";
import type {Residences} from "./residences.js";
import type {PlayerCars} from "./playerCars.js";
import type {TrafficVehicle} from "./traffic.js";
import type {ActorPose} from "./frame.js";

type Leg={place:string;path:Point[];pause:number};
type Stay={
  person:Citizen;b:Property;car?:TrafficVehicle;seed:number;
  phase:"away"|"parking"|"entering"|"home"|"leaving"|"exiting"|"ready";
  since:number;depart:number;legs:Leg[];
  pose?:ActorPose;sleeping:boolean;
};
const apartments=properties.filter(b=>b.kind==="apartment");
const minute=60000;
const until=(hour:number,target:number)=>((target-hour+24)%24)*minute;
export const windowBit=(n:number)=>1<<((floorOf(n)-1)*4+n%100-1);

// Residents walk the same floor plan as a player. Cache paths by layout,
// not by address, so empty buildings don't need a running simulation.
const paths=new Map<string,Point[]>();
function walk(place:string,from:Point,to:Point,pause:number):Leg {
  const room=inside(place);
  const id=[room?(room.unit?"unit":room.floor?"hall":"lobby"):"deck",from.x,from.y,to.x,to.y].join("/");
  let path=paths.get(id);
  if(!path) {
    const map:TileMap=room?interiorMap(room):deckMap(property(place.slice("parking/".length))!.garage!);
    const steps=findPath(map,from,to,new Set());
    if(!steps) throw Error("Disconnected interior at "+place);
    paths.set(id,path=[from,...steps]);
  }
  return {place,path,pause};
}
function journey(s:Stay,entering:boolean) {
  const {person:c,b,car}=s;
  const level=floorOf(c.unit),door=threshold(c.unit);
  const home=buildingId(b,level,c.unit),hall=buildingId(b,level);
  const start=car?deckId(b.id):buildingId(b,0);
  const origin=car?beside(car.berth!.homeBay!):front;
  const chair={x:7,y:5};
  const ride=1.1+.44*(level+Number(!!car));
  return entering?[walk(start,origin,lift,ride),walk(hall,lift,door,.65),walk(home,front,chair,0)]:
    [walk(home,chair,front,.6),walk(hall,door,lift,ride),walk(start,lift,origin,.45)];
}

export class Households {
  readonly stays:Stay[]=[];
  constructor(people:Citizen[],fleet:TrafficVehicle[],leases:Residences,cars:PlayerCars) {
    const drivers=new Map(fleet.flatMap(v=>v.berth?.driver?[[v.berth.driver,v] as const]:[]));
    // Allocate fixed garage addresses first, then fit pedestrians to the nearest vacant home.
    for(const [i,person] of [...drivers.keys(),...people.filter(c=>!drivers.has(c))].entries()) {
      const car=drivers.get(person),berth=car?.berth;
      if(berth?.home.kind==="house") continue;
      const seed=(i*137+41)%997;
      const choices=berth?[property(berth.home.id)!]:[...apartments].sort((a,b)=>manhattan(a.door,person.home)-manhattan(b.door,person.home));
      for(const b of choices) {
        const unit=leases.reserveHome(b.id,seed);
        if(!unit) continue;
        person.unit=unit;
        Object.assign(person.home,b.door);
        const s:Stay={person,b,car,seed,phase:"away",since:0,depart:0,legs:[],sleeping:false};
        if(berth) {
          berth.homeBay=cars.reserveHomeBay(berth.home);
          if(berth.homeBay===undefined) throw Error("No resident space at "+b.id);
          berth.inside=true;
          s.phase="home";
          s.depart=1000*(seed%90);
        }
        this.stays.push(s);
        break;
      }
    }
  }

  private begin(s:Stay,now:number,entering:boolean) {
    s.phase=entering?"entering":"leaving";
    s.person.busy=true;
    s.legs=journey(s,entering);
    s.since=now;
  }

  private move(s:Stay,now:number) {
    const {person:c}=s;
    const leg=s.legs[0],elapsed=(now-s.since)/1000;
    const distance=elapsed*c.speed;
    const end=leg.path.length-1;
    const i=Math.min(end,Math.floor(distance));
    const a=leg.path[i],b=leg.path[Math.min(i+1,end)];
    const dx=b.x-a.x,dy=b.y-a.y,f=distance-i;
    s.pose={id:c.id,sprite:c.sprite,x:a.x+dx*f,y:a.y+dy*f,action:i===end?"wait":"walk",
      phase:now/1000*c.speed,facing:dx,dy,label:i===end && a.x===lift.x && a.y===lift.y?"Lift":undefined};
    if(elapsed<end/c.speed+leg.pause) return;
    s.pose=undefined;
    s.legs.shift();
    s.since=now;
    if(s.legs.length) return;
    if(s.phase==="entering") {
      s.phase="home";
      c.activity="home";
    } else if(s.car) {
      s.phase="exiting";
    } else {
      s.phase="away";
      c.activity="home";
      c.busy=false;c.breakTime=0;c.caution=4;
    }
  }

  step(now:number,hour:number,districts?:import("./activity.js").Districts) {
    for(const s of this.stays) {
      if(districts && !districts.contains(s.b.door) && !districts.contains(s.person) &&
         !s.car?.berth?.motion && (s.phase==="home" || s.phase==="away")) continue;
      const {person:c,car,seed}=s,b=car?.berth;
      const sleep=21.25+seed%150/60,wake=5.25+seed%126/60;
      const night=hour>=sleep || hour<wake;
      if(s.phase==="away") {
        if(b && car) {
          if(car.state!=="depot" || b.motion) continue;
          if(b.here!==b.home) {
            // Most commuters keep a daytime shift. A shorter shift keeps
            // local traffic moving between the two rush hours.
            if(!b.inside && (b.parkedFor??0)<.5 && seed%4!==0) {
              const end=16+seed%175/60;
              b.wait=Math.max(65,(hour<end?end-hour:.85)*60);
            }
            continue;
          }
          b.inside=true;
          s.phase="parking";s.since=now;
          s.depart=now+until(hour,wake+1.25+seed%110/60);
          if(seed%4===0 && hour<16) s.depart=now+(80+seed%160)*1000;
          continue;
        }
        if(c.busy) continue;
        if(c.activity==="home" && c.x===c.home.x && c.y===c.home.y) {
          s.depart=now+(hour>=17 || night?until(hour,wake+.45):(14+seed%30)*1000);
          this.begin(s,now,true);
        } else if((hour>=17.5+seed%204/60 || night) && c.goal!==c.home && !c.nextRide &&
          (c.activity!=="en route" || !c.path.length)) {
          c.goal=c.home;c.activity="en route";c.breakTime=0;
          route(c,c.goal);
        }
      } else if(s.phase==="parking") {
        if(now-s.since>=manoeuvreMs) this.begin(s,now,true);
      } else if(s.phase==="entering" || s.phase==="leaving") this.move(s,now);
      else if(s.phase==="home") {
        s.sleeping=night;
        c.activity=night?"asleep":"home";
        if(!night && now>=s.depart) this.begin(s,now,false);
      } else if(s.phase==="exiting" && now-s.since>=manoeuvreMs) {
        b!.inside=false;b!.wait=0;s.phase="ready";
      } else if(s.phase==="ready" && car?.state!=="depot") s.phase="away";
    }
  }

  lights() {
    const windows:Record<string,number>={};
    for(const s of this.stays) {
      if(s.sleeping || s.phase!=="home" && !inside(s.legs[0]?.place??"")?.unit) continue;
      windows[s.b.id]=(windows[s.b.id]??0)|windowBit(s.person.unit);
    }
    return windows;
  }
  visitors(place:string) {
    return this.stays.flatMap(s=>s.legs[0]?.place===place && s.pose?[s.pose]:[]);
  }
  parked(place:string):GarageView["vehicles"] {
    return this.stays.flatMap(({car,b,phase,since,person})=>{
      if(!car || phase==="away" || deckId(b.id)!==place) return [];
      return [{owner:person.id,garage:b.id,model:car.model!,bay:car.berth!.homeBay!,started:since,gear:0,
        phase:phase==="parking"?"parking":phase==="exiting" || phase==="ready"?"exiting":"parked"}];
    });
  }
}
