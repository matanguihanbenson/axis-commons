import { STATIONS } from "../townSquareLayout.js";
import type { Point } from "../../protocol.js";

// Arc length is shared by the deck, the timetable and every coach. Sample
// the fillets once so a bend keeps the same separation as a straight.
const path: Array<Point & {s:number}>=[];
const stops:number[]=[];
function add(x:number,y:number) {
  const prev=path.at(-1);
  path.push({x,y,s:prev?prev.s+Math.hypot(x-prev.x,y-prev.y):0});
}
add(STATIONS[0].x-2,STATIONS[0].y);
stops.push(0);
for(let i=1;i<=STATIONS.length;i++) {
  const a=STATIONS[i-1],b=STATIONS[i%STATIONS.length];
  if (a.x!==b.x) {
    const sign=a.y>180?1:-1,across=Math.sign(b.x-a.x);
    const top=across<0?1.6:sign>0?344:5;
    const r=7;
    for(let j=0;j<=32;j++) {
      const theta=j*Math.PI/64;
      add(a.x-2+across*r*(1-Math.cos(theta)),top+sign*r*(Math.sin(theta)-1));
    }
    for(let j=0;j<=32;j++) {
      const theta=j*Math.PI/64;
      add(b.x-2+across*r*(Math.sin(theta)-1),top+sign*r*(Math.cos(theta)-1));
    }
  }
  add(b.x-2,b.y);
  stops.push(path.at(-1)!.s);
}
export const trackLength=stops.at(-1)!;
export function trackAt(s:number,side=0) {
  if(s<0 || s>=trackLength) s=(s%trackLength+trackLength)%trackLength;
  let low=1,high=path.length-1;
  while(low<high) {
    const mid=(low+high)>>1;
    if(path[mid].s<s) low=mid+1; else high=mid;
  }
  const a=path[low-1],b=path[low];
  const dx=(b.x-a.x)/(b.s-a.s),dy=(b.y-a.y)/(b.s-a.s);
  const offset=side;
  return {x:a.x+dx*(s-a.s)+dy*offset,y:a.y+dy*(s-a.s)-dx*offset,dx,dy,s};
}
export function railPosition(i:number,direction:number,progress:number) {
  const end=i+direction<0?stops[STATIONS.length-1]-trackLength:stops[i+direction];
  const s=stops[i]+(end-stops[i])*progress;
  return trackAt(s,direction*.72);
}
export function railSample(s:number,direction:number,offset:number) {
  return trackAt(s+offset,direction*.72);
}

export function platformSide(stop:{id:string},direction:number) {
  const i=STATIONS.findIndex(s=>s.id===stop.id);
  return Math.sign(trackAt(stops[i]).dy)*direction;
}
