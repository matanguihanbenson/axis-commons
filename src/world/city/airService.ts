import {islands,type Mode,type Trip} from "./archipelago.js";
import {flightPath,main,itinerary,rampPoint} from "./voyage.js";
import type {ActorPose} from "./frame.js";

const flights=new Map<string,Trip>();
const period=384;
function service(bay:number,out:boolean) {
  const other=islands[bay+1].id;
  const from=out?main:other,to=out?other:main;
  const key=bay+"/"+from;
  let trip=flights.get(key);
  if(!trip) {
    const mode:Mode="flight";
    const legs=[...flightPath(from,mode,bay,true),...flightPath(to,mode,bay,false)];
    const duration=legs.reduce((ms,l)=>ms+l.ms,0);
    trip={mode,from,to,start:0,duration,legs,origin:legs[0].points[0],target:legs.at(-1)!.points[0]};
    flights.set(key,trip);
  }
  return trip;
}

// The four spokes use different slots on the single runway. A plane
// finishes its inbound taxi before the next departure is released.
export function airService(bay:number,clock:number) {
  const at=(clock*.001+(4-bay)*96)%period;
  const out=at<192,trip=service(bay,out);
  const t=at%192-29;
  const pose=itinerary(trip,t*1000);
  return {...pose,elapsed:t,parked:t<0 || t>=trip.duration/1000,other:islands[bay+1].id};
}

export function airPassengers(place:string,clock:number) {
  const people:ActorPose[]=[];
  for(let i=0;i<4;i++){
    const p=airService(i,clock);
    if(p.place!==place || !p.parked) continue;
    const boarding=p.elapsed<0;
    const elapsed=boarding?p.elapsed+29:p.elapsed-67;
    if(elapsed>29) continue;
    for(let j=0;j<5;j++) {
      const u=Math.min(1,Math.max(0,(elapsed-j)/24)),v=boarding?u:1-u;
      const x=i*8-39;
      const pos=rampPoint(place,x*Math.min(1,v*1.4),-10-10*v+j*.18);
      const d=boarding?1:-1;
      const dx=v<1/1.4?x*1.4*d:0,dy=-10*d;
      people.push({...pos,id:"crew/"+p.other+"/flight/"+j,sprite:j%2?"blue":"citizen",
        facing:dx-dy,dy:dx+dy,phase:elapsed,action:"walk",opacity:Math.min(1,10*u,10*(1-u))});
    }
  }
  return people;
}
