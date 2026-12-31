import type { Berth } from "./parking.js";
import { climateAt } from "./climate.js";
import { insideEdge as junctionEdge, junction, roundCorner, turnInset, bendSpeed, type Journey } from "./navigation.js";
import { plaza, terminal as busTerminal } from "./transit.js";
import type { Point } from "../../protocol.js";
import { laneY, profiles, type RoadBand, type Route, type VehicleKind } from "./trafficRoutes.js";
export type { RoadBand } from "./trafficRoutes.js";

export interface TrafficVehicle extends Route, Point {
  id: string;
  journey?:Journey;
  roaming?:boolean;
  berth?:Berth;
  owner?:string;
  brakeUntil?:number;
  passage?:{to:string;at:number;back:number};
  // Regional dispatch owns depot release and curb service. A maneuver
  // keeps a stationary lane reservation until the rear clears the lane.
  managed?:boolean;
  circulating?:boolean;
  maneuver?:boolean;
  acrossLane?:boolean;
  model?:number;
  speed: number;
  cruise: number;
  length: number;
  clock: number;
  width: number;
  cycle: number;
  state: "cruise" | "brake" | "yield" | "service" | "depart" | "depot";
  served: boolean;
  request?: string;
  serviceTime: number;
}

// A signal protects the upstream zebra crossing when there isn't room for a
// whole bus between the stripes and the junction. Every driver uses that line.
const crossingMargin=.8;
const approaches=new WeakMap<RoadBand,Map<number,number>>();
// An articulated turn extends beyond the service road's painted edge.
const crossEdge=(road:RoadBand,center:number)=>road.serviceCrossings?.includes(center)?3.4:road.edge??junctionEdge;
function approach(road:RoadBand,center:number,sign:number) {
  let lines=approaches.get(road);
  if (!lines) approaches.set(road,lines=new Map());
  const cached=lines.get(sign*center);
  if (cached!==undefined) return cached;
  const edge=crossEdge(road,center);
  // A returning truck uses the full width of the narrow loading street
  // until it straightens out. Keep the opposite queue behind its tail.
  let buffer=road.sidewalk ? edge+profiles.truck.length/2 : edge;
  for (const crossing of road.crossings) {
    const d=(center-crossing)*sign;
    if (d>=edge && d<edge+profiles.bus.length+crossingMargin)
      buffer=Math.max(buffer,d+crossingMargin);
  }
  lines.set(sign*center,buffer);
  return buffer;
}

export function createTraffic(roads: readonly RoadBand[], width: number): TrafficVehicle[] {
  const fleet: TrafficVehicle[] = [];
  const kinds: VehicleKind[] = ["taxi", "police", "taxi", "bus", "police"];
  for (const [r, road] of roads.entries()) {
    for (const direction of [1, -1] as const) {
      const count=road.centerY<72 && !road.vertical ? Math.min(19,Math.floor(width/14)) : 6;
      for (let i = 0; i < count; i++) {
        const seed = i + 7 * r + (direction === 1 ? 3 : 0);
        const station = road.id === "station-avenue";
        const kind = road.id==="plaza-avenue" && i===6 ? "bus" : station ? (["taxi", "bus", "police", "taxi", "bus"] as const)[i%5] : kinds[(seed + (road.id==="plaza-avenue" ? 2 : 0)) % kinds.length];
        // Keep a local bus on each side of the park. Replace excess patrols
        // and empty cabs with the residents who leave their own garages.
        if (!station && (kind==="police" && i>2 && i%5!==1 || kind==="taxi" && i%3===2 && (road.vertical || road.centerY>=72))) continue;
        const profile = profiles[kind];
        const terminal = station && kind === "bus";
        const stop = Infinity;
        const route = { road, direction, kind, terminal, stop };
        // Start at different points of an already-running depot timetable.
        // Keep the opposing axis out of occupied intersections on the first tick.
        // The original shopping quarter has the highest pickup demand.
        // Give the first six departures a shorter headway there.
        const slot=i+.2+((r*3+direction+6)%6)/10;
        const core=road.centerY<72 && !road.vertical && count>10;
        let x=3+(core ? slot<6 ? slot*12 : 72+(slot-6)*(width-78)/(count-6)
                      : slot*(width-6)/count);
        if (road.vertical) {
          const open=(at:number)=>at>=2 && at<=width-3 && roads.every(other=>{
            if (other.vertical) return true;
            const d=(other.centerY-at)*direction;
            return d>=approach(road,other.centerY,direction)+profile.length/2 ||
              d<=-junctionEdge-profile.length/2;
          });
          for (let delta=0;delta<width;delta++) {
            if(open(x+delta)) {x+=delta;break;}
            if(open(x-delta)) {x-=delta;break;}
          }
        }
        const cruise = profile.cruise * (0.86 + seed * 0.117 % 0.29);

        fleet.push({
          ...route, roaming:!(road.id==="plaza-avenue" && kind==="bus") && (!!road.vertical || (road.centerY>=72?i%2===0:i%3===2)), id: road.id + "-" + direction + "-" + i, width, x, y: laneY(route, x),
          speed: cruise, cruise, length: profile.length,
          clock: -1, cycle: seed, state: "cruise", served: true, serviceTime: 0
        });
      }
    }
  }
  return fleet;
}

