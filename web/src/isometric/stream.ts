import {TOWN_SQUARE_HEIGHT} from "../../../src/world/townSquareLayout.js";
import type {Point} from "../../../src/protocol.js";
import type { CityFrame } from "../../../src/world/city/frame.js";

// Both clients display the same short interval behind the host. A late frame
// can hold a pose but never invent a new call or move through a red signal.
export class CityStream {
  private frames:CityFrame[]=[];
  private offset=Infinity;
  private index=new WeakMap<CityFrame,Map<string,CityFrame["actors"][number]>>();

  clear() {
    this.frames=[];
    this.offset=Infinity;
  }

  receive(frame:CityFrame,now=Date.now()) {
    const last=this.frames.at(-1);
    if (last && frame.clock<=last.clock) return;
    this.offset=Math.min(this.offset,now-frame.serverNow);
    this.frames.push(frame);
    if (this.frames.length>5) this.frames.shift();
  }

  sample(now=Date.now(),camera?:Point & {scale:number},width=0,height=0):CityFrame|undefined {
    const target=now-this.offset-135;
    while (this.frames.length>1 && this.frames[1].serverNow<=target) this.frames.shift();
    const [a,b]=this.frames;
    if (!b || target<=a.serverNow) return a;
    // Keep all server poses for the map. Interpolate the expanded camera
    // region, tracked riders and their vehicles. Never cull a boarding pose.
    const halfW=camera?width*.5/camera.scale+1100:Infinity;
    const halfH=camera?height*.7/camera.scale+750:Infinity;
    const near=(x:number,y:number)=>!camera ||
      Math.abs((x-y+TOWN_SQUARE_HEIGHT)*64-camera.x)<=halfW &&
      Math.abs((x+y+1)*32-camera.y)<=halfH;
    const tracking=a.riders.some(r=>!r.npc && !!r.vehicle) || a.drivers?.some(d=>d.id);
    const t=(target-a.serverNow)/(b.serverNow-a.serverNow);
    const mix=(x:number,y:number)=>x+(y-x)*t;
    let actors=this.index.get(b);
    if(!actors) this.index.set(b,actors=new Map(b.actors.map(p=>[p.id,p])));
    return {...a,clock:mix(a.clock,b.clock),serverNow:target,
      cars:a.cars.map(([x,y,state,job,direction,vertical,heading,target,ramp,speed,door],i)=>{
        const next=b.cars[i];
        if (state==="depot" || !tracking && !near(x,y) || !next || (next[0]-x)**2+(next[1]-y)**2>64) return a.cars[i];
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
