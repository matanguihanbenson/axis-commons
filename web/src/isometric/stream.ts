import type { CityFrame } from "../../../src/world/city/frame.js";

// Both clients display the same short interval behind the host. A late frame
// can hold a pose but never invent a new call or move through a red signal.
export class CityStream {
  private frames:CityFrame[]=[];
  private offset=Infinity;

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

  sample(now=Date.now()):CityFrame|undefined {
    const target=now-this.offset-135;
    while (this.frames.length>1 && this.frames[1].serverNow<=target) this.frames.shift();
    const [a,b]=this.frames;
    if (!b || target<=a.serverNow) return a;
    const t=(target-a.serverNow)/(b.serverNow-a.serverNow);
    const mix=(x:number,y:number)=>x+(y-x)*t;
    const actors=new Map(b.actors.map(p=>[p.id,p]));
    return {...a,clock:mix(a.clock,b.clock),serverNow:target,
      cars:a.cars.map(([x,y,state,job,direction,vertical,heading,target,ramp,speed],i)=>{
        const next=b.cars[i];
        if (Math.hypot(next[0]-x,next[1]-y)>8 || state==="depot") return a.cars[i];
        let angle=heading;
        if (angle!=null && next[6]!=null) {
          const delta=next[6]-angle;
          angle+=t*Math.atan2(Math.sin(delta),Math.cos(delta));
        }
        return [mix(x,next[0]),mix(y,next[1]),state,job,direction,vertical,angle,target,ramp!=null && next[8]!=null ? mix(ramp,next[8]) : ramp,speed];
      }),
      actors:a.actors.map(p=>{
        const q=actors.get(p.id);
        if (!q || Math.hypot(q.x-p.x,q.y-p.y)>3) return p;
        return {...p,x:mix(p.x,q.x),y:mix(p.y,q.y),
          phase:q.phase>=p.phase?mix(p.phase,q.phase):p.phase,opacity:mix(p.opacity??1,q.opacity??1)};
      })};
  }
}
