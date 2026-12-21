import type {Point} from "../../protocol.js";
import {companies,avenues} from "./archipelago.js";

export const cycle=20;
export const green=(s:number,vertical:boolean)=>(s+(vertical?10:0))%cycle<8;
// Both streams have cleared the mid-block crossings by the end of the
// staggered bicycle phase. The crossing lamp uses the same offset as traffic.
export const walkSignal=(s:number,vertical:boolean)=>(s+(vertical?10:0))%cycle>=13;
const smooth=(t:number)=>t*t*(3-2*t);
const clamp=(v:number)=>Math.max(0,Math.min(1,v));

// A lane enters at the tunnel and crosses the next signal one cycle later.
// The approach and departure tapers stop the queue behind the zebra strip.
export function trafficAt(s:number,vertical:boolean,side:number,lane:number,n:number) {
  const elapsed=s+(vertical?10:0)+(n*cycle)-.65*lane;
  const section=(Math.floor(elapsed/cycle)+6)%6;
  const phase=(elapsed+cycle)%cycle;
  const offset=phase<12?40*smooth(phase/12):40;
  const d=(section*40+offset+233)%240;
  const along=side>0?d:240-d;
  return {along,moving:phase<12};
}
export const supplyY=(i:number)=>90+10*i+(i===3?10:0);
export const freightStops=[88,108,147,88];
// The return leg runs on the opposite side of the service street.
export function deliveryAt(i:number,s:number) {
  const t=(s+i*19)%96;
  const leg=t<24?0:t<57?1:2;
  const local=t-[0,24,57][leg];
  const progress=clamp((local-6)/[18,27,33][leg]);
  const current=freightStops[leg],next=freightStops[leg+1];
  const x=current+(next-current)*smooth(progress);
  const side=leg===2?-1:1;
  const y=supplyY(i)+3.3+side*.61*Math.min(1,progress*6,(1-progress)*6);
  return {x,y,side,leg,parked:local<6,loading:leg===0,progress:local/6,
    destination:leg?companies[i].name:companies[i].supplier};
}
export {loopTrain as shuttle} from "./outerLoop.js";
export function bridgeHeight({x,y}:Point) {
  const d=Math.abs(y-120);
  return Math.abs(x-108)<=1.5?Math.min(133,Math.max(0,(10-d)*32)):0;
}
// The server and renderer sample the same island pedestrians. Elevated
// walkway users never reserve the traffic lanes underneath them.
export function islandWalker(i:number,seconds:number) {
  if(i%12===0) {
    const t=(seconds+i*1.65)%36;
    return {x:108+((i/12)%3-1)*.52,y:110+20*(1-Math.abs(t-18)/18),dx:0,dy:t<18?1:-1};
  }
  const u=(seconds*(1+i%4*.13)+i*9.73)%48;
  return {x:(i%2?86:126)+Math.abs(24-u),y:[86,96,106,111,126,136,151][i%7],dx:u<24?-1:1,dy:0};
}
export function lampSites() {
  const sites:Point[]=[];
  for(const road of avenues) for(let x=20;x<=220;x+=20)
    if(x%40) sites.push({x,y:road},{x:road,y:x});
  return sites;
}
