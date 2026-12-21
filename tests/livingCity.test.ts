import assert from "node:assert/strict";
import test from "node:test";
import {createTestWorld} from "../src/world/factory.js";
import {createTownSquareMap,manhattan} from "../src/world/map.js";
import {climateAt} from "../src/world/city/climate.js";
import {deckId} from "../src/world/city/decks.js";
import {Households,windowBit} from "../src/world/city/households.js";
import {buildingId,floorOf,numbers} from "../src/world/city/properties.js";
import {cityFleet,owners,parkStep} from "../src/world/city/parking.js";
import {PlayerCars} from "../src/world/city/playerCars.js";
import {Residences} from "../src/world/city/residences.js";
import {population} from "../src/world/city/residents.js";
import {phoneLine} from "../src/world/city/ridePlanner.js";
import {City} from "../src/world/city/simulation.js";
import {stepTraffic} from "../src/world/city/traffic.js";
import {clearCrossing} from "../src/world/city/trafficRoutes.js";
import {districtStops} from "../src/world/townSquareLayout.js";

test("driver leaves their own apartment, comes back by ramp, walks from B1 to their door and turns off the window to sleep",()=>{
  const v=cityFleet().find(v=>v.berth?.home.kind==="apartment" && v.berth.home.road===v.berth.away.road)!;
  const [person]=owners([v]);
  const leases=new Residences(),cars=new PlayerCars();
  const homes=new Households([person],[v],leases,cars);
  const [s]=homes.stays;
  const deck=deckId(s.b.id),lobby=buildingId(s.b,0);
  const unit=person.unit,bit=windowBit(unit),floor=floorOf(unit);
  const hall=buildingId(s.b,floor),room=buildingId(s.b,floor,unit);
  const isLit=()=>!!(homes.lights()[s.b.id]&bit);
  assert.ok(numbers(s.b).includes(unit) && leases.view(lobby,"ana").taken!.includes(unit));
  assert.ok(cars.view(deck,"ana").reserved?.includes(v.berth!.homeBay!));
  assert.equal(homes.parked(deck)[0].bay,v.berth!.homeBay);
  assert.ok(isLit());
  let worked=false;
  const stages=new Set<string>();
  for(let now=0;now<=890000;now+=100) {
    parkStep([v],.1,now);
    homes.step(now,climateAt(now).hour);
    stepTraffic([v],[],now);
    if(v.berth!.here===v.berth!.away && v.state==="depot") {
      worked=true;
      assert.equal(isLit(),false);
      assert.deepEqual(homes.parked(deck),[]);
    }
    if(!worked || v.berth!.here!==v.berth!.home) continue;
    if(homes.parked(deck)[0]?.phase==="parking") stages.add("parking");
    for(const p of [deck,hall,room]) if(homes.visitors(p).some(c=>c.id===person.id)) stages.add(p);
    if(s.phase==="home") break;
  }
  assert.deepEqual([...stages],["parking",deck,hall,room]);
  assert.ok(isLit());
  homes.step(960000,0);
  assert.equal(person.activity,"asleep");
  assert.ok(!isLit());
  homes.step(1440000,8);
  assert.ok(isLit());
});

test("pedestrians enter through the lobby and do not take a saved player room or duplicate each other",()=>{
  const people=population(()=>.4,45);
  const leases=new Residences();
  const homes=new Households(people,[],leases,new PlayerCars());
  assert.equal(new Set(homes.stays.map(s=>s.b.id+"/"+s.person.unit)).size,people.length);
  const s=homes.stays[0],id=s.b.id;
  Object.assign(s.person,s.person.home);
  const seen=new Set<string>();
  for(let t=0;t<32000;t+=100) {
    homes.step(t,20);
    if(s.pose) seen.add(s.legs[0].place);
  }
  const floor=floorOf(s.person.unit);
  assert.deepEqual([...seen],[buildingId(s.b,0),buildingId(s.b,floor),buildingId(s.b,floor,s.person.unit)]);
  assert.ok(homes.lights()[id]&windowBit(s.person.unit));
  const saved={building:id,unit:s.person.unit};
  const restored=new Residences();
  restored.attach({load:()=>[["ana",{apartment:saved}]],save:()=>{}});
  const next=new Households(population(()=>.4,45),[],restored,new PlayerCars());
  assert.ok(next.stays.every(s=>s.b.id!==id || s.person.unit!==saved.unit));
});

test("the phone plans legal curb pairs across the city without predefined stops",()=>{
  const map=createTownSquareMap(),fleet=cityFleet();
  for(const mode of ["bus","taxi"] as const) {
    for(const dest of districtStops) {
      const plan=phoneLine(map,map.spawn,dest,mode,new Set(),fleet)?.hail;
      assert.ok(plan,dest.name);
      assert.ok(manhattan(map.spawn,plan.pickup.point)<=10);
      for(const {road,at,point} of [plan.pickup,plan.drop]) {
        assert.ok(clearCrossing(road,at,mode));
        assert.ok(map.walkable.has(point.x+","+point.y));
      }
    }
  }
});

test("two phone trips track different real vehicles, hold for boarding, turn and finish",()=>{
  const map=createTownSquareMap(),city=new City(Math.random,0),arrivals:string[]=[];
  for(const mode of ["taxi","bus"] as const) {
    const line=phoneLine(map,map.spawn,{x:9,y:105},mode,new Set(),city.fleet)!;
    assert.ok(line.hail!.trip.turns.length);
    line.hail!.readyAt=20000;
    assert.ok(city.book(mode,line));
    assert.equal(city.book(mode,line),false);
  }
  const frame=city.snapshot(0);
  assert.equal(new Set(frame.riders.map(r=>r.pickup?.driver)).size,2);
  for(const r of frame.riders) {
    const p=r.pickup!;
    assert.equal(frame.cars[p.driver!][3],p.call);
    assert.ok(p.path!.length);
  }
  for(let tick=1;tick<=310 && city.bookings.size;tick++) {
    city.step(1000,[],id=>arrivals.push(id));
    if(tick<20) assert.ok(city.snapshot(tick*1000).riders.every(r=>!r.vehicle));
  }
  assert.deepEqual(arrivals.sort(),["bus","taxi"]);
});

test("host picks the curb from the actual position, validates the destination, and cancels the approach",()=>{
  let time=100000,seq=0;
  const {world,store}=createTestWorld(()=>time);
  world.join("ana","town-square");
  const call=(x:number,y:number)=>world.handle("ana",{seq:++seq,actionId:"p"+seq,
    intention:{kind:"hail",mode:"taxi",target:{x,y}}}).result;
  const start=store.getPosition("ana")!;
  assert.ok(!call(-1,43).ok);
  assert.ok(!call(14.3,45).ok);
  assert.ok(call(14,43).ok);
  const pickup=world.cityFrame().riders.find(r=>r.id==="ana")!.pickup!;
  const {x,y}=pickup.from;
  assert.deepEqual(store.getPosition("ana"),{x,y});
  assert.ok(manhattan(start,pickup.from)<9);
  assert.ok(!call(20,80).ok);
  time+=200;
  assert.ok(world.handle("ana",{seq:++seq,actionId:"stop",intention:{kind:"cancelRide"}}).result.ok);
  assert.deepEqual(store.getPosition("ana"),start);
  assert.equal(world.cityFrame().riders.some(r=>r.id==="ana"),false);
});
