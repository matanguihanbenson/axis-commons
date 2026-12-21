import test from "node:test";
import assert from "node:assert/strict";
import { createTownSquareMap, isWalkable } from "../src/world/map.js";
import { districtStops, DISTRICTS, TOWN_SQUARE_HEIGHT, TOWN_SQUARE_WIDTH,
  TOWN_SQUARE_BUILDING_FOOTPRINTS } from "../src/world/townSquareLayout.js";
import { population } from "../src/world/city/residents.js";
import { HallVisits } from "../src/world/city/station.js";
import { LINES } from "../src/world/city/transit.js";
import { CITY_ROADS } from "../src/world/city/cityLayout.js";
import { createTraffic, stepTraffic } from "../src/world/city/traffic.js";
import { clearCrossing } from "../src/world/city/trafficRoutes.js";
import { projectWorldPoint } from "../web/src/isometric/projection.js";
import { blockKey, blocksInView, BLOCK, viewCenter } from "../web/src/isometric/streaming.js";

test("the park connects to every district, pickup and resident's real apartment entrance",()=>{
  const map=createTownSquareMap();
  const key=(x:number,y:number)=>x+","+y;
  const visited=new Set([key(map.spawn.x,map.spawn.y)]);
  const queue=[map.spawn];
  for (const p of queue) {
    for (const [dx,dy] of [[0,-1],[0,1],[-1,0],[1,0]]) {
      const next={x:p.x+dx,y:p.y+dy};
      const id=key(next.x,next.y);
      if (visited.has(id) || !isWalkable(map,next)) continue;
      visited.add(id);
      queue.push(next);
    }
  }
  assert.equal(districtStops.length,DISTRICTS.length-1);
  for (const p of [...districtStops,...LINES.flatMap(l=>[l.from,l.to])])
    assert.ok(visited.has(key(p.x,p.y)),p.name);
  const apartments=new Set(TOWN_SQUARE_BUILDING_FOOTPRINTS.filter(b=>b.sprite==="apartment")
    .map(b=>key(b.x+1,b.y+b.depth)));
  for (const c of population(()=>.4,143)) {
    const door=key(c.home.x,c.home.y);
    assert.ok(apartments.has(door) && visited.has(door),door);
  }
});

test("streaming prepares a margin before revealing it and releases distant blocks",()=>{
  const view=(x:number,y:number)=>blocksInView(projectWorldPoint({x,y},TOWN_SQUARE_HEIGHT),1600,1300);
  const first=view(108,108);
  assert.ok(first.some(b=>!b.visible));
  assert.ok(first.length*BLOCK*BLOCK<TOWN_SQUARE_WIDTH*TOWN_SQUARE_HEIGHT/8);
  const ready=new Set(first.map(blockKey));
  for (const block of view(111,109).filter(b=>b.visible)) assert.ok(ready.has(blockKey(block)));
  assert.ok(view(254,255).every(b=>!ready.has(blockKey(b))));
  for(const p of [{x:0,y:0},{x:287,y:287},{x:0,y:287}])
    assert.ok(view(p.x,p.y).some(b=>b.visible && blockKey(b)===blockKey(p)));
});

test("a commuter loads a card, taps at the gate and reuses the same balance next time",()=>{
  const hall=new HallVisits();
  hall.enter("r","citizen","central",0);
  assert.equal(hall.poses("north",3000).length,0);
  assert.equal(hall.poses("central",3000)[0].label,"Loading card");
  assert.equal(hall.poses("central",7500)[0].label,"Tap");
  hall.advance(8200);
  assert.equal(hall.inside("r"),false);
  hall.enter("r","citizen","quay",10000);
  assert.equal(hall.poses("quay",13200)[0].label,"Tap");
  hall.advance(13700);
  assert.equal(hall.inside("r"),false);
});

test("a stopped queue leaves the full crossing clear for pedestrians",()=>{
  const lane=createTraffic(CITY_ROADS,TOWN_SQUARE_WIDTH);
  const rear=lane.find(c=>c.kind==="bus" && c.direction===1)!;
  const front=lane.find(c=>c.road===rear.road && c.direction===1 && c.kind==="taxi")!;
  Object.assign(front,{x:15,state:"service",serviceTime:-10,speed:0});
  Object.assign(rear,{x:5,speed:1.7});
  for(let tick=0;tick<5500;tick+=50) stepTraffic([rear,front],[],tick);
  assert.ok(rear.speed<.1);
  assert.ok(rear.x+rear.length/2<11.3);
  assert.ok(clearCrossing(rear.road,rear.x,rear.kind));
  for(let tick=5500;tick<21000;tick+=50) stepTraffic([rear,front],[],tick);
  assert.ok(rear.x>12);
});

test("idle terminal buses and rank taxis pull over, dwell and return to the lane",()=>{
  const fleet=createTraffic(CITY_ROADS,TOWN_SQUARE_WIDTH);
  for (const [road,kind,at] of [["station-avenue","bus",36],["plaza-avenue","taxi",38]] as const) {
    const v=fleet.find(c=>c.road.id===road && c.direction===-1 && c.kind===kind)!;
    v.x=at+12;
    let paused=false;
    for(let tick=0;tick<23000;tick+=50) {
      stepTraffic([v],[],tick);
      if(v.state==="service") {
        paused=true;
        assert.ok(Math.abs(v.x-at)<.01);
        if(kind==="bus") assert.ok(v.y<25);
      }
    }
    assert.ok(paused && v.x<at-6);
  }
});

test("all paving intersecting an offset camera remains loaded across a zoom step",()=>{
  const target=projectWorldPoint({x:113,y:107},TOWN_SQUARE_HEIGHT);
  for(const anchor of [.43,.52,.64]) for(const scale of [.24,.4,1,2.7]) {
    const w=640/scale,h=400/scale;
    const center=viewCenter({...target,anchor},2*h);
    assert.ok(Math.abs(center.y-h-(target.y-2*h*anchor))<1e-6);
    const cells=blocksInView(center,w,h);
    const paving=new Set(cells.filter(c=>c.paving).map(blockKey));
    assert.ok(cells.every(c=>!c.paving || c.visible));
    for(let y=60;y<160;y++) for(let x=60;x<160;x++) {
      const p=projectWorldPoint({x,y},TOWN_SQUARE_HEIGHT);
      // Between stream changes the viewport can move and grow within one bucket.
      if(Math.abs(p.x-center.x)<w+64+64 && Math.abs(p.y-center.y)<h+32+48)
        assert.ok(paving.has(blockKey({x,y})),[x,y,scale,anchor].join());
    }
  }
});
