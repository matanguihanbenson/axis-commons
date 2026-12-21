import type {Point} from "../../protocol.js";
import {findPath,type TileMap} from "../map.js";
import {CITY_ROADS} from "./cityLayout.js";
import {profiles} from "./trafficRoutes.js";
import {roadSignals,roadTimeline} from "./roadMotion.js";
import {avenues,outer,terminals,type Trip,type Mode} from "./archipelago.js";
import {shuttle} from "./islandSchedule.js";

type Pose=Point & {z?:number};
export type Leg={place:string;stage:string;points:Pose[];ms:number;walk?:boolean;ramp?:1|-1;vehiclePath?:Pose[]};
export type View=Point & {onRoad?:boolean;distance?:number;model?:number;place:string;stage:string;outbound?:boolean;z:number;heading:number;walk:boolean;mode:Mode;u:number;moving:boolean;vehicle?:Pose&{heading:number};playerVisible?:boolean};
const distance=(a:Point,b:Point)=>Math.hypot(a.x-b.x,a.y-b.y);
const between=(a:Pose,b:Pose,u:number)=>({x:a.x+(b.x-a.x)*u,y:a.y+(b.y-a.y)*u,z:(a.z??0)+((b.z??0)-(a.z??0))*u});
const limit=(x:number)=>Math.min(1,Math.max(0,x));
export function length(points:Pose[]) {
  let sum=0;
  for(let i=1;i<points.length;i++) sum+=distance(points[i-1],points[i]);
  return sum;
}
export function bend(path:Pose[],radius=2) {
  const out:Pose[]=[path[0]];
  for(let i=1;i<path.length-1;i++){
    const a=path[i-1],b=path[i],c=path[i+1];
    const d=distance(a,b),e=distance(b,c),r=Math.min(radius,d*.45,e*.45);
    if(!r) continue;
    const p=between(b,a,r/d),q=between(b,c,r/e);
    for(let j=0;j<=12;j++) {
      const u=j/12;
      out.push(between(between(p,b,u),between(b,q,u),u));
    }
  }
  out.push(path.at(-1)!);
  return out;
}
export function follow(points:Pose[],u:number) {
  let d=limit(u)*length(points);
  for(let i=1;i<points.length;i++) {
    const a=points[i-1],b=points[i],span=distance(a,b);
    if(d<=span || i===points.length-1)
      return {...between(a,b,span?limit(d/span):0),heading:Math.atan2(b.y-a.y,b.x-a.x)};
    d-=span;
  }
  return {...points[0],z:points[0].z??0,heading:0};
}

