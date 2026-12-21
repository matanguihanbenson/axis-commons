import type {Point,ServerResult} from "../../protocol.js";
import {bays,beside,connections,deckAt,deckId,garageName,lift,manoeuvreMs,near,publicGarages,
  type CarView,type GarageView,type MotorIntent,type Registration} from "./decks.js";
import {leave,parked,type Garage} from "./parking.js";
import type {TrafficVehicle} from "./traffic.js";
import type {ActorPose} from "./frame.js";
import {CROSS_TRAFFIC,TRAFFIC_ROADS} from "./cityLayout.js";
import type {Sign} from "./navigation.js";

const find=(id?:string)=>publicGarages.find(g=>g.id===id);
export type ParkingFiles={
  load():Array<[string,Registration]>;
  save(rows:Array<[string,Registration]>):void;
};
const ok:ServerResult={ok:true};
const fail=(message:string):ServerResult=>({ok:false,message});
type Transfer=(owner:string,place:string,at:Point)=>boolean;
interface Keys {
  car:CarView;
  vehicle:TrafficVehicle;
  reservation?:number;
  away?:string;
  tourAt?:Point;
  tourHeading?:number;
}
const limits=[1.35,2.4,3.5,4.5];

export class PlayerCars {
  private readonly keys=new Map<string,Keys>();
  private readonly leases=new Map<string,Set<number>>();
  touringModel(id:string,place:string) {
    const k=this.keys.get(id);
    return k?.car.phase==="parked" && (k.away??"town-square")===place ? k.car.model:undefined;
  }
  valet(id:string,place:string,at:Point,heading=0) {
    const k=this.keys.get(id);
    if(!k) return;
    k.away=place==="town-square"?undefined:place;
    k.tourAt={...at};k.tourHeading=heading;
  }
  islandCars(place:string):ActorPose[] {
    const result:ActorPose[]=[];
    for(const [id,k] of this.keys) if(k.tourAt && (k.away??"town-square")===place) {
      result.push({id:"owner-car/"+id,sprite:"ownedcar",action:"transfer",phase:0,
        x:k.tourAt.x,y:k.tourAt.y,facing:Math.cos(k.tourHeading??0),dy:Math.sin(k.tourHeading??0),vehicleModel:k.car.model});
    }
    return result;
  }
  reserveHomeBay(g:Garage) {
    let leased=this.leases.get(g.id);
    if(!leased) this.leases.set(g.id,leased=new Set());
    for(let i=bays.length-1;i>=0;i--) if(this.free(g.id,i)) {
      leased.add(i);
      return i;
    }
  }
  private storage?:ParkingFiles;

  attach(storage:ParkingFiles) {
    this.storage=storage;
    for(const [id,entry] of storage.load()) {
      if(find(entry.garage) && Number.isInteger(entry.model) && entry.model>=0 && entry.model<40 &&
        Number.isInteger(entry.bay) && bays[entry.bay] && this.free(entry.garage,entry.bay))
        this.register(id,entry);
    }
  }

  private register(id:string,entry:Registration) {
    const g=find(entry.garage)!;
    const v=parked(g,g,entry.model);
    v.id="owned/"+id;
    v.owner=id;
    const keys:Keys={vehicle:v,car:{...entry,started:0,gear:2,phase:"parked"}};
    this.keys.set(id,keys);
    return keys;
  }

  private persist() {
    this.storage?.save([...this.keys].map(([id,{car}])=>[id,{garage:car.garage,model:car.model,bay:car.bay}]));
  }

  private free(id:string,bay:number,except?:string) {
    if(this.leases.get(id)?.has(bay)) return false;
    for(const [member,k] of this.keys) if(member!==except &&
      (k.car.garage===id && k.car.bay===bay ||
       k.car.destination===id && k.reservation===bay)) return false;
    return true;
  }

  private slot(g:Garage,except?:string) {
    return bays.findIndex((_,i)=>this.free(g.id,i,except));
  }

