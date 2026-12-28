import type {ActorPose,CityFrame} from "./frame.js";

type Car=CityFrame["cars"][number];
type Motion=[index:number,phase:number,x?:number,y?:number];
type Delta=Omit<CityFrame,"type"|"actors"|"cars"> & {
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

export function changes(frame:CityFrame,base:CityFrame):Delta {
  const index=new Map(base.actors.map((p,i)=>[p.id,i]));
  return {...frame,type:"city-delta",base:base.clock,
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
  if(!previous || previous.clock!==delta.base) return;
  const {base,actors,cars,...frame}=delta;
  return {...frame,type:"city",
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

// Only shared, town-wide snapshots enter this cache. A private journey
// never becomes another player's baseline. Slow and new clients get a
// complete snapshot after any gap in the ordered WebSocket stream.
export class CityWire {
  private sent=new WeakMap<object,CityFrame>();
  private current?:CityFrame;
  private previous?:CityFrame;
  private patch?:string;
  private full?:string;

  forget(socket:object) {this.sent.delete(socket);}

  packet(socket:object,frame:CityFrame) {
    if(this.current!==frame) {
      this.previous=this.current;
      this.current=frame;
      this.full=this.patch=undefined;
    }
    const base=this.sent.get(socket);
    this.sent.set(socket,frame);
    if(base && base===this.previous)
      return this.patch??=JSON.stringify(changes(frame,base));
    return this.full??=JSON.stringify(frame);
  }
}
