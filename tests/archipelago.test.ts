import {metroPeriod} from "../src/world/city/outerLoop.js";
import {DISTRICTS,districtIndex,TOWN_SQUARE_BUILDING_FOOTPRINTS as buildings} from "../src/world/townSquareLayout.js";
import {connectingTraffic,enterPassage,passengers} from "../src/world/city/islandLinks.js";
import {routeById} from "../src/world/city/transit.js";
import {City} from "../src/world/city/simulation.js";
import {cityFleet} from "../src/world/city/parking.js";
import {createTraffic,stepTraffic} from "../src/world/city/traffic.js";
import {TRAFFIC_ROADS} from "../src/world/city/cityLayout.js";
import {climateAt} from "../src/world/city/climate.js";
import test from "node:test";
import assert from "node:assert/strict";
import {createTestWorld} from "../src/world/factory.js";
import type {Intention} from "../src/protocol.js";
import {islandMap,terminals,Passage,metroStops,islands,boarding} from "../src/world/city/archipelago.js";
import {createTownSquareMap,isWalkable} from "../src/world/map.js";
import {green,walkSignal,deliveryAt,trafficAt,shuttle} from "../src/world/city/islandSchedule.js";
const home="town-square",east="isle/east";

test("all airport, marina, metro and central landing points are open",()=>{
  for(const i of islands) {
    const map=i.id===home?createTownSquareMap():islandMap(i.id);
    for(const p of [...Object.values(terminals(i.id)),...i.id===home?[]:metroStops])
      assert.ok(isWalkable(map,p),i.name+JSON.stringify(p));
  }
});

test("the island metro closes its loop and matches every passenger's departure and arrival",()=>{
  for(let i=0;i<metroStops.length;i++) {
    const from=metroStops[i];
    for(const target of metroStops) for(const clock of [500,5100,27300,60900,123000,267550]) {
      const pass=new Passage();
      const result=pass.act("ana",east,from,{kind:"voyage",to:east,mode:"metro",target},clock,()=>islandMap(east));
      if(from===target) {assert.ok(result);continue;}
      assert.equal(result,undefined);
      const {departAt,duration}=pass.players.get("ana")!.trip!;
      assert.ok(departAt!>=clock && departAt!<clock+metroPeriod);
      const boarding=shuttle(departAt!/1000),arrived=shuttle((clock+duration)/1000);
      assert.equal(boarding.y,from.y);
      assert.equal(boarding.x,from.x-.75);
      assert.ok(arrived.doors);
      assert.equal(arrived.y,target.y);
      assert.equal(arrived.x,target.x-.75);
    }
  }
});
test("two players can share a crossing, arrive separately, walk and return",()=>{
  let now=1000,n=0;
  const {world,store}=createTestWorld(()=>now);
  const act=(id:string,intention:Intention)=>world.handle(id,{seq:++n,actionId:"isles"+n,intention}).result;
  for(const id of ["ana","ben"]) {
    world.join(id);
    assert.ok(!act(id,{kind:"ticket",to:east}).ok);
    assert.ok(!act(id,{kind:"voyage",to:east,mode:"bus",target:{x:120,y:120}}).ok);
    const res=act(id,{kind:"voyage",to:east,mode:"bus",target:terminals(east).center});
    assert.ok(res.ok,res.message);
    assert.ok(!act(id,{kind:"move",direction:"left"}).ok);
  }
  const advanceUntil=(ready:()=>boolean)=>{
    const limit=now+720000;
    while(now<limit && !ready()) {
      now+=1000;
      world.stepCity(1000);
    }
    if(!ready()) {
      const traffic=world.hallFrame(east);
      const lanes=traffic && "motors" in traffic?traffic.motors?.filter(([id,,y])=>
        id.startsWith("regional/") || Math.abs(y-116)<.5):[];
      assert.fail(JSON.stringify([world.roadView("ana"),world.roadView("ben"),lanes]));
    }
  };
  assert.equal(world.getPlace("ana"),home);
  assert.equal(world.getSnapshot(home,"ana").passport?.trip?.to,east);
  advanceUntil(()=>world.roadView("ana")?.stage==="Glass passage");
  advanceUntil(()=>(world.roadView("ana")?.distance??0)>=42);
  assert.ok(world.activeDistricts(home) && world.activeDistricts(east));
  advanceUntil(()=>(world.roadView("ana")?.distance??0)>=58);
  assert.equal(world.activeDistricts(home),undefined);
  assert.ok(world.activeDistricts(east));
  assert.equal(world.getPlace("ana"),home);
  advanceUntil(()=>world.getPlace("ana")===east && world.getPlace("ben")===east);
  assert.equal(world.getPlace("ana"),east);
  assert.equal(world.getPlace("ben"),east);
  assert.notDeepEqual(store.getPosition("ana"),store.getPosition("ben"));
  const r=act("ana",{kind:"walk",destination:{x:107,y:113}});
  assert.ok(r.ok,r.message);
  now+=12000;world.stepCity(12000,100);
  assert.ok(act("ana",{kind:"voyage",to:home,mode:"taxi",target:terminals(home).center}).ok);
  advanceUntil(()=>(world.roadView("ana")?.distance??0)>=58);
  assert.ok(world.activeDistricts(home) && world.activeDistricts(east));
  advanceUntil(()=>world.getPlace("ana")===home);
  assert.equal(world.getPlace("ana"),home);assert.equal(world.getPlace("ben"),east);
  assert.equal(world.cityFrame().clock,world.hallFrame(east)?.clock);
});
test("planes require a departure ticket and private craft require personal registration",()=>{
  const trips=new Passage(),map=islandMap(east);
  for(const mode of ["flight","jet","helicopter","ferry","yacht"] as const) {
    const p=boarding(home,mode)!;
    const act={kind:"voyage",mode,to:east,target:{x:-9,y:-9}} as const;
    const depart=()=>trips.act(mode,home,p,act,0,()=>map);
    if(mode!=="ferry") {
      assert.ok(depart());
      assert.equal(trips.act(mode,home,p,mode==="flight"?{kind:"ticket",to:east}:{kind:"registerCraft",mode},0,()=>map),undefined);
    }
    assert.equal(depart(),undefined);
    assert.deepEqual(trips.players.get(mode)?.trip?.target,boarding(east,mode));
    assert.equal(trips.players.get(mode)?.ticket,undefined);
    assert.ok(trips.advance(180000,()=>true));
  }
});
test("cross flows remain separate and supplier tours return to their loading bays",()=>{
  for(let t=0;t<240;t+=.2) {
    assert.ok(!(green(t,true) && green(t,false)));
    for(const axis of [true,false]) for(const side of [-1,1]) for(let l=0;l<4;l++) {
      const p=trafficAt(t,axis,side,l,2).along;
      if(walkSignal(t,axis)) {
        const d=p%40;
        assert.ok(Math.min(Math.abs(d-12),Math.abs(d-28))>2.6,"traffic in a green crossing");
      }
      if(Math.abs(p-Math.round(p/40)*40)<1.6) assert.ok(green(t,axis),"red at "+t);
    }
  }
  assert.ok(shuttle(60).doors);
  assert.equal(shuttle(metroPeriod/1000).y,shuttle(0).y);
  for(const [s,x] of [[0,88],[25,108],[59,147],[96,88]]) {
    assert.equal(deliveryAt(0,s).x,x);assert.ok(deliveryAt(0,s).parked);
  }
});

