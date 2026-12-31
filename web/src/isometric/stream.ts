import {TOWN_SQUARE_HEIGHT} from "../../../src/world/townSquareLayout.js";
import type {Point} from "../../../src/protocol.js";
import type { CityFrame,MotorPose } from "../../../src/world/city/frame.js";
import {blendPassage} from "../../../src/world/city/tunnel.js";
import {worldX,worldY} from "./projection.js";

// Play confirmed poses on simulation time. The host can deliver several
// successive ticks together after a late callback. Their wall timestamps
// may be nearly identical even though the cars moved for 200 ms.
export class CityStream {
  private frames:CityFrame[]=[];
  private motorIndex=new WeakMap<CityFrame,Map<string,MotorPose>>();
  private origin=Infinity;
  private delay=135;
  private receivedAt?:number;
  private cursor?:number;
  private lastSample=0;
  private index=new WeakMap<CityFrame,Map<string,CityFrame["actors"][number]>>();

  clear() {
    this.frames=[];
    this.origin=Infinity;
    this.cursor=undefined;
    this.delay=135;
    this.receivedAt=undefined;
  }

  receive(frame:CityFrame,now=Date.now()) {
    const last=this.frames.at(-1);
    if (last && frame.clock<=last.clock) return;
    // Include transport and scheduling jitter in the reserve. Shrink it
    // slowly on recovery so a burst never plays in a single render frame.
    const offset=now-frame.clock;
    if(offset-this.origin>1500) this.origin=offset;
    this.origin=Math.min(this.origin,offset);
    // A late 200 ms batch can land exactly on the simulation clock.
    // Offset alone misses the dry spell between these deliveries.
    const late=this.receivedAt===undefined?0:Math.max(0,now-this.receivedAt-100);
    this.receivedAt=now;
    this.delay=Math.max(135,this.delay-4,Math.min(340,135+Math.max(late,offset-this.origin)));
    this.frames.push(frame);
    if (this.frames.length>8) this.frames.shift();
  }

  sample(now=Date.now(),camera?:Point & {scale:number},width=0,height=0):CityFrame|undefined {
    const latest=this.frames.at(-1);
    if(!latest) return;
    const desired=now-this.origin-this.delay;
    let target=desired;
    const dt=now-this.lastSample;
    if(this.cursor!==undefined && dt>=0 && dt<700) {
      // Ease through short under-runs. Never walk past the newest pose,
      // rewind a red light or race through a queue to catch up.
      const normal=this.cursor+dt;
      const correction=Math.min(dt*.18,Math.max(-dt*.22,desired-normal));
      target=normal+correction;
      const margin=latest.clock-this.cursor;
      if(margin<80 && dt<100 && margin>1 && now-this.receivedAt!>100) {
        // Spend the remaining confirmed motion gradually when a packet
        // is overdue. Never guess which way a driver will turn or brake.
        target=Math.min(target,this.cursor+margin*(-Math.expm1(-dt/64)));
      }
    }
    this.lastSample=now;
    this.cursor=target=Math.max(this.frames[0].clock,Math.min(target,latest.clock));
    while(this.frames.length>1 && this.frames[1].clock<=target) this.frames.shift();
    const [a,b]=this.frames;
    if (!b || target<=a.clock) return a;
    // Keep all server poses for the map. Interpolate the expanded camera
    // region, tracked riders and their vehicles. Never cull a boarding pose.
    const halfW=camera?width*.5/camera.scale+1100:Infinity;
    const halfH=camera?height*.7/camera.scale+750:Infinity;
    const near=(x:number,y:number)=>!camera ||
      Math.abs(worldX(x,y,TOWN_SQUARE_HEIGHT)-camera.x)<=halfW &&
      Math.abs(worldY(x,y)-camera.y)<=halfH;
    const tracking=new Set<number>();
    for(const r of a.riders) if(!r.npc && r.pickup?.driver!=null) tracking.add(r.pickup.driver);
    for(const d of a.drivers??[]) if(d.id) tracking.add(d.index);
    const t=(target-a.clock)/(b.clock-a.clock);
    const mix=(x:number,y:number)=>x+(y-x)*t;
    let actors=this.index.get(b);
    if(!actors) this.index.set(b,actors=new Map(b.actors.map(p=>[p.id,p])));
    const rotate=(x:number,y:number)=>x+t*Math.atan2(Math.sin(y-x),Math.cos(y-x));
    let motors=this.motorIndex.get(b);
    if(!motors && b.motors) this.motorIndex.set(b,motors=new Map(b.motors.map(p=>[p[0],p])));
    const v=a.journey,w=b.journey;
    const underwater=v && w && !v.onRoad && !w.onRoad?blendPassage(v,w,t):undefined;
    const journey=underwater??(v && w && v.place===w.place && v.stage===w.stage && Math.hypot(w.x-v.x,w.y-v.y)<3 ?
      {...v,x:mix(v.x,w.x),y:mix(v.y,w.y),z:mix(v.z,w.z),heading:rotate(v.heading,w.heading),u:mix(v.u,w.u),
        distance:v.distance!=null && w.distance!=null?mix(v.distance,w.distance):v.distance}:v);
    return {...a,clock:target,serverNow:mix(a.serverNow,b.serverNow),journey,
      motors:a.motors?.map((p):MotorPose=>{
        if(!near(p[1],p[2])) return p;
        const q=motors?.get(p[0]);
        if(!q || (p[1]-q[1])**2+(p[2]-q[2])**2>9) return p;
        return [p[0],mix(p[1],q[1]),mix(p[2],q[2]),rotate(p[3],q[3]),p[4],p[5],p[6],
          p[7]!=null && q[7]!=null?mix(p[7],q[7]):p[7],mix(p[8]??0,q[8]??0)];
      }),
      cars:a.cars.map((car,i)=>{
        const next=b.cars[i];
        if(car===next || car[2]==="depot" || !next || !near(car[0],car[1]) && !car[3] && !tracking.has(i)) return car;
        const [x,y,state,job,direction,vertical,heading,target,ramp,speed,door]=car;
        if((next[0]-x)**2+(next[1]-y)**2>64) return car;
        let angle=heading;
        if (angle!=null || next[6]!=null) {
          const straight=(d:number,v:number)=>v?d*Math.PI/2:d<0?Math.PI:0;
          angle??=straight(direction,vertical);
          const delta=(next[6]??straight(next[4],next[5]))-angle;
          angle+=t*Math.atan2(Math.sin(delta),Math.cos(delta));
        }
        return [mix(x,next[0]),mix(y,next[1]),state,job,direction,vertical,angle,target,ramp!=null && next[8]!=null ? mix(ramp,next[8]) : ramp,speed,door || next[10]?mix(door??0,next[10]??0):undefined];
      }),
      actors:a.actors.map(p=>{
        if(!near(p.x,p.y)) return p;
        const q=actors!.get(p.id);
        if (!q || (q.x-p.x)**2+(q.y-p.y)**2>9) return p;
        return {...p,x:mix(p.x,q.x),y:mix(p.y,q.y),
          phase:q.phase>=p.phase?mix(p.phase,q.phase):p.phase,opacity:mix(p.opacity??1,q.opacity??1)};
      })};
  }
}
