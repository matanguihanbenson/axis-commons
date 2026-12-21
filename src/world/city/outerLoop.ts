import {avenues,metroStops} from "./archipelago.js";
import {bend,follow,makePoint,length} from "./voyage.js";

export const perimeter=10;
// Leave room for the front corner of a turning lorry beside a bus.
export const offsets=[2.68,4.08,1.12,5.31];
const pairs=new Map<string,ReturnType<typeof bend>>();
const smooth=(u:number)=>u*u*(3-2*u);
const mod=(x:number,n:number)=>((x%n)+n)%n;
export function avenueVehicle(seconds:number,vertical:boolean,side:number,road:number,lane:number,index:number) {
  const line=avenues.indexOf(road);
  const a=side===1?line:(line+4)%5;
  const b=(a+1)%5;
  const shift=offsets[lane]*(vertical?-1:1);
  const near=avenues[a]+shift,far=avenues[b]-shift;
  // Leave a full signal cycle for the two coastal turns. Opposite streams
  // share the same continuous loop, each on its own side of the median.
  const t=mod(seconds+(vertical?10:0)+20*index-.65*lane+(side<0?140:0),280);
  const dir=t<140?1:-1;
  const distance=40*(Math.floor(t%140/20)+smooth(Math.min(1,t%20/12)))-7;
  const d=distance<17?distance+280:distance;
  if(d<=221) {
    const p=makePoint(vertical,dir>0?d:240-d,dir>0?near:far);
    return {...p,heading:(vertical?Math.PI/2:0)+(dir<0?Math.PI:0)};
  }
  const sign=distance<17?-dir:dir;
  const key=[road,side,lane,vertical,sign].join("/");
  let path=pairs.get(key);
  if(!path) {
    const left=sign===1?near:far,right=sign===1?far:near;
    const edge=(sign===1?230:10)-Math.sign(right-left)*shift;
    const p=(x:number,y:number)=>makePoint(vertical,x,y);
    path=bend([p(sign===1?221:19,left),p(edge,left),p(edge,right),p(sign===1?223:17,right)],5);
    pairs.set(key,path);
  }
  return follow(path,(d-221)/76);
}

// Tangent-continuous rail bends allow the trailing cars to follow the
// previous arc instead of rotating around the front of the train.
export function trainTrack(i:number) {
  const a=metroStops[i],b=metroStops[(i+1)%metroStops.length];
  const p={x:a.x-.75,y:a.y},q={x:b.x-.75,y:b.y};
  if(p.x===q.x) return [p,q];
  const y=p.y<100?59:204;
  return bend([p,{x:p.x,y},{x:q.x,y},q],10);
}
export const metroLegMs=(i:number)=>(i%4===3?33000:20000);
export const metroOffset=(i:number)=>Math.floor(i/4)*93000+i%4*20000;
export const metroPeriod=186000;
export function loopTrain(seconds:number,offset=0) {
  let time=mod(seconds*1000,metroPeriod),i=0;
  while(time>=metroLegMs(i)) {time-=metroLegMs(i);i++;}
  const phase=Math.max(0,(time-5000)/(metroLegMs(i)-5000));
  let track=trainTrack(i),d=smooth(phase)*length(track)+offset;
  if(d<0) {track=trainTrack((i+7)%8);d+=length(track);}
  else if(d>length(track)) {d-=length(track);track=trainTrack((i+1)%8);}
  const p=follow(track,d/length(track));
  return {...p,dir:Math.cos(p.heading)+Math.sin(p.heading)<0?-1:1,doors:time<5000};
}