export function worldPosition(car:TrafficVehicle):Point {
  return car.road.vertical ? {x:car.y,y:car.x} : {x:car.x,y:car.y};
}

export function avenueGreen(x:number,y:number,now:number) {
  return (now/1000+(x+y)*.62)%18<10;
}

// On short blocks a turn can finish beyond the next zebra stop line.
// In that case the vehicle still has to stop at the actual junction.
// Through traffic keeps its original commitment on a change of phase.
const entryFront=new WeakMap<TrafficVehicle,number>();
function stopOffset(v:TrafficVehicle,center:number) {
  const offset=approach(v.road,center,v.direction);
  return (entryFront.get(v)??-Infinity)>center*v.direction-offset+.0001?
    crossEdge(v.road,center):offset;
}

// A change of phase never withdraws a vehicle's right to clear the junction.
// Both opposing lanes share a phase. The other street waits for the last tail.
function committed(v:TrafficVehicle,center:number) {
  if(v.state==="depot") return false;
  const d=(center-v.x)*v.direction;
  const edge=crossEdge(v.road,center);
  // Beyond the furthest possible zebra stop line a driver cannot have
  // committed. Avoid a pair of cache probes for every distant cross street.
  if(d<=-edge-v.length/2 || d-v.length/2>=edge+Math.max(profiles.truck.length/2,profiles.bus.length+2*crossingMargin)) return false;
  return d-v.length/2<stopOffset(v,center)-.0001;
}
function redLight(road:RoadBand,center:number,now:number) {
  return road.green ? !road.green(now/1000,!!road.vertical) : avenueGreen(center,road.centerY,now)===!!road.vertical;
}
function sameStreet(a:RoadBand,b:RoadBand) {
  return !!a.vertical===!!b.vertical && a.centerY===b.centerY;
}
function depotSignal(car:TrafficVehicle, crossing:TrafficVehicle[], now:number) {
  let allowed=Infinity;
  for (const other of crossing) {
    const ahead=(other.road.centerY-car.x)*car.direction-car.length/2;
    if (ahead<junctionEdge-.0001 || ahead>19) continue;
    const gap=ahead-approach(car.road,other.road.centerY,car.direction);
    if (gap>=allowed || gap>12) continue;
    const red=redLight(car.road,other.road.centerY,now);
    if (red || committed(other,car.road.centerY)) allowed=Math.max(0,gap);
  }
  return allowed;
}

