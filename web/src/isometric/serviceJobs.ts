import type { Point } from "../../../src/protocol.js";
import type { TrafficVehicle } from "./traffic.js";
import { profiles, type VehicleKind } from "./trafficRoutes.js";

export interface ActorPose extends Point {
  id: string;
  sprite: string;
  action: string;
  facing: number;
  phase: number;
  label?: string;
  opacity?: number;
  dy?: number;
}

export interface StreetCall {
  id: string;
  kind: VehicleKind;
  road: string;
  side: 1 | -1;
  at: number;
  curb: number;
  start: number;
  destination: number;
  encounter?: { x:number; speed:number; escape:number };
  stage: "walking" | "incident" | "waiting" | "responding" | "helping" | "leaving" | "unloading" | "arrived" | "away";
  elapsed: number;
  car?: TrafficVehicle;
  passenger?: TrafficVehicle;
  trips: number;
}

export const purpose = {
  taxi: ["Shopping finished", "Taxi, please!", "Taxi on the way", "Getting in", "Ride complete"],
  police: ["Walking home", "Bag stolen!", "Patrol responding", "Taking a report", "Report filed"],
  ambulance: ["Out for a walk", "Bike accident!", "Medic on the way", "First aid", "To the clinic"],
  bus: ["Going to work", "Waiting for bus", "Bus approaching", "Boarding", "In transit"]
};

// These are trips and sidewalk encounters, independent of whether a car exists.
export function streetCalls(): StreetCall[] {
  function call(kind:VehicleKind, road:string, side:1|-1, at:number, curb:number, start:number, destination=at):StreetCall {
    const encounter = kind==="ambulance" || kind==="police" ?
      {x:at+Math.sign(at-start)*3,speed:kind==="ambulance"?1.42:1.04,escape:0} : undefined;
    return {id:kind+"-"+road,kind,road:road+"-avenue",side,at,curb,start,destination,encounter,stage:"walking",elapsed:0,trips:0};
  }
  return [
    call("ambulance","plaza",1,40,47,37,61),
    call("taxi","plaza",-1,32,43,38,13),
    call("police","station",1,32,29,36),
    call("bus","station",-1,36,23,41,16),
    call("taxi","market",1,40,20,35,62),
    call("bus","garden",1,32,57,25,58),
    call("police","north",-1,16,7,12),
    call("ambulance","harbor",-1,45,62,42,33)
  ];
}

export function requestHelp(call:StreetCall) {
  if (call.stage !== "incident") return false;
  call.stage = "waiting";
  call.elapsed = 0;
  return true;
}

function assign(call:StreetCall, fleet:TrafficVehicle[]) {
  const distance = (v:TrafficVehicle) => (call.at-v.x)*call.side;
  const car = fleet.filter(v=>v.kind===call.kind && v.direction===call.side && v.road.id===call.road &&
    !v.request && v.served && distance(v)>v.speed*v.speed/(3*profiles[v.kind].acceleration)+1)
    .sort((a,b)=>distance(a)-distance(b))[0];
  if (!car) return;
  car.request=call.id;
  car.stop=call.at;
  car.served=false;
  call.car=car;
  call.stage="responding";
  call.elapsed=0;
}

export function stepCalls(calls:StreetCall[], fleet:TrafficVehicle[], dt:number) {
  for (const call of calls) {
    call.elapsed += dt;
    const other=call.encounter;
    if (other && call.stage!=="walking") other.escape+=dt;
    switch (call.stage) {
      case "walking": {
        // A customer can wait alone. An incident needs the second actor at the same spot.
        if (!other && (call.kind==="ambulance" || call.kind==="police")) break;
        if (other) {
          const dx=call.at-other.x;
          other.x+=Math.sign(dx)*Math.min(Math.abs(dx),dt*other.speed);
          if (Math.abs(call.at-other.x)>.02) break;
        }
        if (call.elapsed < Math.abs(call.start-call.at)/1.28) break;
        call.stage="incident";
        call.elapsed=0;
        break;
      }
      case "incident":
        if (call.elapsed > (call.kind==="taxi" || call.kind==="bus" ? 1.2 : 4)) requestHelp(call);
        break;
      case "waiting":
        assign(call,fleet);
        break;
      case "responding":
        if (call.car?.state==="service") {
          call.stage="helping";
          call.elapsed=0;
        }
        break;
      case "helping":
        if (call.car?.state==="service") break;
        call.passenger=call.kind==="police"? undefined : call.car;
        if (call.passenger) call.passenger.request=call.id;
        call.car=undefined;
        call.stage="leaving";
        call.elapsed=0;
        break;
      case "leaving":
        if (call.passenger) {
          const car = call.passenger;
          // Finish leaving the bay on its original curve before approaching the next stop.
          if (Math.abs(car.x-call.at)<7) break;
          if (car.stop!==call.destination) {
            car.stop=call.destination;
            car.served=false;
          }
          if (car.state!=="service") break;
          call.stage="unloading";
          call.elapsed=0;
          break;
        }
        if (call.elapsed < Math.abs(call.start-call.at)/1.28) break;
        call.stage="away";
        call.elapsed=0;
        break;
      case "unloading":
        if (call.passenger?.state==="service") break;
        call.stage="arrived";
        call.elapsed=0;
        call.passenger=undefined;
        break;
      case "arrived":
        if (call.elapsed<3) break;
        call.stage="away";
        call.elapsed=0;
        call.passenger=undefined;
        break;
      case "away":
        if (call.elapsed < (call.kind==="police" || call.kind==="ambulance" ? 100 : 17)) break;
        call.trips++;
        if (other) {
          other.x=call.at+Math.sign(call.at-call.start)*3;
          other.escape=0;
        }
        call.stage="walking";
        call.elapsed=0;
        break;
    }
  }
}

