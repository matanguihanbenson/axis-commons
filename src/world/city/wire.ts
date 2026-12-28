import type {ActorPose,CityFrame,MotorPose} from "./frame.js";

type Car=CityFrame["cars"][number];
type Motion=[index:number,phase:number,x?:number,y?:number];
type MotorChange=MotorPose | number | [index:number,x:number,y:number,speed:number,heading?:number];
type Delta=Omit<CityFrame,"type"|"actors"|"cars"|"motors"> & {
  motors?:MotorChange[];
  type:"city-delta";
  base:number;
  actors:Array<ActorPose|Motion>;
  cars:Array<Car|null|[number,number,number]>;
};

// No coordinate quantization. A changed pose with the same appearance
// references the exact prior row, even if a rider just left the roster.
function sameAppearance(p:ActorPose,q:ActorPose) {
  return p.sprite===q.sprite && p.action===q.action && p.facing===q.facing &&
    p.dy===q.dy && p.opacity===q.opacity && p.label===q.label && p.callId===q.callId &&
    p.vehicleModel===q.vehicleModel && p.home?.[0]===q.home?.[0] &&
    p.home?.[1]===q.home?.[1] && p.home?.[2]===q.home?.[2];
}

function carChange(c:Car,p?:Car):Delta["cars"][number] {
  if(!p || c.length!==p.length) return c;
  for(let i=2;i<c.length;i++) if(i!==9 && p[i]!==c[i]) return c;
  if(p[0]===c[0] && p[1]===c[1] && p[9]===c[9]) return null;
  return typeof c[9]==="number"?[c[0],c[1],c[9]]:c;
}

function motorChanges(rows:MotorPose[],before:MotorPose[]):MotorChange[] {
  // Identity can move to another row as vehicles enter and leave tunnels.
  const index=new Map(before.map((r,i)=>[r[0],i]));
  return rows.map((r):MotorChange=>{
    const i=index.get(r[0]);
    if(i===undefined) return r;
    const b=before[i];
    if(b[4]!==r[4] || b[5]!==r[5] || b.length!==r.length || b[7]!==r[7] || b[8]!==r[8]) return r;
    if(b[3]!==r[3]) return [i,r[1],r[2],r[6],r[3]];
    return b[1]===r[1] && b[2]===r[2] && b[6]===r[6]?i:[i,r[1],r[2],r[6]];
  });
}

function motorRow(row:MotorChange,previous:MotorPose[]):MotorPose {
  if(typeof row==="number") return previous[row];
  if(row.length>=7) return row as MotorPose;
  const [i,x,y,speed,heading]=row as [number,number,number,number,number?];
  const restored:MotorPose=[...previous[i]];
  restored[1]=x; restored[2]=y; restored[3]=heading??restored[3]; restored[6]=speed;
  return restored;
}

export function changes(frame:CityFrame,base:CityFrame,regional=false):Delta {
  const index=new Map(base.actors.map((p,i)=>[p.id,i]));
  return {...frame,type:"city-delta",base:base.clock,
    motors:regional && frame.motors && base.motors?motorChanges(frame.motors,base.motors):frame.motors,
    cars:frame.cars.map((c,i)=>carChange(c,base.cars[i])),
    actors:frame.actors.map((p):ActorPose|Motion=>{
      const i=index.get(p.id);
      if(i===undefined) return p;
      const q=base.actors[i];
      if(!sameAppearance(p,q)) return p;
      return p.x===q.x && p.y===q.y?[i,p.phase]:[i,p.phase,p.x,p.y];
    })
  };
}

export function restoreFrame(delta:Delta,previous?:CityFrame):CityFrame|undefined {
  if(!previous || previous.clock!==delta.base || previous.place!==delta.place) return;
  const {base,actors,cars,motors,...frame}=delta;
  return {...frame,type:"city",
    ...(motors?{motors:motors.map(row=>motorRow(row,previous.motors??[]))}:{}),
    cars:cars.map((row,i):Car=>{
      if(!row) return previous.cars[i];
      if(row.length!==3) return row;
      const copy:Car=[...previous.cars[i]];
      copy[0]=row[0];copy[1]=row[1];copy[9]=row[2];
      return copy;
    }),
    actors:actors.map(row=>{
      if(!Array.isArray(row)) return row;
      const p=previous.actors[row[0]];
      return {...p,phase:row[1],x:row[2]??p.x,y:row[3]??p.y};
    })
  };
}

// Only shared, place-wide snapshots enter this cache. A private journey
// never becomes another player's baseline. Slow and new clients get a
// complete snapshot after any gap in the ordered WebSocket stream.
export class CityWire {
  private sent=new WeakMap<object,CityFrame>();
  private views=new Map<string,{current:CityFrame;previous?:CityFrame;patch?:string;full?:string}>();
  constructor(readonly regional=false) {}

  forget(socket:object) {this.sent.delete(socket);}

  packet(socket:object,frame:CityFrame) {
    const place=frame.place??"town-square";
    let view=this.views.get(place);
    if(view?.current!==frame) {
      view={current:frame,previous:view?.current};
      this.views.set(place,view);
    }
    const base=this.sent.get(socket);
    this.sent.set(socket,frame);
    if(base && base===view.previous)
      return view.patch??=JSON.stringify(changes(frame,base,this.regional));
    return view.full??=JSON.stringify(frame);
  }
}
