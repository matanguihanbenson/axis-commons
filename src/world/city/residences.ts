import type {Point,ServerResult} from "../../protocol.js";
import {deckId,lift,near} from "./decks.js";
import {buildingId,desk,floorOf,front,location,numbers,property,switchAt,threshold,units,
  type Address,type BuildingIntent,type ResidenceView,type Tenancy} from "./properties.js";

const ok:ServerResult={ok:true};
const fail=(message:string):ServerResult=>({ok:false,message});
type KeyFile={load():Array<[string,Tenancy]>;save(rows:Array<[string,Tenancy]>):void};
type Transfer=(member:string,place:string,p:Point)=>boolean;

export class Residences {
  private readonly keys=new Map<string,Tenancy>();
  private readonly leases=new Map<string,number[]>();
  reserveHome(building:string,seed:number) {
    const b=property(building)!;
    let leases=this.leases.get(building);
    if(!leases) this.leases.set(building,leases=[]);
    const rooms=numbers(b),taken=this.taken(building);
    // Keep two adjacent apartments available to the pilot pair, even downtown.
    const pair=units(Math.ceil(b.levels/2)).slice(0,2);
    for(let i=0;i<rooms.length;i++) {
      const unit=rooms[(seed+i)%rooms.length];
      if(!taken.includes(unit) && !pair.includes(unit)) {
        leases.push(unit);
        return unit;
      }
    }
  }

  private readonly dim=new Set<string>();
  private storage?:KeyFile;

  attach(storage:KeyFile) {
    this.storage=storage;
    for(const [id,stay] of storage.load()) {
      const valid:Tenancy={};
      for(const kind of ["apartment","hotel"] as const) {
        const addr=stay[kind],b=property(addr?.building);
        if(addr && b && b.kind===kind && numbers(b).includes(addr.unit) && !this.taken(b.id).includes(addr.unit))
          valid[kind]=addr;
      }
      this.keys.set(id,valid);
    }
  }

  private taken(building:string) {
    return (this.leases.get(building)??[]).concat([...this.keys.values()].flatMap(k=>[k.hotel,k.apartment]
      .flatMap(a=>a?.building===building?[a.unit]:[])));
  }

  private change(id:string,kind:keyof Tenancy,address?:Address) {
    const before=this.keys.get(id)??{};
    this.keys.set(id,{...before,[kind]:address});
    try {this.storage?.save([...this.keys]);}
    catch {
      this.keys.set(id,before);
      return fail("Could not save your key. Your old booking is unchanged. Check disk space and retry.");
    }
    return ok;
  }

  view(place:string,id:string):ResidenceView {
    const at=location(place);
    return {...this.keys.get(id),taken:at?.floor===0?this.taken(at.b.id):undefined,
      dim:at?.unit?this.dim.has(place):undefined};
  }

  handle(id:string,place:string,p:Point,intent:BuildingIntent,transfer:Transfer):ServerResult {
    const {action,value}=intent;
    const go=(to:string,point:Point)=>transfer(id,to,point)?ok:fail("The entrance is busy. Try again in a moment.");
    if(action==="enter") {
      const building=property(intent.building);
      if(!building || place!=="town-square" || !near(p,building.door)) return fail("Walk to the front door first.");
      return go(buildingId(building,0),front);
    }
    const at=location(place);
    if(!at) return fail("Enter the building first.");
    const {b,floor,unit}=at;
    const key=this.keys.get(id)?.[b.kind];
    if(action==="lift") {
      if(unit || !near(p,lift)) return fail("Walk to the elevator first.");
      if(value===-1 && b.garage) return go(deckId(b.id),lift);
      if(value===undefined || !Number.isInteger(value) || value<0 || value>b.levels)
        return fail("Select a floor served by this elevator.");
      return go(buildingId(b,value),lift);
    }
    if(action==="exit" && near(p,front)) {
      if(unit) return go(buildingId(b,floor),threshold(unit));
      if(floor===0) return go("town-square",b.door);
    }
    if(action==="claim" && floor===0 && near(p,desk)) {
      if(key) return fail("Return your current key at its front desk before moving.");
      if(value===undefined || !numbers(b).includes(value) || this.taken(b.id).includes(value))
        return fail("Choose a vacant room at this desk.");
      return this.change(id,b.kind,{building:b.id,unit:value});
    }
    if(action==="release" && floor===0 && near(p,desk) && key?.building===b.id) {
      const result=this.change(id,b.kind);
      if(result.ok) this.dim.delete(buildingId(b,floorOf(key.unit),key.unit));
      return result;
    }
    if(action==="unlock") {
      if(unit || floor<=0 || !key || key.building!==b.id || value!==key.unit || !units(floor).includes(value))
        return fail("This door is locked. Use your own key or visit the lobby desk.");
      if(!near(p,threshold(value))) return fail("Walk to your door first.");
      return go(buildingId(b,floor,value),front);
    }
    if(action==="lights" && unit && near(p,switchAt)) {
      if(this.dim.has(place)) this.dim.delete(place);else this.dim.add(place);
      return ok;
    }
    return fail("Walk closer to the entrance, desk or room control and try again.");
  }
}
