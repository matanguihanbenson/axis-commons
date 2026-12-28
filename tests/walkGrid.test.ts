import assert from "node:assert/strict";
import test from "node:test";
import {createTownSquareMap,findPath,isWalkable} from "../src/world/map.js";
import {townSquareBlocked} from "../src/world/townSquareLayout.js";
import {islandMap,extent,blockedParcel,lane,crossings} from "../src/world/city/archipelago.js";

test("all outer-island cells preserve the original parcel, coast and crossing rules",()=>{
  const map=islandMap("isle/east");
  const stripe=(n:number)=>crossings.some(v=>Math.abs(n-v)<=1);
  for(let y=0;y<extent;y++) for(let x=0;x<extent;x++) {
    const blocked=(lane(x) && !stripe(y)) || (lane(y) && !stripe(x)) || blockedParcel(x,y);
    assert.equal(isWalkable(map,{x,y}),x>=2 && y>=2 && x<extent-2 && y<extent-2 && !blocked);
  }
});

test("every cell of the compact city matches the layout and preserves independent occupancy",()=>{
  const a=createTownSquareMap(),b=createTownSquareMap();
  for(let y=0;y<a.height;y++) for(let x=0;x<a.width;x++) {
    const key=x+","+y;
    assert.equal(isWalkable(a,{x,y}),!townSquareBlocked.has(key));
    assert.equal(a.walkable.has(key),!townSquareBlocked.has(key));
  }
  const from={x:38,y:38},to={x:38,y:41};
  for(const key of ["-1,1","360,0","38,041","38,41.0","38,41,0","38,","1.5,2"])
    assert.equal(a.walkable.has(key),false);
  assert.equal(isWalkable(a,{x:38.5,y:38}),false);
  const route=findPath(a,from,to,new Set())!;
  assert.ok(route.length>1);
  const tile=route[0],key=tile.x+","+tile.y;
  const blocked=findPath(a,from,to,new Set([key]));
  assert.ok(!blocked?.some(p=>p.x===tile.x && p.y===tile.y));
  assert.deepEqual(findPath(a,from,to,new Set()),route);
  assert.ok(a.walkable.delete(key));
  assert.deepEqual(findPath(a,from,to,new Set()),blocked);
  assert.deepEqual(findPath(b,from,to,new Set()),route);
});