  seated(id:string) {
    const entry=this.keys.get(id);
    return !!entry && entry.car.phase!=="parked";
  }

  view(place:string,id:string):GarageView {
    const g=deckAt(place);
    const entry=this.keys.get(id),car=entry?.away?undefined:entry?.car;
    const reserved=g?bays.flatMap((_,i)=>this.free(g.id,i,id)?[]:[i]):undefined;
    return {car:car?{...car}:undefined,reserved,vehicles:g?[...this.keys].flatMap(([owner,{car,away}])=>
      !away && car.garage===g.id && car.phase!=="street"?[{...car,destination:undefined,owner}]:[]):[]};
  }

  handle(id:string,place:string,at:Point,intent:MotorIntent,now:number,move:Transfer):ServerResult {
    const {command,target,value}=intent;
    const deck=deckAt(place),k=this.keys.get(id);
    const car=k?.car;
    if(command==="enter") {
      const g=find(target);
      if(!g || place!=="town-square" || this.seated(id) || !(near(at,g) || near(at,g.door)))
        return fail("Walk to the parking entrance or building door first.");
      return move(id,deckId(g.id),lift)?ok:fail("The lift is busy. Try again.");
    }
    if(car?.phase==="street" && k) return this.control(k,command,now);
    if(!deck) return fail("Enter an underground car park first.");
    if(command==="street") {
      if(this.seated(id) || !near(at,lift)) return fail("Get out and walk to the lift first.");
      return move(id,"town-square",target==="ramp"?{x:deck.x,y:deck.y}:deck.door)?ok:fail("Exit occupied. Try again.");
    }
    if(command==="register") {
      if(k) return fail("You already own a car. Use My car to find it.");
      if(!near(at,lift) || typeof value!=="number" || !Number.isInteger(value) || value<0 || value>=40)
        return fail("Choose a car at the kiosk beside the lift.");
      const bay=this.slot(deck);
      if(bay<0) return fail("All six spaces are taken. Try another car park.");
      this.register(id,{garage:deck.id,bay,model:value});
      try {this.persist();} catch {
        this.keys.delete(id);
        return fail("The car could not be saved. Check local disk space and try again.");
      }
      return ok;
    }
    if(!k || !car || car.garage!==deck.id) return fail("Your car is not in this garage.");
    if(command==="board" && car.phase==="parked") {
      if(!near(at,beside(car.bay))) return fail("Walk to your driver's door first.");
      car.phase="seated";
      return ok;
    }
    if(command==="out" && car.phase==="seated") {
      if(!move(id,place,beside(car.bay))) return fail("The door is blocked. Try again.");
      car.phase="parked";
      return ok;
    }
    if(command==="drive" && car.phase==="seated") {
      const destination=connections(deck).find(g=>g.id===target);
      if(!destination) return fail("Choose a connected garage.");
      const bay=this.slot(destination);
      if(bay<0) return fail("That garage is full. Choose another.");
      if(this.busy(deck,id) || [...this.keys.values()].some(other=>other.car.garage===deck.id && other.car.phase==="arrived")) return fail("Another car is using the ramp. Wait for it to clear.");
      car.destination=destination.id;
      k.reservation=bay;
      car.started=now;
      car.phase="exiting";
      return ok;
    }
    if(command==="cancel" && car.phase==="exiting") {
      car.destination=undefined;
      k.reservation=undefined;
      car.phase="seated";
      return ok;
    }
    if(command==="park" && car.phase==="arrived") {
      if(typeof value!=="number" || !Number.isInteger(value) || !bays[value] || !this.free(deck.id,value,id))
        return fail("Select an open bay.");
      if(this.busy(deck,id)) return fail("Let the car in the aisle finish parking first.");
      car.bay=value;
      car.phase="parking";
      car.started=now;
      return ok;
    }
    return fail("Finish the current manoeuvre first.");
  }

  private busy(g:Garage,except:string) {
    return [...this.keys].some(([id,{car}])=>id!==except && car.garage===g.id &&
      (car.phase==="parking" || car.phase==="exiting"));
  }