const clamp = (t:number) => Math.min(1,Math.max(0,t));

export function streetActors(call:StreetCall): ActorPose[] {
  const { kind, id, stage, elapsed, at, start, curb, car, side } = call;
  const notes = purpose[kind];
  const resident = id+"/resident/"+(call.trips%4);
  const sprite = kind==="bus"?"elder":"shopper";
  if (stage==="unloading" || stage==="arrived") {
    const vehicle=call.passenger;
    const t=vehicle ? clamp(vehicle.serviceTime/profiles[kind].dwell) : 1;
    const progress=clamp((t-.1)/.52);
    const end=call.destination;
    const sidewalk=curb===23?25:curb;
    const aid=kind==="ambulance";
    const door=end+side*(aid?-1.3:kind==="bus"?1.15:0);
    const x=door+(end-door)*progress+(vehicle||aid?0:side*elapsed);
    const y=sidewalk+((vehicle?.y??sidewalk)+side*.39-sidewalk)*(1-progress);
    const opacity=vehicle?clamp(progress*5):clamp(3-elapsed);
    const poses:ActorPose[]=[{id:resident,sprite,x,y,phase:elapsed,opacity,facing:side,
      action:aid?"ride":vehicle && progress===1?"wait":"walk",label:aid?"Clinic arrival":"Arrived"}];
    if (aid && vehicle) {
      const approach = Math.min(progress,clamp((1-t)/.38));
      poses.push({id:vehicle.id+"/staff",sprite:"medic",phase:elapsed,action:t<.62?"push":"walk",
        x:door+(end-door-side*.61)*approach,y:vehicle.y+(sidewalk-vehicle.y)*approach,
        facing:side,opacity:Math.min(1,t*10,(1-t)*10)});
    }
    return poses;
  }
  const walk = clamp(elapsed * 1.28 / Math.abs(at-start));
  const arrival = stage==="walking" ? walk : stage==="leaving" ? 1-walk : 1;
  const x = start + (at-start)*arrival;
  const active = stage==="helping" && !!car;
  const t = active ? clamp(car.serviceTime/profiles[kind].dwell) : 0;
  const door = at + side*(kind==="ambulance"?-1.3:kind==="bus"?1.15:0);
  const edge = car ? car.y+side*.39 : curb;
  const boarding = kind==="police" ? 0 : clamp((t-(kind==="ambulance" ? .58 : .28))/.38);
  const citizen:ActorPose = {
    id:resident, sprite,
    phase:elapsed, action:stage==="walking"||stage==="leaving"||boarding>0?"walk":kind==="taxi"?"hail":"wait",
    x:x+(door-x)*boarding, y:curb+(edge-curb)*boarding, facing:Math.sign(at-start)*(stage==="leaving"?-1:1),
    dy:boarding?edge-curb:undefined,
    opacity:Math.min(stage==="walking"?clamp(elapsed*2):stage==="leaving"?clamp(arrival*4):1,1-clamp((boarding-.78)*5)),
    label:stage==="incident"||stage==="waiting"?notes[1]:stage==="responding"?notes[2]:
      active && t<.7?notes[3]:stage==="leaving" && !call.passenger?notes[4]:undefined
  };
  if (kind==="ambulance" && stage!=="walking" && arrival===1) citizen.action=boarding>0?"ride":"injured";
  const actors:ActorPose[] = [];
  if (stage!=="away" && !call.passenger) actors.push(citizen);
  // The other person is already approaching before the accident or theft occurs.
  if (call.encounter && stage!=="away") {
    const away = stage==="walking"?Math.abs(at-call.encounter.x)/3:clamp(call.encounter.escape/4);
    const bicycle = kind==="ambulance";
    actors.push({id:id+"/other",sprite:"citizen",phase:stage==="walking"?elapsed:call.encounter.escape,
      action:bicycle?"cycle":stage!=="walking"?"escape":"walk",facing:Math.sign(at-start)*(stage==="walking"?-1:1),
      x:at + Math.sign(at-start)*away*3, y:curb+.16, opacity:1-clamp((away-.75)*4)});
  }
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
// Stagger the starts and turnaround pauses of journeys along uninterrupted sidewalks.
const walks = [[25,47,46],[26,43,47],[27,29,47],[24,20,45],[26,16,47],[26,53,48],
  [4,29,18],[4,43,18],[54,29,68],[54,43,68],[6,57,17],[28,62,47]];
export function* pedestrians(time:number):Generator<ActorPose> {
  for (const [route,[start,y,end]] of walks.entries()) for (let n=0;n<4;n++) {
    const id = 4*route+n;
    const speed = .85 + (id*13%7)/10;
    const travel = (end-start)/speed;
    const half = travel + 2 + id%3;
    const t = (time + id*5.38)%(half*2);
    const facing = t<half?1:-1;
    const distance = Math.min(travel,t%half)*speed;
    yield {id:"neighbor/"+id,sprite:id%8?"citizen":"elder",phase:time*speed,
      x:facing>0?start+distance:end-distance,y:y+(n%2?.16:-.16),
      action:t%half<travel?"walk":"wait",facing};
  }
}