// A curb-side turn on a divided avenue cannot cross the opposing
// carriageway. Inner parallel lanes are clear of its swept path too.
function curbTurn(owner:TrafficVehicle) {
  const turn=owner.journey?.turns[0];
  return turn && owner.road.edge && !owner.road.sidewalk && !turn.road.sidewalk &&
    owner.direction*turn.direction*(owner.road.vertical?-1:1)>0?turn:undefined;
}
function parallelTurns(a:TrafficVehicle,b:TrafficVehicle) {
  const t=a.journey?.turns[0],u=b.journey?.turns[0];
  if(!t || !u || !a.road.edge || a.road.sidewalk || t.road.sidewalk ||
    !sameStreet(a.road,b.road) || !sameStreet(t.road,u.road)) return false;
  // Opposite corners are independent. On the same corner, the lanes
  // must stay in the same lateral order through the entire bend.
  if(a.direction!==b.direction) return !!curbTurn(a) && !!curbTurn(b);
  if(t.direction!==u.direction) return false;
  const lateral=(r:RoadBand)=>Math.abs(r.lastLaneY-r.centerY);
  const delta=lateral(a.road)-lateral(b.road);
  return Math.abs(delta)>sweepClearance(a,b) && Math.abs(delta-(lateral(t.road)-lateral(u.road)))<.001;
}
function sweepClearance(a:TrafficVehicle,b:TrafficVehicle) {
  // The ends of a long vehicle sweep beyond its lane at the tangent.
  return Math.max(a.length,b.length)>3?2.1:1;
}
function separateLanes(owner:TrafficVehicle,other:TrafficVehicle) {
  const turn=curbTurn(owner);
  if(!turn) return false;
  const leg=sameStreet(owner.road,other.road)?owner:turn;
  return other.direction!==leg.direction ||
    Math.abs(other.road.lastLaneY-other.road.centerY)<Math.abs(leg.road.lastLaneY-leg.road.centerY)-sweepClearance(owner,other);
}
const waitingSince=new WeakMap<TrafficVehicle,number>();

// A turn depends only on traffic sharing one of its two streets. A street
// includes every parallel band, including opposing and reserved lanes.
function streetIndex() {
  const rows=[new Map<number,TrafficVehicle[]>(),new Map<number,TrafficVehicle[]>()];
  return (band:RoadBand)=>{
    const map=rows[band.vertical?1:0];
    let list=map.get(band.centerY);
    if(!list) map.set(band.centerY,list=[]);
    return list;
  };
}
// Reserve the turn before reaching the zebra stripes. Opposing drivers
// already inside the junction keep priority until their rear has cleared.
// A reservation can only block a turn at the same junction. Index holds
// separately from ownership so a waiting driver still yields to moving cars.
class Reservations {
  readonly owners=new Map<TrafficVehicle,number>();
  readonly holds=new Map<TrafficVehicle,number>();
  private junctions=new Map<number,TrafficVehicle[]>();
  add(car:TrafficVehicle,key:number,waiting=false) {
    (waiting?this.holds:this.owners).set(car,key);
    const group=this.junctions.get(key);
    if(group) group.push(car);
    else this.junctions.set(key,[car]);
  }
  blocks(car:TrafficVehicle,key:number) {
    const group=this.junctions.get(key);
    if(group) for(const other of group) if(!parallelTurns(car,other)) return true;
    return false;
  }
}
function turnSignal(car:TrafficVehicle,street:ReturnType<typeof streetIndex>,locks:Reservations,now:number) {
  const route=car.journey,turn=route?.turns[0];
  if (!route || !turn || route.reserved) return Infinity;
  const intersect=turn.road.centerY;
  const line=Math.max(stopOffset(car,intersect),turnInset(car)-car.length/2+.1);
  const gap=(intersect-car.x)*car.direction-car.length/2-line;
  if(gap>10) return Infinity;
  const key=junction(car,turn);
  const stop=Math.max(0,gap);
  if(gap<=1.5 && !waitingSince.has(car)) waitingSince.set(car,now);
  if(redLight(car.road,intersect,now)) return stop;
  if(locks.blocks(car,key)) return stop;
  if(gap>1.5) return Infinity;
  let clearing=false;
  for(const band of [car.road,turn.road]) for(const v of street(band)) {
    if(v===car || v.state==="depot") continue;
    if(v.road===car.road && v.direction===car.direction && (v.x-car.x)*car.direction>0 &&
      (v.x-intersect)*car.direction<turnInset(car)) return stop;
    if(locks.owners.get(v)===key || separateLanes(car,v)) continue;
    const center=sameStreet(v.road,turn.road)?car.road.centerY:intersect;
    const d=(center-v.x)*v.direction;
    if(committed(v,center)) clearing=true;
    // A truck turning off a short loading street sweeps across the
    // outer lanes before aligning with the receiving lane.
    const merge=v.road===turn.road || car.road.sidewalk && sameStreet(v.road,turn.road);
    if(merge && v.direction===turn.direction && d<=0 && -d<turnInset(car)+(car.length+v.length)/2+1.4) return stop;
  }
  // A driver waiting across traffic can miss every green if new vehicles
  // enter while the last tail clears. Hold the conflicting stop lines on
  // the next green. An occupied exit still takes precedence over this hold.
  if(clearing) {
    if(car.road.edge && now-waitingSince.get(car)!>=8000) locks.add(car,key,true);
    return stop;
  }
  waitingSince.delete(car);
  route.reserved=true;
  locks.add(car,key);
  return Infinity;
}
function lockLimit(car:TrafficVehicle,locks:readonly TrafficVehicle[]) {
  let limit=Infinity;
  for(const owner of locks) {
    if(owner===car) continue;
    const turning=owner.journey?.turns[0];
    if(!turning) continue;
    const center=sameStreet(car.road,owner.road)?turning.road.centerY:owner.road.centerY;
    const d=(center-car.x)*car.direction-car.length/2;
    if(d>0 && d<19 && !separateLanes(owner,car) && !committed(car,center))
      limit=Math.min(limit,Math.max(0,d-stopOffset(car,center)));
  }
  return limit;
}

