import type {View} from "./voyage.js";

// Distances are measured along the same centreline on both island charts.
// Both ramps meet level pavement with zero grade at the portals.
export const channelLength=98;
export const rampLength=26;
export const tunnelDepth=384;
export function roadHeight(distance:number) {
  const grade=Math.max(0,Math.min(1,Math.min(distance,channelLength-distance)/rampLength));
  return -tunnelDepth*grade*grade*(3-2*grade);
}

export function tunnelDistance(elapsed:number,duration:number) {
  const t=Math.max(0,Math.min(1,elapsed/duration));
  const ramp=.085;
  const progress=t<ramp?t*t/(2*ramp):t>1-ramp?1-ramp-(1-t)**2/(2*ramp):t-ramp/2;
  return channelLength*progress/(1-ramp);
}

export function travelPose(distance:number) {
  const outbound=distance<channelLength/2;
  const entering=distance<rampLength,leaving=distance>=channelLength-rampLength;
  const u=entering?distance/rampLength:leaving?(distance-channelLength+rampLength)/rampLength:
    (distance-rampLength)/(channelLength-2*rampLength);
  return {distance,outbound,z:roadHeight(distance),u,
    stage:entering?"Entering passage":leaving?"Leaving passage":"Glass passage"};
}

// Retain the old map until its sample expires. Its absolute coordinates
// differ from the next chart by hundreds of tiles, even in the same tube.
export function blendPassage(a:View,b:View,t:number) {
  if(a.distance==null || b.distance==null || Math.abs(b.distance-a.distance)>4) return;
  const delta=(b.distance-a.distance)*t;
  const distance=a.distance+delta;
  return {...a,...travelPose(distance),x:a.x+Math.cos(a.heading)*delta,y:a.y+Math.sin(a.heading)*delta};
}
