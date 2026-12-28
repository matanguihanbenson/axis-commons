import {islands,companies,avenues} from "./archipelago.js";
import {TRAFFIC_ROADS,CROSS_TRAFFIC} from "./cityLayout.js";
import {customers} from "./exchange.js";
import {clearToJoin,islandRoad,reverse,serviceRoad,type Street} from "./islandRoads.js";
import type {Sign,Turn} from "./navigation.js";
import {RoadFleet,travelTime,turn,type Task,type Motor} from "./roadFleet.js";
import {channel,main,shore} from "./voyage.js";
import {profiles} from "./trafficRoutes.js";

const entry=(place:string,d:Sign)=>d>0?0:shore(place)-1;
const bayKey=(place:string,s:Street)=>[place,s.road.id,s.at].join("/");

// The rear swings across the driveway. Keep the lane occupied until the
// entire truck is off the road, then reacquire a gap before backing out.
export function* unload(net:RoadFleet,m:Motor,place:string,exit:Sign):Task {
  const {road,x:at,direction}=m.car;
  const side=place===main?1:-1;
  const y=road.centerY+side*(place===main?5.1:3.7);
  const key=bayKey(place,{road,direction,at});
  const occupied=()=>net.pedestrians(place).some(p=>Math.abs(p.x-at)<1.25 &&
    (p.y-road.centerY)*side>=-1 && (p.y-y)*side<2);
  while(net.bays.has(key) && net.bays.get(key)!==m || occupied() || direction!==side &&
    !clearToJoin(m.car,net.traffic(place).filter(v=>v.direction!==direction),[],true)) yield;
  net.bays.set(key,m);
  function* swing(back:boolean):Task {
    const v=m.car;
    v.maneuver=true;
    v.acrossLane=v.direction!==side;
    const facing=back?reverse(v.direction):v.direction;
    let elapsed=0,last=net.clock;
    while(elapsed<3200) {
      if(!net.awake(place)) {last=net.clock;yield;continue;}
      if(!occupied()) elapsed+=Math.min(200,net.clock-last);
      last=net.clock;
      const t=Math.min(1,elapsed/3200);
      const u=back?1-t:t;
      const theta=Math.PI/2*u*u*(3-2*u);
      m.parking={x:at+facing*.75*Math.sin(theta*2),y:v.y+(y-v.y)*(1-Math.cos(theta)),
        heading:Math.atan2(side*Math.sin(theta),facing*Math.cos(theta))};
      yield;
    }
    v.maneuver=v.acrossLane=false;
  }
  yield* swing(false);
  m.car.state="depot";
  const start=net.clock;
  while(!net.awake(place) || net.clock-start<profiles.truck.dwell*1000) {
    m.parking!.unloading=(net.clock-start)/(profiles.truck.dwell*1000);
    yield;
  }
  m.parking!.unloading=undefined;
  while(occupied()) yield;
  yield* net.join(m,place,{road,direction:exit,at},exit!==side);
  yield* swing(true);
  m.parking=undefined;
  net.bays.delete(key);
}

export function delivery(net:RoadFleet,place:string,i:number):Task {
  const road=serviceRoad(i);
  const start:Street={road,at:92,direction:1};
  const m=net.spawn("delivery/"+place+"/"+i,place,"truck",start,i);
  return deliveryRoute(net,m,place,start);
}

function* deliveryRoute(net:RoadFleet,m:Motor,place:string,start:Street):Task {
  yield* net.join(m,place,start);
  while(true) {
    for(const at of [105,144,92]) {
      yield* net.drive(m,[],at);
      yield* unload(net,m,place,at===144?-1:1);
    }
  }
}

// Between visible shores, a driver can be in transit without a simulated
// street. Only off-street legs get an ETA. Never remove a queued driver.
function* scheduled(net:RoadFleet,m:Motor,tiles:number,dwell=0):Task {
  yield* net.wait(1000*(tiles/m.car.cruise+dwell));
}