// A legal queue position must fit the whole vehicle between stripes.
// Apply this before entering a junction too, or a driver can stop with
// its rear still in the box and hold both traffic phases indefinitely.
function beforeStripes(road:RoadBand,sign:number,front:number,length:number,limit:number) {
  if(limit-front>18) return limit;
  const stripes=road.crossings;
  let start=0,end=stripes.length;
  // Skip all stripes beyond the current queue limit, then work back
  // through adjacent stripes that may move that limit upstream.
  while(end-start>5) {
    const i=(start+end)>>>1;
    const at=stripes[sign>0?stripes.length-1-i:i]*sign;
    if(at-crossingMargin>limit) start=i+1;
    else end=i;
  }
  for(let i=start;i<stripes.length;i++) {
    const at=stripes[sign>0?stripes.length-1-i:i]*sign;
    // Stripes are sorted along the road. The rest are behind this car.
    if(at<front-.0001) break;
    if(at-crossingMargin>limit) continue;
    if(at+length+crossingMargin>limit+.0001) limit=Math.max(front,at-crossingMargin);
  }
  return limit;
}

function advance(car: TrafficVehicle, lead: TrafficVehicle | undefined, people: readonly Point[], dt: number, signal:number, grip:number) {
  if (car.state==="depot") return;
  const profile = profiles[car.kind];
  const sign = car.direction;
  if (car.state === "service") {
    car.serviceTime += dt;
    if(car.managed) return;
    if (car.serviceTime < profile.dwell) return;
    car.served = true;
    car.request = undefined;
    car.journey=undefined;
    car.state = "depart";
  }
  if (!car.managed && sign===-1 && !car.journey && !car.request && car.served && car.stop===Infinity) {
    const stand=car.terminal?busTerminal:car.kind==="taxi" && car.road.id==="plaza-avenue"?plaza:undefined;
    if (stand && car.x-stand.x>=8 && car.x-stand.x<9) {
      car.stop=stand.x;
      car.served=false;
    }
  }
  const distance = car.served ? Infinity : (car.stop - car.x) * sign;
  // Roll past the entrance until the rear of the longest bus is inside.
  const end=sign===1?car.width-1:0;
  const toDepot=(end-car.x)*sign;
  let clearance = Math.min(signal,toDepot);
  if(lead) clearance=Math.min(clearance,(lead.x-car.x)*sign-
    (lead.length+car.length)/2-.58-(1-grip)*.72);
  for (const person of people) {
    const gap = (person.x - car.x) * sign - car.length / 2;
    if (gap < 0 || gap > 12) continue;
    clearance = Math.min(clearance, gap - 1.05);
  }
  // Reserve the whole box for a crossing. A queue on the far side must
  // have space for the tail before a vehicle can cross the stop line.
  if (clearance<12 && clearance<toDepot && clearance<distance) {
    const front=car.x*sign+car.length/2;
    clearance=beforeStripes(car.road,sign,front,car.length,front+clearance)-front;
  }
  const available = Math.max(0, Math.min(distance, clearance));
  const slope = Math.abs(car.x-car.stop)>7 ? 0 : (laneY(car, car.x + 0.05) - laneY(car, car.x - 0.05)) / 0.1;
  const cruise = (car.brakeUntil && car.clock<car.brakeUntil?0:car.cruise) * Math.sqrt(grip) * (1 + 0.052 * Math.sin(car.x * 0.37 + car.cycle));
  const braking = profile.acceleration * 1.65 * grip;
  const turn=car.journey?.turns[0];
  const untilTurn=turn?(turn.road.centerY-car.x)*sign-turnInset(car):Infinity;
  // Far from the bend, the braking-distance term alone exceeds cruise speed.
  const brakingRoom=2*braking*Math.max(0,untilTurn);
  const bend=turn && brakingRoom<=cruise*cruise?Math.sqrt(bendSpeed(car,turn,grip)**2+brakingRoom):Infinity;
  const target = Math.min(cruise,bend, Math.sqrt(2 * braking * available), clearance < distance && clearance<toDepot ? Math.max(0, clearance * 1.55) : Infinity);
  const delta = Math.max(-braking * dt, Math.min(target - car.speed, profile.acceleration * grip * dt));
  car.speed += delta;
  const travel = Math.min(available, slope===0?car.speed*dt:car.speed*dt/Math.hypot(1,slope));
  if (turn && car.journey?.reserved && untilTurn<=travel+.00001) {
    car.x=turn.road.centerY-sign*turnInset(car);
    car.journey.curve=0;
    car.state="cruise";
    return;
  }
  car.x += sign * travel;
  car.y = laneY(car, car.x);
  if (available <= travel) car.speed = 0;
  if (distance <= travel + 0.0001) {
    car.speed = 0;
    car.state = "service";
    car.serviceTime = 0;
  } else if (clearance < distance && clearance < 0.4) car.state = "yield";
  else if (target < cruise - 0.01) car.state = "brake";
  else car.state = car.served && car.speed < cruise * 0.8 ? "depart" : "cruise";

  if (toDepot<=travel+.001) {
    car.x=end;
    car.speed=0;
    car.state="depot";
    car.serviceTime=0;
  }
}

