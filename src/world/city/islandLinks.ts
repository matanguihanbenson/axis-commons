import {airPassengers} from "./airService.js";
import {islands,terminals,type Mode} from "./archipelago.js";
import type {TrafficVehicle} from "./traffic.js";
import type {ActorPose} from "./frame.js";

const waterTime=16,shoreTime=92;

export function portalTo(vertical:boolean,direction:number) {
  return vertical?(direction<0?"isle/north":"isle/south"):(direction<0?"isle/west":"isle/east");
}

// A through vehicle is absent from the original road for both crossings
// and its island stop. The station depot and taxi rank remain local.
export function enterPassage(v:TrafficVehicle,clock:number) {
  if(v.state!=="depot" || v.berth || v.request || v.passage || v.serviceTime>0 ||
      v.road.id==="station-avenue" || v.road.id==="plaza-avenue") return;
  const to=portalTo(!!v.road.vertical,v.direction);
  v.passage={to,at:clock,back:clock+(2*waterTime+shoreTime)*1000};
}

export function connectingTraffic(fleet:TrafficVehicle[],place:string,clock:number) {
  const result:ActorPose[]=[];
  for(const car of fleet) {
    const crossing=car.passage;
    if(crossing?.to!==place) continue;
    const t=(clock-crossing.at)/1000-waterTime;
    if(t<0 || t>=shoreTime) continue;
    const returning=t>=shoreTime/2;
    const u=Math.min(1,Math.min(t,shoreTime-t)/42);
    const d=110*u*(2-u);
    const vertical=!!car.road.vertical;
    const along=car.direction>0?d:240-d;
    const sign=car.direction*(returning?-1:1);
    const across=40*(1+car.road.centerY%5)+(vertical?-1:1)*sign*(car.kind==="bus"?1.12:2.56);
    result.push({id:car.id,sprite:car.kind,x:vertical?across:along,y:vertical?along:across,
      facing:sign,dy:vertical?1:0,phase:t,action:"transfer"});
  }
  return result;
}

// Recurring work crews walk to the gate, board and emerge at the far
// terminal under the same IDs. Both shores sample one departure clock.
export function passengers(place:string,clock:number) {
  const result=airPassengers(place,clock);
  const modes:Mode[]=["jet","helicopter","ferry","yacht"];
  for(const [index,island] of islands.slice(1).entries()) {
    if(place!==island.id && place!=="town-square") continue;
    for(const [j,mode] of modes.entries()) {
      const sea=j>1,travel=sea || mode==="helicopter"?21:26.5;
      const half=travel+29;
      const t=(clock/1000+index*17+j*11)%(2*half);
      if((t>=half)!==(place===island.id) || t%half>=29) continue;
      const port=terminals(place),gate=sea?port.port:port.air;
      for(let i=0;i<(mode==="ferry"?5:2);i++) {
        const elapsed=t%half,delta=Math.min(1,elapsed/6,(29-elapsed)/6);
        const direction=elapsed<6?-1:elapsed>23?1:0;
        const x=gate.x-(1+i*.59)*delta,y=gate.y+((i%2)-.5)*1.2+j*.15;
        result.push({id:"crew/"+island.id+"/"+mode+"/"+i,sprite:i%2?"blue":"citizen",x,y,
          facing:direction,dy:direction,phase:elapsed,action:direction?"walk":"idle",
          opacity:Math.min(1,delta*6),label:!i && direction>0?"Boarding "+mode:undefined});
      }
    }
  }
  return result;
}
