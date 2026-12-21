import { copyPremultiplied } from "../web/src/isometric/pixels.js";
import test from "node:test";
import assert from "node:assert/strict";
import { yardPassage, yardEnds } from "../web/src/isometric/portals.js";
import { glazing, windowLight } from "../web/src/isometric/facades.js";
import { createTraffic,stepTraffic } from "../src/world/city/traffic.js";
import { TRAFFIC_ROADS } from "../src/world/city/cityLayout.js";
import { profiles } from "../src/world/city/trafficRoutes.js";

test("clinic paint, medical symbol, awning and hotel pool stay dark while glass lights up",()=>{
  for(const [u,v] of [[.38,.38],[.34,.65],[.44,.57]]) assert.equal(glazing("clinic",u,v),false);
  assert.equal(glazing("hotel",.5,.18),false);
  for(const [u,v] of [[.17,.38],[.38,.78],[.72,.66]]) assert.ok(glazing("clinic",u,v));
  const data=new Uint8ClampedArray(100*100*4);
  for(let i=0;i<data.length;i+=4) data.set([80,139,159,255],i);
  data.set([245,178,80,255],(61*100+42)*4);
  const out=new Uint8ClampedArray(data.length);
  windowLight({width:100,height:100,data} as ImageData,"clinic",out);
  assert.equal(out[(38*100+38)*4+3],0);
  assert.equal(out[(61*100+42)*4+3],0);
  assert.ok(out[(78*100+38)*4+3]>150);
  assert.equal(out[(77*100+30)*4+1],out[(77*100+48)*4+1]);
});

test("both street axes progressively hide even the bus before the depot turnaround",()=>{
  for(const vertical of [true,false]) for(const sign of [1,-1]) {
    const gate=(distance:number)=>{
      const along=yardEnds[sign===1?0:1]+sign*distance;
      return vertical?yardPassage(45,along,true):yardPassage(along,45,false);
    };
    assert.equal(gate(7),undefined);
    assert.equal(gate(1)!.far,sign<0);
    const tail=profiles.bus.length*32+32;
    assert.ok(sign*gate(-1.5)!.jamb>tail);
    assert.ok(sign*gate(5)!.jamb< -tail);
    assert.equal(sign*(gate(2)!.jamb-gate(3)!.jamb),64);
  }
});

test("a person waiting on the sidewalk does not freeze a bus beside the crossing",()=>{
  const bus=createTraffic(TRAFFIC_ROADS,360).find(v=>v.kind==="bus" && v.road.id==="plaza-avenue" && v.direction===-1)!;
  Object.assign(bus,{x:39,clock:0,speed:0,served:true});
  for(let t=100;t<=6000;t+=100) stepTraffic([bus],[{x:36,y:43}],t,.8);
  assert.ok(bus.x<35);
});

test("packing a new pose preserves prior frames and source colors for cabin lighting",()=>{
  const src=new Uint8ClampedArray([87,130,162,255,255,199,110,128,255,55,7,0]);
  const page=new Uint8Array(20).fill(22);
  copyPremultiplied(src,page,4);
  assert.deepEqual([...page],[22,22,22,22,87,130,162,255,128,100,55,128,0,0,0,0,22,22,22,22]);
  assert.equal(src[4],255);
});
