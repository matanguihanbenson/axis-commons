import { stepJob, type Job } from "../src/world/city/dispatch.js";
import test from "node:test";
import assert from "node:assert/strict";
import { createTownSquareMap, isWalkable } from "../src/world/map.js";
import { DISTRICTS, STATIONS, FAIR, ZOO, HABITATS, TOWN_SQUARE_WIDTH, TOWN_SQUARE_BUILDING_FOOTPRINTS, districtIndex, inFair, railPiers, townSquareTiles } from "../src/world/townSquareLayout.js";
import { climateAt, DAY_MS } from "../src/world/city/climate.js";
import { City } from "../src/world/city/simulation.js";
import { routeById, departure, HEADWAY, HOP, trains, trainAt, LOOP_SLOTS, railSign } from "../src/world/city/transit.js";
import { stepTraffic, worldPosition } from "../src/world/city/traffic.js";
import { platformSide, trackAt, trackLength } from "../src/world/city/railPath.js";

test("all districts have working platforms on one connected line",()=>{
  assert.equal(new Set(STATIONS.map(districtIndex)).size,DISTRICTS.length);
  for (const from of STATIONS) for(const to of STATIONS) {
    if(from===to) continue;
    assert.equal(Math.abs(platformSide(from,1)),1);
    assert.equal(platformSide(from,-1),-platformSide(from,1));
    assert.ok(routeById.get("train/"+from.id+"/"+to.id));
    const eta=departure(9,from,to);
    assert.ok(eta>=0 && eta<HEADWAY);
    const i=trains.findIndex((_,n)=>trainAt(9+eta,n).station===from.id &&
      trainAt(9+eta,n).direction===railSign(from,to));
    assert.ok(i>=0);
    const direct=Math.abs(STATIONS.indexOf(to)-STATIONS.indexOf(from));
    const ticks=Math.min(direct,LOOP_SLOTS-direct);
    assert.equal(trainAt(9+eta+HOP*ticks,i).station,to.id);
  }
  for (const pier of railPiers) assert.equal(townSquareTiles[pier.y][pier.x],"pier");
  for(let s=-4.8;s<trackLength+4.8;s+=.5) {
    const p=trackAt(s),q=trackAt(s+.5);
    assert.ok(p.x>=0 && p.y>=0 && p.x<TOWN_SQUARE_WIDTH && p.y<TOWN_SQUARE_WIDTH);
    assert.ok(Math.hypot(p.x-q.x,p.y-q.y)<.51);
  }
});

test("coaches circulate continuously across the return link in opposite directions",()=>{
  const first=STATIONS[0],last=STATIONS.at(-1)!;
  assert.equal(railSign(last,first),1);
  assert.equal(railSign(first,last),-1);
  for(const s of [-3.28,0,3.28]) {
    const a=trackAt(s),b=trackAt(trackLength+s);
    assert.ok(Math.hypot(a.x-b.x,a.y-b.y)<1e-6);
  }
  for(const index of [0,trains.length-1]) {
    const start=trainAt(0,index);
    let prev=start;
    for(let i=1;i<=LOOP_SLOTS*HOP*10;i++) {
      const v=trainAt(i/10,index);
      assert.equal(v.direction,start.direction);
      assert.ok(Math.hypot(v.x-prev.x,v.y-prev.y)<2.2);
      prev=v;
    }
    assert.equal(prev.station,start.station);
  }
});

test("two riders stay on one train around a bend and exit on the other side of the region",()=>{
  const city=new City(()=>.4,0);
  city.fleet.length=0;
  const line=routeById.get("train/central/university-row")!;
  const arrived:string[]=[];
  for(const id of ["a","b"]) city.book(id,line);
  const arrive=(id:string,p:{x:number;y:number})=>{
    assert.deepEqual(p,{x:line.to.x,y:line.to.y});
    arrived.push(id);
  };
  city.step(95000,[],arrive);
  assert.equal(city.bookings.get("a")?.vehicle,"train");
  assert.equal(city.bookings.get("b")?.vehicle,"train");
  city.step(85000,[],arrive);
  assert.deepEqual(arrived.sort(),["a","b"]);
});

