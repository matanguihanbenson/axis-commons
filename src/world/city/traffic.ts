import { plaza, terminal as busTerminal } from "./transit.js";
import type { Point } from "../../protocol.js";
import { laneY, profiles, type RoadBand, type Route, type VehicleKind } from "./trafficRoutes.js";
export type { RoadBand } from "./trafficRoutes.js";

export interface TrafficVehicle extends Route, Point {
  id: string;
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
const junctionEdge=1.86;
const crossingMargin=.8;
const approaches=new WeakMap<RoadBand,Map<number,number>>();
function approach(road:RoadBand,center:number,sign:number) {
  let lines=approaches.get(road);
  if (!lines) approaches.set(road,lines=new Map());
  const cached=lines.get(sign*center);
  if (cached!==undefined) return cached;
  let buffer=junctionEdge;
  for (const crossing of road.crossings) {
    const d=(center-crossing)*sign;
    if (d>=junctionEdge && d<junctionEdge+profiles.bus.length+crossingMargin)
      buffer=Math.max(buffer,d+crossingMargin);
  }
  lines.set(sign*center,buffer);
  return buffer;
}

export function createTraffic(roads: readonly RoadBand[], width: number): TrafficVehicle[] {
  const fleet: TrafficVehicle[] = [];
  const kinds: VehicleKind[] = ["taxi", "ambulance", "taxi", "bus", "police"];
  for (const [r, road] of roads.entries()) {
    for (const direction of [1, -1] as const) {
      const count=road.centerY<72 && !road.vertical ? Math.min(15,Math.floor(width/14)) : 5;
      for (let i = 0; i < count; i++) {
        const seed = i + 7 * r + (direction === 1 ? 3 : 0);
        const station = road.id === "station-avenue";
        const kind = station ? (["taxi", "bus", "police", "ambulance", "bus"] as const)[i%5] : kinds[(seed + (road.id==="plaza-avenue" ? 2 : 0)) % kinds.length];
        const profile = profiles[kind];
        const terminal = station && kind === "bus";
        const stop = Infinity;
        const route = { road, direction, kind, terminal, stop };
        // Start at different points of an already-running depot timetable.
        // Keep the opposing axis out of occupied intersections on the first tick.
        let x=3+(i+.2+((r*3+direction+6)%6)/10)*(width-6)/count;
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
          ...route, id: road.id + "-" + direction + "-" + i, width, x, y: laneY(route, x),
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

// A change of phase never withdraws a vehicle's right to clear the junction.
// Both opposing lanes share a phase. The other street waits for the last tail.
function stopLine(car:TrafficVehicle, crossing:TrafficVehicle[], now:number, launching=false) {
  let allowed=Infinity;
  for (const other of crossing) {
    const ahead=(other.road.centerY-car.x)*car.direction-car.length/2;
    if (ahead<junctionEdge-.0001 || ahead>19) continue;
    const gap=ahead-approach(car.road,other.road.centerY,car.direction);
    if ((!launching && gap<-.0001) || gap>=allowed || gap>12) continue;
    const red=avenueGreen(other.road.centerY,car.road.centerY,now)===!!car.road.vertical;
    const d=(car.road.centerY-other.x)*other.direction;
    const committed=d>-junctionEdge-other.length/2 && d-other.length/2<
      approach(other.road,car.road.centerY,other.direction)-.0001;
    if (red || committed) allowed=Math.max(0,gap);
  }
  return allowed;
}

function advance(car: TrafficVehicle, lane: TrafficVehicle[], people: readonly Point[], dt: number, signal:number) {
  if (car.state==="depot") return;
  const profile = profiles[car.kind];
  const sign = car.direction;
  if (car.state === "service") {
    car.serviceTime += dt;
    if (car.serviceTime < profile.dwell) return;
    car.served = true;
    car.request = undefined;
    car.state = "depart";
  }
  if (sign===-1 && !car.request && car.served && car.stop===Infinity) {
    const stand=car.terminal?busTerminal:car.kind==="taxi" && car.road.id==="plaza-avenue"?plaza:undefined;
    if (stand && car.x-stand.x>=8 && car.x-stand.x<9) {
      car.stop=stand.x;
      car.served=false;
    }
  }
  const distance = car.served ? Infinity : (car.stop - car.x) * sign;
  const end=sign===1?car.width-2.5:1.5;
  const toDepot=(end-car.x)*sign;
  let clearance = Math.min(signal,toDepot);
  for (const other of lane) {
    const ahead = (other.x - car.x) * sign;
    if (ahead <= 0) continue;
    clearance = Math.min(clearance, ahead - (other.length + car.length) / 2 - 0.58);
  }
  for (const person of people) {
    if (Math.abs(person.y - car.road.centerY) > 2.28) continue;
    const gap = (person.x - car.x) * sign - car.length / 2;
    if (gap < 0 || gap > 12) continue;
    if (car.road.crossings.some(x => Math.abs(x - person.x) < 0.55)) {
      clearance = Math.min(clearance, gap - 1.05);
    }
  }
  // Reserve the whole box for a crossing. A queue on the far side must
  // have space for the tail before a vehicle can cross the stop line.
  if (clearance<12 && clearance<toDepot && clearance<distance) {
    for(const x of car.road.crossings) {
      const front=(x-car.x)*sign-car.length/2;
      // A bumper can finish the previous integration step a fraction
      // inside the margin. Keep holding it until the entire exit clears.
      if (front>=0 && front+car.length+crossingMargin>clearance+.0001) {
        clearance=Math.min(clearance,Math.max(0,front-crossingMargin));
      }
    }
  }
  const available = Math.max(0, Math.min(distance, clearance));
  const slope = (laneY(car, car.x + 0.05) - laneY(car, car.x - 0.05)) / 0.1;
  const cruise = car.cruise * (1 + 0.052 * Math.sin(car.x * 0.37 + car.cycle));
  const braking = profile.acceleration * 1.65;
  const target = Math.min(cruise, Math.sqrt(2 * braking * available), clearance < distance && clearance<toDepot ? Math.max(0, clearance * 1.55) : Infinity);
  const delta = Math.max(-braking * dt, Math.min(target - car.speed, profile.acceleration * dt));
  car.speed += delta;
  const travel = Math.min(available, car.speed * dt / Math.hypot(1, slope));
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
  let required=car.length/2+.9;
  for (const x of car.road.crossings) {
    const distance=Math.abs(x-car.x);
    if (distance<car.length/2+crossingMargin)
      required=Math.max(required,distance+car.length+crossingMargin+.6);
  }
  if (fleet.some(other=>other.road===car.road && other.direction!==car.direction &&
      other.state!=="depot" && Math.abs(car.x-other.x)<required+other.length/2)) return;
  // At a short block the first signal's stop line can lie inside the
  // garage itself. A departing bus has no prior right of way there.
  const direction=car.direction===1?-1:1;
  const crossing=fleet.filter(other=>!!other.road.vertical!==!!car.road.vertical);
  if (stopLine({...car,direction},crossing,now,true)<required-car.length/2) return;
  car.direction=direction;
  car.cycle++;
  car.stop=Infinity;
  car.served=true;
  car.y=laneY(car,car.x);
  car.cruise=profiles[car.kind].cruise*(.88+car.cycle*.073%.26);
  car.state="depart";
}

export function stepTraffic(fleet: TrafficVehicle[], people: readonly Point[], now: number) {
  const lanes = new Map<string, TrafficVehicle[]>();
  for (const car of fleet) {
    if(car.state==="depot") dispatchDepot(car,fleet,now);
    const key = car.road.id + car.direction;
    if (!lanes.has(key)) lanes.set(key, []);
    lanes.get(key)!.push(car);
  }
  const across = fleet.filter(v=>v.road.vertical);
  const along = fleet.filter(v=>!v.road.vertical);
  const transposed = people.map(({x,y})=>({x:y,y:x}));
  for (const lane of lanes.values()) {
    const vertical = lane[0].road.vertical;
    const crossing = vertical ? along : across;
    const road=lane[0].road;
    const nearby=(vertical?transposed:people).filter(p=>Math.abs(p.y-road.centerY)<2.28);
    const relevant=lane.map(v=>crossing.filter(c=>Math.abs(c.road.centerY-v.x)<23));
    const last = lane[0].clock;
    // Subdivide the host tick so braking cannot skip a stop.
    let seconds = last < 0 ? 0 : Math.max(0, Math.min(0.2, (now - last) / 1000));
    for (const car of lane) car.clock = now;
    while (seconds > 0) {
      const dt = Math.min(seconds, 1 / 60);
      for (let i=0;i<lane.length;i++) advance(lane[i],lane,nearby,dt,stopLine(lane[i],relevant[i],now));
      seconds -= dt;
    }
  }
}