function dispatchDepot(car:TrafficVehicle,fleet:TrafficVehicle[],now:number) {
  car.serviceTime+=Math.min(.2,(now-car.clock)/1000);
  if (car.serviceTime<(car.kind==="bus"?5:2.5)) return;
  // Wait inside the depot until the tail will clear the first stripes.
  let required=car.length/2+1.65;
  for (const x of car.road.crossings) {
    const distance=Math.abs(x-car.x);
    if (distance<car.length/2+crossingMargin)
      required=Math.max(required,distance+car.length+crossingMargin+1.32);
  }
  if (fleet.some(other=>other.road===car.road && other.direction!==car.direction &&
      other.state!=="depot" && Math.abs(car.x-other.x)<required+other.length/2)) return;
  // At a short block the first signal's stop line can lie inside the
  // garage itself. A departing bus has no prior right of way there.
  const direction=car.direction===1?-1:1;
  const crossing=fleet.filter(other=>!!other.road.vertical!==!!car.road.vertical);
  if (depotSignal({...car,direction},crossing,now)<required-car.length/2) return;
  entryFront.delete(car);
  car.direction=direction;
  car.cycle++;
  car.stop=Infinity;
  car.served=true;
  car.y=laneY(car,car.x);
  car.cruise=profiles[car.kind].cruise*(.88+car.cycle*.073%.26);
  car.state="depart";
}

