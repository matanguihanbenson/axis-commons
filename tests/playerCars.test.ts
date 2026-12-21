import {CROSS_TRAFFIC} from "../src/world/city/cityLayout.js";
import assert from "node:assert/strict";
import test from "node:test";
import {createTestWorld} from "../src/world/factory.js";
import {createTownSquareMap, findPath} from "../src/world/map.js";
import {bays,beside,connections,deckId,deckMap,lift,publicGarages,type CarCommand,type Registration} from "../src/world/city/decks.js";
import {PlayerCars} from "../src/world/city/playerCars.js";
import {parked, parkStep, rampPose} from "../src/world/city/parking.js";
import {stepTraffic, type TrafficVehicle} from "../src/world/city/traffic.js";
import type {Point} from "../src/protocol.js";

const hotel=publicGarages.find(g=>g.id==="hotel-44-49")!;
const b1=deckId(hotel.id);

test("every public deck has a lift path to each door and a connected street entrance",()=>{
  const map=createTownSquareMap();
  for(const g of publicGarages) {
    const deck=deckMap(g);
    assert.ok(findPath(map,g,g.door,new Set()),g.id);
    assert.ok(connections(g).length);
    for(const [i,b] of bays.entries()) {
      assert.ok(findPath(deck,lift,beside(i),new Set()));
      assert.ok(!deck.walkable.has(b.x+","+b.y));
    }
  }
});

test("two players see the same cars, use separate keys and can walk from a parked car to the lift",()=>{
  let now=100000,seq=0;
  const {world,store}=createTestWorld(()=>now);
  const motor=(id:string,command:CarCommand,target?:string,value?:number)=>world.handle(id,
    {seq:++seq,actionId:"test"+seq,intention:{kind:"motor",command,target,value}}).result.ok;
  for(const [i,id] of ["ana","ben"].entries()) {
    world.join(id,"town-square");
    assert.ok(!motor(id,"enter",hotel.id));
    store.setPosition(id,hotel.door);
    assert.ok(motor(id,"enter",hotel.id));
    assert.equal(world.getPlace(id),b1);
    assert.ok(!motor(id,"register",undefined,40));
    assert.ok(motor(id,"register",undefined,9+i));
    assert.ok(!motor(id,"register",undefined,20));
    assert.ok(!motor(id,"board"));
  }
  const state=(id:string)=>world.getSnapshot(b1,id).parking!;
  assert.deepEqual(state("ana").vehicles,state("ben").vehicles);
  assert.deepEqual(state("ana").vehicles.map(v=>[v.owner,v.bay]),[["ana",0],["ben",1]]);
  assert.ok(world.walk("ana",beside(0)).ok);
  assert.ok(!motor("ana","board"));
  now+=6000;
  assert.ok(motor("ana","board"));
  assert.ok(!motor("ana","street"));
  assert.ok(!world.handle("ana",{seq:++seq,actionId:"move",intention:{kind:"move",direction:"right"}}).result.ok);
  assert.ok(!motor("ben","drive",connections(hotel)[0].id));
  assert.ok(motor("ana","drive",connections(hotel)[0].id));
  assert.ok(motor("ana","cancel"));
  assert.ok(motor("ana","out"));
  assert.ok(!motor("ana","street"));
  assert.ok(world.walk("ana",lift).ok);
  now+=9000;
  assert.ok(motor("ana","street"));
  assert.deepEqual(store.getPosition("ana"),hotel.door);
  assert.equal(world.getPlace("ben"),b1);
});

