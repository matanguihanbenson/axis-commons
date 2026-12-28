import assert from "node:assert/strict";
import test from "node:test";
import {createTownSquareMap} from "../src/world/map.js";
import {islandMap,islands,terminals,Passage,companies} from "../src/world/city/archipelago.js";
import {airService,airPassengers} from "../src/world/city/airService.js";
import {exchange} from "../src/world/city/exchange.js";
import {RoadNetwork} from "../src/world/city/roadNetwork.js";
import {islandRoad} from "../src/world/city/islandRoads.js";
import {channel,itinerary,main} from "../src/world/city/voyage.js";
import {avenueVehicle,offsets,loopTrain} from "../src/world/city/outerLoop.js";
import {roadOrientation,vehicleHeadlights} from "../src/world/city/vehicleLighting.js";
import {truckProjection,vehiclePixelWidth} from "../src/world/city/vehicleScale.js";
import {profiles} from "../src/world/city/trafficRoutes.js";
import {TOWN_SQUARE_BUILDING_FOOTPRINTS} from "../src/world/townSquareLayout.js";

test("road passengers travel to their own coast, submerge, emerge and reach the requested curb",()=>{
  const home=createTownSquareMap();
  const map=(id:string)=>id===main?home:islandMap(id);
  for(const {id} of islands.slice(1)) for(const [from,to] of [[main,id],[id,main]]) for(const mode of ["bus","taxi"] as const){
    const p=new Passage(),target=terminals(to).center;
    const error=p.act("ben",from,terminals(from).center,{kind:"voyage",to,target,mode},3500,map);
    assert.equal(error,undefined,from+" to "+to+" "+error);
    const trip=p.players.get("ben")!.trip!;
    const {vertical,sign}=channel(from,to);
    const axis=vertical?"y":"x";
    const approaches=trip.legs!.filter(l=>l.stage==="To the transit");
    assert.equal(approaches[0].place,from);
    assert.equal(approaches.at(-1)!.points.at(-1)![axis],sign===1?(from===main?359:239):0);
    assert.deepEqual(trip.legs!.filter(l=>l.stage==="Glass passage").map(l=>l.place),[from,to]);
    let now=trip.start;
    for(const leg of trip.legs!) {
      const a=itinerary(trip,now),b=itinerary(trip,now+leg.ms-1);
      assert.equal(a.place,leg.place);
      if(leg.stage==="Glass passage") {
        assert.equal(a.z,-74);
        assert.ok(sign*(b[axis]-a[axis])>39);
      }
      now+=leg.ms;
    }
    const end=itinerary(trip,now);
    assert.equal(end.x,target.x);assert.equal(end.y,target.y);
  }
});

test("buses stay inside the general lanes and road and metro turns face along continuous paths",()=>{
  assert.ok(offsets[2]<offsets[0] && offsets[0]<offsets[1] && offsets[1]<offsets[3]);
  for(const vertical of [true,false]) for(const side of [-1,1]) {
    const sample=(t:number)=>avenueVehicle(t,vertical,side,120,2,0);
    let p=sample(0);
    for(let n=1;n<=2800;n++){
      const q=sample(n/10),dx=q.x-p.x,dy=q.y-p.y;
      assert.ok(Math.hypot(dx,dy)<.68,"jump at "+n/10);
      assert.ok(dx*Math.cos(p.heading)+dy*Math.sin(p.heading)>-.001);
      p=q;
    }
    assert.deepEqual(p,sample(0));
  }
  for(const offset of [-3.23,0,3.23]) for(let i=0;i<1860;i++){
    const a=loopTrain(i/10,offset),b=loopTrain((i+1)/10,offset);
    assert.ok(Math.hypot(a.x-b.x,a.y-b.y)<.6);
  }
});

test("scheduled airliners serve both shores with passengers and runway-aligned takeoff and landing",()=>{
  for(let i=0;i<4;i++){
    const at=(t:number)=>airService(i,(t+i*96)*1000);
    const destination=islands[i+1].id;
    assert.equal(at(1).place,main);
    assert.ok(airPassengers(main,(i*96+10)*1000).some(a=>a.id.includes(destination)));
    assert.equal(at(31).stage,"Boarding");
    assert.equal(at(40).stage,"Taxi to runway");
    assert.equal(at(53).stage,"Takeoff");
    assert.equal(at(53).heading,0);
    assert.equal(at(74).stage,"Landing");
    assert.equal(at(74).heading,0);
    assert.equal(at(101).place,destination);
    assert.ok(at(101).parked);
    assert.equal(at(312).place,main);
  }
});

test("a freight manifest crosses, unloads at a real shop and returns to its supplier",()=>{
  for(const [index,company] of companies.entries()) {
    const id="exchange/isle/east/"+index;
    const stops=new Set<string>();
    for(let t=0;t<660;t+=2){
      const rows=[...exchange(main,t),...exchange("passage",t),...exchange("isle/east",t)].filter(r=>r.id===id);
      assert.equal(rows.length,1);
      if(rows[0].stop) stops.add(rows[0].stop);
    }
    assert.ok(stops.has(company.supplier));
    assert.ok(TOWN_SQUARE_BUILDING_FOOTPRINTS.some(site=>stops.has(site.id)));
  }
});

test("island through traffic holds the same world position at a red light and resumes smoothly",()=>{
  const id="exchange/isle/east/0";
  const at=(clock:number)=>exchange("isle/east",clock).find(p=>p.id===id)!;
  const approach=at(39),held=at(39.1),still=at(39.2),moving=at(46);
  assert.equal(approach.kind,"truck");
  assert.ok(Math.hypot(held.x-approach.x,held.y-approach.y)<.5);
  assert.ok(Math.hypot(still.x-held.x,still.y-held.y)<.001);
  assert.ok(Math.hypot(moving.x-still.x,moving.y-still.y)>2);
});