  private control(k:Keys,command:string,now:number):ServerResult {
    const v=k.vehicle,c=k.car;
    if(command==="faster" || command==="slower" || command==="brake") {
      c.gear=Math.min(3,Math.max(0,c.gear+(command==="faster"?1:command==="slower"?-1:0)));
      v.cruise=limits[c.gear];
      // Release the brake if a tab is lost so a shared lane cannot be held forever.
      v.brakeUntil=command==="brake"?now+4500:0;
      return ok;
    }
    if(command!=="left" && command!=="right") return fail("Park before getting out.");
    if(v.berth?.motion || v.journey?.reserved || v.state==="service") return fail("Finish the turn or ramp first.");
    const ahead=(v.road.vertical?TRAFFIC_ROADS:CROSS_TRAFFIC)
      .filter(r=>(r.centerY-v.x)*v.direction>=10).sort((a,b)=>(a.centerY-b.centerY)*v.direction)[0];
    if(!ahead) return fail("No junction ahead. Continue to your garage.");
    const direction=(v.direction*(command==="left"?-1:1)*(v.road.vertical?-1:1)) as Sign;
    const options=publicGarages.filter(g=>g.id!==c.garage && this.slot(g,v.owner)>=0 &&
      (v.road.vertical?g.road===ahead && (g.x-v.road.centerY)*direction>=8:
        (g.road.centerY-v.road.centerY)*direction>=9 && Math.abs(g.x-ahead.centerY)>=8))
      .sort((a,b)=>Math.abs(a.x-(v.road.vertical?v.road:ahead).centerY)+Math.abs(a.road.centerY-(v.road.vertical?ahead:v.road).centerY)
        -Math.abs(b.x-(v.road.vertical?v.road:ahead).centerY)-Math.abs(b.road.centerY-(v.road.vertical?ahead:v.road).centerY));
    const g=options[0];
    if(!g) return fail("No open parking on that turn. Continue straight.");
    const turns=[{road:ahead,direction}];
    if(!v.road.vertical) turns.push({road:g.road,direction:g.x>ahead.centerY?1:-1});
    v.journey={at:g.x,label:garageName(g),turns};
    v.berth!.destination=g;
    v.served=true;v.stop=Infinity;
    c.destination=g.id;
    k.reservation=this.slot(g,v.owner);
    return ok;
  }

  step(now:number,fleet:TrafficVehicle[],move:Transfer,online:(id:string)=>boolean) {
    let changed=false;
    for(const [id,k] of this.keys) {
      const {car,vehicle:v}=k;
      if(car.phase==="exiting" && now-car.started>=manoeuvreMs) {
        const g=find(car.destination)!;
        if(!leave(v,g,g.x>v.x?1:-1,fleet,garageName(g))) continue;
        v.cruise=limits[car.gear];v.brakeUntil=0;v.clock=now;
        if(!fleet.includes(v)) fleet.push(v);
        car.phase="street";
        move(id,"town-square",v.berth!.here.door);
        changed=true;
      } else if(car.phase==="street" && v.state==="depot" && !v.berth!.motion) {
        const g=v.berth!.here;
        car.garage=g.id;
        car.bay=k.reservation!;
        car.destination=undefined;k.reservation=undefined;
        car.phase="arrived";car.started=now;
        move(id,deckId(g.id),beside(car.bay));
        changed=true;
      } else if(car.phase==="arrived" && (!online(id) || now-car.started>45000)) {
        if(this.busy(v.berth!.here,id)) continue;
        car.started=now;car.phase="parking";changed=true;
      } else if(car.phase==="parking" && now-car.started>=manoeuvreMs) {
        car.phase=online(id)?"seated":"parked";
        move(id,deckId(car.garage),beside(car.bay));
        try {this.persist();} catch {console.warn("Local car parking could not be saved. Check disk space.");}
        changed=true;
      }
    }
    return changed;
  }
}