test("a player merges on a curve, drives, brakes, parks and recovers the same car after restart",()=>{
  let rows:Array<[string,Registration]>=[];
  const file={load:()=>rows,save:(next:typeof rows)=>{rows=next;}};
  const cars=new PlayerCars();
  cars.attach(file);
  const fleet:TrafficVehicle[]=[];
  let now=0,place=b1,at:Point=lift;
  const move=(_:string,p:string,t:Point)=>{place=p;at=t;return true;};
  const request=(command:CarCommand,target?:string,value?:number)=>
    cars.handle("ana",place,at,{kind:"motor",command,target,value},now,move).ok;
  const dest=connections(hotel)[0];
  assert.ok(request("register",undefined,39));
  at=beside(0);
  assert.ok(request("board"));
  assert.ok(request("drive",dest.id));
  const tick=()=>{
    now+=100;
    parkStep(fleet,.1,now);
    stepTraffic(fleet,[],now);
    cars.step(now,fleet,move,()=>true);
  };
  while(now<4000) tick();
  const car=fleet[0];
  assert.equal(car.owner,"ana");
  assert.equal(place,"town-square");
  assert.ok(request("faster"));
  assert.equal(car.cruise,4.5);
  assert.ok(request("slower"));
  const start=rampPose(car)!;
  while(now<5900) tick();
  assert.ok(start.x<car.x && Math.abs(start.y-car.y)>1);
  while(now<7500) tick();
  assert.ok(car.speed>0);
  assert.ok(request("brake"));
  while(now<9900) tick();
  assert.equal(car.speed,0);
  assert.ok(!request("out"));
  assert.ok(request("faster"));
  while(now<90000 && place==="town-square") tick();
  assert.equal(place,deckId(dest.id));
  assert.ok(!request("park",undefined,6));
  assert.ok(request("park",undefined,5));
  for(let i=0;i<40;i++) tick();
  assert.ok(request("out"));
  assert.deepEqual(at,beside(5));
  const after=new PlayerCars();
  after.attach(file);
  assert.deepEqual(after.view(place,"ana").vehicles.map(v=>[v.model,v.bay,v.phase]),[[39,5,"parked"]]);
});

test("a driver queued behind a turn cannot reserve the opposite lane across a zebra crossing",()=>{
  const g=publicGarages.find(p=>p.id==="hotel-188-183")!;
  const v=parked(g,g,1),leader=parked(g,g,2),queued=parked(g,g,3);
  const fleet=[v,leader,queued];
  for(const car of fleet) {car.state="cruise";car.clock=0;}
  Object.assign(v,{x:g.x-5.94,stop:g.x,served:false});
  Object.assign(leader,{x:g.x-2.06,direction:-1});
  Object.assign(queued,{x:g.x+.8,direction:-1,stop:g.x,served:false});
  leader.berth=undefined;
  const cross=CROSS_TRAFFIC.find(r=>r.centerY===184)!;
  leader.journey={turns:[{road:cross,direction:1}],at:194,label:"South"};
  for(let t=100;t<=5000;t+=100) stepTraffic(fleet,[],t);
  assert.equal(v.x,g.x);
  assert.ok(v.state==="service" || v.state==="depart");
});

test("steering reserves the legal turn and carries the driver through to the new destination",()=>{
  const cars=new PlayerCars();
  const fleet:TrafficVehicle[]=[];
  let place=b1,at:Point=lift,now=0;
  const move=(_:string,p:string,t:Point)=>{place=p;at=t;return true;};
  const cmd=(command:CarCommand,target?:string,value?:number)=>cars.handle("ana",place,at,
    {kind:"motor",command,target,value},now,move).ok;
  const tick=()=>{
    now+=100;
    parkStep(fleet,.1,now);
    stepTraffic(fleet,[],now);
    cars.step(now,fleet,move,()=>true);
  };
  cmd("register",undefined,1);at=beside(0);cmd("board");
  const initial=connections(hotel).find(g=>g.x>200)!;
  assert.ok(cmd("drive",initial.id));
  while(now<6500) tick();
  assert.ok(cmd("right"));
  const next=cars.view(place,"ana").car!.destination!;
  assert.notEqual(next,initial.id);
  const roads=new Set<string>();
  while(now<190000 && place==="town-square") {
    tick();roads.add(fleet[0].road.id);
  }
  assert.equal(roads.size,3);
  assert.equal(place,deckId(next));
});