export function stepTraffic(all: TrafficVehicle[], people: readonly Point[], now: number, grip=climateAt(now).grip,
  districts?:import("./activity.js").Districts) {
  if(districts?.full) districts=undefined;
  const fleet=all.filter(c=>{
    if(c.passage) {
      if(now<c.passage.back) return false;
      c.passage=undefined;
      c.serviceTime=5;
      c.clock=now;
    }
    return !c.berth || c.state!=="depot";
  });
  const locks=new Reservations();
  for (const car of fleet) {
    if(car.journey?.curve!==undefined) {
      const original=car.road;
      roundCorner(car,Math.max(0,Math.min(.2,(now-car.clock)/1000)),grip);
      if(car.road!==original) entryFront.set(car,car.x*car.direction+car.length/2);
      car.clock=now;
    }
    if(car.journey?.reserved) locks.add(car,junction(car,car.journey.turns[0]));
  }
  // Preserve front-to-back processing and the original order of lane
  // discovery without constructing a string for every driver every tick.
  const lanes:TrafficVehicle[][]=[];
  const forward=new Map<string,TrafficVehicle[]>(),backward=new Map<string,TrafficVehicle[]>();
  for (const car of fleet) {
    if(car.state==="depot" && !car.managed) dispatchDepot(car,fleet,now);
    if(car.managed && car.state==="depot") continue;
    const direction=car.direction===1?forward:backward;
    let lane=direction.get(car.road.id);
    if(!lane) {
      direction.set(car.road.id,lane=[]);
      lanes.push(lane);
    }
    lane.push(car);
  }
  // A vehicle crossing to a far-side ramp occupies both lanes until
  // its wheels are clear. Approaching drivers stop behind the driveway.
  const byRoad=new Map<RoadBand,TrafficVehicle[]>();
  for(const car of fleet) {
    let row=byRoad.get(car.road);
    if(!row) byRoad.set(car.road,row=[]);
    row.push(car);
  }
  const driveway=fleet.filter(v=>{
    const b=v.berth;
    if(!b || !b.motion && !(v.kind==="private" && v.road===b.destination.road && Math.abs(b.destination.x-v.x)<2.5)) return false;
    const at=b.motion==="out"?b.here:b.destination;
    // Never claim the opposing lane from behind a queue. A car stopped
    // before the turn can otherwise trap the vehicle clearing the junction
    // and prevent its own leader from ever getting a green light.
    if(!b.motion && byRoad.get(v.road)!.some(w=>w!==v && w.direction===v.direction &&
      w.state!=="depot" && (w.x-v.x)*v.direction>0 &&
      (w.x-at.x)*v.direction<(w.length+v.length)/2+.58+(1-grip)*.72)) return false;
    if(!b.motion && byRoad.get(v.road)!.some(w=>w!==v && w.state!=="depot" &&
      w.direction===-v.direction && (at.x-w.x)*w.direction>=0 && Math.abs(at.x-w.x)<v.length/2+w.length/2+.55)) return false;
    return (at.y-at.road.centerY)*v.direction<0;
  });
  const turns=new Map<TrafficVehicle,number>();
  const requests=fleet.filter(v=>v.journey?.turns.length && !v.journey.reserved &&
    (v.journey.turns[0].road.centerY-v.x)*v.direction<24);
  if(requests[0]?.road.edge) requests.sort((a,b)=>(waitingSince.get(a)??now)-(waitingSince.get(b)??now));
  if(requests.length) {
    const street=streetIndex();
    for(const v of fleet) street(v.road).push(v);
    for(const v of requests) turns.set(v,turnSignal(v,street,locks,now));
  }
  for(const [v,key] of locks.holds) locks.owners.set(v,key);
  // All vehicles in a lane see the same signals. Compute red lights and
  // occupied intersections once per lane, not for each pair of drivers.
  const signals=new Map<RoadBand,number[]>();
  const crossings=new Map<RoadBand,readonly number[]>();
  const horizontal=[...byRoad.keys()].filter(r=>!r.vertical);
  const verticalRoads=[...byRoad.keys()].filter(r=>r.vertical);
  const axes=[horizontal,verticalRoads].map(group=>[...new Set(group.map(r=>r.centerY))]);
  // Parallel lanes share the phase and the occupied junctions. Only
  // their bumper spacing and downstream queues are lane-specific.
  const shared=new Map<string,number[]>();
  for(const road of byRoad.keys()) {
    const centers=road.intersections??axes[road.vertical?0:1];
    // Even on green, never queue across a loading street. It can be
    // much narrower than the avenue intersection a few tiles ahead.
    crossings.set(road,road.serviceCrossings?[...centers,...road.serviceCrossings]:centers);
    const key=(road.vertical?"v":"h")+road.centerY;
    let closed=shared.get(key);
    if(!closed) {
      closed=centers.filter(center=>redLight(road,center,now));
      for(const other of road.vertical?horizontal:verticalRoads) {
        if(closed.includes(other.centerY)) continue;
        const service=road.serviceCrossings?.includes(other.centerY);
        if(!service && road.intersections && !centers.includes(other.centerY)) continue;
        const row=byRoad.get(other)!;
        // An approaching delivery requests a gap just like an avenue.
        // Do not stop through traffic for an unused loading street.
        // If a turning truck cannot merge, let the vehicles beyond it
        // drain on their next green without refilling the same pocket.
        // The truck still waits for its own green and a clear turn.
        const demand=service && row.some(v=>{
          const distance=(road.centerY-v.x)*v.direction;
          if(v.state==="depot" || distance<=0 || distance>=14) return false;
          const turn=v.journey?.turns[0];
          return redLight(road,other.centerY,now) || turn?.road.centerY===road.centerY &&
            distance<=approach(v.road,road.centerY,v.direction)+v.length/2+1.5;
        });
        if(demand) closed.push(other.centerY);
        else for(const v of row) if(committed(v,road.centerY)) {
          closed.push(other.centerY);
          break;
        }
      }
      shared.set(key,closed);
    }
    signals.set(road,closed);
  }
  // A lane through an observed district runs end to end. Keep sleeping
  // cars in the collision index. Clear turns, occupied junctions, active
  // services, garage exits and their receiving roads before suspending.
  const moving=new Set<RoadBand>();
  if(districts) for(const [road,row] of byRoad) {
    if(districts.corridor(!!road.vertical,road.centerY)) moving.add(road);
    for(const v of row) {
      const turn=v.journey?.turns[0];
      if(turn && (v.journey?.reserved || Math.abs(turn.road.centerY-v.x)<24)) {
        moving.add(road);moving.add(turn.road);
      }
      if(v.request || v.owner || v.maneuver || v.berth?.motion || v.state==="service" ||
        v.kind==="truck" || v.managed && !v.circulating) moving.add(road);
    }
    if(!moving.has(road) && row.some(v=>crossings.get(road)!.some(c=>committed(v,c)))) moving.add(road);
  }
  const transposed = people.map(({x,y})=>({x:y,y:x}));
  // A turning driver can block both streets and every parallel lane.
  // Index the same locks by axis once instead of scanning the whole city.
  const locked=streetIndex();
  for(const owner of locks.owners.keys()) {
    const turn=owner.journey?.turns[0];
    if(!turn) continue;
    locked(owner.road).push(owner);
    locked(turn.road).push(owner);
  }
  const walkers=new Map<RoadBand,Point[]>();
  const avenueWalkers=new Map<string,Point[]>();
  for (const lane of lanes) {
    const vertical = lane[0].road.vertical;
    const road=lane[0].road;
    if(districts && !moving.has(road)) {
      for(const car of lane) car.clock=now;
      continue;
    }
    // A passenger on the sidewalk at the end of a zebra crossing is
    // outside the carriageway. The host also supplies the next walking
    // tile, so an approaching pedestrian still reserves the crossing.
    let nearby=walkers.get(road);
    if(!nearby) {
      const radius=road.sidewalk??road.edge??1.8;
      // Parallel island lanes share the same curb and pedestrian envelope.
      const key=road.edge && [vertical,road.centerY,radius].join("/");
      if(key) nearby=avenueWalkers.get(key);
      if(!nearby) {
        nearby=(vertical?transposed:people).filter(p=>Math.abs(p.y-road.centerY)<radius &&
          (road.edge || road.crossings.some(x=>Math.abs(x-p.x)<.55)));
        if(key) avenueWalkers.set(key,nearby);
      }
      walkers.set(road,nearby);
    }
    const blocking=locked(road);
    const sign=lane[0].direction;
    // Work from the front of each lane. A following driver sees the
    // updated rear bumper, regardless of the vehicle creation order.
    lane.sort((a,b)=>sign*(b.x-a.x));
    const closed=signals.get(road)!;
    const stops:number[]=[];
    if(road.walkSignal?.(now/1000,!!vertical)) for(const at of road.crossings) stops.push(at*sign-1.4);
    for(const car of byRoad.get(road)!) if(car.acrossLane && car.direction!==sign)
      stops.push(car.x*sign-car.length/2-.55);
    for(const car of driveway) if(car.road===road && car.direction!==sign)
      stops.push((car.berth!.motion==="out"?car.berth!.here.x:car.berth!.destination.x)*sign-car.length/2-.55);
    const junctions=crossings.get(road)!;
    const limits:number[]=[];
    for(let index=0;index<lane.length;index++) {
      const v=lane[index];
      if(v.journey?.reserved) {limits.push(Infinity);continue;}
      const front=v.x*sign+v.length/2;
      let stop=front+Math.min(turns.get(v)??Infinity,blocking.length?lockLimit(v,blocking):Infinity);
      for(const center of closed) {
        // A stop line lies at or upstream of its center. Even the
        // longest protected zebra cannot bring a farther center closer.
        const at=center*sign;
        if(at<front-.0001 || at-stop>crossEdge(road,center)+profiles.bus.length+2*crossingMargin) continue;
        const line=center*sign-stopOffset(v,center);
        if(line>=front-.0001 && line<stop) stop=line;
      }
      for(const line of stops) if(line>=front-.0001 && line<stop) stop=line;
      // Keep a full vehicle length downstream before entering a junction.
      // Otherwise a queue at the next driveway can block both phases.
      for(const center of junctions) {
        const gap=center*sign-front;
        if(gap<0 || gap>21 || v.journey?.turns[0]?.road.centerY===center) continue;
        const line=center*sign-stopOffset(v,center);
        if(line<front-.0001 || line>front+9) continue;
        let downstream=stop;
        const lead=lane[index-1];
        if(lead)
          downstream=Math.min(downstream,lead.x*sign-lead.length/2-.59-(1-grip)*.72);
        downstream=beforeStripes(road,sign,front,v.length,downstream);
        if(downstream<center*sign+crossEdge(road,center)+v.length) stop=Math.min(stop,line);
      }
      limits.push(stop-v.length/2);
    }
    let last=now;
    for(const car of lane) if(car.clock>=0) last=Math.min(last,car.clock);
    // Subdivide the host tick so braking cannot skip a stop.
    let seconds = last < 0 ? 0 : Math.max(0, Math.min(0.2, (now - last) / 1000));
    for (const car of lane) car.clock = now;
    while (seconds > 1e-8) {
      const dt = Math.min(seconds, 1 / 20);
      for (let i=0;i<lane.length;i++) {
        const v=lane[i];
        if(v.journey?.curve!==undefined || v.berth?.motion || v.maneuver) continue;
        const signal=Math.max(0,limits[i]-sign*v.x);
        advance(v,lane[i-1],nearby,dt,signal,grip);
      }
      seconds -= dt;
    }
  }
}