test("both attractions have walkable entrances and the only wheel belongs to the fair",()=>{
  const map=createTownSquareMap();
  assert.ok(isWalkable(map,FAIR) && isWalkable(map,ZOO));
  assert.equal(HABITATS.length,6);
  for(const h of HABITATS) assert.ok(!isWalkable(map,h) && isWalkable(map,{x:h.x+2,y:h.y}));
  const wheels=TOWN_SQUARE_BUILDING_FOOTPRINTS.filter(b=>b.sprite==="wheel");
  assert.equal(wheels.length,1);
  assert.ok(inFair(wheels[0]));
});

test("the shared clock runs through sunset, night, sunrise, rain, snow and four seasons",()=>{
  const hours=Array.from({length:288},(_,i)=>climateAt(DAY_MS*i/24));
  assert.equal(new Set(hours.map(s=>s.season)).size,4);
  for(const phase of ["Night","Sunrise","Afternoon","Sunset"]) assert.ok(hours.some(s=>s.phase===phase));
  assert.ok(hours.some(s=>s.weather==="Rain"));
  assert.ok(hours.some(s=>s.weather==="Snow"));
  assert.deepEqual(climateAt(DAY_MS*12),climateAt(0));
  assert.notEqual(hours[4].tint,hours[16].tint);
});

for(const id of ["taxi/park/zoo","bus/park/fair"]) test(id+" makes two continuous turns and unloads at its destination",()=>{
  const city=new City(()=>.4,0);
  const line=routeById.get(id)!;
  const driver=city.fleet.find(v=>v.kind===line.mode && v.road.id==="plaza-avenue" && v.direction===-1)!;
  driver.x=49;
  driver.roaming=false;
  city.fleet.splice(0,city.fleet.length,driver);
  assert.ok(city.book("ana",line));
  const roads=new Set<string>();
  let prev=worldPosition(driver),arrived=false,bends=0;
  for(let ms=0;ms<130000 && !arrived;ms+=50) {
    city.step(50,[],(_,p)=>{
      assert.deepEqual(p,{x:line.to.x,y:line.to.y});
      arrived=true;
    });
    const p=worldPosition(driver);
    assert.ok(Math.hypot(p.x-prev.x,p.y-prev.y)<.28);
    if(driver.journey?.heading!==undefined) bends++;
    roads.add(driver.road.id);
    prev=p;
  }
  assert.ok(bends>8 && arrived);
  assert.deepEqual([...roads],["plaza-avenue","cross-avenue-22","palm-avenue"]);
});

test("elapsed time keeps the timetable running even if a live host misses several ticks",()=>{
  const city=new City(()=>.5,0);
  city.book("ben",routeById.get("train/central/north")!);
  const arrived:string[]=[];
  for(let i=0;i<10;i++) city.step(5000,[],id=>arrived.push(id),300);
  assert.equal(city.clock,50000);
  assert.equal(city.bookings.get("ben")?.exitAt!==undefined,true);
  assert.equal(arrived.length,0);
  city.step(5000,[],id=>arrived.push(id),300);
  assert.deepEqual(arrived,["ben"]);
});

test("an incident can dispatch a responder from a perpendicular boulevard",()=>{
  const city=new City(()=>.4,0);
  const driver=city.fleet.find(v=>v.kind==="police" && v.road.centerY===22 && v.direction===1)!;
  driver.x=31;
  const job:Job={id:"report",kind:"police",road:"plaza-avenue",at:38,curb:47,side:1,
    destination:38,reason:"Bag stolen",rider:"shopper",sprite:"citizen",player:false,
    stage:"waiting",elapsed:0};
  for(let ms=0;ms<60000 && job.stage!=="helping";ms+=100) {
    stepJob(job,[driver],.1);
    stepTraffic([driver],[],ms);
  }
  assert.equal(job.stage,"helping");
  assert.equal(driver.road.id,job.road);
  assert.equal(driver.request,job.id);
  assert.equal(driver.x,job.at);
});

test("the viaduct clears the built parcels and animal pens throughout the loop",()=>{
  for(let d=0;d<trackLength;d+=.5) {
    const p=trackAt(d);
    for(const h of HABITATS) assert.ok(Math.hypot(h.x-p.x,h.y-p.y)>18,h.sprite);
    const overlap=TOWN_SQUARE_BUILDING_FOOTPRINTS.find(b=>
      Math.abs(b.x+1-p.x)<3 && Math.abs(b.y+1-p.y)<3);
    assert.ok(!overlap,overlap?.id+" under track at "+p.x+","+p.y);
  }
});
