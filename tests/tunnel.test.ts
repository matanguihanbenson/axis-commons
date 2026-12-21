import assert from "node:assert/strict";
import test from "node:test";
import {blendPassage,channelLength,rampLength,roadHeight,travelPose,tunnelDistance} from "../src/world/city/tunnel.js";
import {travelTime} from "../src/world/city/roadFleet.js";
import {projectWorldPoint,streetDepth} from "../web/src/isometric/projection.js";
import type {View} from "../src/world/city/voyage.js";

test("street depth follows the ground on either axis before applying material ties",()=>{
  const post={x:7.1,y:5.15};
  const front={...post,y:post.y+.01},behind={...post,x:post.x-.01};
  assert.ok(streetDepth(behind,145)<streetDepth(post,1));
  assert.ok(streetDepth(front,1)>streetDepth(post,145));
  assert.ok(streetDepth(post,2)>streetDepth(post,1));
  assert.ok(projectWorldPoint(front,240,120).y<projectWorldPoint(post,240).y);
});

test("the ramp meets both portals at grade and never folds back in isometric projection",()=>{
  assert.equal(Math.abs(roadHeight(0)),0);
  assert.equal(Math.abs(roadHeight(channelLength)),0);
  assert.ok(Math.abs(roadHeight(.001))<.00001);
  assert.equal(roadHeight(rampLength),roadHeight(channelLength/2));
  assert.ok(roadHeight(channelLength/2)<-200);
  let last=0;
  for(let ms=50;ms<=travelTime;ms+=50) {
    const s=tunnelDistance(ms,travelTime);
    assert.ok(s>last && s-last<.16);
    assert.ok(Math.abs(roadHeight(s)-roadHeight(last))<32*(s-last));
    assert.ok(Math.abs(roadHeight(s)-roadHeight(channelLength-s))<.00001);
    last=s;
  }
  assert.equal(last,channelLength);
});

test("changing charts keeps the same distance and heading on all four crossings",()=>{
  const mid=channelLength/2;
  for(const heading of [0,Math.PI/2,Math.PI,-Math.PI/2]) {
    const a:View={place:"town-square",x:-49,y:14,mode:"bus",walk:false,moving:true,heading,...travelPose(mid-.2)};
    const b:View={...a,place:"isle/west",x:289,y:78,...travelPose(mid+.2)};
    const frame=blendPassage(a,b,.5)!;
    assert.equal(frame.distance,mid);
    assert.equal(frame.place,a.place);
    assert.equal(frame.stage,"Glass passage");
    assert.ok(Math.abs(frame.x-a.x-.2*Math.cos(heading))<.00001);
    assert.ok(Math.abs(frame.y-a.y-.2*Math.sin(heading))<.00001);
    assert.equal(blendPassage(a,{...b,distance:undefined},.5),undefined);
    assert.equal(blendPassage(a,{...b,distance:0},.5),undefined);
  }
});
