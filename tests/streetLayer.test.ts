import assert from "node:assert/strict";
import test from "node:test";
import {Container} from "pixi.js";
import {placeAtDepth,StreetLayer,streetZ} from "../web/src/isometric/streetLayer.js";

function order(layer:StreetLayer) {
  layer.arrange();
  layer.sortChildren();
  return layer.children.flatMap(b=>b.zIndex<0?[b]:b.children.filter(c=>c.visible)).map(streetZ);
}

test("street rendering preserves foot order across strips, light masks and lifts",()=>{
  const scene=new StreetLayer();
  scene.addChild(new Container()).zIndex=-10;
  scene.addChild(new Container()).zIndex=-3;
  const windows=scene.addChild(new Container());
  windows.zIndex=600.0041;
  const person=new Container(),taxi=new Container(),lift=new Container();
  placeAtDepth(scene,person,600.018);
  placeAtDepth(scene,taxi,599.999);
  assert.deepEqual(order(scene),[-10,-3,599.999,600.0041,600.018]);
  placeAtDepth(scene,taxi,600.005);
  assert.deepEqual(order(scene),[-10,-3,600.0041,600.005,600.018]);
  placeAtDepth(scene,taxi,600.022);
  assert.deepEqual(order(scene),[-10,-3,600.0041,600.018,600.022]);
  placeAtDepth(lift,person,42);
  assert.equal(streetZ(person),42);
  assert.deepEqual(order(scene),[-10,-3,600.0041,600.022]);
  placeAtDepth(scene,person,600.002);
  windows.visible=false;
  assert.deepEqual(order(scene),[-10,-3,600.002,600.022]);
  windows.visible=true;
  assert.deepEqual(order(scene),[-10,-3,600.002,600.0041,600.022]);
});

test("a moving fleet keeps the same order as a full visible street sort",()=>{
  const scene=new StreetLayer();
  let seed=141;
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223|0)>>>0)/4294967296;
  const nodes=Array.from({length:160},()=>new Container());
  for(let t=0;t<90;t++) {
    for(const node of nodes) {
      node.visible=random()>.2;
      if(!t || random()>.35) placeAtDepth(scene,node,!t?random()*3000:Math.abs(streetZ(node)+random()*90-45));
    }
    const expected=nodes.filter(v=>v.visible).map(streetZ).sort((a,b)=>a-b);
    assert.deepEqual(order(scene),expected);
  }
});
