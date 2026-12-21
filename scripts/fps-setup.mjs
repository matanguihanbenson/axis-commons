// The two isolated clients see the same clock and the full running city.
// Begin with a scheduled westbound bus one tile short of the stop, so that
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
    Object.assign(bus,{x:plaza.x+2,stop:plaza.x+1,served:false,speed:0,brakeUntil:Infinity});
    bus.y=laneY(bus,bus.x);
  }
  if(bus?.request) {
    bus.brakeUntil=undefined;
    bus=undefined;
  }
  return step.apply(this,args);
};
