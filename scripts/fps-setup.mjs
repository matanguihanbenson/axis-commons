// The two isolated clients see the same clock and the full running city.
// Begin with a scheduled westbound bus already waiting at the curb, so that
// dispatch distance does not consume the entire two-minute storm.
import { City } from "../dist/src/world/city/simulation.js";
import { laneY } from "../dist/src/world/city/trafficRoutes.js";
import { plaza } from "../dist/src/world/city/transit.js";
const step=City.prototype.step;
let bus;
City.prototype.step=function(...args) {
  if(this.clock===0) {
    // Start the storm with both players present. All sampled phases
    // advance using the normal host budget, including waits for traffic.
    if(args[1].length<2) return;
    if(process.env.FPS_SKY==="rain") this.clock=5_011_000;
    bus=this.fleet.find(v=>v.road.id==="plaza-avenue" && v.direction<0 && v.kind==="bus");
    Object.assign(bus,{x:plaza.x+1,stop:plaza.x+1,served:false,speed:0,state:"service",serviceTime:0});
    bus.y=laneY(bus,bus.x);
  }
  // Keep the scheduled bus at the curb only until dispatch accepts a job.
  // From then on use the normal dwell, boarding, traffic and driving code.
  if(bus?.request) bus=undefined;
  if(bus) bus.serviceTime=0;
  return step.apply(this,args);
};
