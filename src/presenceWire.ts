import type {World} from "./world/world.js";

type Roster=ReturnType<World["getSnapshot"]> & {
  plans:ReturnType<World["getPlansForMember"]>;
  planRequests:ReturnType<World["getPlanRequestsForMember"]>;
};
type Row=Roster["members"][number];
type Revision={sequence:number;place:string;revision:string};
export type Presence=Roster & Revision & {type:"presence"};
type Patch=Omit<Presence,"type"|"members"|"lots"> & {
  type:"roster";base:number;members:(number|Row)[];lots?:Roster["lots"];
};

// Public entries have a fresh identity per publication, shared across the
// audience. Private entries always belong to a single member and socket.
export class PresenceWire {
  private previous=new WeakMap<object,Revision & {member:string;rows:string[];lots:string;life:Roster["life"]}>();
  private encoded=new WeakMap<object,string>();
  private encode(value:object) {
    let row=this.encoded.get(value);
    if(row===undefined) this.encoded.set(value,row=JSON.stringify(value));
    return row;
  }
  packet(socket:object,member:string,data:Roster) {
    const {members,lots,place,revision}=data;
    const old=this.previous.get(socket);
    const sequence=(old?.sequence??0)+1;
    const current={member,place,revision,sequence,life:data.life,rows:members.map(m=>this.encode(m)),lots:this.encode(lots)};
    this.previous.set(socket,current);
    if(!old || old.member!==member || old.place!==place || old.revision!==revision)
      return JSON.stringify({type:"presence",...data,sequence});
    // A number reuses only that socket's same row. A moved or replaced
    // member always travels in full. All other private fields replace the old ones.
    const patch:Patch={...data,type:"roster",base:old.sequence,sequence,
      members:members.map((m,i)=>current.rows[i]===old.rows[i]?i:m),
      life:current.life===old.life?undefined:data.life,
      lots:current.lots===old.lots?undefined:lots};
    return JSON.stringify(patch);
  }
}

export function restoreRoster(patch:Patch,previous?:Presence):Presence|undefined {
  if(!previous || previous.sequence!==patch.base || previous.place!==patch.place ||
     previous.revision!==patch.revision || patch.sequence!==patch.base+1) return;
  const {base,members,lots,...rest}=patch;
  const rows:Row[]=[];
  for(const m of members) {
    if(typeof m==="number" && (m!==rows.length || !previous.members[m])) return;
    rows.push(typeof m==="number"?previous.members[m]:m);
  }
  return {...rest,type:"presence",members:rows,lots:lots??previous.lots,life:rest.life??previous.life};
}