test("a transit driver crosses the channel, serves the far shore and returns with the same identity",()=>{
  const [v]=createTraffic(TRAFFIC_ROADS,360);
  Object.assign(v,{x:359,state:"depot",speed:0,direction:1});
  enterPassage(v,0);
  assert.equal(v.passage?.to,east);
  assert.equal(connectingTraffic([v],east,10000).length,0);
  const car=connectingTraffic([v],east,40000)[0];
  assert.equal(car.id,v.id);
  assert.ok(car.x>0 && car.x<110);
  stepTraffic([v],[],49000,1);
  assert.equal(v.state,"depot");
  stepTraffic([v],[],125000,1);
  assert.equal(v.direction,-1);
  assert.equal(v.passage,undefined);
});

test("crews move between terminals and UTC dates select the same season on both sides",()=>{
  const crew="crew/isle/east/flight/0";
  assert.ok(passengers(home,1000).some(p=>p.id===crew));
  assert.ok(!passengers(home,40000).some(p=>p.id===crew));
  assert.ok(passengers(east,101000).some(p=>p.id===crew));
  for(const [date,season] of [["2026-12-20","Winter"],["2027-03-01","Spring"],["2027-06-01","Summer"],["2027-09-01","Autumn"]]) {
    assert.equal(climateAt(12345,date).season,season);
  }
});

test("the live host sets the calendar before the first frame and rolls it over at UTC midnight",()=>{
  let now=Date.UTC(2026,10,30,23,59,59);
  const {world}=createTestWorld(()=>now);
  world.liveCalendar=true;
  world.join("ana");
  assert.equal(world.cityFrame().date,"2026-11-30");
  now+=1000;
  world.stepCity(1000,100);
  assert.equal(world.cityFrame().date,"2026-12-01");
  assert.equal(world.hallFrame(east)?.date,world.cityFrame().date);
});

test("rail and runway clearances preserve the city fleet and usable player parking",()=>{
  const fleet=cityFleet();
  const totals=new Map<string,number>();
  const drivers=fleet.filter(v=>v.kind==="private");
  assert.ok(drivers.length>=256);
  assert.ok(fleet.length>=628);
  for(const car of drivers) {
    const home=car.berth!.home;
    const occupied=(totals.get(home.id)??0)+1;
    assert.ok(occupied<=(home.kind==="house"?1:3));
    totals.set(home.id,occupied);
  }
});
test("a second passenger at the curb can catch an already boarding scheduled bus",()=>{
  const city=new City(()=>.6,0);
  const line=routeById.get("bus/park/fair")!;
  const bus=city.fleet.find(v=>v.road.id==="plaza-avenue" && v.direction<0 && v.kind==="bus")!;
  Object.assign(bus,{x:39,stop:39,served:false,speed:0,state:"service",serviceTime:0});
  assert.ok(city.book("ana",line));
  city.step(600,[],()=>{});
  assert.equal(city.bookings.get("ana")?.job?.stage,"helping");
  assert.ok(city.book("ben",line));
  city.step(2700,[],()=>{});
  for(const id of ["ana","ben"]) assert.equal(city.bookings.get(id)?.vehicle,bus.id);
  bus.serviceTime=6.6;
  assert.ok(city.book("late",line));
  assert.notEqual(city.bookings.get("late")?.job,city.bookings.get("ana")?.job);
});

test("every original district has a clinic and police service",()=>{
  for(const [index,name] of DISTRICTS.entries()) {
    const sites=buildings.filter(b=>districtIndex(b)===index);
    assert.ok(sites.some(b=>b.sprite==="clinic"),name);
    assert.ok(sites.some(b=>b.sprite===(index?"precinct":"policeHQ")),name);
  }
});