export const shore=(id:string)=>outer(id)?240:360;
export const main="town-square";
export const makePoint=(v:boolean,a:number,b:number)=>v?{x:b,y:a}:{x:a,y:b};
export function channel(from:string,to:string) {
  const outward=from===main || to!==main;
  const id=outward?to:from;
  const vertical=id==="isle/north" || id==="isle/south";
  const sign=(id==="isle/north" || id==="isle/west"?-1:1)*(outward?1:-1);
  return {vertical,sign};
}
export const airGate=(id:string)=>terminals(id).air;
export function rampPoint(id:string,x:number,y:number,z=0) {
  const gate=airGate(id);
  return {x:gate.x+x,y:gate.y+y,z};
}
export function flightPath(id:string,mode:Mode,bay:number,out:boolean) {
  const p=(x:number,y:number,z=0)=>rampPoint(id,x,y,z);
  const heli=mode==="helicopter";
  const dock=heli?p(52,-19):p(-39+bay*8,-22);
  const leg=(stage:string,seconds:number,points:Pose[],ramp?:1|-1):Leg=>({place:id,stage,ms:seconds*1000,points,ramp});
  if(heli) return out?[
    leg("Boarding",5,[dock]),leg("Lifting off",6,[dock,p(53,-20,520)],1),
    leg("Above the islands",9,[p(53,-20,520),p(144,-42,1170)])]:[
    leg("Approach",9,[p(-104,-41,1170),p(51,-19,510)]),
    leg("Helipad",6,[p(51,-19,510),dock],-1),leg("Arrivals",3,[dock])];
  return out?[
    leg("Boarding",6,[dock]),
    leg("Taxi to runway",12,bend([dock,p(dock.x-airGate(id).x,-31),p(-57,-31),p(-57,-46),p(-52,-46)],3)),
    leg("Cleared for takeoff",2,[p(-52,-46)]),
    leg("Takeoff",9,[p(-52,-46),p(18,-46),p(63,-46,410)],1),
    leg("Above the islands",7,[p(63,-46,410),p(186,-46,1180)])
  ]:[
    leg("Final approach",7,[p(-186,-46,1180),p(-61,-46,310)]),
    leg("Landing",9,[p(-61,-46,310),p(-29,-46),p(55,-46)],-1),
    leg("Taxi to gate",12,bend([p(55,-46),p(59,-46),p(59,-35),p(dock.x-airGate(id).x,-35),dock],3)),
    leg("Arrivals",3,[dock])];
}
export const transferBay=(start:number,mode:Mode)=>mode==="jet"?9:mode==="helicopter"?11:Math.floor(start/60000)%3+6;
export function route(mode:Mode,from:string,to:string,origin:Point,target:Point,clock:number,map:(id:string)=>TileMap|undefined) {
  const legs:Leg[]=[];
  let elapsed=0;
  const leg=(place:string,stage:string,points:Pose[],speed:number,walk=false,ms=0,ramp?:1|-1)=>{
    const time=ms||Math.round(length(points)/speed*1000);
    if(time>0) {legs.push({place,stage,points,ms:time,walk,ramp});elapsed+=time;}
  };
  const drive=(place:string,points:Point[],stage:string,speed:number)=>{
    const path=bend(points,2.8);
    const total=length(path),clearance=mode==="bus"?profiles.bus.length/2+.6:profiles[mode==="taxi"?"taxi":"private"].length/2+.6;
    for(const slice of roadTimeline(roadSignals(place,path,clearance),total,speed,clock+elapsed)) {
      const a=follow(path,total?slice.from/total:0),b=follow(path,total?slice.to/total:0);
      leg(place,slice.hold?"Traffic signal":stage,[a,b],speed,false,slice.ms,slice.ramp);
    }
  };
  if(mode==="flight" || mode==="jet" || mode==="helicopter") {
    const bay=transferBay(clock,mode);
    const off=flightPath(from,mode,bay,true),on=flightPath(to,mode,bay,false);
    const apron=(id:string,dock:Pose)=>[airGate(id),rampPoint(id,0,-11),{x:dock.x,y:airGate(id).y-15},dock];
    leg(from,"To the gate",apron(from,off[0].points[0]),3,true);
    legs.push(...off,...on);
    leg(to,"Baggage claim",apron(to,on.at(-1)!.points[0]).reverse(),3,true);
    return legs;
  }
  if(mode==="ferry" || mode==="yacht"){
    for(const outbound of [true,false]) {
      const place=outbound?from:to,gate=terminals(place).port;
      const path=[gate,{x:gate.x,y:gate.y+14},{x:gate.x+(outbound?76:-76),y:gate.y+40}];
      leg(place,outbound?"Sailing":"Docking",bend(outbound?path:path.reverse(),7),7);
    }
    return legs;
  }
  const {vertical:v,sign}=channel(from,to);
  const along=(p:Point)=>v?p.y:p.x,cross=(p:Point)=>v?p.x:p.y;
  function road(place:string,p:Point,out:boolean) {
    const lines=outer(place)?(from===to?[10,...avenues,230]:avenues):CITY_ROADS.filter(r=>!!r.vertical===v && r.id!=="station-avenue" && r.id!=="plaza-avenue").map(r=>r.centerY);
    const center=lines.reduce((a,b)=>Math.abs(a-cross(p))<=Math.abs(b-cross(p))?a:b);
    const laneSign=sign*(v?-1:1),wide=outer(place);
    const lane=center+laneSign*(wide?(mode==="bus"?1.18:3.96):.94);
    const edge=out===(sign>0)?shore(place)-1:0;
    const ground=map(place)!;
    const pos=Math.max(5,Math.min(shore(place)-6,Math.round(along(p))));
    for(let delta=0;delta<50;delta++) for(const side of [1,-1]){
      const at=pos+delta*side;
      if(at<4 || at>=shore(place)-4) continue;
      const curb=makePoint(v,at,center+laneSign*(wide?6:2));
      if(!ground.walkable.has(curb.x+","+curb.y)) continue;
      const path=findPath(ground,p,curb,new Set());
      if(!path) continue;
      return {stop:makePoint(v,at,lane),exit:makePoint(v,edge,lane),path:[p,...path],lane,center};
    }
  }
  const a=road(from,origin,true),b=road(to,target,false);
  if(!a || !b) return [];
  const speed=mode==="bus"?profiles.bus.cruise:mode==="taxi"?profiles.taxi.cruise:profiles.private.cruise;
  leg(from,"Walk to pickup",a.path,2.25,true);
  leg(from,"Boarding",[a.stop],0,false,2100);
  if(from!==to) {
    drive(from,[a.stop,a.exit],"To the transit",speed);
    const dive=(p:Point,k:number,z:number)=>({...makePoint(v,along(p)+k*sign,cross(p)),z});
    leg(from,"Entering passage",[a.exit,dive(a.exit,9,-74)],5);
    leg(from,"Glass passage",[dive(a.exit,9,-74),dive(a.exit,49,-74)],6);
    leg(to,"Glass passage",[dive(b.exit,-49,-74),dive(b.exit,-9,-74)],6);
    leg(to,"Leaving passage",[dive(b.exit,-9,-74),b.exit],5);
    drive(to,[b.exit,b.stop],"To destination",speed);
  } else {
    const turn=avenues.reduce((n,c)=>Math.abs(c-along(a.stop))<Math.abs(n-along(a.stop))?c:n);
    const junction=turn+Math.sign(b.lane-a.lane)*(v?1:-1)*(mode==="bus"?1.18:3.96);
    const path=a.lane===b.lane?[a.stop,b.stop]:[a.stop,makePoint(v,junction,a.lane),makePoint(v,junction,b.lane),b.stop];
    drive(from,path,"Local service",speed);
  }
  leg(to,"Alighting",[b.stop],0,false,1500);
  const walking=legs.length;
  leg(to,"Walk to destination",b.path.slice().reverse(),2.25,true);
  if(mode==="bus"||mode==="taxi") {
    const d=distance(b.exit,b.stop),dx=d?(b.stop.x-b.exit.x)/d:1,dy=d?(b.stop.y-b.exit.y)/d:0;
    const end={x:Math.max(3,Math.min(shore(to)-4,b.stop.x+dx*18)),y:Math.max(3,Math.min(shore(to)-4,b.stop.y+dy*18))};
    const vehiclePath=bend([b.stop,end],1.2);
    const walkLeg=legs[walking];
    if(walkLeg) walkLeg.vehiclePath=[b.stop,end];
    const departure=legs.length;
    drive(to,[b.stop,end],"Vehicle departing",speed);
    for(const leg of legs.slice(departure)) leg.vehiclePath=leg.points;
    if(legs.length===departure&&vehiclePath.length) legs.push({place:to,stage:"Vehicle departing",points:[target],ms:4500,walk:true,vehiclePath});
  }
  return legs;
}

