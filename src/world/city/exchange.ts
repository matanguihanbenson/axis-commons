import type {Point} from "../../protocol.js";
import {companies,islands} from "./archipelago.js";
import {supplyY} from "./islandSchedule.js";
import {bend,channel,follow,length,main,makePoint} from "./voyage.js";

type Kind="bus"|"taxi"|"private"|"truck";
type Segment={place:string;path:Point[];duration:number;stop?:string;heading:number};
const customers=[
  {x:54,y:22,road:18,name:"mart"},
  {x:60,y:13,road:9,name:"bakery"},
  {x:26,y:59,road:55,name:"dessert"},
  {x:5,y:13,road:9,name:"bakery"}
];
// Each manifest owns a two-way tour. Outgoing and returning paths use
// opposite carriageways and neither shore draws it during submerged travel.
function manifest(isle:string,index:number) {
  const {vertical:v,sign}=channel(isle,main);
  const kind:Kind=(["truck","private","bus","taxi"] as const)[Math.floor(index/4)%4];
  const company=index%4,brand=companies[company],stop=customers[company];
  const list:Segment[]=[];
  const outerRoad=kind==="bus"?1.12:2.56;
  const speed=kind==="truck"?4.1:kind==="bus"?4.5:5.2;
  const origin={x:88,y:supplyY(company)+3.3};
  const recipient={x:stop.x,y:stop.road+2};
  const target=kind==="truck"?stop.name+"-"+stop.x+"-"+stop.y:"Liwasan";
  function dock(place:string,p:Point,stop:string) {
    list.push({place,path:[p],stop,duration:kind==="truck"?10:6,heading:0});
  }
  function drive(place:string,points:Point[],reverse:boolean) {
    const path=bend(reverse?points.reverse():points,2.8);
    list.push({place,path,duration:length(path)/speed,heading:0});
  }
  function leg(inbound:boolean) {
    const d=inbound?-sign:sign;
    const edge=sign<0?0:239;
    const street=120+(v?-1:1)*d*outerRoad;
    const turn=80+Math.sign(origin.y-street)*(inbound?-1:1)*outerRoad;
    const source=v?[origin,{x:street,y:origin.y},{x:street,y:edge}]:
      [origin,{x:turn,y:origin.y},{x:turn,y:street},{x:edge,y:street}];
    const homeSide=sign>0?0:359;
    const line=stop.road+(v?Math.sign(stop.x-50)*(inbound?-1:1):d)*.94;
    const avenue=50-d*.94;
    const sink=v?[{x:avenue,y:homeSide},{x:avenue,y:line},{x:stop.x,y:line},recipient]:
      [{x:homeSide,y:line},{x:stop.x,y:line},recipient];
    if(inbound) drive(main,sink,true);
    else drive(isle,source,false);
    list.push({place:"passage",duration:16,path:[makePoint(v,0,0),makePoint(v,d*96,0)],heading:0});
    if(inbound) drive(isle,source,true);
    else drive(main,sink,false);
  }
  dock(isle,origin,brand.supplier);
  leg(false);
  dock(main,recipient,target);
  leg(true);
  for(let i=0;i<list.length;i++) {
    if(list[i].stop) list[i].heading=follow(list[(i+1)%list.length].path,0).heading;
  }
  const period=list.reduce((n,l)=>n+l.duration,0);
  return {id:"exchange/"+isle+"/"+index,brand,company,kind,period,list,index};
}
let tours:ReturnType<typeof manifest>[]|undefined;
export function exchange(place:string,seconds:number) {
  tours??=islands.slice(1).flatMap(i=>Array.from({length:16},(_,n)=>manifest(i.id,n)));
  const rows=[];
  for(const {period,list,id,kind,brand,company,index} of tours) {
    let t=(seconds+index*period/16+company*13)%period;
    for(const l of list){
      if(t>=l.duration) {t-=l.duration;continue;}
      if(l.place===place) {
        const u=t/l.duration;
        const pose=l.stop?{...l.path[0],heading:l.heading}:follow(l.path,u);
        rows.push({...pose,kind,id,brand,company,stop:l.stop,u});
      }
      break;
    }
  }
  return rows;
}