// Outbound and return legs are road references, never a time-to-position
// lookup. On either shore the same queue decides when a leg can finish.
export function* supplier(net:RoadFleet,place:string,i:number):Task {
  const customer=customers[i],service=serviceRoad(i);
  const {vertical,sign}=channel(place,main);
  const d:Sign=sign>0?1:-1,back=reverse(d);
  const start:Street={road:service,at:92,direction:1};
  const m=net.spawn("exchange/"+place+"/"+i,place,"truck",start,i);
  const distance=(center:number)=>Math.abs(center-service.centerY);
  const avenue=avenues.reduce((best,c)=>distance(c)<distance(best)?c:best);
  const outerTurn:Sign=avenue>service.centerY?1:-1;
  const outbound:Turn[]=vertical?[turn(true,120,0,d)]:
    [turn(true,120,0,outerTurn),turn(false,avenue,0,d)];
  const inbound:Turn[]=vertical?[]:[turn(true,120,0,reverse(outerTurn))];
  inbound.push({road:service,direction:-1});
  const street=TRAFFIC_ROADS.find(r=>r.centerY===customer.road)!;
  const boulevard=CROSS_TRAFFIC.find(r=>r.centerY===(customer.x<20?22:50))!;
  const at=[57.4,64,31,9][i];
  const enter=vertical?boulevard:street;
  const toward:Sign=vertical?(at>boulevard.centerY?1:-1):d;
  const gate={road:outbound.at(-1)!.road,at:entry(place,back),direction:back};
  const localDistance=Math.abs(120-start.at)+(vertical?Math.abs(service.centerY-gate.at):
    Math.abs(120-gate.at)+distance(avenue));
  const enterAt=entry(main,d);
  const streetDistance=vertical?Math.abs(street.centerY-enterAt)+Math.abs(boulevard.centerY-at):Math.abs(at-enterAt);
  let returning=false;
  while(true) {
    while(!net.awake(place) && !net.awake(main)) yield;
    if(net.awake(place)) {
      yield* net.join(m,place,returning?gate:start);
      if(returning) {
        yield* net.drive(m,[...inbound],start.at);
        yield* unload(net,m,place,1);
      }
      yield* net.drive(m,[...outbound]);
      net.leave(m);
    } else yield* scheduled(net,m,localDistance*(returning?2:1),returning?profiles.truck.dwell:0);
    yield* net.wait(travelTime);
    if(net.awake(main)) {
      // Reserve the destination bay before entering the visible queue.
      const key=bayKey(main,{road:street,direction:toward,at});
      while(net.bays.has(key)) yield;
      net.bays.set(key,m);
      yield* net.join(m,main,{road:enter,at:entry(main,d),direction:d});
      yield* net.drive(m,vertical?[{road:street,direction:toward}]:[],at);
      yield* unload(net,m,main,reverse(toward));
      yield* net.drive(m,vertical?[{road:boulevard,direction:back}]:[]);
      net.leave(m);
    } else yield* scheduled(net,m,streetDistance*2,profiles.truck.dwell);
    returning=true;
    yield* net.wait(travelTime);
  }
}

function* through(net:RoadFleet,place:string,i:number):Task {
  const {vertical,sign}=channel(place,main);
  const d:Sign=sign>0?1:-1;
  const kind=(["private","bus","taxi"] as const)[Math.floor(i/4)];
  const street=vertical?CROSS_TRAFFIC[i]:TRAFFIC_ROADS.filter(r=>!["plaza-avenue","station-avenue"].includes(r.id))[i];
  const start={road:street,at:entry(main,d),direction:d};
  const m=net.spawn("express/"+place+"/"+i,main,kind,start,i);
  const opposite=islands.slice(1).find(s=>{
    const route=channel(s.id,main);
    return route.vertical===vertical && route.sign!==sign;
  })!.id;
  const road=islandRoad(vertical,40*(1+i%5),kind==="bus"?2:0);
  while(true) {
    for(const dir of [d,reverse(d)]) {
      while(!net.awake(main) && !net.awake(opposite) && !net.awake(place)) yield;
      if(net.awake(main)) {
        yield* net.join(m,main,dir===d?start:{...start,at:entry(main,dir),direction:dir});
        yield* net.drive(m);
        net.leave(m);
      } else yield* scheduled(net,m,shore(main));
      yield* net.wait(travelTime);
      const to=dir===d?opposite:place;
      if(net.awake(to)) {
        yield* net.join(m,to,{road,at:entry(to,dir),direction:dir});
        const next=road.centerY===200?160:road.centerY+40;
        const lane=kind==="bus"?2:0;
        yield* net.drive(m,[turn(!vertical,dir>0?230:10,lane,next>road.centerY?1:-1),turn(vertical,next,lane,reverse(dir))]);
        net.leave(m);
      } else yield* scheduled(net,m,2*shore(to)+40);
      yield* net.wait(travelTime);
    }
  }
}

export function regionalTraffic(net:RoadFleet) {
  for(const {id} of islands.slice(1)) {
    for(let i=0;i<companies.length;i++) {
      net.run(delivery(net,id,i),id);
      net.run(supplier(net,id,i));
    }
    for(let i=0;i<12;i++) net.run(through(net,id,i));
  }
}