test("simultaneous tunnel arrivals queue on both axes and respect island pedestrians",()=>{
  for(const {id} of islands.slice(1)) {
    const {vertical,sign}=channel(main,id),direction=sign>0?1:-1;
    const road=islandRoad(vertical,120,2);
    const net=new RoadNetwork(false);
    const start={road,direction,at:direction>0?0:239} as const;
    for(const name of ["first","second","third"]) {
      const m=net.spawn(name,id,"bus",start);
      net.run(net.join(m,id,start));
    }
    const person=vertical?{x:120,y:direction===1?28:212}:{x:direction===1?28:212,y:120};
    let passed=0;
    for(let ms=100;ms<=90000;ms+=100) {
      net.step([],[],new Map([[id,ms<=40000?[person]:[]]]),ms,1);
      const lane=net.traffic(id);
      for(const [i,v] of lane.entries()) {
        const d=(v.x-(vertical?person.y:person.x))*direction;
        if(ms<=40000) assert.ok(d<=-v.length/2-1,id+" crossing blocked");
        if(d>3) passed++;
        if(i>0) assert.ok((lane[i-1].x-v.x)*direction>=v.length+.55,id+" bus queue overlapped");
      }
    }
    assert.equal(net.traffic(id).length,3);
    assert.ok(passed>0,id+" lane reopened");
  }
});

test("only the owner's carried car can join a tunnel trip and it keeps its model",()=>{
  const pass=new Passage(),from="isle/east",to="isle/west";
  const target=terminals(to).center;
  const intent={kind:"voyage",to,mode:"car",target} as const;
  assert.match(pass.act("ana",from,terminals(from).center,intent,0,id=>islandMap(id))??"",/car is unavailable/);
  assert.equal(pass.act("ana",from,terminals(from).center,intent,0,id=>islandMap(id),23),undefined);
  const trip=pass.players.get("ana")!.trip!;
  assert.equal(trip.mode,"car");assert.equal(trip.model,23);
  assert.equal(itinerary(trip,trip.start+trip.duration-1).place,to);
});

test("supplier trucks fill their lane without painting past their reserved bumpers",()=>{
  const scale=vehiclePixelWidth("truck")/truckProjection.span;
  const length=truckProjection.bumperLength*scale;
  const reservation=profiles.truck.length*64;
  assert.ok(length>=reservation*.88 && length<reservation);
  // The mirrors are the widest part. The narrowest lanes are in the loading street.
  assert.ok(44*scale<2*.61*64);
});

test("island taxis and buses share city scale, obey signals and continue after drop-off",()=>{
  const home=createTownSquareMap(),map=(id:string)=>id===main?home:islandMap(id);
  assert.equal(vehiclePixelWidth("taxi"),80*2.2*32/23);
  assert.equal(vehiclePixelWidth("private"),80*2.28*32/23);
  assert.equal(vehiclePixelWidth("bus"),144*4.15*32/44);
  for(const mode of ["bus","taxi"] as const) {
    const pass=new Passage(),to=islands[1].id;
    assert.equal(pass.act("ana",main,terminals(main).center,
      {kind:"voyage",to,target:terminals(to).center,mode},3500,map),undefined);
    const trip=pass.players.get("ana")!.trip!;
    assert.ok(trip.legs!.some(l=>l.stage==="Traffic signal"),mode+" waits at a red light");
    assert.ok(trip.arriveAfter!<trip.duration,"passenger arrives before the vehicle leaves");
    const start=itinerary(trip,trip.start+trip.arriveAfter!);
    const end=itinerary(trip,trip.start+trip.duration-1);
    assert.equal(start.stage,"Vehicle departing");
    assert.equal(start.playerVisible,false);
    assert.ok(start.vehicle);
    assert.ok(end.vehicle);
    assert.ok(Math.hypot(end.vehicle.x-start.vehicle.x,end.vehicle.y-start.vehicle.y)>10);
    let arrivals=0;
    assert.equal(pass.advance(trip.start+trip.arriveAfter!,()=>{arrivals++;return true;}),true);
    assert.equal(trip.arrived,true);
    assert.equal(pass.advance(trip.start+trip.arriveAfter!+100,()=>{arrivals++;return true;}),false);
    assert.equal(arrivals,1);
    assert.equal(pass.advance(trip.start+trip.duration,()=>true),true);
    assert.equal(pass.players.get("ana")!.trip,undefined);
  }
});

test("headlamps stay off in daylight rain and come on after nightfall",()=>{
  assert.equal(vehicleHeadlights(false,0),0);
  assert.equal(vehicleHeadlights(false,.2),0);
  assert.equal(vehicleHeadlights(true,.84),.84);
  assert.equal(vehicleHeadlights(true,0),.58);
});

test("the projected nose points along travel on both streets and through every bend",()=>{
  for(let i=-192;i<=192;i++) {
    const heading=i*Math.PI/96;
    const {vertical,direction,yaw}=roadOrientation(heading);
    const x=Math.cos(yaw),y=Math.sin(yaw);
    const dx=direction*(vertical?y:x),dy=direction*(vertical?x:y);
    assert.ok(dx*Math.cos(heading)+dy*Math.sin(heading)>.999);
    if(Math.abs(dx+dy)>.01) assert.equal(direction<0,dx+dy<0);
  }
});
