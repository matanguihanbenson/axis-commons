import assert from "node:assert/strict";
import test from "node:test";
import {COAST_START,BEACH,TOWN_SQUARE_HEIGHT,TOWN_SQUARE_WIDTH,STATIONS,DISTRICTS,districtIndex} from "../src/world/townSquareLayout.js";
import {createTownSquareMap,findPath} from "../src/world/map.js";
import {TRAFFIC_ROADS,CROSS_TRAFFIC} from "../src/world/city/cityLayout.js";
import {trainAt,departure,DWELL,HEADWAY,doorFraction} from "../src/world/city/transit.js";
import {cityFleet} from "../src/world/city/parking.js";
import {phoneLine} from "../src/world/city/ridePlanner.js";
import {bendSpeed,roundCorner,turnInset,type Journey} from "../src/world/city/navigation.js";
import {worldPosition} from "../src/world/city/traffic.js";
import {profiles} from "../src/world/city/trafficRoutes.js";
import {City} from "../src/world/city/simulation.js";
import {CityStream} from "../web/src/isometric/stream.js";
import type {CityFrame} from "../src/world/city/frame.js";
import {driver} from "../src/world/city/islandRoads.js";

test("each wheelbase reaches both tangencies without a jump on all eight bends",()=>{
  const fleet=cityFleet();
  for(const kind of Object.keys(profiles) as (keyof typeof profiles)[]) {
    const h=TRAFFIC_ROADS[3],v=CROSS_TRAFFIC[2];
    const car=kind==="truck"?driver("delivery",kind,"town-square",{road:h,direction:1,at:10}):
      fleet.find(v=>v.kind===kind)!;
    for(const [road,end] of [[h,v],[v,h]]) for(const direction of [1,-1] as const) for(const sign of [-1,1] as const) {
      const turn={road:end,direction:sign};
      const journey:Journey={turns:[turn],curve:0,reserved:true,at:50,label:"Test"};
      Object.assign(car,{journey,road,direction,y:direction===1?road.lastLaneY:road.firstLaneY,
        x:end.centerY-turnInset(car)*direction});
      car.speed=bendSpeed(car,turn,1);
      const first=worldPosition(car);
      let heading=road.vertical?direction*Math.PI/2:direction>0?0:Math.PI;
      for(let i=0;i<150 && journey.turns.length;i++) {
        const p=worldPosition(car);
        roundCorner(car,.05);
        const q=worldPosition(car);
        assert.ok(Math.hypot(q.x-p.x,q.y-p.y)<=car.speed*.05+.0001,kind);
        const angle=journey.heading??(end.vertical?sign*Math.PI/2:sign>0?0:Math.PI);
        assert.ok(Math.cos(angle-heading)>.996,kind);
        heading=angle;
      }
      assert.equal(car.road,end);
      const last=worldPosition(car);
      assert.ok(Math.abs(Math.abs(first.x-last.x)-Math.abs(first.y-last.y))<.001);
    }
  }
});

test("doors slide during dwell, stay closed in motion and services span midnight",()=>{
  for(const {dwell} of Object.values(profiles)) {
    assert.equal(doorFraction(0,dwell),0);
    assert.equal(doorFraction(dwell*.5,dwell),1);
    assert.equal(doorFraction(dwell,dwell),0);
  }
  for(const offset of [0,960,1440,86400]) {
    assert.equal(trainAt(offset).opening,0);
    assert.ok(trainAt(offset+.4).opening>0 && trainAt(offset+.4).opening<1);
    assert.equal(trainAt(offset+2).opening,1);
    assert.equal(trainAt(offset+DWELL+.1).opening,0);
    const eta=departure(offset,STATIONS[0],STATIONS[1]);
    assert.ok(eta>=0 && eta<=HEADWAY);
  }
});

test("passenger playback eases onto the arc, blends the door and tolerates a departing player car",()=>{
  const stream=new CityStream();
  const a:CityFrame={type:"city",actors:[],waves:[],riders:[],calls:[],serverNow:500,clock:500,
    cars:[[1,1,"cruise",undefined,-1,0],[8,8,"service",undefined,1,0,undefined,undefined,undefined,0,0],[7,10,"yield",undefined,1,0]]};
  stream.receive(a,500);
  stream.receive({...a,serverNow:600,clock:600,cars:[[.8,1,"cruise",undefined,-1,0,-3],
    [8,8,"service",undefined,1,0,undefined,undefined,undefined,0,1]]},600);
  const frame=stream.sample(685)!;
  assert.ok(Math.cos(frame.cars[0][6]!)<-.99);
  assert.equal(frame.cars[1][10],.5);
  assert.equal(frame.cars[2][0],7);
});

test("the promenade and entire beach are reachable, including the final walk from a legal drop",()=>{
  const map=createTownSquareMap(),fleet=cityFleet();
  assert.equal(map.height,COAST_START+16);
  for(let x=0;x<TOWN_SQUARE_WIDTH;x++) {
    for(const y of [COAST_START+1,TOWN_SQUARE_HEIGHT-2]) {
      assert.ok(map.walkable.has(x+","+y));
      assert.ok(DISTRICTS[districtIndex({x,y})]);
    }
  }
  for(const mode of ["taxi","bus"] as const) {
    const plan=phoneLine(map,map.spawn,BEACH,mode,new Set(),fleet)?.hail;
    assert.ok(plan);
    assert.ok(plan.drop.point.y<COAST_START);
    assert.ok(findPath(map,plan.drop.point,BEACH,new Set()));
  }
});

test("a single host snapshot drives boarding animations for street and emergency services",()=>{
  const city=new City(()=>.5,0);
  for(const kind of ["taxi","bus","ambulance","police"] as const) {
    const i=city.fleet.findIndex(v=>v.kind===kind);
    const v=city.fleet[i];
    v.state="service";
    v.serviceTime=profiles[kind].dwell*.5;
    assert.equal(city.snapshot(0).cars[i][10],1,kind);
    v.state="depart";
    assert.equal(city.snapshot(100).cars[i][10],undefined,kind);
  }
});

test("a new route reads current occupancy even after a different map used the search buffers",()=>{
  const map=createTownSquareMap();
  const to={x:BEACH.x+2,y:BEACH.y};
  const block=new Set<string>();
  const id=(BEACH.x+1)+","+BEACH.y;
  assert.equal(findPath(map,BEACH,to,block)?.length,2);
  block.add(id);
  assert.ok(findPath(map,BEACH,to,block)!.length>2);
  const tiny={...map,width:2,height:2,walkable:new Set(["0,0","1,1"])};
  assert.equal(findPath(tiny,{x:0,y:0},{x:1,y:1},block),null);
  block.clear();
  assert.equal(findPath(map,BEACH,to,block)?.length,2);
});
