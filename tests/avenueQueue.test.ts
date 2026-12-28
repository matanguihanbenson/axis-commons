import assert from "node:assert/strict";
import test from "node:test";
import {driver,islandRoad,routeDriver,serviceRoad} from "../src/world/city/islandRoads.js";
import {stepTraffic} from "../src/world/city/traffic.js";
import {TRAFFIC_ROADS,CROSS_TRAFFIC} from "../src/world/city/cityLayout.js";
import {avenues,companies} from "../src/world/city/archipelago.js";
import {driverFor} from "../src/world/city/ridePlanner.js";
import {turnInset} from "../src/world/city/navigation.js";

const place="isle/west";

test("the signal holds an avenue for an approaching delivery and releases it after the truck clears",()=>{
  const road=islandRoad(true,120,0);
  const start={road,at:89,direction:1 as const};
  const car=driver("cross", "private",place,start);
  const control=driver("empty", "private",place,start);
  const truck=driver("supply","truck",place,{road:serviceRoad(0),at:111,direction:1});
  for(let now=0;now<=6500;now+=100) {
    stepTraffic([car,truck],[],now);
    stepTraffic([control],[],now);
    if(truck.x<=128) assert.ok(car.x+car.length/2<=truck.road.centerY-1.35+.001);
  }
  assert.ok(control.x>96 && car.x<94);
  for(let now=6600;now<=25000;now+=100) stepTraffic([car,truck],[],now);
  assert.ok(truck.x>130 && car.x>95);
});

test("a curb turn can clear beside an inner bus but a turn across traffic must wait",()=>{
  const road=islandRoad(false,120,1);
  for(const direction of [1,-1] as const) {
    const car=driver("turn","private",place,{road,at:109,direction:1});
    routeDriver(car,[{road:islandRoad(true,120,1),direction}]);
    const bus=driver("bus","bus",place,{road:islandRoad(false,120,2),at:119,direction:1});
    stepTraffic([car,bus],[],1000);
    assert.equal(!!car.journey?.reserved,direction===1);
  }
});

test("an island pickup can use a taxi around the corner instead of one across town",()=>{
  const road=islandRoad(false,80,1);
  const far=driver("west","taxi",place,{road,at:24,direction:1});
  const near=driver("south","taxi",place,{road:islandRoad(true,200,1),at:98,direction:-1});
  const pickup={road,direction:1 as const,at:214,point:{x:214,y:86}};
  const assignment=driverFor([far,near],"taxi",pickup,r=>avenues.map(c=>islandRoad(!r.vertical,c,1)));
  assert.equal(assignment?.car,near);
  assert.deepEqual(assignment?.route.turns,[{road,direction:1}]);
});

test("every service street leaves a stopping distance before the next signal",()=>{
  for(let i=0;i<companies.length;i++) {
    const road=serviceRoad(i),truck=driver("supplier","truck",place,{road,direction:1,at:100});
    const main=islandRoad(true,120,0);
    for(const center of avenues) {
      const clearance=Math.abs(road.centerY-center)-turnInset(truck)-truck.length/2;
      assert.ok(clearance>main.edge!);
    }
  }
});

test("a turn that exits past a zebra still yields at the next occupied junction",()=>{
  const market=TRAFFIC_ROADS[1],station=TRAFFIC_ROADS[2],cross=CROSS_TRAFFIC[0];
  const car=driver("turn","taxi","town-square",{road:market,at:19,direction:1});
  const blocker=driver("station","bus","town-square",{road:station,at:22,direction:-1});
  blocker.state="service";
  routeDriver(car,[{road:cross,direction:1}]);
  Object.assign(car.journey!,{reserved:true,curve:.999});
  car.clock=0;car.speed=1.2;
  for(let t=100;t<=9000;t+=100) stepTraffic([car,blocker],[],t);
  assert.equal(car.road,cross);
  assert.ok(car.x>22 && car.x+car.length/2<=station.centerY-1.85);
  assert.equal(car.state,"yield");
  for(let t=9100;t<=15000;t+=100) stepTraffic([car],[],t);
  assert.ok(car.x>station.centerY);
});

test("a queued supplier gets space to merge before another green refills its exit",()=>{
  const road=serviceRoad(3),avenue=islandRoad(true,120,0);
  const truck=driver("supplier","truck",place,{road,at:112.325,direction:1});
  routeDriver(truck,[{road:avenue,direction:-1}]);
  const ahead=driver("blocker","private",place,{road:avenue,at:129,direction:-1});
  ahead.state="service";
  const following=driver("follower","private",place,{road:avenue,at:142,direction:-1});
  for(let t=10000;t<20000;t+=100) {
    stepTraffic([truck,ahead,following],[],t);
    assert.ok(following.x-following.length/2>=road.centerY+1.35-.001);
    assert.equal(truck.road,road);
  }
  for(let t=20000;t<=44000;t+=100) stepTraffic([truck,following],[],t);
  assert.equal(truck.road,avenue);
  assert.ok(following.x<road.centerY && truck.x<following.x);
});

test("a waiting turn gets a gap without trapping the last opposing vehicle",()=>{
  const car=driver("turn","bus",place,{road:islandRoad(false,80,2),direction:1,at:72.075});
  routeDriver(car,[{road:islandRoad(true,80,2),direction:-1}]);
  const cross=islandRoad(false,80,0);
  const first=driver("clearing","private",place,{road:cross,direction:-1,at:81});
  const second=driver("approaching","private",place,{road:cross,direction:-1,at:87});
  stepTraffic([car],[],10000,.76);
  const row=[car,first,second];
  for(let ms=20000;ms<=24000;ms+=100) {
    stepTraffic(row,[],ms,.76);
    assert.ok(second.x>=86.99);
  }
  assert.ok(first.x<74);
  assert.ok(car.journey?.reserved);
  for(let ms=24100;ms<=46000;ms+=100) stepTraffic(row,[],ms,.76);
  assert.equal(car.road.vertical,true);
  assert.ok(second.x<80);
});

test("the queue leaves room for a truck swinging into a loading street",()=>{
  const road=serviceRoad(0);
  const queue=driver("local","truck",place,{road,direction:1,at:107});
  const inbound=driver("regional","truck",place,{road:islandRoad(true,120,0),at:86,direction:1});
  routeDriver(inbound,[{road,direction:-1}]);
  for(let ms=10000;ms<=19900;ms+=100) {
    stepTraffic([inbound,queue],[],ms,.76);
    assert.ok(queue.x+queue.length/2<=120-road.edge!-queue.length/2+.001);
  }
  assert.equal(inbound.road,road);
  assert.equal(inbound.direction,-1);
});
