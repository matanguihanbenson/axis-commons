import assert from "node:assert/strict";
import test from "node:test";
import { DAY_MS, YEAR_MS, climateAt } from "../src/world/city/climate.js";
import { cityFleet, garages, owners, parkStep, driverPose } from "../src/world/city/parking.js";
import { stepTraffic } from "../src/world/city/traffic.js";
import { stepJob, report, type Job } from "../src/world/city/dispatch.js";
import { clearCrossing } from "../src/world/city/trafficRoutes.js";
import { townSquareBlocked } from "../src/world/townSquareLayout.js";

test("a longer calendar follows the requested month boundaries, with continuous runoff and snowpack",()=>{
  assert.equal(DAY_MS,24*60000);
  const spring=climateAt(0);
  assert.equal(spring.month,"March");
  assert.equal(spring.hour,8);
  for(const [i,name] of ["Spring","Summer","Autumn","Winter"].entries()) {
    for(let j=0;j<3;j++) assert.equal(climateAt((i*3+j)*DAY_MS).season,name);
  }
  assert.equal(climateAt(9*DAY_MS).month,"December");
  assert.deepEqual(climateAt(YEAR_MS),spring);
  const time=(day:number,hour:number)=>climateAt(day*DAY_MS+(hour-8)*60000);
  const rain=time(3,21);
  assert.equal(rain.weather,"Rain");
  assert.ok(rain.wet>.7 && rain.grip<spring.grip);
  assert.ok(time(4,3).water<rain.water);
  assert.ok(time(9,9).snow>time(9,8).snow);
  assert.ok(time(9,16).cover>time(9,9).cover);
  assert.equal(time(1,10).cover,0);
  for(let i=0;i<12;i++) {
    const midnight=(i+1)*DAY_MS-480000;
    for(const k of ["water","snow"] as const) assert.ok(Math.abs(climateAt(midnight-1)[k]-climateAt(midnight)[k])<.01);
  }
});

test("reduced grip lowers acceleration and wet lanes hold the crossing",()=>{
  const cars=cityFleet();
  const v=cars.find(c=>c.kind==="taxi")!;
  function travel(grip:number) {
    const driver={...v,x:3,clock:0,speed:0,direction:1 as const};
    for(let t=0;t<2000;t+=50) stepTraffic([driver],[],t,grip);
    const before=driver.x;
    for(let t=2000;t<14000;t+=50) stepTraffic([driver],[{x:12,y:driver.road.centerY}],t,grip);
    assert.equal(driver.speed<.01,true);
    assert.ok(driver.x<11 && clearCrossing(driver.road,driver.x,driver.kind));
    return before;
  }
  assert.ok(travel(.55)<travel(1));
});

test("cars have individual drivers and return to their garage after reaching work",()=>{
  const fleet=cityFleet();
  const drivers=owners(fleet);
  const privateCars=fleet.filter(v=>v.kind==="private");
  assert.ok(drivers.length>150);
  assert.equal(new Set(drivers.map(d=>d.id)).size,privateCars.length);
  assert.equal(new Set(fleet.map(v=>v.id)).size,fleet.length);
  assert.equal(new Set(privateCars.map(v=>v.model)).size,40);
  for(const g of garages) {
    assert.ok(!townSquareBlocked.has(g.x+","+g.y),g.id);
    assert.ok(clearCrossing(g.road,g.x,g.kind==="hospital"?"ambulance":"private"),g.id);
  }
  const v=privateCars.find(c=>c.berth!.home.kind==="house" && c.berth!.away.kind==="hotel")!;
  const b=v.berth!;
  b.wait=1;
  assert.equal(driverPose(v)[0].id,b.driver!.id);
  const activity=new Set<string>();
  let worked=false;
  for(let t=0;t<190000;t+=100) {
    parkStep([v],.1,t);
    stepTraffic([v],[],t);
    for(const p of driverPose(v)) {
      assert.ok(!townSquareBlocked.has(Math.round(p.x)+","+Math.round(p.y)));
      assert.equal(p.id,b.driver!.id);
    }
    if(b.motion) activity.add(b.motion);
    if(v.state!=="depot") continue;
    if(b.here===b.away) worked=true;
    else if(worked) break;
  }
  assert.deepEqual(activity,new Set(["out","in"]));
  assert.equal(driverPose(v)[0]?.id,b.driver!.id);
  assert.ok(worked && b.here===b.home && b.driver!.activity==="home");
});

for(const road of ["plaza-avenue","station-avenue"]) test("ambulances stay in a bay until a call and park after hospital admission from "+road,()=>{
  const fleet=cityFleet().filter(v=>v.kind==="ambulance");
  for(let t=0;t<20000;t+=100) {
    parkStep(fleet,.1,t);
    stepTraffic(fleet,[],t);
    assert.ok(fleet.every(c=>c.state==="depot"));
  }
  const call:Job={id:"help",road,at:33,side:1,curb:road==="plaza-avenue"?47:29,kind:"ambulance",
    rider:"caller",sprite:"citizen",reason:"Bicycle collision",player:false,destination:64,stage:"incident",elapsed:0};
  assert.ok(report(call));
  const stages=new Set<string>();
  for(let t=20000;t<180000;t+=100) {
    parkStep(fleet,.1,t);
    stepJob(call,fleet,.1);
    stages.add(call.stage);
    stepTraffic(fleet,[],t);
    if(call.stage==="complete" && call.car?.state==="depot") break;
  }
  assert.deepEqual(stages,new Set(["responding","helping","leaving","unloading","complete"]));
  assert.equal(call.car?.berth?.here.kind,"hospital");
  assert.equal(call.car?.berth?.here.x,call.destination);
  assert.equal(call.car?.berth?.here.y,call.destinationY);
  assert.ok(fleet.every(c=>c.state==="depot" && !c.request));
});