export function itinerary(t:Trip,clock:number):View {
  if(t.live) return t.live;
  if(t.mode==="metro") {
    const train=shuttle(clock/1000),wait=clock<(t.departAt??0);
    return {...(wait?t.origin:train),stage:wait?"Waiting on platform":"Central Line",place:t.from,mode:t.mode,
      z:220,heading:wait?0:train.heading,walk:wait,moving:!wait,u:0};
  }
  const legs=t.legs!;
  const departure=legs.findIndex(leg=>leg.stage==="Vehicle departing");
  let time=Math.max(0,clock-t.start),i=0;
  while(i<legs.length-1 && time>=legs[i].ms) time-=legs[i++].ms;
  const l=legs[i],u=limit(time/l.ms);
  const p=departure>=0&&i>=departure?{...t.target,z:0,heading:0}:follow(l.points,l.ramp===1?u*u:l.ramp===-1?1-(1-u)**2:u);
  if(l.points.length===1) {
    const neighbor=legs[i+1]?.walk?legs[i-1]:legs[i+1]??legs[i-1];
    if(neighbor) p.heading=follow(neighbor.points,neighbor===legs[i-1]?1:0).heading;
  }
  const progress=l.ramp===1?u*u:l.ramp===-1?1-(1-u)**2:u;
  const vehicle=l.vehiclePath?.length?follow(l.vehiclePath,l.stage==="Vehicle departing"?progress:0):undefined;
  return {...p,stage:l.stage,model:t.model,outbound:l.place===t.from,mode:t.mode,place:l.place,u,walk:!!l.walk,moving:l.points.length>1,
    vehicle,playerVisible:departure<0||i<departure};
}
